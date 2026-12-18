/** One food found online, normalised to per-100 g values as the API shows them (null = unknown). */
export interface OnlineHit {
  source: 'usda' | 'off';
  /** USDA fdcId or OFF barcode; digits only. */
  ref: string;
  name: string;
  brand: string | null;
  per100g: {
    kcal: number;
    proteinG: number | null;
    fatG: number | null;
    carbsG: number | null;
    fibreG: number | null;
    sugarG: number | null;
    sodiumMg: number | null;
  };
}

/** The fetch function adapters use; injected so tests never reach the network. */
export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export const TIMEOUT_MS = 6000;
export const MAX_HITS = 8;

/** Finite non-negative number rounded to 1 decimal, else null. */
export function amount(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 10) / 10;
}

/** Plausible per-100 g values only: kcal 0-900, each macro 0-100 g. */
export function plausible(h: OnlineHit['per100g']): boolean {
  const macros = [h.proteinG, h.fatG, h.carbsG, h.fibreG, h.sugarG];
  return h.kcal <= 900 && macros.every((g) => g === null || g <= 100);
}

export const clip = (s: string, max = 60) => s.replace(/\s+/g, ' ').trim().slice(0, max);
