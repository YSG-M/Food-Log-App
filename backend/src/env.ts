export interface Env {
  DB: D1Database;
  APP_TIMEZONE: string;
  APP_ENV: string;
  // Secrets. May be missing locally; features that need them must fail closed.
  APP_PASSWORD?: string;
  SESSION_SECRET?: string;
  USDA_API_KEY?: string;
}

export type AppEnv = { Bindings: Env };

/** Anything other than an explicit "development" is treated as production (fail safe). */
export const isDev = (env: Env) => env.APP_ENV === 'development';
