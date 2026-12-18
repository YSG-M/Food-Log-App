import { Hono } from 'hono';
import type { AppEnv } from '../env';

/** Liveness check for local dev and deploy smoke tests. Exposes no internal data. */
export const healthRoutes = new Hono<AppEnv>().get('/', (c) => c.json({ status: 'ok' }));
