import type { NutrientsPer100g } from '../nutrition/scale';

import type { NutrientRow } from './nutrients';
export interface FoodRow extends NutrientRow {
  id: string;
  name: string;
  aliases: string;
  source: string;
  source_ref: string;
  kind: string;

  portions: string;
  verified: number;
  favourite: number;
  recipe_servings: number | null;
  recipe_cooked_g10: number | null;
  recipe_dish_g10: number | null;
}

const SELECT = `SELECT f.*, (fav.food_id IS NOT NULL) AS favourite, rc.servings AS recipe_servings,
  rc.cooked_g10 AS recipe_cooked_g10, rc.dish_g10 AS recipe_dish_g10 FROM foods f
  LEFT JOIN favourites fav ON fav.food_id = f.id
  LEFT JOIN recipes rc ON rc.food_id = f.id`;
const LIMIT = 30;

export { rowNutrients as rowNutrients } from './nutrients';

/** LIKE pattern for user text; escapes the wildcard characters. */
const likeAny = (text: string) => '%' + text.replace(/[\\%_]/g, (ch) => '\\' + ch) + '%';

export async function getFoodRow(db: D1Database, id: string, includeArchived = false) {
  return db
    .prepare(`${SELECT} WHERE f.id = ?${includeArchived ? '' : ' AND f.archived_at IS NULL'}`)
    .bind(id)
    .first<FoodRow>();
}

/** Rows for the given ids (at most 40, the recipe ingredient limit), in no particular order. */
export async function getFoodRowsByIds(db: D1Database, ids: readonly string[]) {
  if (ids.length === 0) return [];
  const marks = ids.map(() => '?').join(', ');
  const { results } = await db
    .prepare(`${SELECT} WHERE f.id IN (${marks})`)
    .bind(...ids)
    .all<FoodRow>();
  return results;
}

/**
 * Candidate rows for a search, at most 200. With ~2000 seed foods a short word ("肉") matches more than
 * that, so the cut keeps the best candidates: exact name, exact alias, name prefix, then shorter names.
 * The final order comes from foods/rank.ts.
 */
export async function searchFoodRows(db: D1Database, text: string) {
  const pattern = likeAny(text);
  const prefix = likeAny(text).slice(1);
  const aliasWord = '% ' + likeAny(text).slice(1, -1) + ' %';
  const { results } = await db
    .prepare(
      `${SELECT} WHERE f.archived_at IS NULL AND (f.name LIKE ? ESCAPE '\\' OR f.aliases LIKE ? ESCAPE '\\')
       ORDER BY (f.name = ?) DESC, (' ' || f.aliases || ' ' LIKE ? ESCAPE '\\') DESC,
         (f.name LIKE ? ESCAPE '\\') DESC, length(f.name) LIMIT 200`,
    )
    .bind(pattern, pattern, text, aliasWord, prefix)
    .all<FoodRow>();
  return results;
}

export async function recentFoodRows(db: D1Database) {
  const { results } = await db
    .prepare(
      `${SELECT} JOIN (SELECT food_id, MAX(created_at) AS last FROM entries WHERE deleted_at IS NULL
        GROUP BY food_id) r ON r.food_id = f.id WHERE f.archived_at IS NULL ORDER BY r.last DESC LIMIT ?`,
    )
    .bind(LIMIT)
    .all<FoodRow>();
  return results;
}

export async function favouriteFoodRows(db: D1Database) {
  const { results } = await db
    .prepare(
      `${SELECT} WHERE fav.food_id IS NOT NULL AND f.archived_at IS NULL ORDER BY fav.created_at DESC LIMIT ?`,
    )
    .bind(LIMIT)
    .all<FoodRow>();
  return results;
}

export interface NewFood {
  id: string;
  name: string;
  source: string;
  kind: string;
  nutrients: NutrientsPer100g;
  portions: string;
  now: number;
  /** Id at the source (USDA fdcId, OFF barcode); empty for own foods. */
  sourceRef?: string;
}

const manualPredicate =
  "archived_at IS NULL AND source IN ('mine','estimate') AND source_ref='' AND kind IN ('dish','packaged')";
export async function manualRows(db: D1Database) {
  return (
    await db
      .prepare(
        SELECT +
          ' WHERE f.id IN (SELECT id FROM foods WHERE ' +
          manualPredicate +
          ') ORDER BY f.updated_at DESC',
      )
      .all<FoodRow>()
  ).results;
}
export async function insertFood(db: D1Database, f: NewFood, editing = false) {
  const n = f.nutrients;
  if (editing) {
    const result = await db
      .prepare(
        'UPDATE foods SET name=?,source=?,kind=?,basis_kcal10=?,basis_g10=?,energy_kcal10=?,protein_mg=?,fat_mg=?,carbs_mg=?,sodium_mg=?,portions=?,updated_at=? WHERE id=? AND ' +
          manualPredicate,
      )
      .bind(
        f.name,
        f.source,
        f.kind,
        n.energyBasis?.kcal10 ?? null,
        n.energyBasis?.grams10 ?? null,
        n.energyKcal10,
        n.proteinMg,
        n.fatMg,
        n.carbsMg,
        n.sodiumMg,
        f.portions,
        f.now,
        f.id,
      )
      .run();
    return result.meta.changes > 0;
  }
  await db
    .prepare(
      `INSERT INTO foods (id, name, source, kind, basis_kcal10,basis_g10,energy_kcal10, protein_mg, fat_mg, carbs_mg, fibre_mg,
        sugar_mg, sodium_mg, portions, verified, created_at, updated_at, source_ref)
       VALUES (?,?,?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
    )
    .bind(
      f.id,
      f.name,
      f.source,
      f.kind,
      n.energyBasis?.kcal10 ?? null,
      n.energyBasis?.grams10 ?? null,
      n.energyKcal10,
      n.proteinMg,
      n.fatMg,
      n.carbsMg,
      n.fibreMg,
      n.sugarMg,
      n.sodiumMg,
      f.portions,
      f.now,
      f.now,
      f.sourceRef ?? '',
    )
    .run();
  return true;
}

/** A food saved earlier from an online source, so picking the same hit twice reuses it. */
export async function findBySourceRef(db: D1Database, source: string, ref: string) {
  return db.prepare(`${SELECT} WHERE f.source = ? AND f.source_ref = ?`).bind(source, ref).first<FoodRow>();
}

export async function setFavouriteRow(db: D1Database, foodId: string, on: boolean, now: number) {
  const stmt = on
    ? db.prepare('INSERT OR IGNORE INTO favourites (food_id, created_at) VALUES (?, ?)').bind(foodId, now)
    : db.prepare('DELETE FROM favourites WHERE food_id = ?').bind(foodId);
  await stmt.run();
}

export async function archiveManualFood(db: D1Database, id: string, now: number) {
  const result = await db
    .prepare('UPDATE foods SET archived_at = ? WHERE id = ? AND ' + manualPredicate)
    .bind(now, id)
    .run();
  return result.meta.changes > 0;
}
