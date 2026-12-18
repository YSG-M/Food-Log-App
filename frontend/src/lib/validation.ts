export const GRAMS_MIN = 1;
export const GRAMS_MAX = 3000;
const GRAMS_MESSAGE = '请输入 1–3,000 克';

export type GramsResult = { ok: true; g: number } | { ok: false; message: string };

/** Amount eaten, as typed by the user. Accepts up to one decimal place. */
// The log's unit for weightless menu items is 1% of a serving.
export function validateServings(input: string): GramsResult {
  const n = Number(input);
  return n >= 0.01 && n <= 30 && /^\d*(?:\.\d{0,3})?$/.test(input)
    ? { ok: true, g: Math.round(n * 1000) / 10 }
    : { ok: false, message: '请输入 0.01–30 份，最多三位小数' };
}
export function validateGrams(input: string | number): GramsResult {
  const g = typeof input === 'number' ? input : Number(String(input).trim());
  if (!Number.isFinite(g) || g < GRAMS_MIN || g > GRAMS_MAX) return { ok: false, message: GRAMS_MESSAGE };
  return { ok: true, g: Math.round(g * 10) / 10 };
}
