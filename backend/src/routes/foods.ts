import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { saveOnlineFood, searchOnline, type OnlineDeps } from '../foods/online';
import {
  deleteManualFood,
  manualFoods,
  createManualFood,
  getFood,
  searchFoods,
  setFavourite,
} from '../foods/service';
import { ManualFoodBody, OnlineQuery, OnlineSaveBody, SearchQuery } from './schemas';
import { jsonBody, parseOr } from './validate';

// Global fetch is read at call time so tests can stub it; requests only go to the fixed adapter hosts.
const onlineDeps = (env: AppEnv['Bindings']): OnlineDeps => ({
  fetch: (input, init) => fetch(input, init),
  usdaKey: env.USDA_API_KEY,
});

export const foodRoutes = new Hono<AppEnv>()
  .get('/search', async (c) => {
    const { q, filter } = parseOr(SearchQuery, c.req.query(), '搜索条件不对');
    return c.json(await searchFoods(c.env.DB, q, filter));
  })
  .get('/online', async (c) => {
    const { q } = parseOr(OnlineQuery, c.req.query(), '请输入要查找的食物名称');
    return c.json(await searchOnline(onlineDeps(c.env), q));
  })
  .post('/online', async (c) => {
    const { source, ref } = await jsonBody(c, OnlineSaveBody, '这个联网结果不对');
    return c.json(await saveOnlineFood(c.env.DB, onlineDeps(c.env), source, ref, Date.now()), 201);
  })
  .get('/manual', async (c) => c.json(await manualFoods(c.env.DB)))
  .put('/:id', async (c) => {
    const body = await jsonBody(c, ManualFoodBody, '请检查名称和热量');
    return c.json(await createManualFood(c.env.DB, body, Date.now(), c.req.param('id')));
  })
  .get('/:id', async (c) =>
    c.json(await getFood(c.env.DB, c.req.param('id'), c.req.query('includeArchived') === '1')),
  )
  .delete('/:id', async (c) => {
    await deleteManualFood(c.env.DB, c.req.param('id'), Date.now());
    return c.body(null, 204);
  })
  .post('/', async (c) => {
    const body = await jsonBody(c, ManualFoodBody, '请检查名称和热量');
    return c.json(await createManualFood(c.env.DB, body, Date.now()), 201);
  })
  .put('/:id/favourite', async (c) => {
    await setFavourite(c.env.DB, c.req.param('id'), true, Date.now());
    return c.body(null, 204);
  })
  .delete('/:id/favourite', async (c) => {
    await setFavourite(c.env.DB, c.req.param('id'), false, Date.now());
    return c.body(null, 204);
  });
