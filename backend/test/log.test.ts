import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { api, foodIdByName, loginCookie } from './helpers';

let cookie: string;
let riceId: string;
beforeAll(async () => {
  cookie = await loginCookie();
  riceId = await foodIdByName(cookie, '米饭');
});

const add = (body: Record<string, unknown>) => api(cookie, 'POST', '/log/entries', body);
const day = async (date: string) => (await api(cookie, 'GET', '/log/days/' + date)).json() as Promise<any>;

describe('food log', () => {
  it('logs 150 g rice to lunch as 174 kcal and counts it in the day (criterion 4)', async () => {
    const res = await add({ date: '2026-12-01', meal: 'lunch', foodId: riceId, g: 150 });
    expect(res.status).toBe(201);
    expect(((await res.json()) as any).nutrients.kcal).toBe(174);
    const d = await day('2026-12-01');
    expect(d.totals.kcal).toBe(174);
    expect(d.meals.lunch.kcal).toBe(174);
    expect(d.targetKcal).toBe(2000);
  });

  it('keeps an entry unchanged when the food is edited later (criterion 5)', async () => {
    await add({ date: '2026-12-02', meal: 'dinner', foodId: riceId, g: 100 });
    await env.DB.prepare('UPDATE foods SET energy_kcal10 = 9990 WHERE id = ?').bind(riceId).run();
    expect((await day('2026-12-02')).totals.kcal).toBe(116);
    await env.DB.prepare('UPDATE foods SET energy_kcal10 = 1160 WHERE id = ?').bind(riceId).run();
  });

  it('shows only the requested day (criterion 6)', async () => {
    await add({ date: '2026-12-03', meal: 'breakfast', foodId: riceId, g: 100 });
    expect((await day('2026-12-04')).totals.kcal).toBe(0);
    expect((await day('2026-12-03')).meals.breakfast.entries).toHaveLength(1);
  });

  it.each([0, 3001, -5, 12.345])('rejects amount %s with 400 (criterion 7)', async (g) => {
    const res = await add({ date: '2026-12-05', meal: 'lunch', foodId: riceId, g });
    expect(res.status).toBe(400);
    expect(((await res.json()) as any).error.message).toBe('请输入 1–3,000 克');
  });

  it('rejects an impossible date', async () => {
    expect((await api(cookie, 'GET', '/log/days/2026-02-30')).status).toBe(400);
  });

  it('deletes, restores and edits an entry (criterion 8, API side)', async () => {
    const entry = (await (
      await add({ date: '2026-12-06', meal: 'lunch', foodId: riceId, g: 100 })
    ).json()) as any;
    expect((await api(cookie, 'DELETE', '/log/entries/' + entry.id)).status).toBe(204);
    expect((await day('2026-12-06')).totals.kcal).toBe(0);
    expect((await api(cookie, 'POST', `/log/entries/${entry.id}/restore`)).status).toBe(200);
    const patched = (await (
      await api(cookie, 'PATCH', '/log/entries/' + entry.id, { meal: 'dinner', g: 200 })
    ).json()) as any;
    expect(patched.meal).toBe('dinner');
    expect(patched.nutrients.kcal).toBe(232);
  });

  it('marks macros partly unknown when a food lacks them', async () => {
    const food = (await (
      await api(cookie, 'POST', '/foods', { mode: 'estimate', name: '外婆腌菜', totalKcal: 80, g: 50 })
    ).json()) as any;
    expect(food.source).toBe('estimate');
    await add({ date: '2026-12-07', meal: 'snack_drink', foodId: food.id, g: 50 });
    const d = await day('2026-12-07');
    expect(d.totals.kcal).toBe(80);
    expect(d.partlyUnknown).toBe(true);
  });
});
