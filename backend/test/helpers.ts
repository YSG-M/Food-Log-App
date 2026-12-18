import { SELF } from 'cloudflare:test';

export const BASE = 'https://app.test/api/v1';
export const PASSWORD = 'vitest-fixture-password'; // test-only fixture, see vitest.config.ts

export async function loginCookie(): Promise<string> {
  const res = await SELF.fetch(BASE + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'food-log' },
    body: JSON.stringify({ password: PASSWORD }),
  });
  if (res.status !== 204) throw new Error('login failed in test: ' + res.status);
  return (res.headers.get('Set-Cookie') ?? '').split(';')[0]!;
}

/** Authenticated JSON call with the CSRF header. */
export async function api(cookie: string, method: string, path: string, body?: unknown) {
  return SELF.fetch(BASE + path, {
    method,
    headers: { Cookie: cookie, 'X-Requested-With': 'food-log', 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export async function foodIdByName(cookie: string, name: string): Promise<string> {
  const res = await api(cookie, 'GET', '/foods/search?q=' + encodeURIComponent(name));
  const data = (await res.json()) as { items: { id: string; name: string }[] };
  const hit = data.items.find((f) => f.name === name);
  if (!hit) throw new Error('seed food missing: ' + name);
  return hit.id;
}
