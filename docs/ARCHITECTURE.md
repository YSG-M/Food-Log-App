# Food-Log-App architecture

Last checked against the code: 2026-12-17 (scaffold only, uncommitted).
Rules this document follows: `~/.claude/rules/code-quality.md`.
Status: **approved 2026-12-17** (D01). Describes the planned structure; update as code lands.

## 1. Purpose and scope
Personal daily calorie and nutrition log for one user living in Singapore who eats mostly
home-cooked Chinese food plus some Singapore hawker / restaurant food. Phone-first web app (PWA),
Simplified Chinese UI. Logging a meal must take under ~20 seconds for a repeated food.
Not included: paid AI / LLM calls (user decision), social features, multi-user accounts,
medical advice. Expected growth: one user, a few thousand log entries per year, more features
later (weight trend, recipes, reports).

## 2. System picture
Same stack as the user's other personal apps (记账App, Gym-Trace-App): one Cloudflare Worker serves
the static React build and the JSON API under `/api/v1`; data in Cloudflare D1 (SQLite).

```
Phone browser (React SPA, PWA, IndexedDB draft)
   | fetch /api/v1 (session cookie + CSRF)
   v
Worker (Hono) -> routes -> domain services -> D1
                       \-> online-lookup adapters -> Open Food Facts name search, USDA FDC API
Bundled food reference data: built offline by scripts/ into D1 seed tables
```

## 3. Food data strategy (no AI, free sources only)
Verified facts and URLs: `docs/data-sources.md` (2026-12-17).
Lookup order when the user types a food name (mirrors the user's hybrid idea minus AI):

| Priority | Source | What it covers | How we get it | Licence / note |
|---|---|---|---|---|
| 1 | My foods, my recipes, recent/favourites | What the user really eats; home recipes computed from ingredients | Created in app | User's own data |
| 2 | China Food Composition Table (中国食物成分表, 6th ed.) | Chinese raw ingredients (猪肉, 青菜, 豆腐, 米饭 ...) | Seed list of ~2200 items typed from knowledge of Vol. 1 + Vol. 2 plus common processed foods (D09), kept private; no open dataset or API, official query site nlc.chinanutri.cn is copyrighted, no scraping | Personal use only, source cited per item |
| 3 | Singapore HPB SG FoodID (successor of FOCOS, 2,687 of 2,692 items imported) | Hawker dishes and local foods, per 100 g + default portion | No bulk download or public API; one-off throttled import (`scripts/import-hpb.mjs`, done 2026-12-18) -> `build-hpb-seed.mjs` -> migration 0009. English names kept as aliases; Chinese names translated per row (`scripts/data/hpb/zh-*.tsv`); inconsistent rows reconciled or dropped (D10) | Reuse allowed; conspicuous attribution with access date + terms link |
| 4 | USDA FoodData Central | Anything else, Western ingredients | Import Foundation + SR Legacy bulk CSV; live API (free key, 1,000 req/h) as online fallback | Public domain (CC0) |
| 5 | Open Food Facts | Packaged goods by name | Live only: search-a-licious name search on submit (no barcode in v1, D04) (not as-you-type; 10 search/min), User-Agent required; picked result saved to My foods | ODbL/DbCL, attribution in UI |
| 6 | Manual entry | Nutrition label typed in, or a rough estimate | User | Marked "手动/估算" |

Search flow (user clarification 2026-12-17): local sources 1-4 first; on no match the server
automatically queries online sources (Open Food Facts name search, USDA FoodData Central API with a
free key in Worker secret `USDA_API_KEY`) and shows those hits; a picked online hit is saved to My
foods. Manual entry appears only when every source returns nothing, and says so.

Every food row keeps `source` and `source_ref`, and every entry shows its source badge so the user
knows how trustworthy a number is. Estimates are always labelled as estimates.

Natural-language input like "话梅30克" is parsed by a small rule-based parser (number + unit +
name; units g, 克, ml, 碗, 个, 片, 勺 with per-food portion sizes), not by AI.

## 4. Modules
Batch 1 code (2026-12-17). Planned modules for later batches are marked (planned).

| Module (path) | Owns | Depends on | Must not depend on |
|---|---|---|---|
| `backend/src/index.ts`, `middleware.ts` | wiring, CSRF guard, deny-by-default session guard (public list), error shape | routes, auth | — |
| `backend/src/routes/` | HTTP contract (`schemas.ts` Zod, `validate.ts`), thin handlers | domain services | `db/` (enforced) |
| `backend/src/nutrition/` | pure rules: per-100 g scaling, unit conversion, day totals | nothing | everything else (enforced) |
| `backend/src/parse/` | pure parser "话梅30克" -> {name, qty, unit} | nothing | everything else (enforced) |
| `backend/src/foods/` | search + ranking (`rank.ts` pure), DTO, manual foods, favourites | nutrition, parse, db | routes |
| `backend/src/log/` | entries per day and meal, edit, soft delete + 5-min restore, day totals | nutrition, db, settings | routes |
| `backend/src/recipes/` | recipes: whole plate from ingredients, dish weight (cooked or raw sum), per-100 g, atomic save/replace | nutrition, db | routes |
| `backend/src/settings/` | daily kcal target (fixed number until batch 3) | db | routes |
| `backend/src/auth/` | password check, session tokens (hash stored), login rate limit | db | routes |
| `backend/src/db/` | parameterised D1 queries per table | nutrition types | routes, domain |
| `backend/src/lib/http.ts` | error helpers, ids, clock | hono | domain |
| `backend/src/goals/` | `compute.ts` pure (BMI, BMR, TDEE, tiers, day status, average); `service.ts` profile, weights, weekly targets (computed on first read of a week), target per date | db, settings, lib/dates | routes |
| `backend/src/calendar/` | month view (day facts, summary, week subtotals), trends, day tags/notes | goals, db, nutrition | routes |
| `backend/src/lib/dates.ts` | pure date helpers (SG today, week start, month days) | — | — |
| `backend/src/adapters/` | Open Food Facts / USDA online search (`off.ts`, `usda.ts`; pure mappers + fetch injected); used by `foods/online.ts` | core types | domain, db (enforced) |
| `frontend/src/lib/` (Claude) | API calls, types, validation, dates, meals, preview math | — | pages, components (enforced) |
| `frontend/src/App.tsx`, `pages/`, `components/`, `styles/` (Codex) | screens and visuals | `lib/` | backend (enforced) |
| `scripts/` | one-off generators/imports (`build-cn-seed.mjs`, `deploy.mjs`) | — | app source |
| `backend/migrations/` | append-only SQL; `0002_seed_cn.sql`, `0005_seed_cn_full.sql` and `0009_seed_hpb.sql` are generated | — | — |

API contract: `docs/api-v1.md`.

## 5. Dependency direction
Backend: `routes -> domain services -> nutrition (pure) <- adapters`. Frontend: `pages -> components -> lib`.

## 6. Data flow (log a food)
1. User types or picks a food on the add screen; `lib/foods.ts` calls `GET /api/v1/foods/search?q=`.
2. `foods` service searches My foods -> recipes -> seed tables in priority order, returns ranked hits
   with source badge and default portion.
3. User adjusts amount; totals are computed client-side for preview by the same rules as the server.
4. `POST /api/v1/log/entries` stores food id, grams, a snapshot of nutrients per 100 g (so later
   edits to a food never change history), meal and local date (Asia/Singapore).
5. Today screen reads `GET /api/v1/log/days/:date` with totals computed on read.

## 6b. Body metrics and calorie targets (user request 2026-12-17)
- Inputs: height, sex, birth year, activity level (in 设置); weight logged daily (optional, any day).
- Weight used for calculation = average of the last 7 days' weights (fewer if not available).
- BMI = kg / m^2, shown with Singapore/Asian cut-offs (<18.5, 18.5-22.9, 23-27.4, >=27.5).
- BMR = Mifflin-St Jeor. TDEE = BMR x activity factor (1.2 / 1.375 / 1.55 / 1.725).
- Five tiers (7700 kcal per kg): 减重0.5kg/周 = TDEE-550; 减重1kg/周 = TDEE-1100;
  维持 = TDEE; 增重 = TDEE+500 (~0.5kg/周); 增肌 = TDEE+250 with protein 1.6-2.2 g/kg.
  A tier is never set below max(BMR, safety floor: 1500 kcal male, 1200 kcal female); when
  clamped, the UI says so.
- Day status vs target: 达标 within ±10 %, 超标 above 110 %, 未达标 below 90 %, 未记录 when no food
  entry (excluded from all averages).
- The user picks one tier; the app shows all five values. Values are recalculated automatically
  every Monday (Asia/Singapore) on first open of the week, stored with date so history shows
  "上周 1,780 -> 本周 1,760"; a manual "现在重新计算" exists. Computed on read, never by AI.

## 6a. Security model
Single account, password from Worker secret `APP_PASSWORD_HASH`; opaque session cookie (HttpOnly,
Secure, SameSite=Lax), CSRF token plus Origin check on writes, login rate limit. All routes except
login need a session. Inputs validated with Zod (quantities bounded, strings length-limited).
Online lookups are server-side to fixed hosts (Open Food Facts, USDA) with the query string length-limited
and URL-encoded; no user-supplied URLs are fetched. `USDA_API_KEY` is a Worker secret. No secrets in the front end.

## 7. Cross-cutting conventions
Energy stored in integer kcal x10, nutrients in integer milligrams, weights in integer grams x10;
`null` means unknown, never 0. UTC timestamps plus `local_date`. UI hooks: `data-testid`,
`data-*`, accessible names (see `docs/ui-handoff.md`). One check command: `npm run check` =
tsc (3 projects) + prettier + dependency-cruiser (rules in `.dependency-cruiser.cjs` enforce §4-5) +
jscpd + vitest (backend tests in workerd with local D1) + vite build. ESLint size/complexity limits
are pending (needs typescript-eslint, not yet approved; see Known debt). Front-end styles start
from the shared UI library `frontend/src/styles/ui.css` (v1.1.0, copied unchanged).

## 8. Decisions
### D01 2026-12-17 Architecture approved
User approved this document ("ok") after D02-D06. Main choices: Cloudflare Worker + D1 + Hono +
React (same stack as Gym-Trace-App), single user, no paid AI, layered free food databases.

### D02 2026-12-17 No paid AI; rule-based parsing plus layered free databases
User does not want to pay for AI inside the app. Rejected: LLM parsing/estimation.
Consequence: users pick from search results; unknown foods are entered manually and labelled.

### D03 2026-12-17 Hosting and targets (user answers)
Cloudflare Workers + D1, same as 记账App and Gym-Trace-App. Targets: calories only (5 tiers, §6b);
no sodium or sugar targets (nutrients are still recorded and shown).

### D04 2026-12-17 v1 data scope (user answers)
No barcode scanning in v1. China table: hand-entered ~300-item seed, approved. UI text is Simplified
Chinese and English only and no Traditional->Simplified converter is added, so the Taiwan dataset
(Traditional Chinese names) is dropped from v1. Sources: my foods, China seed, HPB SG FoodID, USDA,
Open Food Facts name search, manual entry.

### D05 2026-12-17 Calendar cell markers use emoji (user approved, no mockup round)
Weight ⚖️; tags 🍽️ 聚餐, 🤒 生病, ✈️ 旅行, 🏃 运动日, 🌸 生理期; at most 2 markers then "+N"; full detail
in the day view. Implemented directly in the real app (Codex, visual).

### D07 2026-12-17 First deploy
User asked to deploy. Remote D1 `food-log-app` created in APAC; Worker on workers.dev via
`npm run deploy` (`scripts/deploy.mjs`, same flow as Gym-Trace-App). The scaffold has no data or
login yet; login must land before any personal data is stored.

### D08 2026-12-17 Standing deploy and spec authorisation (user)
User: "做完直接部署上线，不用问我" and "直接做吧，不用给我确认了". Finished batches are deployed with
`npm run deploy` once `npm run check` is green and the flow was exercised in a browser; feature specs
are written to `docs/features/` but not held for confirmation. Still asked first: new dependencies,
data-destroying migrations, secrets/account changes, anything outside the agreed batches.

### D06 2026-12-17 HPB SG FoodID imported by a one-off throttled script (user chose option A)
`scripts/import-hpb` reads the public web tool's JSON backend once, with a delay between requests,
and writes seed SQL; the app never calls HPB at runtime. Attribution with access date and terms link
shown in the app. Rejected: emailing HPB for a bulk file (slow, uncertain).

### D09 2026-12-18 China seed grows to the whole table (user)
The 61-item starter list missed most fruits. User asked for ~2000 items covering Vol. 1 (plant) and
Vol. 2 (animal) of the 6th edition, plus processed foods as far as possible. No legal download
exists, so rows are typed from model knowledge in `scripts/data/cn/*.tsv` (one file per food
group), checked by `build-cn-seed.mjs` (columns, ranges, energy vs macros, unique names) and
imported as `verified = 0` by migration 0005. Search candidates are now ordered (exact, prefix,
shorter name) before the 200-row cut, so short words like "肉" still find the exact food.
Rejected: scraping the official query site (copyrighted, no permission); stopping at ~300 items.


### D10 2026-12-18 HPB rows reconciled against their own published energy
Raw HPB rows are not uniform: carbohydrate includes fibre in some rows (mostly "Borrowed" data) and
excludes it in others, 3 rows carry kJ in the kcal field, and 5 rows contradict themselves (e.g.
Honeydew with shifted columns). `build-hpb-seed.mjs` keeps HPB's published kcal as the reference,
picks the carbohydrate reading whose Atwater estimate is nearer to it, reads kcal as kJ only when that
alone makes it agree, and drops the 5 contradictory rows. Rejected: one global fibre rule (wrong for a
third of rows either way), keeping contradictory rows as "unverified" (a wrong number reaches the diary).
## 9. Open questions
None (all answered 2026-12-17, see D03-D06).

## 10. Known structural debt
| Where | Problem | Size | Planned? |
|---|---|---|---|
| `package.json` / check | No ESLint yet, so code-quality §3 size/complexity limits are not enforced automatically | small | yes, after typescript-eslint is approved |
| `frontend/src/pages/Today.tsx`, `Add.tsx` | Some components over ~60 lines (request state + form markup in one owner, per Codex) | small | when next changed |
| `scripts/data/cn-seed.tsv`, `scripts/data/cn/*.tsv` | ~2200 China foods, values typed from knowledge, unverified (`verified = 0`); kcal mostly derived from macros, so may differ by a few kcal from the book | medium | when the user checks items against the book |
| `frontend` build | One 787 kB client chunk (recharts); lazy-load the Trends route | small | when Trends is next changed |
