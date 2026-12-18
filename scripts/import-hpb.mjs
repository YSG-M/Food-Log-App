// One-off import of Singapore HPB SG FoodID (D06): walks every group's list, then each food's details,
// one request per second, and writes scripts/data/hpb/hpb-foods.json (per-100 g values + portion).
// Raw answers are cached in scripts/data/hpb-cache/ (git-ignored), so an interrupted run resumes.
// Usage: node scripts/import-hpb.mjs
// Licence: HPB SG FoodID terms of use (reuse allowed with attribution, see docs/data-sources.md §1).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const BASE = 'https://pphtpc.hpb.gov.sg/bff/v1/food-portal/foods';
const CACHE = 'scripts/data/hpb-cache';
const OUT = 'scripts/data/hpb/hpb-foods.json';
const HEADERS = {
  'User-Agent': 'FoodLogPersonal/1.0 (personal nutrition diary)',
  Accept: 'application/json',
};
const DELAY_MS = 1000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** GET with cache: a cached answer is reused, a new one is fetched after the polite delay. */
async function cachedJson(name, url) {
  const file = `${CACHE}/${name}.json`;
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  await sleep(DELAY_MS);
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(20000) });
    if (res.ok) {
      const data = await res.json();
      writeFileSync(file, JSON.stringify(data));
      return data;
    }
    // Back off on server trouble; give up after 3 tries so a broken item does not stop the run.
    if (attempt >= 3 || res.status < 500) throw new Error(`${res.status} for ${url}`);
    await sleep(DELAY_MS * 10 * attempt);
  }
}

/** HPB uses -1 (and null) for "not analysed": that is unknown, never 0. */
const known = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);

function toFood(d) {
  const n = d.baseFoodNutrients ?? {};
  const kcal = known(n.energy);
  if (kcal === null) return null;
  const fibre = known(n.dietaryFibre);
  const carbs = known(n.carbohydrate);
  const edible = known(d.ediblePortion) ?? 100;
  const weight = known(d.defaultWeight);
  return {
    crId: d.crId,
    name: d.name.trim(),
    description: (d.description ?? '').trim(),
    group: d.l1Category,
    subGroup: d.l2Category,
    type: d.category,
    year: d.yearOfData,
    dataSource: d.sourceOfData,
    kcal,
    proteinG: known(n.protein),
    fatG: known(n.fat),
    // As published. Whether it includes fibre differs per row; build-hpb-seed.mjs decides.
    carbsPublishedG: carbs,
    fibreG: fibre,
    sugarG: known(n.sugar),
    sodiumMg: known(n.sodium),
    // Values are per 100 g edible part, so the portion is the edible weight of the default serving.
    portion: weight
      ? { label: d.defaultPortion.split('=')[0].trim(), g: Math.round(weight * edible) / 100 }
      : null,
  };
}

async function main() {
  mkdirSync(CACHE, { recursive: true });
  mkdirSync('scripts/data/hpb', { recursive: true });
  const groups = await cachedJson('groups', `${BASE}/groups`);
  const ids = new Set();
  for (const g of groups) {
    for (let page = 1; ; page++) {
      const list = await cachedJson(`list-${g.id}-${page}`, `${BASE}?foodGroupId=${g.id}&pageNumber=${page}`);
      for (const item of list) if (!item.isDeactivated) ids.add(item.crId);
      const total = list[0]?.totalCount ?? 0;
      if (list.length === 0 || page * 25 >= total) break;
    }
    console.log(`group ${g.name}: ${ids.size} ids so far`);
  }
  const foods = [];
  const failed = [];
  let done = 0;
  for (const crId of ids) {
    try {
      const food = toFood(await cachedJson(`detail-${crId}`, `${BASE}/details/${encodeURIComponent(crId)}`));
      if (food) foods.push(food);
    } catch (e) {
      failed.push(`${crId}: ${e.message}`);
    }
    if (++done % 100 === 0) console.log(`details ${done}/${ids.size}`);
  }
  foods.sort((a, b) => a.crId.localeCompare(b.crId));
  writeFileSync(
    OUT,
    JSON.stringify({ accessed: new Date().toISOString().slice(0, 10), foods }, null, 1) + '\n',
  );
  console.log(`Wrote ${foods.length} foods to ${OUT}; ${failed.length} failed`);
  if (failed.length) console.log(failed.join('\n'));
}

await main();
