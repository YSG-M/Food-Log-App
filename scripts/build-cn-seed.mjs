// One-off generator for the China food seed.
//   scripts/data/cn-seed.tsv  -> backend/migrations/0002_seed_cn.sql      (starter list, already applied)
//   scripts/data/cn/*.tsv     -> backend/migrations/0005_seed_cn_full.sql (full list, batch 4)
// Usage: node scripts/build-cn-seed.mjs            check every row, then write both migrations
//        node scripts/build-cn-seed.mjs --check    check only (prints problems, exit 1 if any)
// Rows are imported with verified = 0 until checked against the China Food Composition Table.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const STARTER = { src: 'scripts/data/cn-seed.tsv', out: 'backend/migrations/0002_seed_cn.sql' };
const FULL_DIR = 'scripts/data/cn';
const FULL_OUT = 'backend/migrations/0005_seed_cn_full.sql';
const NOW = Date.UTC(2026, 11, 17);
const KINDS = new Set(['ingredient', 'dish', 'recipe', 'packaged']);

const sqlText = (s) => `'${String(s).replace(/'/g, "''")}'`;
const unknown = (v) => v === '-' || v === '' || v === undefined;
const num = (v, factor) => (unknown(v) ? 'NULL' : String(Math.round(Number(v) * factor)));
const idFor = (name) => 'cn-' + createHash('sha256').update(name).digest('hex').slice(0, 12);

function readRows(file) {
  return readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .map((text, i) => ({ text, where: `${file}:${i + 1}` }))
    .filter((r) => r.text.trim() && !r.text.startsWith('#'))
    .map((r) => ({ ...r, cols: r.text.split('\t') }));
}

function portions(spec) {
  if (!spec) return '[]';
  return JSON.stringify(
    spec.split(',').map((p) => {
      const [label, grams] = p.split(':');
      return { label, grams10: Math.round(Number(grams) * 10) };
    }),
  );
}

/** Problems with one row, as text; empty when the row is fine. */
function rowProblems(cols) {
  const [name, , kind, kcal, protein, fat, carbs, fibre, sodium, portionSpec] = cols;
  const out = [];
  if (cols.length < 9 || cols.length > 10) out.push(`expected 9 or 10 columns, got ${cols.length}`);
  if (!name || name.length > 40) out.push('name missing or over 40 characters');
  if (!KINDS.has(kind)) out.push(`bad kind "${kind}"`);
  const k = Number(kcal);
  if (!Number.isFinite(k) || k < 0 || k > 900) out.push(`bad kcal "${kcal}"`);
  const macro = [protein, fat, carbs, fibre].map((v) => (unknown(v) ? null : Number(v)));
  if (macro.some((v) => v !== null && (!Number.isFinite(v) || v < 0 || v > 100)))
    out.push('macro out of 0-100');
  const [p, f, c, fib] = macro;
  if ((p ?? 0) + (f ?? 0) + (c ?? 0) > 100.5) out.push('protein + fat + carbs over 100 g');
  if (fib !== null && c !== null && fib > c + 0.05)
    out.push('fibre larger than carbs (carbs must include fibre)');
  if (!unknown(sodium) && !(Number(sodium) >= 0 && Number(sodium) <= 40000))
    out.push(`bad sodium "${sodium}"`);
  if (portionSpec && !/^[^:,]+:\d+(\.\d+)?(,[^:,]+:\d+(\.\d+)?)*$/.test(portionSpec))
    out.push('bad portions');
  if (p !== null && f !== null && c !== null && Number.isFinite(k) && !/酒/.test(name)) {
    const est = 4 * p + 9 * f + 4 * (c - (fib ?? 0)) + 2 * (fib ?? 0);
    if (Math.abs(k - est) > Math.max(15, 0.15 * k)) out.push(`kcal ${k} far from macros (${est.toFixed(0)})`);
  }
  return out;
}

function toInsert(cols) {
  const [name, aliases, kind, kcal, protein, fat, carbs, fibre, sodium, portionSpec] = cols;
  const values = [
    sqlText(idFor(name)),
    sqlText(name),
    sqlText(aliases ?? ''),
    "'cn'",
    sqlText('中国食物成分表（第6版，待核对）'),
    sqlText(kind),
    num(kcal, 10),
    num(protein, 1000),
    num(fat, 1000),
    num(carbs, 1000),
    num(fibre, 1000),
    'NULL',
    num(sodium, 1),
    sqlText(portions(portionSpec)),
    '0',
    String(NOW),
    String(NOW),
  ];
  return `INSERT INTO foods (id, name, aliases, source, source_ref, kind, energy_kcal10, protein_mg, fat_mg, carbs_mg,
  fibre_mg, sugar_mg, sodium_mg, portions, verified, created_at, updated_at) VALUES (${values.join(', ')});`;
}

const starter = readRows(STARTER.src);
const fullFiles = readdirSync(FULL_DIR)
  .filter((f) => f.endsWith('.tsv'))
  .sort();
const full = fullFiles.flatMap((f) => readRows(`${FULL_DIR}/${f}`));

const problems = [];
const seen = new Map();
// Starter rows are already in production, so only their names are checked (for duplicates).
for (const row of full) for (const p of rowProblems(row.cols)) problems.push(`${row.where}: ${p}`);
for (const row of [...starter, ...full]) {
  const name = row.cols[0];
  if (seen.has(name)) problems.push(`${row.where}: duplicate name "${name}" (first at ${seen.get(name)})`);
  else seen.set(name, row.where);
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`${problems.length} problem(s) in ${starter.length + full.length} rows`);
  process.exit(1);
}
console.log(`OK: ${starter.length} starter + ${full.length} full rows from ${fullFiles.length} files`);
if (process.argv.includes('--check')) process.exit(0);

const header = (src) => `-- Generated by scripts/build-cn-seed.mjs from ${src}. Do not edit by hand.\n`;
const sql = (rows) => rows.map((r) => toInsert(r.cols)).join('\n') + '\n';
writeFileSync(STARTER.out, header(STARTER.src) + sql(starter));
writeFileSync(FULL_OUT, header(`${FULL_DIR}/*.tsv`) + sql(full));
console.log(`Wrote ${STARTER.out} and ${FULL_OUT}`);
