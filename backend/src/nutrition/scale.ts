/**
 * Nutrient values per 100 g as stored for a food. `null` means unknown, never 0 (ARCHITECTURE.md §7).
 * Energy is kcal x10, the other nutrients are milligrams, all integers.
 */
export interface NutrientsPer100g {
  energyKcal10: number;
  energyBasis?: { kcal10: number; grams10: number };
  proteinMg: number | null;
  fatMg: number | null;
  carbsMg: number | null;
  fibreMg: number | null;
  sugarMg: number | null;
  sodiumMg: number | null;
}

/** Amount eaten in grams x10 (integer), e.g. 1505 = 150.5 g. */
export type Grams10 = number;

const scaleOne = (per100g: number | null, grams10: Grams10): number | null =>
  per100g === null ? null : Math.round((per100g * grams10) / 1000);

/** Nutrients for an eaten amount, rounded to the stored integer units; unknown stays unknown. */
export function scaleNutrients(per100g: NutrientsPer100g, grams10: Grams10): NutrientsPer100g {
  if (!Number.isInteger(grams10) || grams10 < 0) {
    throw new RangeError(`grams10 must be a non-negative integer, got ${grams10}`);
  }
  return {
    energyKcal10: per100g.energyBasis
      ? Math.round((per100g.energyBasis.kcal10 * grams10) / per100g.energyBasis.grams10)
      : (scaleOne(per100g.energyKcal10, grams10) ?? 0),
    proteinMg: scaleOne(per100g.proteinMg, grams10),
    fatMg: scaleOne(per100g.fatMg, grams10),
    carbsMg: scaleOne(per100g.carbsMg, grams10),
    fibreMg: scaleOne(per100g.fibreMg, grams10),
    sugarMg: scaleOne(per100g.sugarMg, grams10),
    sodiumMg: scaleOne(per100g.sodiumMg, grams10),
  };
}

/** Per-100 g values of a mixture from its total nutrients and total weight (grams x10). */
export function per100FromTotal(total: NutrientsPer100g, grams10: Grams10): NutrientsPer100g {
  if (!Number.isInteger(grams10) || grams10 <= 0) {
    throw new RangeError(`grams10 must be a positive integer, got ${grams10}`);
  }
  const per = (v: number | null) => (v === null ? null : Math.round((v * 1000) / grams10));
  return {
    energyKcal10: per(total.energyKcal10) ?? 0,
    proteinMg: per(total.proteinMg),
    fatMg: per(total.fatMg),
    carbsMg: per(total.carbsMg),
    fibreMg: per(total.fibreMg),
    sugarMg: per(total.sugarMg),
    sodiumMg: per(total.sodiumMg),
  };
}
