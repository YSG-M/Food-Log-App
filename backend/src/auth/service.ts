import * as store from '../db/sessions';
import { newSessionToken, passwordMatches, sha256Hex } from './crypto';

export const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;
const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

export type LoginResult =
  | { ok: true; token: string; expiresAt: number }
  | { ok: false; reason: 'wrong_password' | 'rate_limited' | 'not_configured' };

/** Single-user login with a fixed-window limit: 5 failures in 15 minutes block all attempts. */
export async function login(
  db: D1Database,
  password: string,
  expected: string | undefined,
  now: number,
): Promise<LoginResult> {
  if (!expected) return { ok: false, reason: 'not_configured' };
  if ((await store.countLoginFailuresSince(db, now - FAILURE_WINDOW_MS)) >= MAX_FAILURES) {
    return { ok: false, reason: 'rate_limited' };
  }
  if (!(await passwordMatches(password, expected))) {
    await store.recordLoginFailure(db, now);
    return { ok: false, reason: 'wrong_password' };
  }
  await store.clearLoginFailures(db);
  await store.deleteExpiredSessions(db, now);
  const token = newSessionToken();
  const expiresAt = now + SESSION_MS;
  await store.insertSession(db, await sha256Hex(token), expiresAt, now);
  return { ok: true, token, expiresAt };
}

export async function isValidSession(db: D1Database, token: string | undefined, now: number) {
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return false;
  const expiresAt = await store.findSessionExpiry(db, await sha256Hex(token));
  return expiresAt !== null && expiresAt > now;
}

export async function logout(db: D1Database, token: string | undefined) {
  if (token) await store.deleteSession(db, await sha256Hex(token));
}
