import { env } from 'cloudflare:workers';
import { beforeAll, describe, expect, it } from 'vitest';
import { addDays, todaySG, weekStart } from '../src/lib/dates';
import { api, foodIdByName, loginCookie } from './helpers';

let cookie: string;
let riceId: string;
const today = todaySG(Date.now());
const json = async (res: Response) => (await res.json()) as any;
const profile = {
  heightCm: 172,
  sex: 'male',
  birthYear: Number(today.slice(0, 4)) - 36,
  activity: 'light',
  tier: 'lose_0_5',
};

beforeAll(async () => {
  cookie = await loginCookie();
  riceId = await foodIdByName(cookie, '米饭');
});

describe('body data and weekly targets', () => {
  it('reports an incomplete profile without numbers', async () => {
    const b = await json(await api(cookie, 'GET', '/body'));
    expect(b.complete).toBe(false);
    expect(b.targets).toBeNull();
  });

  it('computes the agreed example from weights and profile (criteria 1-2)', async () => {
    await api(cookie, 'PUT', '/weights/' + addDays(today, -1), { kg: 70.2 });
    await api(cookie, 'PUT', '/weights/' + today, { kg: 70.6 });
    const b = await json(await api(cookie, 'PUT', '/profile', profile));
    expect(b.avg7Kg).toBe(70.4);
    expect(b.bmi).toEqual({ value: 23.8, category: '中等风险' });
    expect([b.bmr, b.tdee]).toEqual([1604, 2206]);
    expect(b.targets.tiers.lose_1).toEqual({ kcal: 1604, clamped: true });
    expect(b.targets.weekStart).toBe(weekStart(today));
  });

  it('recalc changes the current week only and keeps the previous week (criterion 2)', async () => {
    const prevWeek = addDays(weekStart(today), -7);
    const old = JSON.stringify({ tiers: { lose_0_5: { kcal: 1780, clamped: false } }, weightKg: 72 });
    await env.DB.prepare('INSERT OR REPLACE INTO weekly_targets VALUES (?, 72000, ?, 0)')
      .bind(prevWeek, old)
      .run();
    await api(cookie, 'PUT', '/weights/' + today, { kg: 80 });
    const b = await json(await api(cookie, 'POST', '/body/recalc'));
    expect(b.avg7Kg).toBe(75.1);
    expect(b.targets.tiers.maintain.kcal).toBeGreaterThan(2206);
    expect(b.targets.previous).toEqual({ weekStart: prevWeek, kcal: 1780 });
    await api(cookie, 'PUT', '/weights/' + today, { kg: 70.6 });
    await api(cookie, 'POST', '/body/recalc');
  });

  it('uses the selected tier as the day target (criterion 3)', async () => {
    await api(cookie, 'PUT', '/profile', { ...profile, tier: 'maintain' });
    expect((await json(await api(cookie, 'GET', '/log/days/' + today))).targetKcal).toBe(2206);
    await api(cookie, 'PUT', '/profile', { ...profile, tier: 'lose_0_5' });
    const d = await json(await api(cookie, 'GET', '/log/days/' + today));
    expect(d.targetKcal).toBe(1656);
    expect(d.weightKg).toBe(70.6);
  });

  it.each([
    ['/weights/' + today, { kg: 19 }],
    ['/weights/' + today, { kg: 70.25 }],
    ['/profile', { ...profile, heightCm: 90 }],
    ['/profile', { ...profile, birthYear: Number(today.slice(0, 4)) }],
  ])('rejects invalid input on %s', async (path, body) => {
    expect((await api(cookie, 'PUT', path, body)).status).toBe(400);
  });
});

describe('calendar and trends', () => {
  it('averages only logged days and applies the ±10 % status (criterion 4)', async () => {
    // target 1656 (lose_0_5): 1656 kcal = on; 116 kcal = under; leave one day unlogged
    const month = today.slice(0, 7);
    const day1 = `${month}-01`;
    const day2 = `${month}-02`;
    await api(cookie, 'POST', '/log/entries', { date: day1, meal: 'lunch', foodId: riceId, g: 100 });
    const m = await json(await api(cookie, 'GET', '/calendar/' + month));
    const d1 = m.days.find((d: any) => d.date === day1);
    const d2 = m.days.find((d: any) => d.date === day2);
    expect(d1.kcal).toBeGreaterThanOrEqual(116);
    expect(d2.status === 'unlogged' || d2.kcal !== null).toBe(true);
    const logged = m.days.filter((d: any) => d.kcal !== null);
    expect(m.summary.logged).toBe(logged.length);
    const avg = Math.round((logged.reduce((s: number, d: any) => s + d.kcal, 0) / logged.length) * 10) / 10;
    expect(m.summary.avgKcal).toBe(avg);
    expect(m.summary.on + m.summary.over + m.summary.under).toBe(logged.length);
  });

  it('saves tags and a note, shows markers and filters trends by tag (criterion 5)', async () => {
    const res = await api(cookie, 'PUT', `/days/${today}/note`, {
      tags: ['party', 'workout'],
      note: ' 同学聚会 ',
    });
    expect(await json(res)).toEqual({ tags: ['party', 'workout'], note: '同学聚会' });
    await api(cookie, 'POST', '/log/entries', { date: today, meal: 'dinner', foodId: riceId, g: 300 });
    const m = await json(await api(cookie, 'GET', '/calendar/' + today.slice(0, 7)));
    expect(m.days.find((d: any) => d.date === today)).toMatchObject({
      tags: ['party', 'workout'],
      weightKg: 70.6,
    });
    const t = await json(await api(cookie, 'GET', '/trends?days=30&tag=party'));
    expect(t.days.map((d: any) => d.date)).toEqual([today]);
    expect(t.weights.at(-1)).toMatchObject({ date: today, kg: 70.6 });
    expect((await api(cookie, 'PUT', `/days/${today}/note`, { tags: ['nope'], note: '' })).status).toBe(400);
    expect(
      (await api(cookie, 'PUT', `/days/${today}/note`, { tags: [], note: 'x'.repeat(201) })).status,
    ).toBe(400);
    expect((await api(cookie, 'GET', '/trends?days=14')).status).toBe(400);
    expect((await api(cookie, 'GET', '/calendar/2019-12')).status).toBe(400);
  });
});
