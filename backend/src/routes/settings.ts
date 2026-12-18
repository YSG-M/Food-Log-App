import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { getKcalTarget, setKcalTarget } from '../settings/service';
import { SettingsBody } from './schemas';
import { jsonBody } from './validate';

export const settingsRoutes = new Hono<AppEnv>()
  .get('/', async (c) => c.json({ kcalTarget: await getKcalTarget(c.env.DB) }))
  .put('/', async (c) => {
    const body = await jsonBody(c, SettingsBody, '目标热量请输入 800–6,000');
    return c.json({ kcalTarget: await setKcalTarget(c.env.DB, body.kcalTarget) });
  });
