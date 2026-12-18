# Feature spec: v1 batch 1 — login, food log, Today, Add food

Status: **confirmed by the user 2026-12-17** ("直接做吧", after reviewing the mockup).
Behaviour follows the approved mockup (`mockup/index.html`, rounds 1-9) and `docs/ARCHITECTURE.md`.

## Goal
The user can sign in on the phone, search a food, pick meal and amount, and see today's calories and
macros. This is the smallest useful daily loop; later batches build on it.

## Behaviour
1. **Login**: one password (Worker secret `APP_PASSWORD`). Wrong password -> "密码不对"; 5 wrong tries in
   15 min -> "请 15 分钟后再试". Session lasts 30 days. Logout in 我的.
2. **Today** (`/`): date switcher (default today, Asia/Singapore); remaining kcal (largest number), eaten,
   target; protein / carbs / fat totals; five meals 早餐 午餐 晚餐 加餐 零食饮料, each with its entries
   (name, amount, kcal, source badge) and a "+". Until batch 3 the target is a fixed 2,000 kcal that
   the user can change in 我的 (simple number).
3. **Add food**: one search box; "话梅30克" style text fills name and amount. Searches 我的食物, recent
   foods and the China seed list (first ~60 common items in this batch; the full ~300 and HPB/USDA come
   in batch 4). Result rows: name, default portion, kcal, source badge. Chips 最近 / 收藏 / 全部.
4. **Amount sheet**: quick portions (food's own portions, e.g. 1碗/半碗, plus 100 g), custom grams,
   live kcal and macro preview, meal picker (default: the meal whose "+" was tapped, else by time of
   day), confirm -> entry saved with a nutrient snapshot.
5. **Edit / delete an entry**: tap an entry -> change amount or meal, or delete (with undo for 5 s).
6. **Favourite** a food from its detail view.
7. **Manual entry** when nothing is found: per-100 g label values (kcal required) + grams, or
   "直接估总热量" (labelled 估算); saved to 我的食物.

## Not included (later batches)
Recipes (batch 2); body data, BMI/BMR/TDEE, 5 target tiers, weight, trends, calendar (batch 3);
full China seed, HPB import, USDA import, online lookup (batch 4); copy meal/day; PWA install.

## Edge cases and errors
- Amount 0, negative, > 3,000 g, or not a number -> "请输入 1–3,000 克", nothing saved.
- Search text empty -> show 最近; > 50 characters -> trimmed.
- Network / server error on save -> "没保存成功，请重试", the sheet stays open with the input.
- Session expired -> back to login, then to the page the user was on.
- Food with unknown nutrients -> shown as "—", totals count only known values and say "部分未知".
- A day with no entries -> each meal shows its "+" only; remaining = target.

## Acceptance criteria
1. Without a session every `/api/v1/*` except login and health returns 401 — vitest.
2. Wrong password 5 times in 15 min -> 6th attempt rejected even with the right password — vitest.
3. "话梅30克" parses to name 话梅, 30 g; "米饭 1碗" to 米饭, 1 碗 — unit test of `parse/`.
4. Logging 150 g 米饭 to 午餐 shows 174 kcal on the entry and adds 174 to 已吃 — vitest + browser.
5. Editing a food's nutrients later does not change an existing entry's kcal (snapshot) — vitest.
6. Changing the date shows that day's entries only (Asia/Singapore day boundary) — vitest.
7. Entry with amount 0 or 3,001 g is rejected by the API with a 400 and the UI message above — vitest + browser.
8. Delete then undo within 5 s restores the entry — browser.
9. Works at 390 px and desktop in Edge, no console errors — browser (Codex visual acceptance).
10. `npm run check` green; deployed version passes the health check and a login smoke test.

## Split of work
Claude: schema + migrations, auth, parse, foods search, log API, `frontend/src/lib` (API calls, state,
validation). Codex: pages and components for Login, Today, Add, amount sheet, entry edit, 我的 (target
number + logout), from the mockup and `ui.css` v1.1.0, bound through the hooks in `docs/ui-handoff.md`.

## Open questions
None, unless the user changes something above.
