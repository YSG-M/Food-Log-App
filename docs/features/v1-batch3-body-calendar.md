# Feature spec: v1 batch 3 — body data, targets, weight, trends, calendar

Status: written 2026-12-17; no confirmation needed (ARCHITECTURE.md D08). Behaviour = approved mockup
rounds 5, 6, 8 and decision D05; rules = ARCHITECTURE.md §6b.

## Behaviour
1. 我的 -> 身体资料: height (cm), sex, birth year, activity (4 levels with descriptions). 目标: the five
   tiers with app-computed kcal, pick one; "每周一自动更新 · 上次 <date>", last change, "现在重新计算".
   Body numbers: BMI + category (Asian cut-offs), BMR, TDEE, 7-day average weight.
2. Weight: "记录体重" on Today (and the calendar day view) for that date; edit = same action; delete.
3. Today's target = the selected tier of the week containing that date (falls back to the fixed
   target in 我的 while the profile is incomplete).
4. 日历 (month): each day shows kcal and status 达标/超标/未达标/未记录 (±10 %), emoji markers
   (⚖️ weight; 🍽️ 聚餐 🤒 生病 ✈️ 旅行 🏃 运动日 🌸 生理期; max 2 then "+N"); month summary (average kcal over
   logged days, on/over/under counts, logged days); per-week subtotal (average kcal, weight change vs
   previous week). Tap a day -> that day's Today view, where tags and a note (≤ 200 chars) can be set.
5. 趋势: last 7/30/90 days kcal vs target, average macros, weight points + 7-day average line, change vs
   7 and 30 days ago; optional tag filter (only days with that tag).

## Rules (server, `goals/compute.ts` pure)
- age = current Singapore year − birth year. BMR Mifflin-St Jeor; TDEE = BMR × 1.2/1.375/1.55/1.725.
- Weight for targets = average of weights logged in the 7 days ending on the calculation date; none ->
  latest weight ever; none -> targets unavailable.
- Tiers: lose_0_5 = TDEE−550, lose_1 = TDEE−1100, maintain = TDEE, gain = TDEE+500, muscle = TDEE+250
  (protein 1.6–2.2 g/kg). Never below max(BMR, 1500 male / 1200 female); clamped tiers are flagged.
- Weekly row per Monday (Asia/Singapore) computed on first read of the week; "现在重新计算" recomputes the
  current week's row. History shows previous week's selected-tier kcal.
- Day status: no entries -> unlogged (excluded from every average); else ±10 % of that day's target.

## Edge cases
Height 100–250 cm, birth year 1900–(current−10), weight 20–300 kg (1 decimal), unknown tag, note > 200
chars, month outside 2020-01..current+1 -> 400 with Chinese message. Incomplete profile -> body numbers
null and UI says "请先填写身体资料".

## Acceptance criteria
1. 男, 172 cm, born 1990, light, 7-day avg 70.4 kg (in 2026): BMI 23.8 (中等风险), BMR 1604, TDEE 2206,
   tiers 1656 / 1604 (clamped) / 2206 / 2706 / 2456, protein 113–155 g — unit test of compute.
2. Logging weights updates the 7-day average; recalc changes the current week only; previous week kept — vitest.
3. Today's targetKcal follows the selected tier — vitest.
4. Calendar month: averages skip unlogged days; status boundaries 89.9/90/110/110.1 % — vitest.
5. Tags/note save and appear in calendar markers; trends tag filter returns only tagged days — vitest.
6. Browser: set profile, pick tier, log weight on Today, see calendar markers and trends chart.
7. `npm run check` green; deployed and smoke-checked.
