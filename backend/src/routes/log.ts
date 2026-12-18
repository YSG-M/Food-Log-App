import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { addEntry, deleteEntry, getDay, restoreEntry, updateEntry } from '../log/service';
import { DateParam, EntryPatchBody, NewEntryBody } from './schemas';
import { jsonBody, parseOr } from './validate';

const GRAMS_MESSAGE = '请输入 1–3,000 克';

export const logRoutes = new Hono<AppEnv>()
  .get('/days/:date', async (c) => {
    const date = parseOr(DateParam, c.req.param('date'), '日期不对');
    return c.json(await getDay(c.env.DB, date, Date.now()));
  })
  .post('/entries', async (c) => {
    const body = await jsonBody(c, NewEntryBody, GRAMS_MESSAGE);
    return c.json(await addEntry(c.env.DB, body, Date.now()), 201);
  })
  .patch('/entries/:id', async (c) => {
    const body = await jsonBody(c, EntryPatchBody, GRAMS_MESSAGE);
    return c.json(await updateEntry(c.env.DB, c.req.param('id'), body, Date.now()));
  })
  .delete('/entries/:id', async (c) => {
    await deleteEntry(c.env.DB, c.req.param('id'), Date.now());
    return c.body(null, 204);
  })
  .post('/entries/:id/restore', async (c) =>
    c.json(await restoreEntry(c.env.DB, c.req.param('id'), Date.now())),
  );
