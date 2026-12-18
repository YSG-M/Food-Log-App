// Profile, weights, weekly targets and day notes. Parameterised queries only.

export interface ProfileRow {
  height_mm: number | null;
  sex: string | null;
  birth_year: number | null;
  activity: string | null;
  tier: string;
}

export async function getProfileRow(db: D1Database): Promise<ProfileRow> {
  const row = await db
    .prepare('SELECT height_mm, sex, birth_year, activity, tier FROM profile WHERE id = 1')
    .first<ProfileRow>();
  return row ?? { height_mm: null, sex: null, birth_year: null, activity: null, tier: 'maintain' };
}

export async function putProfileRow(db: D1Database, p: ProfileRow, now: number) {
  await db
    .prepare(
      `INSERT INTO profile (id, height_mm, sex, birth_year, activity, tier, updated_at) VALUES (1, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET height_mm = excluded.height_mm, sex = excluded.sex,
         birth_year = excluded.birth_year, activity = excluded.activity, tier = excluded.tier,
         updated_at = excluded.updated_at`,
    )
    .bind(p.height_mm, p.sex, p.birth_year, p.activity, p.tier, now)
    .run();
}

export interface WeightRow {
  local_date: string;
  grams: number;
}

export async function putWeight(db: D1Database, date: string, grams: number, now: number) {
  await db
    .prepare(
      `INSERT INTO weights (local_date, grams, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(local_date) DO UPDATE SET grams = excluded.grams, updated_at = excluded.updated_at`,
    )
    .bind(date, grams, now)
    .run();
}

export async function deleteWeightRow(db: D1Database, date: string) {
  await db.prepare('DELETE FROM weights WHERE local_date = ?').bind(date).run();
}

export async function weightsBetween(db: D1Database, from: string, to: string) {
  const { results } = await db
    .prepare('SELECT local_date, grams FROM weights WHERE local_date BETWEEN ? AND ? ORDER BY local_date')
    .bind(from, to)
    .all<WeightRow>();
  return results;
}

export async function latestWeightOnOrBefore(db: D1Database, date: string) {
  return db
    .prepare('SELECT local_date, grams FROM weights WHERE local_date <= ? ORDER BY local_date DESC LIMIT 1')
    .bind(date)
    .first<WeightRow>();
}

export interface WeeklyRow {
  week_start: string;
  weight_grams: number;
  data: string;
  computed_at: number;
}

export async function allWeeklyRows(db: D1Database) {
  const { results } = await db
    .prepare('SELECT week_start, weight_grams, data, computed_at FROM weekly_targets ORDER BY week_start')
    .all<WeeklyRow>();
  return results;
}

export async function putWeeklyRow(db: D1Database, r: WeeklyRow) {
  await db
    .prepare(
      `INSERT INTO weekly_targets (week_start, weight_grams, data, computed_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(week_start) DO UPDATE SET weight_grams = excluded.weight_grams, data = excluded.data,
         computed_at = excluded.computed_at`,
    )
    .bind(r.week_start, r.weight_grams, r.data, r.computed_at)
    .run();
}

export interface NoteRow {
  local_date: string;
  tags: string;
  note: string;
}

export async function getNote(db: D1Database, date: string) {
  return db
    .prepare('SELECT local_date, tags, note FROM day_notes WHERE local_date = ?')
    .bind(date)
    .first<NoteRow>();
}

export async function notesBetween(db: D1Database, from: string, to: string) {
  const { results } = await db
    .prepare('SELECT local_date, tags, note FROM day_notes WHERE local_date BETWEEN ? AND ?')
    .bind(from, to)
    .all<NoteRow>();
  return results;
}

export async function putNote(db: D1Database, date: string, tags: string, note: string, now: number) {
  await db
    .prepare(
      `INSERT INTO day_notes (local_date, tags, note, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(local_date) DO UPDATE SET tags = excluded.tags, note = excluded.note, updated_at = excluded.updated_at`,
    )
    .bind(date, tags, note, now)
    .run();
}
