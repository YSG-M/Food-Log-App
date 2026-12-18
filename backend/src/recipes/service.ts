import { getFoodRowsByIds, rowNutrients, type FoodRow } from '../db/foods';
import * as store from '../db/recipes';
import { DomainError, newId } from '../lib/http';
import { per100FromTotal, scaleNutrients } from '../nutrition/scale';
import { sumNutrients } from '../nutrition/totals';
import { grams10ToGrams, gramsToGrams10, toApiNutrients, type ApiNutrients } from '../nutrition/units';

export interface RecipeInput {
  name: string;
  servings: number;
  cookedG: number | null;
  ingredients: { foodId: string; g: number }[];
}

export interface RecipeDto {
  id: string;
  name: string;
  servings: number;
  dishG: number;
  cookedG: number | null;
  ingredients: { foodId: string; name: string; source: string; g: number; nutrients: ApiNutrients }[];
  whole: ApiNutrients;
  perServing: ApiNutrients;
  partlyUnknown: boolean;
}

/** Ingredient food rows in input order; every id must exist and must not itself be a recipe. */
async function ingredientFoods(db: D1Database, ids: string[]): Promise<FoodRow[]> {
  const rows = await getFoodRowsByIds(db, [...new Set(ids)]);
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => {
    const row = byId.get(id);
    if (!row) throw new DomainError('invalid', '有食材找不到了，请重新选择');
    if (row.id.startsWith('dtf-uk-')) throw new DomainError('invalid', '没有克重的菜单项无法作为食材');
    if (row.kind === 'recipe') throw new DomainError('invalid', '菜谱里不能再放菜谱');
    return row;
  });
}

/** Pure part: whole-plate nutrients, dish weight and per-100 g values (spec v1-batch2 "Rules"). */
function computeRecipe(foods: FoodRow[], input: RecipeInput) {
  const grams10 = input.ingredients.map((i) => gramsToGrams10(i.g));
  const eaten = foods.map((f, i) => scaleNutrients(rowNutrients(f), grams10[i]!));
  const { total, partlyUnknown } = sumNutrients(eaten);
  const cookedG10 = input.cookedG === null ? null : gramsToGrams10(input.cookedG);
  const dishG10 = cookedG10 ?? grams10.reduce((a, b) => a + b, 0);
  return {
    grams10,
    eaten,
    total,
    partlyUnknown,
    cookedG10,
    dishG10,
    per100g: per100FromTotal(total, dishG10),
  };
}

async function write(db: D1Database, id: string, input: RecipeInput, now: number, isNew: boolean) {
  const foods = await ingredientFoods(
    db,
    input.ingredients.map((i) => i.foodId),
  );
  const c = computeRecipe(foods, input);
  const servingG10 = Math.round(c.dishG10 / input.servings);
  const portions = JSON.stringify([
    { label: '1份', grams10: servingG10 },
    { label: '整盘', grams10: c.dishG10 },
  ]);
  const row: store.RecipeWrite = {
    id,
    name: input.name,
    servings: input.servings,
    cookedG10: c.cookedG10,
    dishG10: c.dishG10,
    per100g: c.per100g,
    portions,
    ingredients: input.ingredients.map((i, n) => ({ foodId: i.foodId, grams10: c.grams10[n]! })),
    now,
  };
  await (isNew ? store.insertRecipe(db, row) : store.replaceRecipe(db, row));
  return getRecipe(db, id);
}

export const createRecipe = (db: D1Database, input: RecipeInput, now: number) =>
  write(db, newId(), input, now, true);

export async function updateRecipe(db: D1Database, id: string, input: RecipeInput, now: number) {
  if (!(await store.getRecipeRow(db, id))) throw new DomainError('not_found', '找不到这个菜谱');
  return write(db, id, input, now, false);
}

export async function getRecipe(db: D1Database, id: string): Promise<RecipeDto> {
  const recipe = await store.getRecipeRow(db, id);
  if (!recipe) throw new DomainError('not_found', '找不到这个菜谱');
  const ings = await store.listIngredientRows(db, id);
  const byId = new Map(
    (await getFoodRowsByIds(db, [...new Set(ings.map((i) => i.food_id))])).map((r) => [r.id, r]),
  );
  const lines = ings.flatMap((i) => {
    const food = byId.get(i.food_id);
    return food ? [{ food, grams10: i.grams10, eaten: scaleNutrients(rowNutrients(food), i.grams10) }] : [];
  });
  const { total, partlyUnknown } = sumNutrients(lines.map((l) => l.eaten));
  const perServing = scaleNutrients(
    per100FromTotal(total, recipe.dish_g10),
    Math.round(recipe.dish_g10 / recipe.servings),
  );
  return {
    id,
    name: recipe.name,
    servings: recipe.servings,
    dishG: grams10ToGrams(recipe.dish_g10),
    cookedG: recipe.cooked_g10 === null ? null : grams10ToGrams(recipe.cooked_g10),
    ingredients: lines.map((l) => ({
      foodId: l.food.id,
      name: l.food.name,
      source: l.food.source,
      g: grams10ToGrams(l.grams10),
      nutrients: toApiNutrients(l.eaten),
    })),
    whole: toApiNutrients(total),
    perServing: toApiNutrients(perServing),
    partlyUnknown,
  };
}

export async function listRecipes(db: D1Database): Promise<RecipeDto[]> {
  const rows = await store.listRecipeRows(db);
  return Promise.all(rows.map((r) => getRecipe(db, r.food_id)));
}
