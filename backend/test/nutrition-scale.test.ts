import { describe, expect, it } from 'vitest';
import { scaleNutrients, type NutrientsPer100g } from '../src/nutrition/scale';

// 米饭 per 100 g (illustrative): 116 kcal, 2.6 g protein, 0.3 g fat, 25.9 g carbs; sugar unknown.
const rice: NutrientsPer100g = {
  energyKcal10: 1160,
  proteinMg: 2600,
  fatMg: 300,
  carbsMg: 25900,
  fibreMg: 300,
  sugarMg: null,
  sodiumMg: 2500,
};

describe('scaleNutrients', () => {
  it('scales per-100 g values to 150 g', () => {
    const out = scaleNutrients(rice, 1500);
    expect(out.energyKcal10).toBe(1740);
    expect(out.proteinMg).toBe(3900);
    expect(out.carbsMg).toBe(38850);
  });

  it('keeps unknown nutrients unknown instead of 0', () => {
    expect(scaleNutrients(rice, 1500).sugarMg).toBeNull();
  });

  it('returns zeros for 0 g', () => {
    expect(scaleNutrients(rice, 0).energyKcal10).toBe(0);
  });

  it('rejects negative or fractional amounts', () => {
    expect(() => scaleNutrients(rice, -1)).toThrow(RangeError);
    expect(() => scaleNutrients(rice, 1.5)).toThrow(RangeError);
  });
});
