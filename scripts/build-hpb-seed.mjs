// One-off generator: scripts/data/hpb/hpb-foods.json (from import-hpb.mjs) + scripts/data/hpb/zh-*.tsv
// (Chinese names) -> backend/migrations/0009_seed_hpb.sql.
// Usage: node scripts/build-hpb-seed.mjs [--check]
// The display name is Chinese when a zh-*.tsv file has one; the English HPB name always stays searchable.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const SRC = 'scripts/data/hpb/hpb-foods.json';
const ZH_DIR = 'scripts/data/hpb';
const OUT = 'backend/migrations/0009_seed_hpb.sql';
const NOW = Date.UTC(2026, 11, 18);

const sqlText = (s) => `'${String(s).replace(/'/g, "''")}'`;
const num = (v, factor) => (v === null || v === undefined ? 'NULL' : String(Math.round(v * factor)));

/** crId -> { zh, aliases } from zh-*.tsv: crId, Chinese name, extra aliases (space separated). */
function readZh() {
  const map = new Map();
  const names = new Map();
  for (const file of readdirSync(ZH_DIR)
    .filter((f) => /^zh-\d+\.tsv$/.test(f))
    .sort()) {
    const path = `${ZH_DIR}/${file}`;
    for (const [i, line] of readFileSync(path, 'utf8').split(/\r?\n/).entries()) {
      if (!line.trim() || line.startsWith('#')) continue;
      const [crId, zh, aliases = ''] = line.split('\t');
      const at = `${path}:${i + 1}`;
      if (!crId || !zh || zh.trim().length > 40) throw new Error(`${at}: bad line`);
      if (map.has(crId)) throw new Error(`${at}: duplicate ${crId}`);
      if (names.has(zh.trim())) throw new Error(`${at}: name ${zh} also used at ${names.get(zh.trim())}`);
      names.set(zh.trim(), at);
      map.set(crId, { zh: zh.trim(), aliases: aliases.trim() });
    }
  }
  return map;
}

const ALCOHOL =
  /alcohol|beer|wine|liquor|stout|whisk|brandy|vodka|\bgin\b|\brum\b|sake|soju|toddy|shandy|cider|champagne|cocktail|liqueur|extract/i;
const estimate = (p, f, carbs, fibre) => 4 * p + 9 * f + 4 * (carbs - fibre) + 2 * fibre;
const close = (a, b) => Math.abs(a - b) <= Math.max(15, 0.15 * b);

/**
 * HPB rows are not uniform (docs/data-sources.md §1): carbohydrate includes fibre in some rows (mostly
 * "Borrowed" data) and excludes it in others, and a few rows carry kJ in the kcal field. HPB's published
 * kcal is the reference: pick the carbohydrate reading whose Atwater estimate is nearer to it, then read
 * kcal as kJ only when that alone makes it agree. Returns null for a row whose numbers contradict each
 * other beyond these two explanations, so no wrong value reaches the diary.
 */
function reconcile(food) {
  const { kcal, proteinG: p, fatG: f, carbsPublishedG: c, fibreG } = food;
  if (p === null || f === null || c === null) return { kcal, carbsG: c, note: 'macros incomplete' };
  const fibre = fibreG ?? 0;
  const excl = estimate(p, f, c + fibre, fibre);
  const incl = estimate(p, f, Math.max(c, fibre), fibre);
  const [carbsG, est] =
    Math.abs(excl - kcal) <= Math.abs(incl - kcal) ? [c + fibre, excl] : [Math.max(c, fibre), incl];
  const rounded = Math.round(carbsG * 100) / 100;
  if (close(est, kcal) || ALCOHOL.test(food.name)) return { kcal, carbsG: rounded, note: null };
  if (close(kcal / 4.184, est))
    return { kcal: Math.round(kcal / 4.184), carbsG: rounded, note: 'kJ read as kcal' };
  const ratio = kcal ? est / kcal : Infinity;
  if (ratio < 0.6 || ratio > 1.6) return null;
  return { kcal, carbsG: rounded, note: 'energy differs from macros' };
}

/** HPB serving labels ("1 bowl(s)") in the Chinese the rest of the app uses; every label must be listed. */
const PORTION_ZH = {
  'piece(s)': '块',
  'bowl(s)': '碗',
  whole: '个',
  'cup(s)': '杯',
  'medium cup(s)': '中杯',
  'scoop(s) (serving spoon)': '大勺',
  'plate(s)': '盘',
  'slice(s)': '片',
  'glass (250ml)': '杯（250毫升）',
  'cup (200ml)': '杯（200毫升）',
  can: '罐',
  'set(s)': '份套餐',
  'regular cup(s)': '杯（常规）',
  'tablespoon(s)': '汤匙',
  'teaspoon(s)': '茶匙',
  bottle: '瓶',
  'packet(s)': '包',
  'handful(s)': '把',
  'whole (medium)': '个（中）',
  'fillet(s)': '块鱼柳',
  'palm-sized piece(s)': '块（手掌大）',
  'stick(s)': '串',
  'roll(s)': '卷',
  'burger(s)': '个汉堡',
  'can(s)': '罐',
  'portion(s)': '份',
  packet: '包',
  'medium cup (500ml)': '中杯（500毫升）',
  'whole (small)': '个（小）',
  'wrap(s)': '卷',
  'small bottle': '小瓶',
  'glass(s)': '杯',
  'cup (250ml)': '杯（250毫升）',
  'bottle(s)': '瓶',
  'scoop(s)': '勺',
  'small cup(s)': '小杯',
  'pincer(s)': '只蟹钳',
  'glass (100ml)': '杯（100毫升）',
  shot: '小杯（一口）',
  'wedge(s)': '角',
  'whole (large)': '个（大）',
  'slice(s) (wedge)': '片（瓣）',
  'slice(s) (1/8 mooncake)': '块（1/8 个月饼）',
  'quarter(s)': '四分之一个',
  'small packet': '小包',
  'glass (200ml)': '杯（200毫升）',
  'packet (200ml)': '盒（200毫升）',
  'packet (250ml)': '盒（250毫升）',
  'small cup (150ml)': '小杯（150毫升）',
  'small bowl(s)': '小碗',
  half: '半个',
  'sheet(s)': '张',
  'square(s)': '块（方）',
  'gram(s)': '克',
  'medium cup (400ml)': '中杯（400毫升）',
  'large can/carton (500ml)': '大罐/盒（500毫升）',
  'glass (450ml)': '杯（450毫升）',
  'glass (300ml)': '杯（300毫升）',
  'medium cup (350ml)': '中杯（350毫升）',
  'cone(s)': '个（甜筒）',
  'small plate(s)': '小盘',
  'piece(s) (seed)': '粒',
  'slice(s) (triangle)': '块（三角）',
  'jar(s)': '罐',
  link: '根',
  'block(s)': '块',
  'stalk(s)': '根',
  'clove(s)': '瓣',
  'shoot(s)': '根',
  'medium packet(s)': '中包',
};

/** "1 bowl(s)" -> "1碗"; null when the unit is not in PORTION_ZH. */
function portionLabel(label) {
  const m = /^([\d./]+)\s*(.+)$/.exec(label.trim());
  const zh = m && PORTION_ZH[m[2]];
  return zh ? m[1] + zh : null;
}

const kindOf = (f) => (f.type === 'Drink' || /dish|based/i.test(f.subGroup ?? '') ? 'dish' : 'ingredient');

function toInsert(f, zh) {
  const { kcal, carbsG } = reconcile(f);
  const english = f.name.toLowerCase();
  const name = zh ? zh.zh : f.name;
  const aliases = [zh?.aliases, english].filter(Boolean).join(' ').slice(0, 400);
  const portions = f.portion
    ? JSON.stringify([
        { label: portionLabel(f.portion.label) ?? f.portion.label, grams10: Math.round(f.portion.g * 10) },
      ])
    : '[]';
  const values = [
    sqlText('sg-' + f.crId),
    sqlText(name.slice(0, 60)),
    sqlText(aliases),
    "'sg_hpb'",
    sqlText(f.crId),
    sqlText(kindOf(f)),
    num(kcal, 10),
    num(f.proteinG, 1000),
    num(f.fatG, 1000),
    num(carbsG, 1000),
    num(f.fibreG, 1000),
    num(f.sugarG, 1000),
    num(f.sodiumMg, 1),
    sqlText(portions),
    '1',
    String(NOW),
    String(NOW),
  ];
  return `INSERT INTO foods (id, name, aliases, source, source_ref, kind, energy_kcal10, protein_mg, fat_mg, carbs_mg,
  fibre_mg, sugar_mg, sodium_mg, portions, verified, created_at, updated_at) VALUES (${values.join(', ')});`;
}

const { accessed, foods: all } = JSON.parse(readFileSync(SRC, 'utf8'));
const dropped = all.filter((f) => reconcile(f) === null);
const foods = all.filter((f) => reconcile(f) !== null);
const notes = Object.groupBy(foods, (f) => reconcile(f).note ?? 'consistent');
console.log(
  Object.entries(notes)
    .map(([k, v]) => `${k}: ${v.length}`)
    .join(', '),
);
console.log(`Dropped (contradictory): ${dropped.map((f) => `${f.crId} ${f.name}`).join('; ') || 'none'}`);
const zh = readZh();
const missing = foods.filter((f) => !zh.has(f.crId));
const unknownIds = [...zh.keys()].filter((id) => !all.some((f) => f.crId === id));
console.log(
  `${foods.length} HPB foods, ${foods.length - missing.length} with Chinese names, accessed ${accessed}`,
);
if (unknownIds.length) console.log(`Chinese names for unknown ids: ${unknownIds.slice(0, 10).join(', ')}`);
const untranslated = [
  ...new Set(foods.filter((f) => f.portion && !portionLabel(f.portion.label)).map((f) => f.portion.label)),
];
if (untranslated.length) console.log(`Portion labels without Chinese: ${untranslated.join(' | ')}`);
if (process.argv.includes('--check')) {
  if (missing.length)
    console.log('Missing Chinese names:\n' + missing.map((f) => `${f.crId}\t${f.name}`).join('\n'));
  process.exit(missing.length || unknownIds.length || untranslated.length ? 1 : 0);
}
const header = `-- Generated by scripts/build-hpb-seed.mjs from ${SRC} (SG FoodID, accessed ${accessed}). Do not edit by hand.\n`;
writeFileSync(OUT, header + foods.map((f) => toInsert(f, zh.get(f.crId))).join('\n') + '\n');
console.log(`Wrote ${OUT}`);
