# Feature: online lookup (batch 4b)

Status: deployed for review (2026-12-18), Cloudflare Worker version `f5b06176`. Standing authorisation D08; user supplied `USDA_API_KEY` (Worker secret).

## Goal
When the local library (my foods, recipes, China seed) has no match, the Add page looks the name up
online in USDA FoodData Central and Open Food Facts, so the user rarely has to type a label by hand.

## Behaviour
1. The user searches on the Add page. Local results show as today.
2. Local search returns nothing (filter "all", non-empty name) -> the page shows
   "本地没找到，正在联网查找…" and calls `GET /api/v1/foods/online?q=<name>` once (never per keystroke).
3. The server asks USDA (Foundation, SR Legacy, Survey/FNDDS; 8 hits) and Open Food Facts
   (search-a-licious name search; 8 hits) in parallel, each with a 6 s timeout, and returns
   `{ items: OnlineHit[], failed: ('usda'|'off')[] }`. Hits without energy are dropped.
4. Each hit shows name, brand (OFF), kcal per 100 g and a source badge (`usda` / `off`).
5. Picking a hit calls `POST /api/v1/foods/online { source, ref }`. The server fetches that one item
   again from the source (it never trusts nutrient values sent by the browser), saves it as a food with
   that source, and returns the normal `Food`. The amount sheet then opens as for a local food.
   Picking the same item twice returns the saved food, no duplicate.
6. Saved online foods appear in later local searches (they are normal foods).
7. Both sources empty -> "所有资料库都没找到" with 手动输入 / 新建菜谱 (unchanged from mockup round 9).

## Scope
Included: the two endpoints, adapters, frontend lib calls, the Add page states (Codex), OFF/USDA
attribution line on the Add page. Not included: barcode scanning (D04), USDA bulk import,
HPB import (separate item), translating Chinese queries to English.

## Edge cases
- Chinese query: USDA usually finds nothing; OFF may. The empty state hints "可以试试英文名".
- `USDA_API_KEY` missing -> USDA is skipped and reported in `failed` (fail closed, no DEMO_KEY).
- A source times out / errors / rate-limits -> its name is in `failed`; the other source's hits still
  show. Both failed -> "联网查找失败，请稍后再试" plus manual entry.
- `q` empty or longer than 50 chars after trim -> 400. `ref` not digits (USDA 1-10 digits, OFF 8-14
  digits) or unknown source -> 400. The item no longer exists upstream -> 404 "找不到这个食物".
- Not logged in -> 401 (session guard). Missing CSRF header on POST -> 403.

## Acceptance criteria
1. `GET /foods/online?q=durian` returns USDA hit "Durian, raw or frozen" with kcal 147 (test with
   stubbed fetch; production smoke).
2. An OFF product with kcal and sodium in g is mapped to kcal and sodium mg (unit test).
3. One source failing still returns the other's hits and lists the failed source (test).
4. POST with a valid ref saves a food with source `usda`/`off`, `verified=true`; a second POST returns
   the same id (test).
5. POST with ref `abc` -> 400; GET with empty q -> 400 (test).
6. No key -> `failed` contains `usda`, no request to USDA is made (test).
7. In the app: search "durian" with no local hit shows online results; picking one opens the amount
   sheet and logs it (manual check in browser).
