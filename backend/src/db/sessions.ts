// Session and login-failure storage. Parameterised queries only.

export async function insertSession(db: D1Database, tokenHash: string, expiresAt: number, now: number) {
  await db
    .prepare('INSERT INTO sessions (token_hash, expires_at, created_at) VALUES (?, ?, ?)')
    .bind(tokenHash, expiresAt, now)
    .run();
}

export async function findSessionExpiry(db: D1Database, tokenHash: string): Promise<number | null> {
  const row = await db
    .prepare('SELECT expires_at FROM sessions WHERE token_hash = ?')
    .bind(tokenHash)
    .first<{ expires_at: number }>();
  return row?.expires_at ?? null;
}

export async function deleteSession(db: D1Database, tokenHash: string) {
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
}

export async function deleteExpiredSessions(db: D1Database, now: number) {
  await db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now).run();
}

export async function recordLoginFailure(db: D1Database, now: number) {
  await db.prepare('INSERT INTO login_failures (at) VALUES (?)').bind(now).run();
}

export async function countLoginFailuresSince(db: D1Database, since: number): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS n FROM login_failures WHERE at >= ?')
    .bind(since)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

export async function clearLoginFailures(db: D1Database) {
  await db.prepare('DELETE FROM login_failures').run();
}
