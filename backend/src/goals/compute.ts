// Pure body-metric and target rules (ARCHITECTURE.md §6b). No I/O.

export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active';
export const TIERS = ['lose_0_5', 'lose_1', 'maintain', 'gain', 'muscle'] as const;
export type Tier = (typeof TIERS)[number];

const ACTIVITY_FACTOR: Record<Activity, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};
const TIER_DELTA: Record<Tier, number> = {
  lose_0_5: -550,
  lose_1: -1100,
  maintain: 0,
  gain: 500,
  muscle: 250,
};
const SAFETY_FLOOR: Record<Sex, number> = { male: 1500, female: 1200 };

export interface BodyInput {
  heightCm: number;
  sex: Sex;
  age: number;
  activity: Activity;
  weightKg: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** BMI with Singapore / Asian cut-offs (HPB). */
export function bmi(weightKg: number, heightCm: number): { value: number; category: string } {
  const value = round1(weightKg / (heightCm / 100) ** 2);
  const category = value < 18.5 ? '偏瘦' : value < 23 ? '健康' : value < 27.5 ? '中等风险' : '高风险';
  return { value, category };
}

/** Mifflin-St Jeor, kcal/day, rounded. */
export function bmr(b: Pick<BodyInput, 'heightCm' | 'sex' | 'age' | 'weightKg'>): number {
  const base = 10 * b.weightKg + 6.25 * b.heightCm - 5 * b.age;
  return Math.round(base + (b.sex === 'male' ? 5 : -161));
}

export const tdee = (b: BodyInput) => Math.round(bmr(b) * ACTIVITY_FACTOR[b.activity]);

export interface TargetSet {
  bmr: number;
  tdee: number;
  tiers: Record<Tier, { kcal: number; clamped: boolean }>;
  proteinG: { min: number; max: number };
}

/** The five tiers; none below max(BMR, safety floor), clamped ones flagged. */
export function targets(b: BodyInput): TargetSet {
  const base = bmr(b);
  const total = tdee(b);
  const floor = Math.max(base, SAFETY_FLOOR[b.sex]);
  const tiers = Object.fromEntries(
    TIERS.map((t) => {
      const raw = total + TIER_DELTA[t];
      return [t, { kcal: Math.max(raw, floor), clamped: raw < floor }];
    }),
  ) as TargetSet['tiers'];
  return {
    bmr: base,
    tdee: total,
    tiers,
    proteinG: { min: Math.round(1.6 * b.weightKg), max: Math.round(2.2 * b.weightKg) },
  };
}

/** Day status vs target: within ±10 % is on target; no entries is unlogged (decision in §6b). */
export function dayStatus(kcal: number | null, target: number): 'unlogged' | 'under' | 'on' | 'over' {
  if (kcal === null) return 'unlogged';
  if (kcal > target * 1.1) return 'over';
  if (kcal < target * 0.9) return 'under';
  return 'on';
}

/** Average of the given values, or null for none; one decimal. */
export function average(values: readonly number[]): number | null {
  return values.length ? round1(values.reduce((a, b) => a + b, 0) / values.length) : null;
}
