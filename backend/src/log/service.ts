import { displaySource } from '../foods/dto';
import { entrySnapshot, type EntryRow } from '../db/entries';
import * as store from '../db/entries';
import { getFoodRow, rowNutrients } from '../db/foods';
import { DomainError, newId } from '../lib/http';
import { scaleNutrients } from '../nutrition/scale';
import { sumNutrients } from '../nutrition/totals';
import { grams10ToGrams, gramsToGrams10, toApiNutrients, type ApiNutrients } from '../nutrition/units';
import { getDayNote } from '../calendar/service';
import { targetResolver, weightOn } from '../goals/service';

export const MEALS = ['breakfast', 'lunch', 'dinner', 'extra', 'snack_drink'] as const;
export type Meal = (typeof MEALS)[number];
const RESTORE_WINDOW_MS = 5 * 60 * 1000;

export interface EntryDto {
  id: string;
  date: string;
  meal: Meal;
  foodId: string;
  foodName: string;
  source: string;
  g: number;
  nutrients: ApiNutrients;
}

const eaten = (r: EntryRow) => scaleNutrients(entrySnapshot(r), r.grams10);

const toEntryDto = (r: EntryRow): EntryDto => ({
  id: r.id,
  date: r.local_date,
  meal: r.meal as Meal,
  foodId: r.food_id,
  foodName: r.food_name,
  source: r.source,
  g: grams10ToGrams(r.grams10),
  nutrients: toApiNutrients(eaten(r)),
});

export async function getDay(db: D1Database, date: string, now: number) {
  const rows = await store.listDayRows(db, date);
  const { total, partlyUnknown } = sumNutrients(rows.map(eaten));
  const meals = Object.fromEntries(
    MEALS.map((meal) => {
      const list = rows.filter((r) => r.meal === meal);
      const kcal10 = sumNutrients(list.map(eaten)).total.energyKcal10;
      return [meal, { entries: list.map(toEntryDto), kcal: kcal10 / 10 }];
    }),
  ) as Record<Meal, { entries: EntryDto[]; kcal: number }>;
  const [target, weightKg, note] = await Promise.all([
    targetResolver(db, now),
    weightOn(db, date),
    getDayNote(db, date),
  ]);
  return {
    date,
    targetKcal: target(date),
    totals: toApiNutrients(total),
    partlyUnknown,
    meals,
    weightKg,
    note,
  };
}

async function requireEntry(db: D1Database, id: string) {
  const row = await store.getEntryRow(db, id);
  if (!row) throw new DomainError('not_found', '找不到这条记录');
  return row;
}

export async function addEntry(
  db: D1Database,
  input: { date: string; meal: Meal; foodId: string; g: number },
  now: number,
) {
  const food = await getFoodRow(db, input.foodId);
  if (!food) throw new DomainError('not_found', '找不到这个食物');
  const id = newId();
  await store.insertEntry(db, {
    id,
    date: input.date,
    meal: input.meal,
    foodId: food.id,
    foodName: food.name,
    source: displaySource(food.id, food.source),
    grams10: gramsToGrams10(input.g),
    per100g: rowNutrients(food),
    now,
  });
  return toEntryDto(await requireEntry(db, id));
}

export async function updateEntry(
  db: D1Database,
  id: string,
  patch: { meal?: Meal; g?: number },
  now: number,
) {
  const row = await requireEntry(db, id);
  if (row.deleted_at !== null) throw new DomainError('not_found', '找不到这条记录');
  const grams10 = patch.g === undefined ? row.grams10 : gramsToGrams10(patch.g);
  await store.updateEntryRow(db, id, patch.meal ?? row.meal, grams10, now);
  return toEntryDto(await requireEntry(db, id));
}

export async function deleteEntry(db: D1Database, id: string, now: number) {
  const row = await requireEntry(db, id);
  if (row.deleted_at === null) await store.setDeleted(db, id, now, now);
}

export async function restoreEntry(db: D1Database, id: string, now: number) {
  const row = await requireEntry(db, id);
  if (row.deleted_at !== null) {
    if (now - row.deleted_at > RESTORE_WINDOW_MS) throw new DomainError('invalid', '已超过撤销时间');
    await store.setDeleted(db, id, null, now);
  }
  return toEntryDto(await requireEntry(db, id));
}
