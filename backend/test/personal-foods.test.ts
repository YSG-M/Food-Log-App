import { describe, it, expect } from 'vitest';
import { api, loginCookie, foodIdByName } from './helpers';
describe('personal and restaurant foods', () => {
  it('keeps submitted portion energy, edits in place and snapshots history', async () => {
    const c = await loginCookie();
    const date = '2026-11-09';
    for (const [g, totalKcal] of [
      [350, 663],
      [450, 190],
      [160, 400],
    ] as const) {
      const input = { mode: 'estimate', name: '一份' + g, g, totalKcal };
      const { id } = (await (await api(c, 'POST', '/foods', input)).json()) as any;
      const log = async (weight: number) =>
        (
          (await (
            await api(c, 'POST', '/log/entries', { date, meal: 'lunch', foodId: id, g: weight })
          ).json()) as any
        ).nutrients.kcal;
      expect(await log(g)).toBe(totalKcal);
      if (g === 160) expect(await log(40)).toBe(100);
      expect((await api(c, 'PUT', '/foods/' + id, { ...input, name: '修改', totalKcal: 120 })).status).toBe(
        200,
      );
      expect(await log(g)).toBe(120);
    }
    const day = (await (await api(c, 'GET', '/log/days/' + date)).json()) as any;
    expect(day.totals.kcal).toBe(1713);
    const mine = (await (await api(c, 'GET', '/foods/manual')).json()) as any[];
    expect(mine.filter((f) => f.name === '修改')).toHaveLength(3);
    expect(mine.some((f) => f.id.startsWith('dtf-'))).toBe(false);
  });
  it('removes manual foods from reuse while retaining existing log entries', async () => {
    const cookie = await loginCookie();
    const date = '2026-11-07';
    const input = { mode: 'estimate', name: '回归测试食物', totalKcal: 123, g: 150 };
    const created = await api(cookie, 'POST', '/foods', input);
    const food = (await created.json()) as { id: string };
    const path = '/foods/' + food.id;
    const entry = { date, meal: 'lunch', foodId: food.id, g: 150 };
    expect((await api(cookie, 'POST', '/log/entries', entry)).status).toBe(201);
    expect((await api(cookie, 'PUT', path + '/favourite')).status).toBe(204);
    expect((await api(cookie, 'DELETE', path)).status).toBe(204);
    expect((await api(cookie, 'GET', path)).status).toBe(404);
    expect((await api(cookie, 'GET', path + '?includeArchived=1')).status).toBe(200);
    expect((await api(cookie, 'PUT', path, input)).status).toBe(404);
    expect((await api(cookie, 'POST', '/log/entries', entry)).status).toBe(404);
    expect((await api(cookie, 'DELETE', '/foods/dtf-uk-45')).status).toBe(404);
    for (const list of [
      '/foods/manual',
      '/foods/search?filter=recent',
      '/foods/search?filter=favourite',
      '/foods/search?q=' + encodeURIComponent(input.name),
    ]) {
      const response = await api(cookie, 'GET', list);
      expect(response.status).toBe(200);
      expect(await response.text()).not.toContain(food.id);
    }
    expect(await (await api(cookie, 'GET', '/log/days/' + date)).json()).toMatchObject({
      totals: { kcal: 123 },
    });
  });

  it('exposes menu portions, Taiwan label and prevents catalogue edits', async () => {
    const c = await loginCookie();
    const { items } = (await (
      await api(c, 'GET', '/foods/search?q=' + encodeURIComponent('鼎泰丰'))
    ).json()) as any;
    expect(items.filter((f: any) => f.id.startsWith('dtf-'))).toHaveLength(78);
    for (const name of ['米饭', '鼎泰丰·蛋炒饭']) {
      const id = await foodIdByName(c, name);
      expect(
        (await api(c, 'PUT', '/foods/' + id, { mode: 'estimate', name: '修改', g: 100, totalKcal: 1 }))
          .status,
      ).toBe(404);
    }
    for (const [foodId, g, kcal, proteinG] of [
      ['dtf-uk-45', 50, 331.5, null],
      ['dtf-label-tw8', 25, 58.2, 3.1],
    ]) {
      const result = (await (
        await api(c, 'POST', '/log/entries', { date: '2026-11-08', meal: 'dinner', foodId, g })
      ).json()) as any;
      expect(result.nutrients).toMatchObject({ kcal, proteinG });
    }
  });
});
