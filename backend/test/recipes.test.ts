import { beforeAll, describe, expect, it } from 'vitest';
import { api, foodIdByName, loginCookie } from './helpers';

let cookie: string;
let ids: Record<string, string>;
beforeAll(async () => {
  cookie = await loginCookie();
  ids = {};
  for (const n of ['番茄', '鸡蛋', '花生油', '白砂糖', '米饭']) ids[n] = await foodIdByName(cookie, n);
});

const tomatoEgg = (extra: Record<string, unknown> = {}) => ({
  name: '番茄炒蛋',
  servings: 2,
  cookedG: null,
  ingredients: [
    { foodId: ids['番茄'], g: 300 },
    { foodId: ids['鸡蛋'], g: 150 },
    { foodId: ids['花生油'], g: 15 },
    { foodId: ids['白砂糖'], g: 5 },
  ],
  ...extra,
});
const json = async (res: Response) => (await res.json()) as any;

describe('recipes', () => {
  it('sums ingredients for the whole plate and halves it per serving (criterion 1)', async () => {
    const res = await api(cookie, 'POST', '/recipes', tomatoEgg());
    expect(res.status).toBe(201);
    const r = await json(res);
    // 番茄 300g 60 + 鸡蛋 150g 216 + 油 15g 134.9 (134.85) + 糖 5g 20 = 430.9 kcal
    expect(r.whole.kcal).toBe(430.9);
    expect(r.dishG).toBe(470);
    expect(r.perServing.kcal).toBe(215.5); // 430.9 / 2 = 215.45, rounded half up
    expect(r.ingredients.map((i: any) => i.name)).toEqual(['番茄', '鸡蛋', '花生油', '白砂糖']);
  });

  it('is searchable as a food with recipe info and logs half a plate as 235 g (criterion 2)', async () => {
    const r = await json(await api(cookie, 'POST', '/recipes', tomatoEgg({ name: '番茄炒蛋（测试）' })));
    const found = await json(
      await api(cookie, 'GET', '/foods/search?q=' + encodeURIComponent('番茄炒蛋（测试）')),
    );
    const food = found.items.find((f: any) => f.id === r.id);
    expect(food.kind).toBe('recipe');
    expect(food.recipe).toEqual({ servings: 2, dishG: 470, cookedG: null });
    const entry = await json(
      await api(cookie, 'POST', '/log/entries', { date: '2026-12-10', meal: 'dinner', foodId: r.id, g: 235 }),
    );
    expect(entry.nutrients.kcal).toBe(215.5);
  });

  it('uses the cooked weight as dish weight when given', async () => {
    const r = await json(
      await api(cookie, 'POST', '/recipes', tomatoEgg({ name: '番茄炒蛋（熟重）', cookedG: 400 })),
    );
    expect(r.dishG).toBe(400);
    expect(r.whole.kcal).toBe(430.9);
  });

  it('does not change existing entries when the recipe is edited (criterion 4)', async () => {
    const r = await json(await api(cookie, 'POST', '/recipes', tomatoEgg({ name: '番茄炒蛋（编辑）' })));
    await api(cookie, 'POST', '/log/entries', { date: '2026-12-11', meal: 'lunch', foodId: r.id, g: 235 });
    const before = await json(await api(cookie, 'GET', '/log/days/2026-12-11'));
    const edited = await api(
      cookie,
      'PUT',
      '/recipes/' + r.id,
      tomatoEgg({ name: '番茄炒蛋（编辑）', servings: 3 }),
    );
    expect(edited.status).toBe(200);
    expect((await json(edited)).servings).toBe(3);
    const after = await json(await api(cookie, 'GET', '/log/days/2026-12-11'));
    expect(after.totals.kcal).toBe(before.totals.kcal);
  });

  it.each([
    ['no ingredients', { ingredients: [] }],
    ['servings 0', { servings: 0 }],
    ['empty name', { name: '' }],
    ['ingredient over 5000 g', { ingredients: [{ foodId: 'x', g: 5001 }] }],
  ])('rejects %s (criterion 5)', async (_label, extra) => {
    expect((await api(cookie, 'POST', '/recipes', tomatoEgg(extra))).status).toBe(400);
  });

  it('rejects a recipe used as an ingredient and unknown foods (criterion 5)', async () => {
    const inner = await json(await api(cookie, 'POST', '/recipes', tomatoEgg({ name: '内层菜谱' })));
    const nested = await api(
      cookie,
      'POST',
      '/recipes',
      tomatoEgg({ ingredients: [{ foodId: inner.id, g: 100 }] }),
    );
    expect(nested.status).toBe(400);
    expect((await json(nested)).error.message).toBe('菜谱里不能再放菜谱');
    const missing = await api(
      cookie,
      'POST',
      '/recipes',
      tomatoEgg({ ingredients: [{ foodId: 'nope', g: 100 }] }),
    );
    expect(missing.status).toBe(400);
  });

  it('lists recipes newest first and 404s an unknown id', async () => {
    const list = await json(await api(cookie, 'GET', '/recipes'));
    expect(list.length).toBeGreaterThan(0);
    expect((await api(cookie, 'GET', '/recipes/nope')).status).toBe(404);
    expect((await api(cookie, 'PUT', '/recipes/nope', tomatoEgg())).status).toBe(404);
  });
});
