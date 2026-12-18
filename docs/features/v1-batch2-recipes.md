# Feature spec: v1 batch 2 — recipes (我的菜谱)

Status: written 2026-12-17; no confirmation needed (ARCHITECTURE.md D08). Behaviour = approved mockup
rounds 3 and 6/7 (recipe = whole plate as cooked + servings; one logging path through Add).

## Goal
Home dishes are defined once from their real ingredients, then logged like any food by share of the
plate, servings or grams.

## Behaviour
1. 我的 -> 我的菜谱: list (name, servings, kcal per serving) and "新建菜谱".
2. Editor: name; ingredients added by searching the food database (recipes cannot contain recipes);
   each ingredient amount by its portions or grams; remove ingredient; "一盘约 N 人份" (1-20);
   optional 熟重 (cooked weight, g). Live totals: whole plate and per serving. "保存菜谱".
3. A saved recipe is a food (kind `recipe`, source `mine`) found in Add and under 我的菜谱 chip.
4. Amount sheet for a recipe: modes 按整盘比例 (全部, 1/2, 1/3, 1/4), 按份数 (1, 0.5, 1.5, custom),
   按克数 (only when 熟重 is set); batch multiplier ×1 / ×1.5 / ×2; the line
   "这盘 = N 人份 · 1 份 = … · X 千卡/份". All modes convert to grams of the dish before saving.
5. Editing a recipe changes future logs only (entries keep their snapshot).
6. Also: the parsed-amount -> grams rule moves from `pages/Add.tsx` into `lib/amounts.ts`.

## Rules
- Dish weight = 熟重 if set, else sum of ingredient grams. Recipe per-100 g = whole-plate nutrients /
  dish weight. Unknown ingredient nutrients stay unknown in totals (sumNutrients rule).
- grams logged = share × dishWeight × batch, or servings × dishWeight / servings-per-plate,
  or the typed grams. Batch does not change one serving.

## Not included
Recipe delete/archive, photos, steps, nested recipes, sharing.

## Edge cases
No ingredients -> cannot save ("请至少添加一种食材"); name empty or > 60 chars; servings outside 1-20;
ingredient amount outside 0.1-5000 g; cooked weight outside 1-20000 g; more than 40 ingredients;
ingredient food missing or a recipe -> 400 with a Chinese message.

## Acceptance criteria
1. 番茄 300 g + 鸡蛋 150 g + 花生油 15 g + 白砂糖 5 g, 2 servings -> whole plate = sum of the four
   scaled ingredients; per serving = half — vitest.
2. Saving a recipe makes it searchable and loggable; 1/2 plate of a 470 g dish logs 235 g — vitest + lib test.
3. Servings mode: 1 serving of a 2-serving 470 g dish = 235 g; with batch ×2 still 235 g; share 1/2 with
   batch ×2 = 470 g — lib test.
4. Editing a recipe does not change an existing entry — vitest.
5. Invalid recipes (no ingredients, recipe as ingredient, servings 0) are rejected with 400 — vitest.
6. Browser: create 辣椒炒肉, save, log 1/2 plate to dinner, see it on Today — browser.
7. `npm run check` green; deployed and smoke-checked.
