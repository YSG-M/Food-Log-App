# Food-Log-App (每日食记)

Personal daily calorie and nutrition log: home-cooked Chinese food plus Singapore hawker food, body
weight, BMI/BMR/TDEE and five calorie-target tiers. Phone-first web app, Simplified Chinese UI, one
user, no paid AI. Runs on Cloudflare Workers + D1.

Architecture and decisions: `docs/ARCHITECTURE.md`. Food data sources: `docs/data-sources.md`.
UI handoff (Codex owns visuals): `docs/ui-handoff.md`. Clickable mockup: `mockup/index.html`.
Progress (Chinese): `docs/PROGRESS-zh.html`.

## Setup
Requires Node.js 20+.

```
npm install
cp .dev.vars.example .dev.vars   # fill in local values; never commit .dev.vars
npm run db:migrate:local         # creates the local tables and the starter food list
```

npm only runs the install scripts allowed in `package.json` `allowScripts` (esbuild, workerd).

## Run
```
npm run dev      # http://127.0.0.1:5174 (Vite + the Worker in workerd, same origin)
```
Health check: `GET /api/v1/health` -> `{"status":"ok"}`.

## Data
China food list: starter rows in `scripts/data/cn-seed.tsv` (already applied, do not change), full list in `scripts/data/cn/*.tsv` (format in its README). Check with `node scripts/build-cn-seed.mjs --check`, rebuild with `node scripts/build-cn-seed.mjs`, commit the TSV and the generated migrations together. Once 0005 is applied remotely, new rows go into a new migration.
Values are marked unverified until checked against the China Food Composition Table.

Singapore HPB list: `node scripts/import-hpb.mjs` downloads SG FoodID once (1 request/s, cached in the git-ignored `scripts/data/hpb-cache/`) into `scripts/data/hpb/hpb-foods.json`; Chinese names live in `scripts/data/hpb/zh-*.tsv` (crId, name, aliases). Check with `node scripts/build-hpb-seed.mjs --check`, build `backend/migrations/0009_seed_hpb.sql` with `node scripts/build-hpb-seed.mjs`. 0009 is applied remotely, so a later refresh needs a new migration. Update `HPB_ACCESSED` in `frontend/src/lib/dataSources.ts` with it.

## Check
```
npm run check    # typecheck, prettier, dependency rules, duplicate finder, tests, build
```
Individual steps: `npm run typecheck`, `format:check`, `deps`, `dup`, `test`, `build`.

## Config
Vars in `wrangler.jsonc`: `APP_TIMEZONE`, `APP_ENV` (anything but `development` means production).
Secrets (local `.dev.vars`, production `wrangler secret put`): `APP_PASSWORD`, `SESSION_SECRET`,
`USDA_API_KEY`.

## Deploy
First time only: `npx wrangler secret put APP_PASSWORD` (the login password; no default exists).
```
npm run deploy   # build, refuse if .dev.vars/.env ended up in dist, apply remote D1 migrations, deploy
```
Production: https://food-log-app.michealyang1994.workers.dev (remote D1 `food-log-app`, APAC).
Rollback: `npx wrangler rollback` (previous Worker version; D1 migrations are not rolled back).
