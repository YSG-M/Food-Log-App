import { SELF } from 'cloudflare:test';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { fromOffProduct } from '../src/adapters/off';
import { fromUsdaFood, searchUsda } from '../src/adapters/usda';
import { searchOnline } from '../src/foods/online';
import { api, BASE, loginCookie } from './helpers';

const USDA_DURIAN = {
  fdcId: 168192,
  description: 'Durian, raw or frozen',
  dataType: 'SR Legacy',
  foodNutrients: [
    { nutrientId: 1008, value: 147, unitName: 'KCAL' },
    { nutrientId: 1062, value: 615, unitName: 'kJ' },
    { nutrientId: 1003, value: 1.47, unitName: 'G' },
    { nutrientId: 1004, value: 5.33, unitName: 'G' },
    { nutrientId: 1005, value: 27.1, unitName: 'G' },
    { nutrientId: 1079, value: 3.8, unitName: 'G' },
    { nutrientId: 1093, value: 2, unitName: 'MG' },
  ],
};
const OFF_POCKY = {
  code: '0073141552349',
  product_name: 'Pocky',
  brands: ['xx:pocky'],
  nutriments: {
    'energy-kcal_100g': 484.8,
    fat_100g: 21.2,
    carbohydrates_100g: 69.7,
    proteins_100g: 6.06,
    sodium_100g: 0.212,
  },
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Fake upstream: USDA search/detail and OFF search/product; `down` makes one host fail. */
function fakeFetch(down?: 'usda' | 'off') {
  return vi.fn(async (input: string) => {
    const url = String(input);
    if (url.startsWith('https://api.nal.usda.gov/')) {
      if (down === 'usda') return json({ error: 'busy' }, 503);
      return url.includes('/foods/search') ? json({ foods: [USDA_DURIAN] }) : json(USDA_DURIAN);
    }
    if (down === 'off') return json({}, 500);
    if (url.startsWith('https://search.openfoodfacts.org/')) return json({ hits: [OFF_POCKY] });
    if (url.startsWith('https://world.openfoodfacts.org/')) return json({ status: 1, product: OFF_POCKY });
    throw new Error('unexpected fetch ' + url);
  });
}

let cookie: string;
beforeAll(async () => {
  cookie = await loginCookie();
});
afterEach(() => vi.unstubAllGlobals());

describe('online adapters (pure mapping)', () => {
  it('sends USDA search criteria as a JSON POST', async () => {
    const fetchFn = vi.fn(async (_url: string, _init?: RequestInit) => json({ foods: [USDA_DURIAN] }));
    await searchUsda(fetchFn, 'fixture-key', 'durian');
    const [url, init] = fetchFn.mock.calls[0]!;
    expect(url).toBe('https://api.nal.usda.gov/fdc/v1/foods/search');
    expect(init).toMatchObject({
      method: 'POST',
    });
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json');
    expect(new Headers(init?.headers).get('X-Api-Key')).toBe('fixture-key');
    expect(JSON.parse(String(init?.body))).toEqual({
      query: 'durian',
      dataType: ['Foundation', 'SR Legacy', 'Survey (FNDDS)'],
      pageSize: 8,
    });
  });
  it('maps a USDA food to kcal and macros per 100 g', () => {
    expect(fromUsdaFood(USDA_DURIAN)).toEqual({
      source: 'usda',
      ref: '168192',
      name: 'Durian, raw or frozen',
      brand: null,
      per100g: { kcal: 147, proteinG: 1.5, fatG: 5.3, carbsG: 27.1, fibreG: 3.8, sugarG: null, sodiumMg: 2 },
    });
  });

  it('maps an OFF product: sodium g -> mg, brand prefix removed, kJ fallback', () => {
    const hit = fromOffProduct(OFF_POCKY)!;
    expect(hit.per100g).toMatchObject({ kcal: 484.8, sodiumMg: 212, fibreG: null });
    expect(hit.brand).toBe('pocky');
    const kjOnly = fromOffProduct({
      code: '12345678',
      product_name: 'x',
      nutriments: { energy_100g: 418.4 },
    });
    expect(kjOnly?.per100g.kcal).toBe(100);
  });

  it('drops hits without energy or with impossible values', () => {
    expect(fromOffProduct({ code: '12345678', product_name: 'x', nutriments: {} })).toBeNull();
    expect(
      fromOffProduct({ code: '12345678', product_name: 'x', nutriments: { 'energy-kcal_100g': 2000 } }),
    ).toBeNull();
    expect(fromUsdaFood({ fdcId: 1, description: 'x', foodNutrients: [] })).toBeNull();
  });
});

describe('online search service', () => {
  it('returns the other source when one fails', async () => {
    const res = await searchOnline({ fetch: fakeFetch('usda'), usdaKey: 'k' }, 'durian');
    expect(res.failed).toEqual(['usda']);
    expect(res.items.map((i) => i.source)).toEqual(['off']);
  });

  it('skips USDA without a key and never calls it', async () => {
    const f = fakeFetch();
    const res = await searchOnline({ fetch: f, usdaKey: undefined }, 'durian');
    expect(res.failed).toEqual(['usda']);
    expect(f.mock.calls.some(([u]) => String(u).includes('nal.usda.gov'))).toBe(false);
  });
});

describe('online routes', () => {
  it('GET /foods/online returns hits from both sources', async () => {
    vi.stubGlobal('fetch', fakeFetch());
    const res = await api(cookie, 'GET', '/foods/online?q=durian');
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.failed).toEqual([]);
    expect(body.items.find((i: any) => i.source === 'usda')).toMatchObject({
      name: 'Durian, raw or frozen',
      per100g: { kcal: 147 },
    });
  });

  it('POST /foods/online saves once, re-fetching values from the source', async () => {
    vi.stubGlobal('fetch', fakeFetch());
    const first = await api(cookie, 'POST', '/foods/online', { source: 'usda', ref: '168192' });
    expect(first.status).toBe(201);
    const food = (await first.json()) as any;
    expect(food).toMatchObject({ source: 'usda', verified: true, per100g: { kcal: 147 } });
    const again = (await (
      await api(cookie, 'POST', '/foods/online', { source: 'usda', ref: '168192' })
    ).json()) as any;
    expect(again.id).toBe(food.id);
    const off = (await (
      await api(cookie, 'POST', '/foods/online', { source: 'off', ref: '0073141552349' })
    ).json()) as any;
    expect(off).toMatchObject({ name: 'Pocky（pocky）', source: 'off', kind: 'packaged' });
  });

  it('rejects a bad ref, an empty query and a missing session', async () => {
    expect((await api(cookie, 'POST', '/foods/online', { source: 'usda', ref: 'abc' })).status).toBe(400);
    expect((await api(cookie, 'POST', '/foods/online', { source: 'off', ref: '123' })).status).toBe(400);
    expect((await api(cookie, 'GET', '/foods/online?q=')).status).toBe(400);
    expect((await SELF.fetch(BASE + '/foods/online?q=durian')).status).toBe(401);
  });

  it('returns 404 when the item is gone upstream', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({}, 404)),
    );
    expect((await api(cookie, 'POST', '/foods/online', { source: 'usda', ref: '999' })).status).toBe(404);
  });
});
