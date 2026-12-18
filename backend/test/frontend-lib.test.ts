// Pure front-end rules (frontend/src/lib), run in the same Vitest setup to avoid a second test runner.
import { describe, expect, it } from 'vitest';
import { addDays, formatDateLabel, todaySG } from '../../frontend/src/lib/dates';
import { defaultMealForTime } from '../../frontend/src/lib/meals';
import { previewNutrients } from '../../frontend/src/lib/nutrition';
import { validateGrams } from '../../frontend/src/lib/validation';

const sg = (hhmm: string) => new Date(`2026-12-17T${hhmm}:00+08:00`);

describe('front-end lib', () => {
  it('validates grams like the API (1-3000, one decimal)', () => {
    expect(validateGrams('150')).toEqual({ ok: true, g: 150 });
    expect(validateGrams('12.34')).toEqual({ ok: true, g: 12.3 });
    for (const bad of ['0', '3001', '', 'abc', '-1']) {
      expect(validateGrams(bad)).toEqual({ ok: false, message: '请输入 1–3,000 克' });
    }
  });

  it('uses the Singapore date, not the device time zone', () => {
    expect(todaySG(new Date('2026-12-16T16:30:00Z'))).toBe('2026-12-17'); // 00:30 in Singapore
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(formatDateLabel('2026-12-17')).toBe('12月17日 · 周四');
  });

  it.each([
    ['07:00', 'breakfast'],
    ['10:30', 'lunch'],
    ['14:30', 'extra'],
    ['17:00', 'dinner'],
    ['21:00', 'snack_drink'],
  ])('defaults to the right meal at %s', (t, meal) => expect(defaultMealForTime(sg(t))).toBe(meal));

  it('previews 150 g rice as 174 kcal and keeps unknown values unknown', () => {
    const p = previewNutrients(
      { kcal: 116, proteinG: 2.6, fatG: 0.3, carbsG: 25.9, fibreG: 0.3, sugarG: null, sodiumMg: 2.5 },
      150,
    );
    expect(p.kcal).toBe(174);
    expect(p.sugarG).toBeNull();
  });
});
