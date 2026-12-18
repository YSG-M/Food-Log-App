import type { NutrientsPer100g } from './scale';

/** Nutrients as the API shows them (docs/api-v1.md): kcal and grams with 1 decimal, sodium mg. */
export interface ApiNutrients {
  kcal: number;
  proteinG: number | null;
  fatG: number | null;
  carbsG: number | null;
  fibreG: number | null;
  sugarG: number | null;
  sodiumMg: number | null;
}

const oneDecimal = (n: number) => Math.round(n * 10) / 10;
const mgToG = (mg: number | null) => (mg === null ? null : oneDecimal(mg / 1000));
const gToMg = (g: number | null | undefined) => (g === null || g === undefined ? null : Math.round(g * 1000));

export function toApiNutrients(n: NutrientsPer100g): ApiNutrients {
  return {
    kcal: oneDecimal(n.energyKcal10 / 10),
    proteinG: mgToG(n.proteinMg),
    fatG: mgToG(n.fatMg),
    carbsG: mgToG(n.carbsMg),
    fibreG: mgToG(n.fibreMg),
    sugarG: mgToG(n.sugarMg),
    sodiumMg: n.sodiumMg,
  };
}

export interface ApiNutrientsInput {
  kcal: number;
  proteinG?: number | null;
  fatG?: number | null;
  carbsG?: number | null;
  fibreG?: number | null;
  sugarG?: number | null;
  sodiumMg?: number | null;
}

export function fromApiNutrients(n: ApiNutrientsInput): NutrientsPer100g {
  return {
    energyKcal10: Math.round(n.kcal * 10),
    proteinMg: gToMg(n.proteinG),
    fatMg: gToMg(n.fatG),
    carbsMg: gToMg(n.carbsG),
    fibreMg: gToMg(n.fibreG),
    sugarMg: gToMg(n.sugarG),
    sodiumMg: n.sodiumMg === null || n.sodiumMg === undefined ? null : Math.round(n.sodiumMg),
  };
}

/** Amount in API grams (1 decimal) to stored grams x10. */
export const gramsToGrams10 = (g: number) => Math.round(g * 10);
export const grams10ToGrams = (g10: number) => g10 / 10;
