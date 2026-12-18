// Mirrors docs/api-v1.md "Types". Keep both in step.
export type Source = 'mine' | 'cn' | 'sg_hpb' | 'usda' | 'off' | 'estimate' | 'uk_menu' | 'dtf_label';
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'extra' | 'snack_drink';
export type FoodKind = 'ingredient' | 'dish' | 'recipe' | 'packaged';
export type SearchFilter = 'recent' | 'favourite' | 'all';

export interface Nutrients {
  energyBasis?: { kcal10: number; grams10: number };
  kcal: number;
  proteinG: number | null;
  fatG: number | null;
  carbsG: number | null;
  fibreG: number | null;
  sugarG: number | null;
  sodiumMg: number | null;
}

export interface Portion {
  label: string;
  g: number;
}

export interface Food {
  id: string;
  name: string;
  source: Source;
  kind: FoodKind;
  per100g: Nutrients;
  portions: Portion[];
  favourite: boolean;
  verified: boolean;
  /** Present when kind === 'recipe'. */
  recipe?: RecipeInfo;
}

export interface RecipeInfo {
  servings: number;
  /** Weight of the whole plate: cooked weight if set, else the sum of ingredients. */
  dishG: number;
  cookedG: number | null;
}

export interface RecipeIngredient {
  foodId: string;
  name: string;
  source: Source;
  g: number;
  nutrients: Nutrients;
}

export interface Recipe extends RecipeInfo {
  id: string;
  name: string;
  ingredients: RecipeIngredient[];
  whole: Nutrients;
  perServing: Nutrients;
  partlyUnknown: boolean;
}

export interface Entry {
  id: string;
  date: string;
  meal: Meal;
  foodId: string;
  foodName: string;
  source: Source;
  g: number;
  nutrients: Nutrients;
}

export interface Day {
  date: string;
  targetKcal: number;
  totals: Nutrients;
  partlyUnknown: boolean;
  meals: Record<Meal, { entries: Entry[]; kcal: number }>;
  /** Batch 3: weight logged that day and the day's tags and note. */
  weightKg: number | null;
  note: DayNote;
}

export interface ParsedQuery {
  name: string;
  amount: { qty: number; unit: string } | null;
}

// ---- Batch 3: body data, targets, calendar, trends (docs/api-v1.md) ----
export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active';
export type Tier = 'lose_0_5' | 'lose_1' | 'maintain' | 'gain' | 'muscle';
export type DayStatus = 'unlogged' | 'under' | 'on' | 'over';
export type DayTag = 'party' | 'sick' | 'travel' | 'workout' | 'period';

export interface Profile {
  heightCm: number | null;
  sex: Sex | null;
  birthYear: number | null;
  activity: Activity | null;
  tier: Tier;
}

export interface Targets {
  weekStart: string;
  computedAt: string;
  weightKg: number;
  tiers: Record<Tier, { kcal: number; clamped: boolean }>;
  proteinG: { min: number; max: number };
  previous: { weekStart: string; kcal: number } | null;
}

export interface Body {
  profile: Profile;
  complete: boolean;
  latestWeightKg: number | null;
  avg7Kg: number | null;
  bmi: { value: number; category: string } | null;
  bmr: number | null;
  tdee: number | null;
  targets: Targets | null;
}

export interface WeightPoint {
  date: string;
  kg: number;
}

export interface DayNote {
  tags: DayTag[];
  note: string;
}

export interface CalendarDay {
  date: string;
  kcal: number | null;
  targetKcal: number;
  status: DayStatus;
  weightKg: number | null;
  tags: DayTag[];
}

export interface CalendarMonth {
  month: string;
  days: CalendarDay[];
  summary: { avgKcal: number | null; on: number; over: number; under: number; logged: number };
  weeks: { weekStart: string; avgKcal: number | null; weightChangeKg: number | null }[];
}

export interface Trends {
  days: { date: string; kcal: number | null; targetKcal: number; status: DayStatus }[];
  avg: { kcal: number | null; proteinG: number | null; fatG: number | null; carbsG: number | null };
  weights: { date: string; kg: number; avg7: number }[];
  change: { vs7: number | null; vs30: number | null };
}

/** A food found online (USDA / Open Food Facts), not yet saved. Values per 100 g, null = unknown. */
export interface OnlineHit {
  source: 'usda' | 'off';
  ref: string;
  name: string;
  brand: string | null;
  per100g: Food['per100g'];
}
export interface OnlineResults {
  items: OnlineHit[];
  /** Sources that failed or timed out; the other source's hits are still shown. */
  failed: OnlineHit['source'][];
}
