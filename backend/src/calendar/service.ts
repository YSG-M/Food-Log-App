import * as body from '../db/body';
import { entrySnapshot, listRangeRows, type EntryRow } from '../db/entries';
import { average, dayStatus } from '../goals/compute';
import { targetResolver, weightKg } from '../goals/service';
import { addDays, daysOfMonth, todaySG, weekStart } from '../lib/dates';
import { scaleNutrients } from '../nutrition/scale';
import { sumNutrients } from '../nutrition/totals';
import { toApiNutrients } from '../nutrition/units';

export const DAY_TAGS = ['party', 'sick', 'travel', 'workout', 'period'] as const;
export type DayTag = (typeof DAY_TAGS)[number];

const parseTags = (s: string | undefined) =>
  s ? (s.split(',').filter((t) => (DAY_TAGS as readonly string[]).includes(t)) as DayTag[]) : [];

export async function getDayNote(db: D1Database, date: string) {
  const row = await body.getNote(db, date);
  return { tags: parseTags(row?.tags), note: row?.note ?? '' };
}

export async function saveDayNote(db: D1Database, date: string, tags: DayTag[], note: string, now: number) {
  const unique = DAY_TAGS.filter((t) => tags.includes(t));
  await body.putNote(db, date, unique.join(','), note.trim(), now);
  return getDayNote(db, date);
}

/** Per-day eaten totals for a range; days without entries are absent (unlogged). */
function totalsByDay(rows: EntryRow[]) {
  const byDay = new Map<string, EntryRow[]>();
  for (const r of rows) byDay.set(r.local_date, [...(byDay.get(r.local_date) ?? []), r]);
  return new Map(
    [...byDay].map(([date, list]) => [
      date,
      toApiNutrients(sumNutrients(list.map((r) => scaleNutrients(entrySnapshot(r), r.grams10))).total),
    ]),
  );
}

interface DayFacts {
  date: string;
  kcal: number | null;
  targetKcal: number;
  status: ReturnType<typeof dayStatus>;
  weightKg: number | null;
  tags: DayTag[];
}

async function dayFacts(db: D1Database, dates: string[], now: number) {
  const from = dates[0]!;
  const to = dates[dates.length - 1]!;
  const [rows, weights, notes, target] = await Promise.all([
    listRangeRows(db, from, to),
    body.weightsBetween(db, from, to),
    body.notesBetween(db, from, to),
    targetResolver(db, now),
  ]);
  const totals = totalsByDay(rows);
  const w = new Map(weights.map((x) => [x.local_date, weightKg(x.grams)]));
  const n = new Map(notes.map((x) => [x.local_date, parseTags(x.tags)]));
  const facts: DayFacts[] = dates.map((date) => {
    const kcal = totals.get(date)?.kcal ?? null;
    const targetKcal = target(date);
    return {
      date,
      kcal,
      targetKcal,
      status: dayStatus(kcal, targetKcal),
      weightKg: w.get(date) ?? null,
      tags: n.get(date) ?? [],
    };
  });
  return { facts, totals };
}

const loggedKcal = (days: DayFacts[]) => days.flatMap((d) => (d.kcal === null ? [] : [d.kcal]));

export async function getMonth(db: D1Database, month: string, now: number) {
  const dates = daysOfMonth(month);
  const { facts } = await dayFacts(db, dates, now);
  const count = (s: string) => facts.filter((d) => d.status === s).length;
  const weekStarts = [...new Set(dates.map(weekStart))];
  // Week subtotals use the whole week (may reach into the neighbouring month) for honest averages.
  const weeks = await Promise.all(
    weekStarts.map(async (ws) => {
      const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
      const [{ facts: wk }, prevWeights] = await Promise.all([
        dayFacts(db, days, now),
        body.weightsBetween(db, addDays(ws, -7), addDays(ws, -1)),
      ]);
      const thisAvg = average(wk.flatMap((d) => (d.weightKg === null ? [] : [d.weightKg])));
      const prevAvg = average(prevWeights.map((x) => weightKg(x.grams)));
      const change = thisAvg !== null && prevAvg !== null ? Math.round((thisAvg - prevAvg) * 10) / 10 : null;
      return { weekStart: ws, avgKcal: average(loggedKcal(wk)), weightChangeKg: change };
    }),
  );
  return {
    month,
    days: facts,
    summary: {
      avgKcal: average(loggedKcal(facts)),
      on: count('on'),
      over: count('over'),
      under: count('under'),
      logged: loggedKcal(facts).length,
    },
    weeks,
  };
}

export async function getTrends(db: D1Database, span: 7 | 30 | 90, tag: DayTag | undefined, now: number) {
  const today = todaySG(now);
  const dates = Array.from({ length: span }, (_, i) => addDays(today, i - span + 1));
  const { facts, totals } = await dayFacts(db, dates, now);
  const shown = tag ? facts.filter((d) => d.tags.includes(tag)) : facts;
  const logged = shown.filter((d) => d.kcal !== null);
  const macro = (k: 'proteinG' | 'fatG' | 'carbsG') =>
    average(logged.flatMap((d) => totals.get(d.date)?.[k] ?? []));
  const allWeights = await body.weightsBetween(db, addDays(today, -span - 6), today);
  const points = allWeights.map((x) => ({ date: x.local_date, kg: weightKg(x.grams) }));
  const weights = points
    .filter((p) => p.date >= dates[0]!)
    .map((p) => ({
      ...p,
      avg7: average(points.filter((q) => q.date <= p.date && q.date > addDays(p.date, -7)).map((q) => q.kg))!,
    }));
  const latest = points[points.length - 1];
  const changeVs = async (days: number) => {
    const past = await body.latestWeightOnOrBefore(db, addDays(today, -days));
    return latest && past ? Math.round((latest.kg - weightKg(past.grams)) * 10) / 10 : null;
  };
  return {
    days: shown.map(({ date, kcal, targetKcal, status }) => ({ date, kcal, targetKcal, status })),
    avg: {
      kcal: average(loggedKcal(logged)),
      proteinG: macro('proteinG'),
      fatG: macro('fatG'),
      carbsG: macro('carbsG'),
    },
    weights,
    change: { vs7: await changeVs(7), vs30: await changeVs(30) },
  };
}
