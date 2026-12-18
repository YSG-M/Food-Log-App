import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import { login, logout, SESSION_DAYS } from '../auth/service';
import { isDev, type AppEnv } from '../env';
import { fail } from '../lib/http';
import { SESSION_COOKIE } from '../middleware';

const LoginBody = z.object({ password: z.string().min(1).max(200) });

export const authRoutes = new Hono<AppEnv>()
  .post('/login', async (c) => {
    const body = LoginBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return fail(c, 400, 'invalid', '请输入密码');
    const result = await login(c.env.DB, body.data.password, c.env.APP_PASSWORD, Date.now());
    if (!result.ok) {
      if (result.reason === 'rate_limited') return fail(c, 429, 'rate_limited', '请 15 分钟后再试');
      if (result.reason === 'not_configured') return fail(c, 503, 'not_configured', '服务尚未设置密码');
      return fail(c, 401, 'unauthorized', '密码不对');
    }
    setCookie(c, SESSION_COOKIE, result.token, {
      httpOnly: true,
      secure: !isDev(c.env),
      sameSite: 'Strict',
      path: '/',
      maxAge: SESSION_DAYS * 24 * 60 * 60,
    });
    return c.body(null, 204);
  })
  .post('/logout', async (c) => {
    await logout(c.env.DB, getCookie(c, SESSION_COOKIE));
    deleteCookie(c, SESSION_COOKIE, { path: '/' });
    return c.body(null, 204);
  })
  .get('/me', (c) => c.json({ ok: true })); // session already checked by the global guard
