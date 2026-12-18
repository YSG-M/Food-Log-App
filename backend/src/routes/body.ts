import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { deleteWeight, getBody, logWeight, recalc, saveProfile } from '../goals/service';
import { DateParam, ProfileBody, WeightBody } from './schemas';
import { jsonBody, parseOr } from './validate';

export const bodyRoutes = new Hono<AppEnv>()
  .get('/body', async (c) => c.json(await getBody(c.env.DB, Date.now())))
  .post('/body/recalc', async (c) => c.json(await recalc(c.env.DB, Date.now())))
  .put('/profile', async (c) => {
    const p = await jsonBody(c, ProfileBody, '请检查身高（100–250 厘米）和出生年份');
    return c.json(await saveProfile(c.env.DB, p, Date.now()));
  })
  .put('/weights/:date', async (c) => {
    const date = parseOr(DateParam, c.req.param('date'), '日期不对');
    const { kg } = await jsonBody(c, WeightBody, '请输入 20–300 公斤');
    return c.json(await logWeight(c.env.DB, date, kg, Date.now()));
  })
  .delete('/weights/:date', async (c) => {
    await deleteWeight(c.env.DB, parseOr(DateParam, c.req.param('date'), '日期不对'));
    return c.body(null, 204);
  });
