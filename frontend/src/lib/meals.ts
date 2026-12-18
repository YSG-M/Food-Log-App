import { minutesSG } from './dates';
import type { Meal } from './types';

/** Display order and names (user decision 2026-12-17: five meals). */
export const MEALS: ReadonlyArray<{ id: Meal; name: string }> = [
  { id: 'breakfast', name: '早餐' },
  { id: 'lunch', name: '午餐' },
  { id: 'dinner', name: '晚餐' },
  { id: 'extra', name: '加餐' },
  { id: 'snack_drink', name: '零食饮料' },
];

export const mealName = (meal: Meal) => MEALS.find((m) => m.id === meal)?.name ?? meal;

/** Default meal for the central "+": by Singapore time (docs/ui-handoff.md Round 4). */
export function defaultMealForTime(now: Date = new Date()): Meal {
  const m = minutesSG(now);
  if (m < 10 * 60 + 30) return 'breakfast';
  if (m < 14 * 60 + 30) return 'lunch';
  if (m < 17 * 60) return 'extra';
  if (m < 21 * 60) return 'dinner';
  return 'snack_drink';
}
