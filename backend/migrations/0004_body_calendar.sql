-- v1 batch 3: profile, weights, weekly targets, day tags/notes.
CREATE TABLE profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),       -- single user, single row
  height_mm INTEGER CHECK (height_mm IS NULL OR height_mm BETWEEN 1000 AND 2500),
  sex TEXT CHECK (sex IS NULL OR sex IN ('male','female')),
  birth_year INTEGER,
  activity TEXT CHECK (activity IS NULL OR activity IN ('sedentary','light','moderate','active')),
  tier TEXT NOT NULL DEFAULT 'maintain' CHECK (tier IN ('lose_0_5','lose_1','maintain','gain','muscle')),
  updated_at INTEGER NOT NULL
);

CREATE TABLE weights (
  local_date TEXT PRIMARY KEY,                 -- YYYY-MM-DD Asia/Singapore
  grams INTEGER NOT NULL CHECK (grams BETWEEN 20000 AND 300000),
  updated_at INTEGER NOT NULL
);

-- One row per Monday (Asia/Singapore): the five tiers computed that week (ARCHITECTURE.md §6b).
CREATE TABLE weekly_targets (
  week_start TEXT PRIMARY KEY,
  weight_grams INTEGER NOT NULL,
  data TEXT NOT NULL,                          -- JSON: tiers, clamped flags, protein range, bmr, tdee
  computed_at INTEGER NOT NULL
);

CREATE TABLE day_notes (
  local_date TEXT PRIMARY KEY,
  tags TEXT NOT NULL DEFAULT '',               -- comma-separated DayTag ids
  note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 200),
  updated_at INTEGER NOT NULL
);
