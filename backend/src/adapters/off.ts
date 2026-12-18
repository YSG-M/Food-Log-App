// Open Food Facts (ODbL / DbCL; attribution shown in the UI). Docs: https://openfoodfacts.github.io/
// Name search uses search-a-licious (about 10 searches/min allowed); one product by barcode uses API v2.
import { amount, clip, MAX_HITS, plausible, TIMEOUT_MS, type Fetch, type OnlineHit } from './types';

const SEARCH = 'https://search.openfoodfacts.org/search';
const PRODUCT = 'https://world.openfoodfacts.org/api/v2/product';
const FIELDS = 'code,product_name,product_name_zh,product_name_en,brands,nutriments';
/** OFF asks clients to identify themselves; generic name, no personal contact details. */
const HEADERS = { 'User-Agent': 'FoodLogPersonal/1.0 (personal nutrition diary)' };

interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_zh?: string;
  product_name_en?: string;
  brands?: string | string[];
  nutriments?: Record<string, unknown>;
}

function brandOf(brands: OffProduct['brands']): string | null {
  const first = Array.isArray(brands) ? brands[0] : brands?.split(',')[0];
  const clean = first?.replace(/^[a-z]{2}:/, '').trim();
  return clean ? clip(clean, 40) : null;
}

/** Pure mapping of one OFF product to a hit; null without a name, barcode or energy value. */
export function fromOffProduct(p: OffProduct): OnlineHit | null {
  const name = p.product_name_zh || p.product_name || p.product_name_en;
  if (!p.code || !/^\d{8,14}$/.test(p.code) || !name) return null;
  const n = p.nutriments ?? {};
  const kj = amount(n['energy_100g'] ?? n['energy-kj_100g']);
  const kcal = amount(n['energy-kcal_100g']) ?? (kj === null ? null : amount(kj / 4.184));
  if (kcal === null) return null;
  const sodiumG = amount(n['sodium_100g']);
  const per100g = {
    kcal,
    proteinG: amount(n['proteins_100g']),
    fatG: amount(n['fat_100g']),
    carbsG: amount(n['carbohydrates_100g']),
    fibreG: amount(n['fiber_100g']),
    sugarG: amount(n['sugars_100g']),
    sodiumMg: sodiumG === null ? null : Math.round(Number(n['sodium_100g']) * 1000),
  };
  if (!plausible(per100g)) return null;
  return { source: 'off', ref: p.code, name: clip(name), brand: brandOf(p.brands), per100g };
}

async function getJson(fetchFn: Fetch, url: string) {
  const res = await fetchFn(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Open Food Facts ${res.status}`);
  return res.json();
}

export async function searchOff(fetchFn: Fetch, query: string): Promise<OnlineHit[]> {
  const params = new URLSearchParams({ q: query, page_size: String(MAX_HITS), fields: FIELDS });
  const data = (await getJson(fetchFn, `${SEARCH}?${params}`)) as { hits?: OffProduct[] } | null;
  return (data?.hits ?? []).map(fromOffProduct).filter((h): h is OnlineHit => h !== null);
}

export async function getOff(fetchFn: Fetch, code: string): Promise<OnlineHit | null> {
  const url = `${PRODUCT}/${encodeURIComponent(code)}?fields=${FIELDS}`;
  const data = (await getJson(fetchFn, url)) as { status?: number; product?: OffProduct } | null;
  return data?.product ? fromOffProduct({ code, ...data.product }) : null;
}
