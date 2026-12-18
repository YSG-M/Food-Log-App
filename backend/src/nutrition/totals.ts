import type { NutrientsPer100g } from './scale';

const FIELDS = ['proteinMg', 'fatMg', 'carbsMg', 'fibreMg', 'sugarMg', 'sodiumMg'] as const;
const MACROS = new Set<string>(['proteinMg', 'fatMg', 'carbsMg']);

export const ZERO_NUTRIENTS: NutrientsPer100g = {
  energyKcal10: 0,
  proteinMg: 0,
  fatMg: 0,
  carbsMg: 0,
  fibreMg: 0,
  sugarMg: 0,
  sodiumMg: 0,
};

/**
 * Sum of eaten amounts. Unknown values are skipped (never counted as 0); `partlyUnknown` is true when
 * any entry lacks protein, fat or carbs, so the UI can say "部分未知".
 */
export function sumNutrients(items: readonly NutrientsPer100g[]): {
  total: NutrientsPer100g;
  partlyUnknown: boolean;
} {
  const total: NutrientsPer100g = { ...ZERO_NUTRIENTS };
  let partlyUnknown = false;
  for (const item of items) {
    total.energyKcal10 += item.energyKcal10;
    for (const f of FIELDS) {
      const v = item[f];
      if (v === null) partlyUnknown ||= MACROS.has(f);
      else total[f] = (total[f] ?? 0) + v;
    }
  }
  return { total, partlyUnknown };
}
