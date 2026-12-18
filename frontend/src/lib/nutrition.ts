import type { Nutrients } from './types';

const scale = (v: number | null, g: number, digits: number) =>
  v === null ? null : Number(((v * g) / 100).toFixed(digits));

function energy10(n: Nutrients, g10: number) {
  const basis = n.energyBasis;
  return basis
    ? Math.round((basis.kcal10 * g10) / basis.grams10)
    : Math.round((Math.round(n.kcal * 10) * g10) / 1000);
}
/** Live preview for the amount sheet; the server stores the authoritative values. */
export function previewNutrients(per100g: Nutrients, g: number): Nutrients {
  return {
    kcal: energy10(per100g, Math.round(g * 10)) / 10,
    proteinG: scale(per100g.proteinG, g, 1),
    fatG: scale(per100g.fatG, g, 1),
    carbsG: scale(per100g.carbsG, g, 1),
    fibreG: scale(per100g.fibreG, g, 1),
    sugarG: scale(per100g.sugarG, g, 1),
    sodiumMg: scale(per100g.sodiumMg, g, 0),
  };
}

const KEYS = ['proteinG', 'fatG', 'carbsG', 'fibreG', 'sugarG', 'sodiumMg'] as const;
const MACROS = new Set<string>(['proteinG', 'fatG', 'carbsG']);
// Stored units on the server: kcal x10 and milligrams. Mirroring them keeps previews equal to saved values.
const toStored = (key: (typeof KEYS)[number], v: number) => Math.round(key === 'sodiumMg' ? v : v * 1000);
const fromStored = (key: (typeof KEYS)[number], v: number) =>
  key === 'sodiumMg' ? v : Math.round(v / 100) / 10;

/**
 * Recipe draft totals with the server's rule (backend nutrition/totals.ts + scale.ts): unknown values are
 * skipped, `partlyUnknown` is true when an ingredient lacks protein, fat or carbs, and one serving is
 * derived through per-100 g of the dish with the same integer rounding.
 */
export function recipeDraftTotals(
  rows: readonly { per100g: Nutrients; g: number }[],
  servings: number,
  dishG: number,
): { whole: Nutrients; perServing: Nutrients; partlyUnknown: boolean } {
  let kcal10 = 0;
  const sums: Record<(typeof KEYS)[number], number> = {
    proteinG: 0,
    fatG: 0,
    carbsG: 0,
    fibreG: 0,
    sugarG: 0,
    sodiumMg: 0,
  };
  let partlyUnknown = false;
  for (const { per100g, g } of rows) {
    const g10 = Math.round(g * 10);
    kcal10 += energy10(per100g, g10);
    for (const k of KEYS) {
      const v = per100g[k];
      if (v === null) partlyUnknown ||= MACROS.has(k);
      else sums[k] += Math.round((toStored(k, v) * g10) / 1000);
    }
  }
  const dish10 = Math.round(dishG * 10);
  const serving10 = Math.round(dish10 / servings);
  const perServingOf = (stored: number) =>
    Math.round((Math.round((stored * 1000) / dish10) * serving10) / 1000);
  const build = (pick: (stored: number) => number, k10: number): Nutrients => ({
    kcal: k10 / 10,
    ...(Object.fromEntries(KEYS.map((k) => [k, fromStored(k, pick(sums[k]))])) as typeof sums),
  });
  return {
    whole: build((v) => v, kcal10),
    perServing: dish10 > 0 ? build(perServingOf, perServingOf(kcal10)) : build(() => 0, 0),
    partlyUnknown,
  };
}
