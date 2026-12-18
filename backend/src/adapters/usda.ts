// USDA FoodData Central (public domain). Docs: https://fdc.nal.usda.gov/api-guide/
import { amount, clip, MAX_HITS, plausible, TIMEOUT_MS, type Fetch, type OnlineHit } from './types';

const BASE = 'https://api.nal.usda.gov/fdc/v1';
const DATA_TYPES = ['Foundation', 'SR Legacy', 'Survey (FNDDS)'];

/** FDC nutrient ids: energy kcal (plus the two Atwater variants Foundation foods use), macros, sodium. */
const ENERGY_IDS = [1008, 2047, 2048];
const IDS = { protein: 1003, fat: 1004, carbs: 1005, fibre: 1079, sugar: 2000, sodium: 1093 };

interface UsdaNutrient {
  nutrientId?: number;
  value?: number;
  unitName?: string;
  nutrient?: { id?: number; unitName?: string };
  amount?: number;
}
interface UsdaFood {
  fdcId?: number;
  description?: string;
  brandOwner?: string;
  foodNutrients?: UsdaNutrient[];
}

/** Search results and the detail endpoint use different nutrient shapes; read both. */
function nutrientMap(list: UsdaNutrient[] = []) {
  const map = new Map<number, { value: number; unit: string }>();
  for (const n of list) {
    const id = n.nutrientId ?? n.nutrient?.id;
    const value = n.value ?? n.amount;
    const unit = (n.unitName ?? n.nutrient?.unitName ?? '').toUpperCase();
    if (id !== undefined && typeof value === 'number' && !map.has(id)) map.set(id, { value, unit });
  }
  return map;
}

/** Pure mapping of one FDC food to a hit; null when it has no usable energy value. */
export function fromUsdaFood(food: UsdaFood): OnlineHit | null {
  if (!food.fdcId || !food.description) return null;
  const map = nutrientMap(food.foodNutrients);
  const energy = ENERGY_IDS.map((id) => map.get(id)).find((e) => e && e.unit === 'KCAL');
  const kcal = amount(energy?.value);
  if (kcal === null) return null;
  const g = (id: number) => amount(map.get(id)?.value);
  const per100g = {
    kcal,
    proteinG: g(IDS.protein),
    fatG: g(IDS.fat),
    carbsG: g(IDS.carbs),
    fibreG: g(IDS.fibre),
    sugarG: g(IDS.sugar),
    sodiumMg: g(IDS.sodium),
  };
  if (!plausible(per100g)) return null;
  const brand = food.brandOwner ? clip(food.brandOwner, 40) : null;
  return { source: 'usda', ref: String(food.fdcId), name: clip(food.description), brand, per100g };
}

async function requestJson(fetchFn: Fetch, url: string, key: string, body?: Record<string, unknown>) {
  const headers = new Headers({ 'X-Api-Key': key });
  const init: RequestInit = { headers, signal: AbortSignal.timeout(TIMEOUT_MS) };
  if (body) {
    headers.set('Content-Type', 'application/json');
    init.method = 'POST';
    init.body = JSON.stringify(body);
  }
  const res = await fetchFn(url, init);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`USDA ${res.status}`);
  return res.json();
}

export async function searchUsda(fetchFn: Fetch, key: string, query: string): Promise<OnlineHit[]> {
  const data = (await requestJson(fetchFn, `${BASE}/foods/search`, key, {
    query,
    dataType: DATA_TYPES,
    pageSize: MAX_HITS,
  })) as { foods?: UsdaFood[] } | null;
  return (data?.foods ?? []).map(fromUsdaFood).filter((h): h is OnlineHit => h !== null);
}

export async function getUsda(fetchFn: Fetch, key: string, fdcId: string): Promise<OnlineHit | null> {
  const data = (await requestJson(
    fetchFn,
    `${BASE}/food/${encodeURIComponent(fdcId)}`,
    key,
  )) as UsdaFood | null;
  return data ? fromUsdaFood(data) : null;
}
