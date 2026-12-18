import type { NutrientsPer100g } from '../nutrition/scale';
export interface NutrientRow {
  energy_kcal10: number;
  basis_kcal10?: number | null;
  basis_g10?: number | null;
  protein_mg: number | null;
  fat_mg: number | null;
  carbs_mg: number | null;
  fibre_mg: number | null;
  sugar_mg: number | null;
  sodium_mg: number | null;
}
export const rowNutrients = (r: NutrientRow): NutrientsPer100g => ({
  energyKcal10: r.energy_kcal10,
  ...(r.basis_g10 && r.basis_kcal10 != null
    ? { energyBasis: { kcal10: r.basis_kcal10, grams10: r.basis_g10 } }
    : {}),
  proteinMg: r.protein_mg,
  fatMg: r.fat_mg,
  carbsMg: r.carbs_mg,
  fibreMg: r.fibre_mg,
  sugarMg: r.sugar_mg,
  sodiumMg: r.sodium_mg,
});
