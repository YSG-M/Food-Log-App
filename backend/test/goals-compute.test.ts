import { describe, expect, it } from 'vitest';
import { average, bmi, dayStatus, targets } from '../src/goals/compute';
import { daysOfMonth, weekStart } from '../src/lib/dates';

describe('goals/compute (criterion 1)', () => {
  const body = { heightCm: 172, sex: 'male' as const, age: 36, activity: 'light' as const, weightKg: 70.4 };

  it('computes the agreed example', () => {
    expect(bmi(70.4, 172)).toEqual({ value: 23.8, category: '中等风险' });
    const t = targets(body);
    expect(t.bmr).toBe(1604);
    expect(t.tdee).toBe(2206);
    expect(t.tiers).toEqual({
      lose_0_5: { kcal: 1656, clamped: false },
      lose_1: { kcal: 1604, clamped: true },
      maintain: { kcal: 2206, clamped: false },
      gain: { kcal: 2706, clamped: false },
      muscle: { kcal: 2456, clamped: false },
    });
    expect(t.proteinG).toEqual({ min: 113, max: 155 });
  });

  it('uses the female formula and the 1200 floor', () => {
    const t = targets({ heightCm: 155, sex: 'female', age: 30, activity: 'sedentary', weightKg: 45 });
    expect(t.bmr).toBe(1108); // 450 + 968.75 - 150 - 161 = 1107.75
    expect(t.tiers.lose_1).toEqual({ kcal: 1200, clamped: true });
  });

  it('applies the ±10 % day status (criterion 4 boundaries)', () => {
    expect(dayStatus(null, 2000)).toBe('unlogged');
    expect(dayStatus(1798, 2000)).toBe('under'); // 89.9 %
    expect(dayStatus(1800, 2000)).toBe('on'); // 90 %
    expect(dayStatus(2200, 2000)).toBe('on'); // 110 %
    expect(dayStatus(2202, 2000)).toBe('over'); // 110.1 %
  });

  it('averages and handles weeks', () => {
    expect(average([])).toBeNull();
    expect(average([70.2, 70.6])).toBe(70.4);
    expect(weekStart('2026-12-17')).toBe('2026-12-14');
    expect(weekStart('2026-12-14')).toBe('2026-12-14');
    expect(weekStart('2026-12-20')).toBe('2026-12-14');
    expect(daysOfMonth('2026-02')).toHaveLength(28);
  });
});
