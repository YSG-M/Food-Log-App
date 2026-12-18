-- v1 batch 2: recipes. A recipe is a food (kind 'recipe', source 'mine') plus these rows.
CREATE TABLE recipes (
  food_id TEXT PRIMARY KEY REFERENCES foods(id),
  servings INTEGER NOT NULL CHECK (servings BETWEEN 1 AND 20),
  cooked_g10 INTEGER CHECK (cooked_g10 IS NULL OR cooked_g10 BETWEEN 10 AND 200000),
  dish_g10 INTEGER NOT NULL CHECK (dish_g10 > 0)   -- cooked weight if set, else sum of ingredients
);

CREATE TABLE recipe_ingredients (
  recipe_id TEXT NOT NULL REFERENCES recipes(food_id),
  position INTEGER NOT NULL,
  food_id TEXT NOT NULL REFERENCES foods(id),
  grams10 INTEGER NOT NULL CHECK (grams10 BETWEEN 1 AND 50000),
  PRIMARY KEY (recipe_id, position)
);
