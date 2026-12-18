import { request } from './api';
import type { Food, OnlineHit, OnlineResults, ParsedQuery, SearchFilter } from './types';

export const MAX_QUERY_LENGTH = 50;

export type ManualFoodInput =
  | {
      mode: 'label';
      g?: number;
      name: string;
      per100g: { kcal: number; proteinG?: number; fatG?: number; carbsG?: number; sodiumMg?: number };
    }
  | { mode: 'estimate'; name: string; totalKcal: number; g: number };

export function searchFoods(q: string, filter: SearchFilter = 'all') {
  const params = new URLSearchParams({ q: q.trim().slice(0, MAX_QUERY_LENGTH), filter });
  return request<{ query: ParsedQuery; items: Food[] }>('GET', '/foods/search?' + params.toString());
}

export const getFood = (id: string, includeArchived = false) =>
  request<Food>('GET', '/foods/' + encodeURIComponent(id) + (includeArchived ? '?includeArchived=1' : ''));
export const deleteManualFood = (id: string) => request<void>('DELETE', '/foods/' + encodeURIComponent(id));
export const getManualFoods = () => request<Food[]>('GET', '/foods/manual');
export const editManualFood = (id: string, input: ManualFoodInput) =>
  request<Food>('PUT', '/foods/' + encodeURIComponent(id), input);
export const createManualFood = (input: ManualFoodInput) => request<Food>('POST', '/foods', input);
export const setFavourite = (id: string, on: boolean) =>
  request<void>(on ? 'PUT' : 'DELETE', '/foods/' + encodeURIComponent(id) + '/favourite');

/** Online lookup (USDA + Open Food Facts); call only after a local search found nothing. */
export const searchOnline = (name: string) =>
  request<OnlineResults>(
    'GET',
    '/foods/online?' + new URLSearchParams({ q: name.trim().slice(0, MAX_QUERY_LENGTH) }),
  );

/** Saves a picked online hit as a food (the server re-reads its values) and returns it. */
export const saveOnlineFood = (hit: Pick<OnlineHit, 'source' | 'ref'>) =>
  request<Food>('POST', '/foods/online', { source: hit.source, ref: hit.ref });
