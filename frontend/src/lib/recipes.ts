import { request } from './api';
import type { Recipe } from './types';

export interface RecipeInput {
  name: string;
  servings: number;
  cookedG: number | null;
  ingredients: { foodId: string; g: number }[];
}

export const RECIPE_LIMITS = {
  servingsMin: 1,
  servingsMax: 20,
  ingredientsMax: 40,
  ingredientGMax: 5000,
  cookedGMax: 20000,
};

export const listRecipes = () => request<Recipe[]>('GET', '/recipes');
export const getRecipe = (id: string) => request<Recipe>('GET', '/recipes/' + encodeURIComponent(id));
export const createRecipe = (input: RecipeInput) => request<Recipe>('POST', '/recipes', input);
export const updateRecipe = (id: string, input: RecipeInput) =>
  request<Recipe>('PUT', '/recipes/' + encodeURIComponent(id), input);

/** Client-side check before saving; the server validates again. */
export function validateRecipe(input: RecipeInput): string | null {
  const L = RECIPE_LIMITS;
  if (!input.name.trim() || input.name.trim().length > 60) return '请输入菜名（最多 60 字）';
  if (input.ingredients.length === 0) return '请至少添加一种食材';
  if (input.ingredients.length > L.ingredientsMax) return `最多 ${L.ingredientsMax} 种食材`;
  if (input.ingredients.some((i) => !(i.g >= 0.1 && i.g <= L.ingredientGMax)))
    return '食材用量请输入 0.1–5,000 克';
  if (!Number.isInteger(input.servings) || input.servings < L.servingsMin || input.servings > L.servingsMax) {
    return '人份请输入 1–20';
  }
  if (input.cookedG !== null && !(input.cookedG >= 1 && input.cookedG <= L.cookedGMax))
    return '熟重请输入 1–20,000 克';
  return null;
}
