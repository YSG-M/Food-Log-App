import { getOff, searchOff } from '../adapters/off';
import type { Fetch, OnlineHit } from '../adapters/types';
import { getUsda, searchUsda } from '../adapters/usda';
import * as store from '../db/foods';
import { DomainError, newId } from '../lib/http';
import { fromApiNutrients } from '../nutrition/units';
import { toFoodDto, type FoodDto } from './dto';

export type OnlineSource = OnlineHit['source'];

export interface OnlineDeps {
  fetch: Fetch;
  usdaKey: string | undefined;
}

/**
 * Looks a name up in USDA and Open Food Facts in parallel. A source that fails, times out or has no key
 * is listed in `failed`; the other's hits are still returned. Nothing is stored here.
 */
export async function searchOnline(deps: OnlineDeps, q: string) {
  const jobs: [OnlineSource, Promise<OnlineHit[]>][] = [
    [
      'usda',
      deps.usdaKey ? searchUsda(deps.fetch, deps.usdaKey, q) : Promise.reject(new Error('no USDA key')),
    ],
    ['off', searchOff(deps.fetch, q)],
  ];
  const settled = await Promise.allSettled(jobs.map(([, job]) => job));
  const items: OnlineHit[] = [];
  const failed: OnlineSource[] = [];
  settled.forEach((r, i) => {
    const source = jobs[i]![0];
    if (r.status === 'fulfilled') items.push(...r.value);
    else {
      failed.push(source);
      console.warn('online search failed', source, String(r.reason));
    }
  });
  return { items, failed };
}

async function fetchOne(deps: OnlineDeps, source: OnlineSource, ref: string) {
  if (source === 'off') return getOff(deps.fetch, ref);
  if (!deps.usdaKey) throw new DomainError('not_found', 'USDA 暂不可用');
  return getUsda(deps.fetch, deps.usdaKey, ref);
}

/**
 * Saves one online item as a food. Values are fetched again from the source by its id; the browser only
 * says which item. The same item saved twice returns the first copy.
 */
export async function saveOnlineFood(
  db: D1Database,
  deps: OnlineDeps,
  source: OnlineSource,
  ref: string,
  now: number,
): Promise<FoodDto> {
  const existing = await store.findBySourceRef(db, source, ref);
  if (existing) return toFoodDto(existing);
  const hit = await fetchOne(deps, source, ref);
  if (!hit) throw new DomainError('not_found', '找不到这个食物');
  const id = newId();
  await store.insertFood(db, {
    id,
    name: hit.brand && source === 'off' ? `${hit.name}（${hit.brand}）`.slice(0, 60) : hit.name,
    source,
    sourceRef: ref,
    kind: source === 'off' ? 'packaged' : 'ingredient',
    nutrients: fromApiNutrients(hit.per100g),
    portions: '[]',
    now,
  });
  const row = await store.getFoodRow(db, id);
  if (!row) throw new Error('saved online food not found: ' + id);
  return toFoodDto(row);
}
