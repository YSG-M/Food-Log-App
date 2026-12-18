import * as store from '../db/body';
import { addDays, todaySG, weekStart, yearOf } from '../lib/dates';
import { getKcalTarget } from '../settings/service';
import {
  average,
  bmi,
  bmr,
  targets,
  tdee,
  type Activity,
  type BodyInput,
  type Sex,
  type TargetSet,
  type Tier,
} from './compute';

export interface ProfileDto {
  heightCm: number | null;
  sex: Sex | null;
  birthYear: number | null;
  activity: Activity | null;
  tier: Tier;
}

interface WeeklyData extends TargetSet {
  weightKg: number;
}

const kg = (grams: number) => Math.round(grams / 100) / 10;

const toProfile = (r: store.ProfileRow): ProfileDto => ({
  heightCm: r.height_mm === null ? null : r.height_mm / 10,
  sex: r.sex as Sex | null,
  birthYear: r.birth_year,
  activity: r.activity as Activity | null,
  tier: r.tier as Tier,
});

/** Weight for targets on `date`: 7-day average, else the latest weight, else null (spec batch 3). */
async function weightForTargets(db: D1Database, date: string): Promise<number | null> {
  const week = await store.weightsBetween(db, addDays(date, -6), date);
  if (week.length) return average(week.map((w) => kg(w.grams)));
  const latest = await store.latestWeightOnOrBefore(db, date);
  return latest ? kg(latest.grams) : null;
}

function bodyInput(p: ProfileDto, weightKg: number, today: string): BodyInput | null {
  if (p.heightCm === null || p.sex === null || p.birthYear === null || p.activity === null) return null;
  return {
    heightCm: p.heightCm,
    sex: p.sex,
    age: yearOf(today) - p.birthYear,
    activity: p.activity,
    weightKg,
  };
}

/** Computes and stores this week's row; returns false when the profile or weight is missing. */
async function computeWeek(db: D1Database, now: number): Promise<boolean> {
  const today = todaySG(now);
  const weightKg = await weightForTargets(db, today);
  const input =
    weightKg === null ? null : bodyInput(toProfile(await store.getProfileRow(db)), weightKg, today);
  if (!input) return false;
  const data: WeeklyData = { ...targets(input), weightKg: input.weightKg };
  await store.putWeeklyRow(db, {
    week_start: weekStart(today),
    weight_grams: Math.round(input.weightKg * 1000),
    data: JSON.stringify(data),
    computed_at: now,
  });
  return true;
}

/** Weekly automatic update: the first read in a new week (Monday, Asia/Singapore) computes its row. */
async function ensureCurrentWeek(db: D1Database, now: number) {
  const rows = await store.allWeeklyRows(db);
  if (!rows.some((r) => r.week_start === weekStart(todaySG(now)))) await computeWeek(db, now);
}

/** Target kcal for any date: the selected tier of the latest weekly row on or before that week. */
export async function targetResolver(db: D1Database, now: number): Promise<(date: string) => number> {
  await ensureCurrentWeek(db, now);
  const [rows, profile, fallback] = await Promise.all([
    store.allWeeklyRows(db),
    store.getProfileRow(db),
    getKcalTarget(db),
  ]);
  const parsed = rows.map((r) => ({ week: r.week_start, data: JSON.parse(r.data) as WeeklyData }));
  return (date: string) => {
    const week = weekStart(date);
    const row = [...parsed].reverse().find((r) => r.week <= week) ?? parsed[0];
    return row ? row.data.tiers[profile.tier as Tier].kcal : fallback;
  };
}

export async function getBody(db: D1Database, now: number) {
  await ensureCurrentWeek(db, now);
  const today = todaySG(now);
  const profile = toProfile(await store.getProfileRow(db));
  const latest = await store.latestWeightOnOrBefore(db, today);
  const avg7 = await weightForTargets(db, today);
  const input = avg7 === null ? null : bodyInput(profile, avg7, today);
  const rows = await store.allWeeklyRows(db);
  const current = rows.find((r) => r.week_start === weekStart(today));
  const previous = [...rows].reverse().find((r) => r.week_start < weekStart(today));
  const prevData = previous ? (JSON.parse(previous.data) as WeeklyData) : null;
  const data = current ? (JSON.parse(current.data) as WeeklyData) : null;
  return {
    profile,
    complete: input !== null,
    latestWeightKg: latest ? kg(latest.grams) : null,
    avg7Kg: avg7,
    bmi: input ? bmi(input.weightKg, input.heightCm) : null,
    bmr: input ? bmr(input) : null,
    tdee: input ? tdee(input) : null,
    targets:
      current && data
        ? {
            weekStart: current.week_start,
            computedAt: todaySG(current.computed_at),
            weightKg: data.weightKg,
            tiers: data.tiers,
            proteinG: data.proteinG,
            previous:
              previous && prevData
                ? { weekStart: previous.week_start, kcal: prevData.tiers[profile.tier].kcal }
                : null,
          }
        : null,
  };
}

export async function saveProfile(db: D1Database, p: ProfileDto, now: number) {
  await store.putProfileRow(
    db,
    {
      height_mm: p.heightCm === null ? null : Math.round(p.heightCm * 10),
      sex: p.sex,
      birth_year: p.birthYear,
      activity: p.activity,
      tier: p.tier,
    },
    now,
  );
  await computeWeek(db, now); // profile changes take effect now, not next Monday
  return getBody(db, now);
}

export async function recalc(db: D1Database, now: number) {
  await computeWeek(db, now);
  return getBody(db, now);
}

export async function logWeight(db: D1Database, date: string, weightKg: number, now: number) {
  await store.putWeight(db, date, Math.round(weightKg * 1000), now);
  return { date, kg: Math.round(weightKg * 10) / 10 };
}

export const deleteWeight = (db: D1Database, date: string) => store.deleteWeightRow(db, date);

export async function weightOn(db: D1Database, date: string): Promise<number | null> {
  const rows = await store.weightsBetween(db, date, date);
  return rows[0] ? kg(rows[0].grams) : null;
}

export const weightKg = kg;
