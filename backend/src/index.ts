import { Hono } from 'hono';
import type { AppEnv } from './env';
import { DomainError, fail } from './lib/http';
import { csrfGuard, requireSession } from './middleware';
import { authRoutes } from './routes/auth';
import { bodyRoutes } from './routes/body';
import { calendarRoutes } from './routes/calendar';
import { foodRoutes } from './routes/foods';
import { healthRoutes } from './routes/health';
import { logRoutes } from './routes/log';
import { recipeRoutes } from './routes/recipes';
import { settingsRoutes } from './routes/settings';

// Worker entry: wires route groups under /api/v1. Static assets (the SPA) are served by the assets binding.
const app = new Hono<AppEnv>();

app.use('/api/*', csrfGuard);
// Deny by default: every API path needs a session except this explicit public list.
const PUBLIC_PATHS = new Set(['/api/v1/health', '/api/v1/auth/login', '/api/v1/auth/logout']);
app.use('/api/*', (c, next) => (PUBLIC_PATHS.has(c.req.path) ? next() : requireSession(c, next)));

app.route('/api/v1/health', healthRoutes);
app.route('/api/v1/auth', authRoutes);
app.route('/api/v1/foods', foodRoutes);
app.route('/api/v1/log', logRoutes);
app.route('/api/v1/recipes', recipeRoutes);
app.route('/api/v1/settings', settingsRoutes);
app.route('/api/v1', bodyRoutes);
app.route('/api/v1', calendarRoutes);

app.notFound((c) => fail(c, 404, 'not_found', 'Not found'));
app.onError((err, c) => {
  if (err instanceof DomainError) return fail(c, err.code === 'not_found' ? 404 : 400, err.code, err.message);
  console.error('unhandled error', err);
  return fail(c, 500, 'internal', '出错了，请重试');
});

export default app;
