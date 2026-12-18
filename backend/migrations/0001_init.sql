-- v1 batch 1: foods, favourites, log entries, settings, auth. Units: energy kcal x10, nutrients mg,
-- amounts grams x10, all integers; NULL = unknown (docs/ARCHITECTURE.md §7).

CREATE TABLE foods (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  aliases TEXT NOT NULL DEFAULT '',          -- space-separated extra search terms
  source TEXT NOT NULL CHECK (source IN ('mine','cn','sg_hpb','usda','off','estimate')),
  source_ref TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL CHECK (kind IN ('ingredient','dish','recipe','packaged')),
  energy_kcal10 INTEGER NOT NULL CHECK (energy_kcal10 >= 0),
  protein_mg INTEGER, fat_mg INTEGER, carbs_mg INTEGER,
  fibre_mg INTEGER, sugar_mg INTEGER, sodium_mg INTEGER,
  portions TEXT NOT NULL DEFAULT '[]',        -- JSON [{"label":"1碗","grams10":1500}]
  verified INTEGER NOT NULL DEFAULT 1,         -- 0 = seed value still to be checked against the source
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX foods_name ON foods(name);

CREATE TABLE favourites (
  food_id TEXT PRIMARY KEY REFERENCES foods(id),
  created_at INTEGER NOT NULL
);

-- Each entry keeps a snapshot of the food's per-100 g values so later food edits never change history.
CREATE TABLE entries (
  id TEXT PRIMARY KEY,
  local_date TEXT NOT NULL,                    -- YYYY-MM-DD in Asia/Singapore
  meal TEXT NOT NULL CHECK (meal IN ('breakfast','lunch','dinner','extra','snack_drink')),
  food_id TEXT NOT NULL REFERENCES foods(id),
  food_name TEXT NOT NULL,
  source TEXT NOT NULL,
  grams10 INTEGER NOT NULL CHECK (grams10 > 0 AND grams10 <= 30000),
  energy_kcal10 INTEGER NOT NULL,
  protein_mg INTEGER, fat_mg INTEGER, carbs_mg INTEGER,
  fibre_mg INTEGER, sugar_mg INTEGER, sodium_mg INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX entries_day ON entries(local_date, deleted_at);
CREATE INDEX entries_food_recent ON entries(food_id, created_at);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE login_failures (
  at INTEGER NOT NULL
);
CREATE INDEX login_failures_at ON login_failures(at);
