import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { createRecipe, getRecipe, listRecipes, updateRecipe } from '../recipes/service';
import { RecipeBody } from './schemas';
import { jsonBody } from './validate';

const MESSAGE = '请检查菜名、人份（1–20）和食材（1–40 种，每种 0.1–5,000 克）';

export const recipeRoutes = new Hono<AppEnv>()
  .get('/', async (c) => c.json(await listRecipes(c.env.DB)))
  .get('/:id', async (c) => c.json(await getRecipe(c.env.DB, c.req.param('id'))))
  .post('/', async (c) => {
    const body = await jsonBody(c, RecipeBody, MESSAGE);
    return c.json(await createRecipe(c.env.DB, body, Date.now()), 201);
  })
  .put('/:id', async (c) => {
    const body = await jsonBody(c, RecipeBody, MESSAGE);
    return c.json(await updateRecipe(c.env.DB, c.req.param('id'), body, Date.now()));
  });
