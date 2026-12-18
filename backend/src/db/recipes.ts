import type { NutrientsPer100g } from '../nutrition/scale';

export interface RecipeRow {
  food_id: string;
  name: string;
  servings: number;
  cooked_g10: number | null;
  dish_g10: number;
  created_at: number;
}

export interface IngredientRow {
  position: number;
  food_id: string;
  grams10: number;
}

export interface RecipeWrite {
  id: string;
  name: string;
  servings: number;
  cookedG10: number | null;
  dishG10: number;
  per100g: NutrientsPer100g;
  portions: string;
  ingredients: { foodId: string; grams10: number }[];
  now: number;
}

export async function listRecipeRows(db: D1Database) {
  const { results } = await db
    .prepare(
      `SELECT r.*, f.name, f.created_at FROM recipes r JOIN foods f ON f.id = r.food_id ORDER BY f.created_at DESC`,
    )
    .all<RecipeRow>();
  return results;
}

export async function getRecipeRow(db: D1Database, id: string) {
  return db
    .prepare(
      'SELECT r.*, f.name, f.created_at FROM recipes r JOIN foods f ON f.id = r.food_id WHERE r.food_id = ?',
    )
    .bind(id)
    .first<RecipeRow>();
}

export async function listIngredientRows(db: D1Database, recipeId: string) {
  const { results } = await db
    .prepare(
      'SELECT position, food_id, grams10 FROM recipe_ingredients WHERE recipe_id = ? ORDER BY position',
    )
    .bind(recipeId)
    .all<IngredientRow>();
  return results;
}

const ingredientInserts = (db: D1Database, w: RecipeWrite) =>
  w.ingredients.map((ing, i) =>
    db
      .prepare('INSERT INTO recipe_ingredients (recipe_id, position, food_id, grams10) VALUES (?, ?, ?, ?)')
      .bind(w.id, i, ing.foodId, ing.grams10),
  );

const nutrientBinds = (n: NutrientsPer100g) =>
  [n.energyKcal10, n.proteinMg, n.fatMg, n.carbsMg, n.fibreMg, n.sugarMg, n.sodiumMg] as const;

/** Food row + recipe row + ingredients in one atomic batch. */
export async function insertRecipe(db: D1Database, w: RecipeWrite) {
  await db.batch([
    db
      .prepare(
        `INSERT INTO foods (id, name, source, kind, energy_kcal10, protein_mg, fat_mg, carbs_mg, fibre_mg,
          sugar_mg, sodium_mg, portions, verified, created_at, updated_at)
         VALUES (?, ?, 'mine', 'recipe', ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      )
      .bind(w.id, w.name, ...nutrientBinds(w.per100g), w.portions, w.now, w.now),
    db
      .prepare('INSERT INTO recipes (food_id, servings, cooked_g10, dish_g10) VALUES (?, ?, ?, ?)')
      .bind(w.id, w.servings, w.cookedG10, w.dishG10),
    ...ingredientInserts(db, w),
  ]);
}

/** Replaces the recipe's values and ingredients atomically. Existing log entries keep their snapshot. */
export async function replaceRecipe(db: D1Database, w: RecipeWrite) {
  await db.batch([
    db
      .prepare(
        `UPDATE foods SET name = ?, energy_kcal10 = ?, protein_mg = ?, fat_mg = ?, carbs_mg = ?, fibre_mg = ?,
          sugar_mg = ?, sodium_mg = ?, portions = ?, updated_at = ? WHERE id = ? AND kind = 'recipe'`,
      )
      .bind(w.name, ...nutrientBinds(w.per100g), w.portions, w.now, w.id),
    db
      .prepare('UPDATE recipes SET servings = ?, cooked_g10 = ?, dish_g10 = ? WHERE food_id = ?')
      .bind(w.servings, w.cookedG10, w.dishG10, w.id),
    db.prepare('DELETE FROM recipe_ingredients WHERE recipe_id = ?').bind(w.id),
    ...ingredientInserts(db, w),
  ]);
}
