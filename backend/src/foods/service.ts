import * as store from '../db/foods';
import { DomainError, newId } from '../lib/http';
import { fromApiNutrients, gramsToGrams10, type ApiNutrientsInput } from '../nutrition/units';
import { parseQuery, type ParsedQuery } from '../parse/query';
import { toFoodDto, type FoodDto } from './dto';
import { rankScore } from './rank';

export type SearchFilter = 'recent' | 'favourite' | 'all';
const MAX_RESULTS = 30;

export async function searchFoods(db: D1Database, q: string, filter: SearchFilter) {
  const query: ParsedQuery = parseQuery(q);
  const text = query.name;
  let rows: store.FoodRow[];
  if (filter === 'favourite') rows = await store.favouriteFoodRows(db);
  else if (filter === 'recent' || !text) rows = await store.recentFoodRows(db);
  else rows = await store.searchFoodRows(db, text);
  if (text && filter !== 'all') rows = rows.filter((r) => r.name.includes(text) || r.aliases.includes(text));
  if (filter === 'all' && text) {
    rows = [...rows].sort(
      (a, b) => rankScore(b.name, b.aliases, b.source, text) - rankScore(a.name, a.aliases, a.source, text),
    );
  }
  return { query, items: rows.slice(0, text === '鼎泰丰' ? 200 : MAX_RESULTS).map(toFoodDto) };
}

export async function getFood(db: D1Database, id: string, includeArchived = false): Promise<FoodDto> {
  const row = await store.getFoodRow(db, id, includeArchived);
  if (!row) throw new DomainError('not_found', '找不到这个食物');
  return toFoodDto(row);
}

export type ManualFood =
  | { mode: 'label'; g?: number; name: string; per100g: ApiNutrientsInput }
  | { mode: 'estimate'; name: string; totalKcal: number; g: number };

/**
 * A food typed from a nutrition label (source "mine"), or a rough total for an amount (source
 * "estimate", stored per 100 g so it can be logged like any food, with that amount as its portion).
 */
export async function manualFoods(db: D1Database) {
  return (await store.manualRows(db)).map(toFoodDto);
}
export async function createManualFood(
  db: D1Database,
  input: ManualFood,
  now: number,
  existingId?: string,
): Promise<FoodDto> {
  const id = existingId ?? newId();
  const grams10 = gramsToGrams10(input.g ?? 100);
  const estimate = input.mode === 'estimate';
  const nutrients = estimate
    ? {
        ...fromApiNutrients({ kcal: (input.totalKcal * 1000) / grams10 }),
        energyBasis: { kcal10: Math.round(input.totalKcal * 10), grams10 },
      }
    : fromApiNutrients(input.per100g);
  const saved = await store.insertFood(
    db,
    {
      id,
      name: input.name,
      source: estimate ? 'estimate' : 'mine',
      kind: estimate ? 'dish' : 'packaged',
      nutrients,
      portions: input.g ? JSON.stringify([{ label: '1份', grams10 }]) : '[]',
      now,
    },
    existingId !== undefined,
  );
  if (!saved) throw new DomainError('not_found', '只能编辑自己手动输入的食物');
  return getFood(db, id);
}

export async function setFavourite(db: D1Database, id: string, on: boolean, now: number) {
  await getFood(db, id);
  await store.setFavouriteRow(db, id, on, now);
}

export async function deleteManualFood(db: D1Database, id: string, now: number) {
  if (!(await store.archiveManualFood(db, id, now))) {
    throw new DomainError('not_found', '只能删除自己手动输入的食物');
  }
}
