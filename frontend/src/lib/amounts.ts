import type { Food, ParsedQuery, RecipeInfo } from './types';

export interface StartingAmount {
  /** Grams as text for the amount field; '' when the parsed unit cannot be converted. */
  amount: string;
  hint?: string;
}

const PORTION_LABEL = /^(\d+(?:\.\d+)?|半)\s*(.+)$/;

/** "1碗" -> { qty: 1, unit: '碗' }, "半碗" -> { qty: 0.5, unit: '碗' }; other labels -> null. */
function splitPortionLabel(label: string): { qty: number; unit: string } | null {
  const m = PORTION_LABEL.exec(label.replace(/\s/g, ''));
  if (!m) return null;
  return { qty: m[1] === '半' ? 0.5 : Number(m[1]), unit: m[2]! };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Amount the sheet starts with, from text like "米饭 2碗" or "话梅30克": grams and ml are used as typed;
 * a portion unit is scaled from the food's own portion with that unit (2碗 = 2 x the 1碗 grams).
 */
export function startingAmount(food: Food, parsed: ParsedQuery['amount']): StartingAmount {
  if (food.source === 'uk_menu') return { amount: parsed?.unit === '份' ? String(parsed.qty) : '1' };
  const fallback = String(food.portions[0]?.g ?? 100);
  if (!parsed) return { amount: fallback };
  if (parsed.unit === 'g' || parsed.unit === 'ml') return { amount: String(parsed.qty) };
  for (const p of food.portions) {
    const label = splitPortionLabel(p.label);
    if (label && label.unit === parsed.unit && label.qty > 0) {
      return { amount: String(round1((parsed.qty / label.qty) * p.g)) };
    }
  }
  const requested = parsed.qty + parsed.unit;
  return { amount: '', hint: '「' + requested + '」没有对应的克数，请选择份量或输入克数。' };
}

export type RecipePortion =
  | { mode: 'share'; share: number; batch: number }
  | { mode: 'servings'; servings: number }
  | { mode: 'grams'; g: number };

export const SHARE_OPTIONS = [
  { label: '全部', share: 1 },
  { label: '1/2', share: 1 / 2 },
  { label: '1/3', share: 1 / 3 },
  { label: '1/4', share: 1 / 4 },
] as const;
export const SERVING_OPTIONS = [1, 0.5, 1.5] as const;
export const BATCH_OPTIONS = [1, 1.5, 2] as const;

/** Grams of the dish for a recipe portion (spec v1-batch2 "Rules"). Batch never changes one serving. */
export function recipePortionToGrams(recipe: RecipeInfo, p: RecipePortion): number {
  if (p.mode === 'grams') return round1(p.g);
  if (p.mode === 'servings') return round1((p.servings * recipe.dishG) / recipe.servings);
  return round1(p.share * recipe.dishG * p.batch);
}

/** "这盘 = 2 人份 · 1 份 = 235 克" (kcal is added by the page from previewNutrients). */
export function servingLine(recipe: RecipeInfo, batch = 1): string {
  const people = round1(recipe.servings * batch);
  const perServing = round1(recipe.dishG / recipe.servings);
  return batch === 1
    ? `这盘 = ${people} 人份 · 1 份 = ${perServing} 克`
    : `这次做了 ×${batch} = ${people} 人份 · 1 份仍是 1 人的量（${perServing} 克）`;
}
