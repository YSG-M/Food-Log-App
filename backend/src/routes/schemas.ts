import { z } from 'zod';
import { MEALS } from '../log/service';

const isRealDate = (s: string) => {
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

export const DateParam = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(isRealDate);
export const Meal = z.enum(MEALS);
/** Amount eaten: 1-3000 g, at most one decimal (spec v1-batch1, criterion 7). */
export const Grams = z
  .number()
  .min(1)
  .max(3000)
  .refine((g) => Number.isInteger(Math.round(g * 1000) / 100));
const Name = z.string().trim().min(1).max(60);
const OptionalG = z.number().min(0).max(100).nullable().optional();

export const SearchQuery = z.object({
  q: z
    .string()
    .max(200)
    .default('')
    .transform((s) => s.trim().slice(0, 50)),
  filter: z.enum(['recent', 'favourite', 'all']).default('all'),
});

export const ManualFoodBody = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('label'),
    g: Grams.optional(),
    name: Name,
    per100g: z.object({
      kcal: z.number().min(0).max(900),
      proteinG: OptionalG,
      fatG: OptionalG,
      carbsG: OptionalG,
      sodiumMg: z.number().min(0).max(50000).nullable().optional(),
    }),
  }),
  z.object({ mode: z.literal('estimate'), name: Name, totalKcal: z.number().min(0).max(10000), g: Grams }),
]);

export const NewEntryBody = z.object({
  date: DateParam,
  meal: Meal,
  foodId: z.string().min(1).max(64),
  g: Grams,
});
export const EntryPatchBody = z
  .object({ meal: Meal.optional(), g: Grams.optional() })
  .refine((p) => p.meal !== undefined || p.g !== undefined);
export const SettingsBody = z.object({ kcalTarget: z.number().int().min(800).max(6000) });

export const RecipeBody = z.object({
  name: Name,
  servings: z.number().int().min(1).max(20),
  cookedG: z.number().min(1).max(20000).nullable(),
  ingredients: z
    .array(z.object({ foodId: z.string().min(1).max(64), g: z.number().min(0.1).max(5000) }))
    .min(1)
    .max(40),
});

const thisYear = () => new Date().getUTCFullYear();
export const ProfileBody = z.object({
  heightCm: z.number().min(100).max(250).nullable(),
  sex: z.enum(['male', 'female']).nullable(),
  birthYear: z
    .number()
    .int()
    .min(1900)
    .refine((y) => y <= thisYear() - 10)
    .nullable(),
  activity: z.enum(['sedentary', 'light', 'moderate', 'active']).nullable(),
  tier: z.enum(['lose_0_5', 'lose_1', 'maintain', 'gain', 'muscle']),
});
export const WeightBody = z.object({
  kg: z
    .number()
    .min(20)
    .max(300)
    .refine((kg) => Number.isInteger(Math.round(kg * 1000) / 100)),
});
export const MonthParam = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
  .refine((m) => m >= '2020-01' && m <= `${thisYear() + 1}-12`);
export const NoteBody = z.object({
  tags: z.array(z.enum(['party', 'sick', 'travel', 'workout', 'period'])).max(5),
  note: z.string().max(200),
});
export const TrendsQuery = z.object({
  days: z.enum(['7', '30', '90']).transform((d) => Number(d) as 7 | 30 | 90),
  tag: z.enum(['party', 'sick', 'travel', 'workout', 'period']).optional(),
});

export const OnlineQuery = z.object({ q: z.string().trim().min(1).max(50) });
export const OnlineSaveBody = z.discriminatedUnion('source', [
  z.object({ source: z.literal('usda'), ref: z.string().regex(/^\d{1,10}$/) }),
  z.object({ source: z.literal('off'), ref: z.string().regex(/^\d{8,14}$/) }),
]);
