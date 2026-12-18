import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { api, loginCookie } from './helpers';

let cookie: string;
beforeAll(async () => {
  cookie = await loginCookie();
});

const search = async (q: string, filter = 'all') =>
  (
    await api(cookie, 'GET', `/foods/search?q=${encodeURIComponent(q)}&filter=${filter}`)
  ).json() as Promise<any>;

describe('food search and manual foods', () => {
  it('parses "话梅30克" and finds the seed food first', async () => {
    const res = await search('话梅30克');
    expect(res.query).toEqual({ name: '话梅', amount: { qty: 30, unit: 'g' } });
    expect(res.items[0].name).toBe('话梅');
    expect(res.items[0].source).toBe('cn');
    expect(res.items[0].verified).toBe(false);
  });

  it('finds a food by alias (西红柿 -> 番茄)', async () => {
    expect((await search('西红柿')).items[0].name).toBe('番茄');
  });

  it('finds the full China list: common fruits by their plain name', async () => {
    for (const word of ['梨', '桃', '芒果', '榴莲', '猕猴桃', '荔枝', '火龙果', '车厘子']) {
      const items = (await search(word)).items;
      // HPB may rank first with an exact name (芒果); the China row must still be there.
      expect(
        items.some((i: any) => i.source === 'cn'),
        word,
      ).toBe(true);
    }
  });

  it('finds Singapore HPB dishes by Chinese, local and English names', async () => {
    for (const [q, name] of [
      ['海南鸡饭', '海南鸡饭'],
      ['叻沙', '叻沙'],
      ['char kway teow', '炒粿条'],
      ['chicken rice', '海南鸡饭'], // HPB's own "Steamed chicken rice"; "Roasted chicken rice" matches too
    ]) {
      const hit = (await search(q)).items.find((i: any) => i.source === 'sg_hpb' && i.name === name);
      expect(hit, q).toBeDefined();
      expect(hit.portions[0].label, q).toMatch(/^1[^\x00-\x7f]/);
    }
  });

  it('keeps HPB rows that contradicted themselves out of the seed', async () => {
    const row = await env.DB.prepare("SELECT count(*) AS n FROM foods WHERE id = 'sg-F04010015'").first();
    expect(row?.n).toBe(0);
  });

  it('ranks the fresh food above products that only start with the word (梨 before 梨干)', async () => {
    const names = (await search('梨')).items.map((i: { name: string }) => i.name);
    expect(names[0]).toBe('梨（代表值）');
    expect(names.indexOf('梨（鸭梨）')).toBeLessThan(names.indexOf('梨干'));
  });

  it('keeps the exact match when more than 200 foods contain the word', async () => {
    const now = Date.now();
    const insert = env.DB.prepare(
      `INSERT INTO foods (id, name, source, kind, energy_kcal10, created_at, updated_at)
       VALUES (?, ?, 'cn', 'ingredient', 100, ?, ?)`,
    );
    await env.DB.batch(
      Array.from({ length: 230 }, (_, i) => insert.bind(`t-many-${i}`, `长长的测试名甜点${i}`, now, now)),
    );
    await env.DB.prepare(
      `INSERT INTO foods (id, name, source, kind, energy_kcal10, created_at, updated_at)
       VALUES ('t-exact', '甜点', 'cn', 'ingredient', 100, ?, ?)`,
    )
      .bind(now, now)
      .run();
    expect((await search('甜点')).items[0].name).toBe('甜点');
  });

  it('treats % and _ in the query as plain text', async () => {
    // "%" must not act as a LIKE wildcard: only foods that really contain "%" may match.
    const pct = (await search('%')).items;
    expect(pct.length).toBeLessThan(20);
    expect((await search('_')).items).toHaveLength(0);
  });

  it('creates a label food and favourites it', async () => {
    const res = await api(cookie, 'POST', '/foods', {
      mode: 'label',
      name: '好丽友派',
      per100g: { kcal: 430, fatG: 20 },
    });
    expect(res.status).toBe(201);
    const food = (await res.json()) as any;
    expect(food.per100g).toMatchObject({ kcal: 430, fatG: 20, proteinG: null });
    expect((await api(cookie, 'PUT', `/foods/${food.id}/favourite`)).status).toBe(204);
    expect((await search('', 'favourite')).items.map((f: any) => f.id)).toContain(food.id);
  });

  it('rejects a manual food without a name', async () => {
    expect(
      (await api(cookie, 'POST', '/foods', { mode: 'label', name: ' ', per100g: { kcal: 10 } })).status,
    ).toBe(400);
  });
});
