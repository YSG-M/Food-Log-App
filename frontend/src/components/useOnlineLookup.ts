import { useEffect, useState } from 'react';
import { saveOnlineFood, searchOnline } from '../lib/foods';
import type { Food, OnlineHit, OnlineResults } from '../lib/types';
import { errorMessage } from './useRead';

/**
 * Online lookup state for the Add page (data-search-state):
 * idle -> searching-online -> online-results | none | failed.
 */
export type OnlineState = 'idle' | 'searching-online' | 'online-results' | 'none' | 'failed';

/** Waits this long after typing stops before asking online; Open Food Facts allows ~10 searches/min. */
const ONLINE_DELAY_MS = 900;
/** Answers kept for this page session, so editing back to an earlier name does not ask again. */
const cache = new Map<string, OnlineResults>();

/**
 * Looks `name` up online when `enabled` (the caller passes true only when the local search for that
 * name finished with no result). `pick` saves a hit as a food and resolves with it.
 */
export function useOnlineLookup(name: string, enabled: boolean) {
  const [result, setResult] = useState<{ name: string; data?: OnlineResults; error?: string }>();
  const key = name.trim();

  useEffect(() => {
    if (!enabled || !key || cache.has(key)) return;
    let active = true;
    const timer = window.setTimeout(() => {
      searchOnline(key).then(
        (data) => {
          cache.set(key, data);
          if (active) setResult({ name: key, data });
        },
        (error) => active && setResult({ name: key, error: errorMessage(error, '联网查找失败，请稍后再试') }),
      );
    }, ONLINE_DELAY_MS);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [key, enabled]);

  const current = cache.get(key) ?? (result?.name === key ? result.data : undefined);
  const error = result?.name === key ? result.error : undefined;
  const allFailed = !!current && current.items.length === 0 && current.failed.length === 2;
  let state: OnlineState = 'idle';
  if (enabled && key) {
    if (error || allFailed) state = 'failed';
    else if (!current) state = 'searching-online';
    else state = current.items.length ? 'online-results' : 'none';
  }

  return {
    state,
    items: enabled ? (current?.items ?? []) : [],
    /** Sources that failed while the other answered; show a quiet note, not an error. */
    failed: current?.failed ?? [],
    error: allFailed ? '联网查找失败，请稍后再试' : error,
    pick: (hit: OnlineHit): Promise<Food> => saveOnlineFood(hit),
  };
}
