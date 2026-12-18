# UI handoff: Food-Log-App mockup (round 1)

Owner of this file: Claude (coordinator). Codex writes only in `## Proposed hook changes` and
`## Codex design notes`. Architecture draft: `docs/ARCHITECTURE.md` (read §1, §3, §6).

## Task for Codex
1. Read `docs/ARCHITECTURE.md` and this file. Give your view on the plan from a UX angle in
   `## Codex design notes` below (what to add, cut or change; keep it short, Chinese is fine).
2. Design and build a **static clickable mockup**: `mockup/index.html` (one self-contained file,
   no CDN, no external fonts or images, UTF-8, opens from disk in Edge). Fake data only.
   Phone-first (design at ~390 px wide, centred on desktop in a phone frame is fine).

## The user's wishes (verbatim intent)
Modern, beautiful, warm, easy to use, few taps, colourful, makes you happy to look at, BUT the key
numbers must be readable at a glance; colour must help finding things, never distract.
User: Chinese living in Singapore; eats mostly home-cooked Chinese food, sometimes hawker food.
UI language: Simplified Chinese.

## Screens to show (switchable inside the mockup)
1. **今天 (Today)**: remaining kcal vs target (the most important number), protein / carbs / fat
   progress, meals 早餐/午餐/晚餐/加餐 with entries and per-meal kcal, quick "+" per meal,
   date switcher.
2. **添加食物 (Add food)**: one search box accepting "话梅30克" style text; tabs or chips for
   最近 / 收藏 / 我的菜谱; results show name, portion, kcal and a **source badge**
   (我的 / 中国成分表 / 新加坡HPB / 台湾 / USDA / 条码 / 估算); amount picker with quick portions
   (1碗, 半碗, 100g, custom) and live kcal preview; confirm button.
3. **我的菜谱 (Recipe builder)**: home dish from ingredients (e.g. 番茄炒蛋: 番茄 200g, 鸡蛋 2个,
   油 10g) -> total and per-serving nutrients, servings count.
4. **趋势 (Trends)**: last 7 days kcal vs target, macro split, optional weight line.
5. Food detail sheet: full nutrients (energy, protein, fat, carbs, fibre, sugar, sodium), source.

Sample foods: 米饭, 番茄炒蛋, 清炒菜心, 红烧肉, 豆浆, 海南鸡饭 (HPB), 叻沙 laksa (HPB),
Kopi C, 话梅, 苹果.

## Agreed hooks (logic will bind only to these; keep names and meaning)
- `data-testid="kcal-remaining"`, `kcal-eaten`, `kcal-target`
- `data-macro="protein|carbs|fat"` on each macro progress element
- `data-meal="breakfast|lunch|dinner|extra|snack_drink"` (extra=加餐, snack_drink=零食饮料; changed round 4) on each meal section; `data-action="add-food"` on its add button
- `data-testid="food-search"` on the search input; `data-food-id` on each result row
- `data-source="mine|cn|sg_hpb|tw|usda|off|estimate"` on each source badge
- `data-testid="amount-input"`, `data-action="confirm-add"`
- `data-testid="recipe-builder"`, `data-ingredient-id` per ingredient row
- `data-screen="today|add|recipe|trends"` on each screen root

## Constraints
- Accessibility: text contrast >= 4.5:1 for numbers and labels; colour is never the only signal.
- Touch targets >= 44 px. Works in light mode; dark mode optional.
- No business logic beyond fake-data switching and simple preview math in the mockup.

## Batch 4c (real app, 2026-12-18) — data source notices on 我的
Why: the Singapore HPB SG FoodID licence requires "a conspicuous notice acknowledging the source"
with a link to the licence, and 2,687 HPB foods (Chinese names, source badge `新加坡 HPB`) are now in
search. The other sources are listed with it so the user sees where every number comes from.
- **Where:** a section on 我的 (`pages/Me.tsx`), e.g. "数据来源与许可", below the existing content.
  Codex decides look, order details and whether it is collapsible (the HPB notice must be readable
  without extra taps beyond opening 我的 or one expand).
- **Data contract:** `DATA_SOURCES` from `frontend/src/lib/dataSources.ts` (Claude-owned, do not edit):
  each item has `id`, `title`, `notice`, optional `link {label, href}`. Render every item; render
  `notice` text as given (the HPB English sentence is the licence wording). Links open in a new tab
  with `rel="noopener noreferrer"`.
- **Hooks:** section `data-section="data-sources"`; each item `data-source-id={id}`.
- **Component:** new presentational `components/DataSources.tsx` (Codex-owned) plus styles; use UI
  library v1.1.0 components (list / fine print) already in `styles/ui.css`.
- **Not included:** no change to search, the Add page or the existing online-results fine print.
- **Acceptance (Codex):** at 390 and 1280 px the section is visible on 我的, all five items render,
  the HPB link opens the terms PDF; `npm run check` green; screenshot in `output/playwright/`.

## Batch 4b (real app, 2026-12-18) — online lookup on the Add page

Spec: `docs/features/v1-batch4-online-search.md`. Mockup: round 9 (`data-search-state` states).
Backend and logic are done (Claude). Codex owns the presentation in `frontend/src/pages/Add.tsx`
(results/empty part) and any new presentational component or CSS; no `fetch` in pages.

Logic to use (do not change it; propose changes below if needed):
- `useOnlineLookup(name, enabled)` from `frontend/src/components/useOnlineLookup.ts`.
  Pass `enabled = true` only when the local "all" search for that name has **finished** and returned
  no items (today's `noMatch` case after `results.data` arrived). It debounces 0.9 s and caches.
  Returns `{ state, items, failed, error, pick }`:
  - `state`: `'idle' | 'searching-online' | 'online-results' | 'none' | 'failed'` — put it on the
    container as `data-search-state` (keep `local` / `empty` for the existing local states; `empty`
    is now only shown while `state` is `idle`, i.e. never for filter all with a name).
  - `items: OnlineHit[]` (`source` 'usda'|'off', `ref`, `name` (often English), `brand|null`,
    `per100g` same shape as `Food.per100g`).
  - `failed`: sources that failed while the other answered (quiet note, e.g. "USDA 暂时没响应").
  - `error`: message when both failed (`failed` state).
  - `pick(hit)` -> `Promise<Food>`: saves the hit; then open the amount sheet exactly like picking a
    local food, carrying the parsed amount from the query (same path as `onSelect(food)`). While
    saving, disable that row; on rejection show `errorMessage(e)` beside the row.
- States and copy (Codex decides the look):
  1. `searching-online`: "本地没找到「X」，正在联网查找…" (live status, `role="status"`).
  2. `online-results`: list of hits, each with name, brand when present, kcal/100 g, source badge
     with `data-source="usda|off"` (USDA / Open Food Facts); `data-action="pick-online"` on each.
     Under the list: "选中后会保存到我的食物" and the attribution line
     "数据来源：USDA FoodData Central（公共领域）· Open Food Facts（ODbL）". Below that keep the
     manual entry / new recipe actions (smaller) in case none fits.
  3. `none`: "所有资料库都没找到「X」", hint "可以试试英文名，如 durian", then 手动输入 / 新建菜谱
     (existing `data-action="manual-entry"` / `new-recipe`).
  4. `failed`: "联网查找失败，请稍后再试" + the same two actions.
- Keep all existing hooks. Verify in Edge at 390 px and 1280 px with `npm run dev`
  (password in `.dev.vars` is for local only; do not print it). Local test words: a nonsense word
  gives `none`; "durian" now finds the local 榴莲 row, so use e.g. "kimchi" or "pocky" for online hits.

## Batch 3 (real app, 2026-12-17) — body data, targets, weight, calendar, trends
Spec: `docs/features/v1-batch3-body-calendar.md`. API + lib: `docs/api-v1.md` (body.ts, calendar.ts, types.ts).
Visual reference: mockup rounds 5 (profile, tiers, weight chart), 6 + 8 (calendar), decision D05 (emoji
markers; use `dayMarkers()`), recharts 3.11.1 is installed for charts. Same file ownership as before.
1. 我的: 身体资料 form (`ACTIVITIES` with hints, `SEXES`, `validateProfile`, `saveProfile`); body numbers card
   (BMI + category, BMR, TDEE, avg7) or "请先填写身体资料" when `!body.complete`; 目标 section with the five
   `TIERS` and their kcal from `body.targets.tiers` (clamped -> short note), selected state not colour-only,
   protein range on 增肌, "每周一自动更新 · 上次 <computedAt>", previous-week change, "现在重新计算"
   (`recalcTargets`). Selecting a tier = `saveProfile({...profile, tier})`. The old fixed-target field stays
   only as the fallback while the profile is incomplete.
2. Today: "记录体重" (always this label) opens a small sheet (`validateKg`, `logWeight`, delete via
   `deleteWeight`); shows `day.weightKg` when set. Day tags + note editor (chips from `TAGS`, note ≤ `NOTE_MAX`,
   `saveDayNote`) for the shown date.
3. 日历 tab (`/calendar`, `/calendar/:month`): month grid with kcal, `STATUS_LABEL[status]`, markers from
   `dayMarkers(weightKg !== null, tags)` (max 2 + "+N"), legend, month summary, week subtotals; tap a day ->
   `/?date=YYYY-MM-DD` (Today for that date). Month nav with `addMonths`.
4. 趋势 tab (`/trends`): 7/30/90 switch, kcal vs target chart, average macros, weight chart (points + avg7
   line), change vs 7/30 days, tag filter chips.
Hooks: `data-screen="calendar|trends|me"`, `data-testid="month-summary|week-summary|weight-chart|bmi|bmr|tdee|weight-today|tag-filter"`,
`data-day-status`, `data-has-weight`, `data-tier`, `data-action="log-weight|recalc-targets|edit-day-tags"`.
Owner: 2026-12-17-batch3-ui-codex.

## Batch 2 (real app, 2026-12-17) — recipes
Spec: `docs/features/v1-batch2-recipes.md`. API + lib: `docs/api-v1.md` (recipes.ts, amounts.ts). Visual
reference: mockup rounds 3 and 6/7 (recipe editor, serving info, amount sheet modes). Same file ownership
as batch 1 (Codex: App.tsx, pages/, components/, styles/; Claude: lib/, backend/).
1. 我的 -> 我的菜谱 section: `listRecipes()`; rows show name, servings, kcal per serving; "新建菜谱".
   Routes: `/recipes/new`, `/recipes/:id` (editor).
2. Editor: name, ingredient search (reuse `searchFoods`; hide `kind === 'recipe'` hits), each ingredient
   amount via its portions or grams (`startingAmount` helps), remove, servings, optional 熟重, live
   whole/per-serving totals (compute in the page with `previewNutrients` per ingredient; the saved
   `Recipe` from the server is authoritative), `validateRecipe` before `createRecipe`/`updateRecipe`.
   From Add (no match) offer "新建菜谱": after saving return to Add with the recipe selected, same meal.
3. Amount sheet: when `food.recipe` exists show modes 按整盘比例 / 按份数 / 按克数 (grams only when
   `recipe.cookedG !== null`), batch ×1/×1.5/×2, `servingLine()`, and convert with
   `recipePortionToGrams()`; the saved entry uses the resulting grams. Each option shows its kcal.
4. Replace `startingAmount` in `pages/Add.tsx` with the one from `lib/amounts.ts` (Codex proposal accepted;
   the lib version also scales "2碗" from the 1碗 portion and accepts ml).
Hooks (keep): `data-testid="recipe-builder"`, `data-ingredient-id`, `data-action="save-recipe|new-recipe|add-ingredient|remove-ingredient"`,
`data-testid="recipe-servings|recipe-cooked-weight|serving-info|batch-multiplier"`, `data-portion-mode="share|servings|grams"`.
Owner: 2026-12-17-batch2-ui-codex.

## Batch 1 (real app, 2026-12-17) — Login, Today, Add, amount sheet, entry edit, 我的
Spec: `docs/features/v1-batch1-log-today.md` (confirmed). API + front-end functions: `docs/api-v1.md`.
Visual reference: the approved mockup `mockup/` (rounds 1-9) and decisions D05 (emoji markers, later batch).
UI library: `frontend/src/styles/ui.css` v1.1.0 (copied unchanged; Codex owns it and any project CSS).
Keep the approved fresh mint palette as a recorded deviation.

**Codex owns**: `frontend/src/App.tsx` (routes, shell, bottom tab bar), `frontend/src/pages/**`,
`frontend/src/components/**`, `frontend/src/styles/**`, `frontend/index.html`, `frontend/public/**`.
**Claude owns**: `frontend/src/lib/**` (all API calls, validation, dates, meals, preview math) and `backend/**`.
Pages import only from `frontend/src/lib/`; never call `fetch` directly; no business rules in pages
(use `validateGrams`, `defaultMealForTime`, `previewNutrients`, `MEALS`, `mealName`, `formatDateLabel`).
If a page needs a lib function that does not exist, write it under "Proposed hook changes" and tell Claude.

Screens and flows (batch 1 only; tabs 日历/趋势 and the 我的 sections from later batches show a simple
"即将推出" placeholder):
1. App shell: on load `checkSession()`; false -> Login page; `setUnauthorizedHandler` -> Login page,
   then return to the previous route after login. Routes: `/` Today, `/add` Add (query `meal`, `date`),
   `/me` 我的, `/login`.
2. Login: password field, submit, error text from `ApiError.message`.
3. Today: as mockup (date switcher, remaining/eaten/target, macros, five meals with entries, "+" per
   meal, central "+"). Entry tap -> edit sheet (change amount, change meal, delete with 5 s undo via
   `deleteEntry` / `restoreEntry`). Unknown values show "—"; when `day.partlyUnknown` say "部分未知".
4. Add: search box (debounce ~300 ms, call `searchFoods(q, filter)`), chips 最近/收藏/全部, result rows
   with source badge; `query.amount` pre-fills the amount sheet; no hits -> manual entry form
   (label mode / estimate mode, `createManualFood`). Online search and recipes are later batches:
   no 新建菜谱 / 扫条码 actions yet.
5. Amount sheet: food portions + 100 g quick options, custom grams, live preview, meal picker, confirm
   (`addEntry`); errors shown inline, sheet stays open on failure. Favourite toggle (`setFavourite`).
6. 我的: daily kcal target number (`getSettings` / `saveSettings`, 800–6000), logout.
Hooks: keep the agreed `data-*` hooks from earlier rounds where the element exists in batch 1.
Owner: 2026-12-17-batch1-ui-codex.

## Decision 2026-12-17 (no mockup round): calendar markers and barcode
- Calendar cell markers become emoji (ARCHITECTURE.md D05): ⚖️ weight; 🍽️ 聚餐, 🤒 生病, ✈️ 旅行, 🏃 运动日,
  🌸 生理期; max 2 then "+N". Apply when building the real app; mockup not updated.
- No barcode in v1 (D04): drop the "扫条码" action from the no-match state in the real app.

## Round 9 (2026-12-17) online search states + mockup split for parallel work
Logic decided by Claude (ARCHITECTURE.md §3 "Search flow"): local sources first; on no local match the
app automatically searches online (Open Food Facts name search, USDA API); manual entry only when every
source returns nothing (user question, screenshot `.agent-wiki/summaries/r9-manual-entry.png`).
1. **Search states in Add** (`data-search-state="local|searching-online|online-results|none"`):
   local results as today; when none, an inline "本地没找到，正在联网查找…" state (demo: ~1 s fake delay),
   then online hits with their source badge (`off` / `usda`) and a note that a picked hit is saved to
   我的食物; only when online also finds nothing: "所有资料库都没找到" with 手动输入 / 新建菜谱 / 扫条码 (stub).
   Demo: "好丽友派" -> online OFF hit; "外婆腌菜" -> nothing -> manual.
2. **Manual entry** gets a one-line reason at the top: "所有资料库都没找到，请照包装营养标签填写".
3. **Split the mockup for parallel work** (structure only, behaviour unchanged): mockup/index.html keeps
   markup shell; move styles to mockup/css/*.css and scripts to mockup/js/<screen>.js (today, add,
   recipe, calendar, trends, me, shared data/state), loaded as classic scripts so it still opens from
   disk (no ES modules over file://, no build). Keep ui.css. Each screen file should be editable alone.
Owner: 2026-12-17-mockup-r9-codex.

## Round 8 (2026-12-17) calendar cell clarity
User could not tell what the tiny "重" under "低于" meant (screenshot `.agent-wiki/summaries/r8-calendar-cell.png`).
Done by Claude (logic): status rule is now ±10 % (ARCHITECTURE.md §6b) via `targetStatus()`; labels are
未记录 / 未达标 / 达标 / 超标; month summary shows "达标 / 超标 / 未达标".
For Codex (visual):
1. Replace the text markers "重" and "签" with clear small icons (e.g. a scale for weight, a tag for tags),
   inline SVG, no external assets. Keep `data-has-weight` and the aria-label wording.
2. Add a compact legend above or below the grid explaining the icons and the four statuses.
3. Give the cell a clear hierarchy: day number, then kcal, then status; icons in a corner, not stacked
   under the status. Must stay readable at 390 px (7 columns). Status never colour-only.
Owner: 2026-12-17-mockup-r8-codex.

## Round 7 (2026-12-17) library, auto-calculation, eating out (do together with Round 6)
1. **Shared UI library** `~/.claude/ui-library` v1.0.0 (agent-workflow §11.4), built from Kugga and
   Expense Tracker, which the user asked to borrow from. Copy `ui.css` to `mockup/ui.css`, load it
   locally, use STYLE.md components. The user-approved fresh mint palette (round 2) stays as a project
   deviation; record version and deviations in "Codex design notes".
2. **Spacing**: Add empty state "没有找到食物" needs space between its divider and the buttons
   (screenshot `.agent-wiki/summaries/r7-empty-state-spacing.png`); fix similar dividers elsewhere.
3. **Numbers come from the food databases, never typed when avoidable.** Rule: every nutrient
   value shown is computed from a food's per-100 g (or per-serving) data from the bundled databases
   (中国成分表 / 新加坡HPB / 台湾 / USDA) or Open Food Facts; the user types only amounts.
   - **Manual entry** is the last resort, reached only when search finds nothing (screenshot
     `r7-manual-entry.png`). It asks for **per-100 g** values from a nutrition label (热量 required;
     蛋白质/脂肪/碳水/钠 optional) plus the amount eaten, and shows the computed totals live.
     A second mode "直接估总热量" is allowed and is labelled 估算. Saved manual foods go to 我的食物.
     Hooks: `data-manual-mode="label|estimate"`, `data-testid="manual-per100-kcal"`.
   - **New recipe** starts empty (screenshot `r7-new-recipe.png`: a new 辣椒炒肉 wrongly showed
     番茄炒蛋's ingredients). "＋添加食材" opens an ingredient search over the same databases
     (`data-action="add-ingredient"`); each ingredient row shows its source badge; amounts can be
     removed (`data-action="remove-ingredient"`). Totals update live; "—" only when no ingredient.
     Demo: 辣椒炒肉 = 猪肉 200g, 青椒 150g, 蒜 10g, 油 15g, 生抽 10g.
4. **Eating out** (user question): searching "鸡饭" shows the HPB dish 海南鸡饭 with its per-plate
   value. The amount sheet for a dish (not a recipe) offers 1 份 (标准一盘, per HPB), 半份, 大份 (×1.5),
   custom, and grams; it states "1 份 = HPB 标准一盘 ≈ 607 千卡". Chain-restaurant items not in any
   database: pick the closest dish, or manual entry from the shop's published nutrition.
   Demo dishes: 海南鸡饭 607, 叻沙 589, 炒粿条 744, 鱼片米粉汤 362, 椰浆饭 644, Kopi C 120 (per serving,
   illustrative; real values come from HPB at import). Hook `data-food-kind="dish|ingredient|recipe|packaged"`.
Owner: 2026-12-17-mockup-r67-codex.

## Round 6 (2026-12-17) calendar additions + recipe portion context
Already done by Claude (logic): the Today weight button always reads "记录体重".
1. **Calendar** (user chose A, B, C, D, F):
   - A. Month summary above the grid: average daily kcal, days on target / over target, days logged
     (`data-testid="month-summary"`).
   - B. Per-week subtotal at the end of each week row: average kcal that week and weight change vs the
     previous week (`data-testid="week-summary"`). Fits 390 px; if it cannot, show it as a row under
     the week instead of a column.
   - C. Weight marker on days with a weight record; value visible in the day view (`data-has-weight`).
   - D. Day tags and note: presets 聚餐, 生病, 旅行, 运动日, 生理期 plus a free-text note (max 200
     chars). Set from the day view (`data-action="edit-day-tags"`, `data-tag="<name>"`); tagged days
     show a small marker on the grid; Trends gets a simple tag filter (`data-testid="tag-filter"`).
   - F. Days with no food entries show "未记录" (not colour only) and are excluded from every
     average (month summary, week subtotal, trends). `data-day-status="unlogged|under|on|over"`.
2. **Recipe portion context in the amount sheet**: always state what one serving is, e.g.
   "这盘 = 2 人份 · 1 份 = 半盘 · 213 千卡/份" (`data-testid="serving-info"`). Each quick option shows
   its kcal (e.g. "0.5 份 · 107"). When the batch multiplier is ×2, the line updates
   ("这次做了 ×2 = 4 人份 · 1 份仍是 1 人的量"). In 按整盘比例 mode, show the equivalent servings
   ("1/2 盘 = 1 份"). Same info at the top of the recipe editor.
Keep palette, all other hooks and flows. Owner: 2026-12-17-mockup-r6-codex.

## Round 5 (2026-12-17) body metrics and target tiers (rules: docs/ARCHITECTURE.md §6b)
1. **设置 / 我的 -> 身体资料**: height (cm), sex, birth year, activity level (4 options with plain
   descriptions), current weight. Hooks: `data-testid="profile-height|profile-sex|profile-birth-year|profile-activity"`.
2. **Daily weight**: on Today a small "记录体重" entry for that day (shows today's value once logged;
   editable). Hooks: `data-testid="weight-today"`, `data-action="log-weight"`. Calendar day view shows it too.
3. **Weight curve in 趋势**: daily points + 7-day average line, 30/90-day switch, change vs 7 and 30
   days ago. Hook `data-testid="weight-chart"`.
4. **Body numbers card** (in 我的, and a compact version in 趋势): BMI with category text
   (Asian cut-offs), BMR, TDEE (每日消耗). Hooks `data-testid="bmi|bmr|tdee"`.
5. **Target tiers**: show all five with app-calculated kcal: 减重 0.5kg/周, 减重 1kg/周, 维持, 增重, 增肌
   (增肌 also shows protein target). User selects one (`data-tier="lose_0_5|lose_1|maintain|gain|muscle"`,
   selected state not colour-only). If a tier is clamped at the floor, show a short note.
   Show "每周一自动更新 · 上次 12月15日" and last change ("上周 1,780 → 本周 1,760 千卡"), plus
   "现在重新计算" (`data-action="recalc-targets"`). Today's kcal-target uses the selected tier.
Demo numbers must follow §6b formulas (e.g. 男, 172 cm, 1990, 轻度活动, 7-day avg 70.4 kg).
Keep palette, all other hooks and flows. Owner: 2026-12-17-mockup-r5-codex.

## Round 4 (2026-12-17) user feedback (Claude decided the data/flow; Codex decides the look)
1. **Five meal types**: 早餐, 午餐, 晚餐, 加餐, 零食饮料. Hook values
   `data-meal="breakfast|lunch|dinner|extra|snack_drink"`. Today shows all five sections
   (empty ones compact, still with their "+").
2. **Choose the meal in the amount sheet**: a visible meal selector (5 options) above the confirm
   button, hook `data-testid="meal-picker"` with `data-meal-option="<value>"` per option.
   Default = the meal whose "+" was tapped; from the central "+" default by time of day
   (before 10:30 早餐, 10:30-14:30 午餐, 14:30-17:00 加餐, 17:00-21:00 晚餐, else 零食饮料).
   Confirm button text follows the selection ("添加到午餐 · 174 千卡").
3. **Five bottom tabs with "+" exactly centred**: 今天 | 日历 | + | 趋势 | 我的.
   New screen `data-screen="calendar"`: month view, each day shows kcal vs target status
   (not colour only), tap a day -> that day's Today view; on a past day an action
   "复制这天到今天" (`data-action="copy-day"`) and per meal "复制这一餐" (`data-action="copy-meal"`).
Keep palette and all other hooks. Owner: 2026-12-17-mockup-r4-codex.

## Round 3 (2026-12-17) user-approved flow changes (Claude decided the flow; Codex decides the look)
Problem: Recipe screen had its own "添加一份到所选餐别" button, a second logging path duplicating Add.
1. **One logging path only.** Logging happens through each meal's "+" on Today and a prominent
   central "+" in the bottom nav (opens Add). Saved recipes are picked in Add -> "我的菜谱" like any food.
2. **Recipe screen only creates/edits recipes.** Its primary button is "保存菜谱"; remove any
   "add to meal" action there. Show a recipe list + "新建菜谱".
3. **Bottom nav:** 今天 | + (添加, central/prominent) | 趋势 | 我的. "我的" screen holds 我的菜谱,
   我的食物, 目标设置 (entries/list; 目标设置 may be a simple static stub).
4. **Add with no match:** show "新建菜谱" and "手动输入" actions; after creating a recipe the user
   returns to Add with it selectable.
5. **Recipe portion model:**
   - A recipe records the whole dish as actually cooked (e.g. 番茄 300g, 鸡蛋 3个, 油 15g, 糖 5g)
     plus "一盘约 N 人份" (servings). Show whole-dish and per-serving nutrients.
   - Optional "熟重" (cooked total weight, g); when filled, logging by grams is possible.
   - When logging a recipe in Add, the amount sheet offers: share of the plate (全部 / 1/2 / 1/3 / 1/4),
     or servings (1份, 0.5份, 1.5份, custom), or grams if 熟重 is set; plus an optional
     "这次做了 ×1 / ×1.5 / ×2" batch multiplier. Live kcal preview as before.
New hooks: `data-screen="me"`; `data-action="save-recipe"`, `data-action="new-recipe"`,
`data-action="manual-entry"`; `data-testid="recipe-servings"`, `data-testid="recipe-cooked-weight"`;
`data-portion-mode="share|servings|grams"`; `data-testid="batch-multiplier"`.
Keep the round-2 palette and all existing hooks. Owner: 2026-12-17-mockup-r3-codex.

## Round 2 (2026-12-17) user feedback
- User: "background的颜色太闷了，不清爽，不愉悦" — the background colour feels dull/heavy, not fresh,
  not cheerful. Make the page background (and any large surface tints) feel fresh, light, bright and
  happy, while keeping the warm, colourful character and the at-a-glance readability of key numbers.
- Change only what is needed for this; keep layout, flows and all hooks. Re-check contrast >= 4.5:1.
- Owner: 2026-12-17-mockup-r2-codex. Same files as round 1.

## Proposed hook changes
No hook changes proposed for round 1.

Batch 1 integration proposal: expose a parsed-portion-to-grams helper from `frontend/src/lib/`
if conversion beyond explicitly stored portions is needed. The amount sheet currently applies
parsed grams and exact portion labels, including an explicit half portion. For units with
no matching portion, it asks for grams and preserves the parsed quantity in the prompt.

## Codex design notes
- Keep remaining kcal as the largest number on Today. Put eaten and target beside it, with compact macro totals and a clearly labelled add button on each meal.
- Open meal-specific Add on Recent. Keep food name, portion and kcal together, with a readable source badge on both results and logged entries. Carry quantities such as “话梅30克” into the amount sheet and show the destination meal before confirmation.
- Add an editable serving count and show whole-dish and per-serving nutrients side by side. Display unknown nutrient values explicitly in food details.
- Keep Trends focused on the seven-day calorie comparison and macro split for this round. Defer the optional weight chart until there are weight records to display.
- Round 2 uses a near-white page, a pale mint calorie card with dark green figures, and mint and soft yellow around the desktop frame. The macro tiles keep distinct mint, yellow and peach fills. The empty search hint and disabled amount prompt use readable text colors so the instructions stay legible.
- Round 3 keeps the palette and puts a large Add button in the center of the bottom bar. The amount sheet shows the destination meal and a live preview for plate share, servings, or grams when cooked weight is available. The batch multiplier scales the whole plate for shares and sets the available quantity for servings or grams. Saving a recipe from an empty search returns to the selected meal and focuses the new recipe. The recipe library is under My.
- Round 4 keeps empty meal sections compact, moves the five meal choices above the amount sheet's confirmation button, and aligns Add with the center of the five-tab bar. The calendar shows kcal and a written goal status. Copying a meal or day appends its entries to today under the original meal types and opens today.
- Round 5 adds editable body details in My and a weight sheet for the open diary date. Trends pairs daily dots with a 7-day average line and a text view of the records. Target settings shows all five tier values, the selected tier in text, and a note when the calorie floor applies.

### Round 6/7 notes

- The month summary counts recorded days at or below their target as within target. Each Monday–Sunday subtotal sits below the week so the seven day buttons stay at least 44 px wide at 390 px. Weekly weight change compares the mean of available weights with the previous week's mean. Food averages use recorded days, including a recorded zero, and omit dates with zero entries.
- The calendar uses written weight and tag markers. The diary day opens the tag and 200-character note editor. The Trends tag filter covers the seven-day calorie chart, average and macro split. The separate weight chart retains its own 30/90-day range. Tags and edits last for the current mockup session.
- The recipe editor starts with an empty ingredient list and searches the mockup food catalog. Each ingredient names its source. The editor and amount sheet explain the serving size. Quick portions show their energy, and a batch multiplier changes plate shares while preserving the energy of one person's serving.
- Manual entry opens from an empty search. It scales per-100 g label values by the amount eaten and shows unknown optional nutrients explicitly. Direct total energy entry carries an estimate badge. HPB demo dishes show their reference serving, with half, large, custom and gram options. Fixture values are illustrative.

#### Reference study

- Shared UI library v1.0.0 is copied unchanged and loaded locally. The mockup uses the page base, fields, badges, empty state and notice styles. Local overrides retain the approved mint, soft yellow and peach palette, light-only theme, compact navigation labels and bottom sheet placement.
- Expense Tracker's safe-area bottom navigation and value-first comparison patterns fit frequent phone use. The calorie average remains a compact summary with a weekly line below each calendar row. The expense chart layout and category hierarchy were left out because the diary already has a weekly calorie chart and date cells need their own space.
- Kugga's inset row separators, aligned labels and short source badges inform the food and ingredient lists. Search and empty-state spacing follow its grouped controls. The desktop sidebar and blue-to-violet actions were left out to preserve the diary's single-column layout and approved mint palette.

### Round 8 notes

- Each calendar cell presents the date, kcal and a written status in three rows. Inline scale and tag icons sit at the top right. The legend names both icons and describes the four calorie states, including the inclusive 90–110% range for 达标. The seven date columns keep 44 px minimum touch targets at 390 px. The existing weight marker attribute and accessible day labels still expose the record details.

### Round 9 notes

- Add shows local matches immediately. A local miss shows a live status while a one-second timer simulates the online lookup. 好丽友派 and 燕麦片 illustrate the Open Food Facts and USDA source badges. Choosing either saves it to 我的食物 for the current mockup session, even if the amount sheet is closed without logging it.
- An online miss shows the three recovery actions. The barcode action shows an inline demo message. Manual entry preserves the search term and any typed gram amount, with the nutrition-label reason directly below its title.
- `mockup/index.html` owns the screen and dialog markup. It loads the pinned `ui.css`, the local stylesheets and the classic scripts in order for direct `file://` use.

| Screen or responsibility | JavaScript under `mockup/js/` | Styles under `mockup/css/` |
|---|---|---|
| Shared fixtures, diary state, nutrition and target calculations | `shared.js` | `shared.css` for tokens, shell and reusable controls |
| Navigation and announcements | `app.js` | `shared.css` |
| 今天, daily weight and day tags | `today.js` | `today.css` |
| 日历 and weekly summaries | `calendar.js` | `calendar.css` |
| 添加食物, search and manual entry | `add.js` | `add.css` |
| Amount and food-detail sheet | `amount.js` | `add.css` and `shared.css` |
| 菜谱 library, editor and ingredient search | `recipe.js` | `recipe.css` |
| 趋势, calorie and weight charts | `trends.js` | `trends.css` |
| 我的, profile, goals and saved foods | `me.js` | `me.css` |

### Batch 1 implementation

- The real app layers the approved light mint, yellow and peach palette over UI library v1.1.0.
  The diary keeps the centered phone-width layout on desktop, with a centered Add button in the
  five-tab bar. The calorie ring shows percent of the daily target. Macro bars show each macro's
  share of known macro grams.
- Empty search opens on Recent. Typing from an empty search selects All. A miss in All offers
  manual label or estimate entry. Saving a manual food opens the same amount sheet used for search
  results, with the entered grams and the selected meal carried forward.
- Native dialogs preserve keyboard focus and show errors beside the relevant controls. Entry
  deletion exposes an Undo action for five seconds. Add and edit both use the shared grams validator.

### Batch 2 implementation

- The recipe library uses the existing grouped list and shows servings and saved kcal per serving.
  The editor pairs an ingredient picker with a side-by-side whole-plate and per-serving preview.
  Ingredient rows show their source and offer stored portions alongside a gram input.
- A new recipe opened from an empty search carries the name, date and meal forward. Saving opens
  the new recipe's amount sheet on the original date and meal. The amount sheet uses the same
  mint palette, highlights the active mode and portion, and explains the servings in a scaled batch.
- The draft uses the ingredient nutrient previews. The recipe library and logging sheet use the
  saved values; server rounding can make the saved kcal differ slightly from the draft.

### Batch 3 implementation

- The profile, tier list and daily sheets use UI library v1.1.0 with the existing diary palette.
  The activity description appears beneath the selected level. Saved weight and notes appear on
  their diary date, and tier rows show both the selection label and calculated value.
- The Monday-first month grid uses written statuses, emoji markers and weekly subtotals. Future
  dates remain visible and inactive, consistent with the diary date limit. Current and past dates
  link to their daily record.
- Trends compares intake bars with a dashed target line and plots weight points with the 7-day
  average. The tag chips filter intake and macro summaries. Weight follows the date range,
  consistent with the current API.
