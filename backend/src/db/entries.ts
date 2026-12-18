import type { NutrientsPer100g } from '../nutrition/scale';

import type { NutrientRow } from './nutrients';
export interface EntryRow extends NutrientRow {
  id: string;
  local_date: string;
  meal: string;
  food_id: string;
  food_name: string;
  source: string;
  grams10: number;

  deleted_at: number | null;
}

/** Per-100 g snapshot stored on the entry (taken from the food when the entry was made). */
export { rowNutrients as entrySnapshot } from './nutrients';

export async function listDayRows(db: D1Database, date: string) {
  const { results } = await db
    .prepare('SELECT * FROM entries WHERE local_date = ? AND deleted_at IS NULL ORDER BY created_at')
    .bind(date)
    .all<EntryRow>();
  return results;
}

export async function getEntryRow(db: D1Database, id: string) {
  return db.prepare('SELECT * FROM entries WHERE id = ?').bind(id).first<EntryRow>();
}

export interface NewEntryRow {
  id: string;
  date: string;
  meal: string;
  foodId: string;
  foodName: string;
  source: string;
  grams10: number;
  per100g: NutrientsPer100g;
  now: number;
}

export async function insertEntry(db: D1Database, e: NewEntryRow) {
  const n = e.per100g;
  await db
    .prepare(
      `INSERT INTO entries (id, local_date, meal, food_id, food_name, source, grams10, basis_kcal10,basis_g10,energy_kcal10,
        protein_mg, fat_mg, carbs_mg, fibre_mg, sugar_mg, sodium_mg, created_at, updated_at)
       VALUES (?,?,?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      e.id,
      e.date,
      e.meal,
      e.foodId,
      e.foodName,
      e.source,
      e.grams10,
      n.energyBasis?.kcal10 ?? null,
      n.energyBasis?.grams10 ?? null,
      n.energyKcal10,
      n.proteinMg,
      n.fatMg,
      n.carbsMg,
      n.fibreMg,
      n.sugarMg,
      n.sodiumMg,
      e.now,
      e.now,
    )
    .run();
}

export async function updateEntryRow(db: D1Database, id: string, meal: string, grams10: number, now: number) {
  await db
    .prepare('UPDATE entries SET meal = ?, grams10 = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL')
    .bind(meal, grams10, now, id)
    .run();
}

export async function setDeleted(db: D1Database, id: string, deletedAt: number | null, now: number) {
  await db
    .prepare('UPDATE entries SET deleted_at = ?, updated_at = ? WHERE id = ?')
    .bind(deletedAt, now, id)
    .run();
}

/** All live entries in a date range (calendar / trends). */
export async function listRangeRows(db: D1Database, from: string, to: string) {
  const { results } = await db
    .prepare(
      'SELECT * FROM entries WHERE local_date BETWEEN ? AND ? AND deleted_at IS NULL ORDER BY local_date',
    )
    .bind(from, to)
    .all<EntryRow>();
  return results;
}
