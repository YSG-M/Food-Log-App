import { describe, expect, it } from 'vitest';
import { recipePortionToGrams, servingLine, startingAmount } from '../../frontend/src/lib/amounts';
import { validateRecipe } from '../../frontend/src/lib/recipes';
import type { Food } from '../../frontend/src/lib/types';

const rice = {
  portions: [
    { label: '1碗', g: 150 },
    { label: '半碗', g: 75 },
  ],
} as Food;
const plate = { servings: 2, dishG: 470, cookedG: null };

describe('lib/amounts', () => {
  it('turns parsed amounts into grams', () => {
    expect(startingAmount(rice, { qty: 30, unit: 'g' })).toEqual({ amount: '30' });
    expect(startingAmount(rice, { qty: 250, unit: 'ml' })).toEqual({ amount: '250' });
    expect(startingAmount(rice, { qty: 2, unit: '碗' })).toEqual({ amount: '300' });
    expect(startingAmount(rice, { qty: 0.5, unit: '碗' })).toEqual({ amount: '75' });
    expect(startingAmount(rice, null)).toEqual({ amount: '150' });
    expect(startingAmount(rice, { qty: 1, unit: '片' }).amount).toBe('');
  });

  it('converts recipe portions to grams; batch never changes one serving (criteria 2-3)', () => {
    expect(recipePortionToGrams(plate, { mode: 'share', share: 0.5, batch: 1 })).toBe(235);
    expect(recipePortionToGrams(plate, { mode: 'servings', servings: 1 })).toBe(235);
    expect(recipePortionToGrams(plate, { mode: 'share', share: 0.5, batch: 2 })).toBe(470);
    expect(recipePortionToGrams(plate, { mode: 'share', share: 1 / 3, batch: 1 })).toBe(156.7);
    expect(recipePortionToGrams(plate, { mode: 'grams', g: 200 })).toBe(200);
  });

  it('describes a serving', () => {
    expect(servingLine(plate)).toBe('这盘 = 2 人份 · 1 份 = 235 克');
    expect(servingLine(plate, 2)).toBe('这次做了 ×2 = 4 人份 · 1 份仍是 1 人的量（235 克）');
  });

  it('validates recipes before saving', () => {
    const ok = { name: '番茄炒蛋', servings: 2, cookedG: null, ingredients: [{ foodId: 'a', g: 100 }] };
    expect(validateRecipe(ok)).toBeNull();
    expect(validateRecipe({ ...ok, ingredients: [] })).toBe('请至少添加一种食材');
    expect(validateRecipe({ ...ok, servings: 0 })).toBe('人份请输入 1–20');
    expect(validateRecipe({ ...ok, cookedG: 0 })).toBe('熟重请输入 1–20,000 克');
  });
});

describe('lib/nutrition recipeDraftTotals', () => {
  it('matches the saved recipe numbers for 番茄炒蛋 (430.9 kcal whole, 215.5 per serving)', async () => {
    const { recipeDraftTotals } = await import('../../frontend/src/lib/nutrition');
    const n = (kcal: number, p: number | null, f: number, c: number) => ({
      kcal,
      proteinG: p,
      fatG: f,
      carbsG: c,
      fibreG: 0,
      sugarG: null,
      sodiumMg: 0,
    });
    const t = recipeDraftTotals(
      [
        { per100g: n(20, 0.9, 0.2, 4.0), g: 300 },
        { per100g: n(144, 13.3, 8.8, 2.8), g: 150 },
        { per100g: n(899, 0, 99.9, 0), g: 15 },
        { per100g: n(400, null, 0, 99.9), g: 5 },
      ],
      2,
      470,
    );
    expect(t.whole.kcal).toBe(430.9);
    expect(t.perServing.kcal).toBe(215.5);
    expect(t.whole.proteinG).toBe(22.7); // 2.7 + 19.95 + 0, unknown sugar-protein skipped
    expect(t.partlyUnknown).toBe(true);
  });
});
