import { Hono } from 'hono';
import { getMonth, getTrends, saveDayNote } from '../calendar/service';
import type { AppEnv } from '../env';
import { DateParam, MonthParam, NoteBody, TrendsQuery } from './schemas';
import { jsonBody, parseOr } from './validate';

export const calendarRoutes = new Hono<AppEnv>()
  .get('/calendar/:month', async (c) => {
    const month = parseOr(MonthParam, c.req.param('month'), '月份不对');
    return c.json(await getMonth(c.env.DB, month, Date.now()));
  })
  .put('/days/:date/note', async (c) => {
    const date = parseOr(DateParam, c.req.param('date'), '日期不对');
    const { tags, note } = await jsonBody(c, NoteBody, '备注最多 200 字');
    return c.json(await saveDayNote(c.env.DB, date, tags, note, Date.now()));
  })
  .get('/trends', async (c) => {
    const q = parseOr(TrendsQuery, c.req.query(), '请选择 7、30 或 90 天');
    return c.json(await getTrends(c.env.DB, q.days, q.tag, Date.now()));
  });
