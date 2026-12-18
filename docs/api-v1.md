# API v1 contract (batches 1-3)

Owner: Claude. Shared interface between the Worker (`backend/`) and the front end (`frontend/src/lib/`).
Pages never call `fetch` directly; they use the functions in `frontend/src/lib/` listed at the end.

## Conventions
- Same origin, JSON. Session cookie `fl_session` (HttpOnly, Secure in production, SameSite=Strict).
- Every non-GET request must send header `X-Requested-With: food-log` (CSRF guard) and, in production,
  a matching `Origin`. Missing -> 403.
- Errors: `{ "error": { "code": string, "message": string } }`. `message` is Chinese and can be shown.
  Codes: `unauthorized` 401, `forbidden` 403, `not_found` 404, `invalid` 400, `rate_limited` 429,
  `not_configured` 503, `internal` 500.
- Units in the API: `kcal` number (1 decimal), grams `g` number (1 decimal), macros in grams (1 decimal),
  sodium in mg (integer). `null` = unknown.
- Dates `YYYY-MM-DD` in Asia/Singapore. Meals: `breakfast | lunch | dinner | extra | snack_drink`.

## Portion units (December 18)

For estimates, g and totalKcal describe a reference serving. When energyBasis is present, scale its integer tenths directly, rounding once at the end.
Only uk_menu uses percentage points of one menu serving in the legacy g fields (100 = one serving). Its per100g describes one serving. Never show grams or allow recipe ingredients for those items. dtf_label uses actual grams.

## Types
```ts
type Source = 'mine' | 'cn' | 'sg_hpb' | 'usda' | 'off' | 'estimate' | 'uk_menu' | 'dtf_label';
interface Nutrients { energyBasis?: { kcal10: number; grams10: number }; kcal: number; proteinG: number|null; fatG: number|null; carbsG: number|null;
                      fibreG: number|null; sugarG: number|null; sodiumMg: number|null }
interface Portion { label: string; g: number }            // e.g. { label: '1碗', g: 150 }
interface Food { id: string; name: string; source: Source; kind: 'ingredient'|'dish'|'recipe'|'packaged';
                 per100g: Nutrients; portions: Portion[]; favourite: boolean; verified: boolean;
                 recipe?: RecipeInfo }                      // only when kind === 'recipe'
interface RecipeInfo { servings: number; dishG: number; cookedG: number|null }
interface Recipe extends RecipeInfo { id: string; name: string; whole: Nutrients; perServing: Nutrients;
  partlyUnknown: boolean; ingredients: { foodId; name; source; g; nutrients: Nutrients }[] }
interface Entry { id: string; date: string; meal: Meal; foodId: string; foodName: string; source: Source;
                  g: number; nutrients: Nutrients }       // nutrients = for this amount
interface Day { date: string; targetKcal: number; totals: Nutrients; partlyUnknown: boolean;
                meals: Record<Meal, { entries: Entry[]; kcal: number }> }
interface ParsedQuery { name: string; amount: { qty: number; unit: string } | null }
// Batch 3 types (Profile, Body, Targets, CalendarMonth, Trends, DayNote ...) are defined in
// frontend/src/lib/types.ts; Day also gains `weightKg: number|null` and `note: DayNote`.
```

## Endpoints
| Method, path | Body / query | Answer |
|---|---|---|
| POST /api/v1/auth/login | `{ password }` | 204 + cookie; 401 `密码不对`; 429 `请 15 分钟后再试` |
| POST /api/v1/auth/logout | — | 204 |
| GET /api/v1/auth/me | — | 200 `{ ok: true }` or 401 |
| GET /api/v1/foods/search | `q` (≤50 chars), `filter=recent\|favourite\|all` | `{ query: ParsedQuery, items: Food[] }` |
| GET /api/v1/foods/online | `q` (1-50 chars) | `{ items: OnlineHit[], failed: ('usda'\|'off')[] }`; USDA + OFF in parallel, 6 s timeout each, nothing stored |
| POST /api/v1/foods/online | `{ source: 'usda', ref: 1-10 digits } \| { source: 'off', ref: 8-14 digits }` | 201 `Food` (source usda/off); values re-fetched from the source; same item twice -> same food; 404 if gone |
| GET /api/v1/foods/manual | — | Hand-entered foods only, most recently edited first |
| PUT /api/v1/foods/:id | Same body as POST /foods | Updated manual food, retaining its ID and previous log snapshots. Catalogue items and recipes return 404. |
| DELETE /api/v1/foods/:id | — | 204 for an active manual food. Archives the food and retains recipe and diary references. |
| GET /api/v1/foods/:id | Optional `includeArchived=1` for a saved recipe ingredient | `Food`; archived foods return 404 by default. |
| POST /api/v1/foods | `{ mode:'label', name, g?, per100g:{kcal, proteinG?, fatG?, carbsG?, sodiumMg?} }` or `{ mode:'estimate', name, totalKcal, g }` | 201 `Food` (source `mine` / `estimate`) |
| PUT / DELETE /api/v1/foods/:id/favourite | — | 204 |
| GET /api/v1/log/days/:date | — | `Day` |
| POST /api/v1/log/entries | `{ date, meal, foodId, g }` (1 ≤ g ≤ 3000) | 201 `Entry` |
| PATCH /api/v1/log/entries/:id | `{ meal?, g? }` | `Entry` |
| DELETE /api/v1/log/entries/:id | — | 204 (soft delete) |
| POST /api/v1/log/entries/:id/restore | — | `Entry` (only within 5 minutes of delete) |
| GET /api/v1/recipes | — | `Recipe[]` (newest first) |
| GET /api/v1/recipes/:id | — | `Recipe` |
| POST /api/v1/recipes | `{ name, servings (1-20), cookedG (1-20000 or null), ingredients: [{ foodId, g (0.1-5000) }] (1-40, no recipes) }` | 201 `Recipe`; its id is also a `Food` id |
| PUT /api/v1/recipes/:id | same as POST | `Recipe` (future logs only; entries keep their snapshot) |
| GET /api/v1/body | — | `Body` (profile, BMI/BMR/TDEE, weekly `Targets`; null fields while the profile is incomplete) |
| PUT /api/v1/profile | `Profile` (heightCm 100-250, sex, birthYear 1900..now-10, activity, tier; nulls allowed except tier) | `Body` |
| POST /api/v1/body/recalc | — | `Body` (recomputes the current week's targets) |
| PUT /api/v1/weights/:date | `{ kg }` (20-300, 1 decimal) | `{ date, kg }` |
| DELETE /api/v1/weights/:date | — | 204 |
| GET /api/v1/calendar/:month | `YYYY-MM` (2020-01 .. next month) | `CalendarMonth` |
| PUT /api/v1/days/:date/note | `{ tags: DayTag[], note (≤200) }` | `DayNote` |
| GET /api/v1/trends | `days=7\|30\|90`, optional `tag` | `Trends` |
| GET /api/v1/settings | — | `{ kcalTarget }` |
| PUT /api/v1/settings | `{ kcalTarget }` (800–6000) | `{ kcalTarget }` |

## Front-end functions (`frontend/src/lib/`)
- `auth.ts`: `login(password)`, `logout()`, `checkSession(): Promise<boolean>`
- `foods.ts`: `searchFoods(q, filter)`, `getFood(id)`, `createManualFood(input)`, `setFavourite(id, on)`
- `log.ts`: `getDay(date)`, `addEntry(input)`, `updateEntry(id, patch)`, `deleteEntry(id)`, `restoreEntry(id)`
- `recipes.ts`: `listRecipes()`, `getRecipe(id)`, `createRecipe(input)`, `updateRecipe(id, input)`,
  `validateRecipe(input)`, `RECIPE_LIMITS`
- `amounts.ts`: `startingAmount(food, parsedAmount)`, `recipePortionToGrams(recipe, portion)`,
  `servingLine(recipe, batch)`, `SHARE_OPTIONS`, `SERVING_OPTIONS`, `BATCH_OPTIONS`
- `body.ts`: `getBody`, `saveProfile`, `recalcTargets`, `logWeight`, `deleteWeight`, `validateKg`,
  `validateProfile`, `ACTIVITIES`, `TIERS`, `SEXES`, `PROFILE_LIMITS`
- `calendar.ts`: `getMonth`, `saveDayNote`, `getTrends`, `dayMarkers`, `TAGS`, `WEIGHT_EMOJI`, `STATUS_LABEL`,
  `NOTE_MAX`, `monthOf`, `addMonths`
- `settings.ts`: `getSettings()`, `saveSettings(s)`
- `dates.ts`: `todaySG()`, `addDays(date, n)`, `formatDateLabel(date)` ("12月17日 · 周四")
- `meals.ts`: `MEALS` (order + Chinese names), `defaultMealForTime(date)`
- `validation.ts`: `validateGrams(input)` -> `{ ok, g } | { ok:false, message:'请输入 1–3,000 克' }`
- `nutrition.ts`: `previewNutrients(per100g, g)` for the live preview (same rounding as the server)
- `api.ts`: `ApiError { status, code, message }`; a 401 anywhere calls the registered `onUnauthorized`
  handler (set once by the app shell to show the login page).

`OnlineHit = { source: 'usda'|'off', ref, name, brand: string|null, per100g }`. Front end: `searchOnline(name)`,
`saveOnlineFood(hit)` in `lib/foods.ts`; state machine `useOnlineLookup(name, enabled)` in `components/useOnlineLookup.ts`.
