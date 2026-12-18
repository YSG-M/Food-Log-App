import type { MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import { isValidSession } from './auth/service';
import { isDev, type AppEnv } from './env';
import { fail } from './lib/http';

export const SESSION_COOKIE = 'fl_session';
const CSRF_HEADER_VALUE = 'food-log';

/**
 * CSRF guard for every non-GET API call: a custom header (cannot be sent cross-site without a CORS
 * preflight, which we never allow) plus, in production, an Origin that matches the request host.
 */
export const csrfGuard: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.req.method === 'GET' || c.req.method === 'HEAD') return next();
  if (c.req.header('X-Requested-With') !== CSRF_HEADER_VALUE) {
    return fail(c, 403, 'forbidden', '请求被拒绝');
  }
  const origin = c.req.header('Origin');
  if (!isDev(c.env) && origin !== new URL(c.req.url).origin) {
    return fail(c, 403, 'forbidden', '请求被拒绝');
  }
  return next();
};

/** Deny by default: every API route except login and health needs a valid session. */
export const requireSession: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!(await isValidSession(c.env.DB, getCookie(c, SESSION_COOKIE), Date.now()))) {
    return fail(c, 401, 'unauthorized', '请先登录');
  }
  return next();
};
