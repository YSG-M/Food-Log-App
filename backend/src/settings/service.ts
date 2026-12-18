import { getSetting, putSetting } from '../db/settings';

export const KCAL_TARGET_DEFAULT = 2000;
export const KCAL_TARGET_MIN = 800;
export const KCAL_TARGET_MAX = 6000;
const KEY = 'kcal_target';

/** Fixed daily target until batch 3 replaces it with the five computed tiers (ARCHITECTURE.md §6b). */
export async function getKcalTarget(db: D1Database): Promise<number> {
  const raw = await getSetting(db, KEY);
  const n = raw === null ? NaN : Number(raw);
  return Number.isInteger(n) ? n : KCAL_TARGET_DEFAULT;
}

export async function setKcalTarget(db: D1Database, kcal: number): Promise<number> {
  await putSetting(db, KEY, String(kcal));
  return kcal;
}
