import { SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { api, BASE, loginCookie } from './helpers';

describe('auth and access control', () => {
  it('rejects every protected endpoint without a session (criterion 1)', async () => {
    const paths = ['/auth/me', '/foods/search?q=米饭', '/log/days/2026-12-17', '/settings', '/foods/x'];
    for (const p of paths) expect((await SELF.fetch(BASE + p)).status, p).toBe(401);
  });

  it('rejects a write without the CSRF header', async () => {
    const cookie = await loginCookie();
    const res = await SELF.fetch(BASE + '/settings', {
      method: 'PUT',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ kcalTarget: 1800 }),
    });
    expect(res.status).toBe(403);
  });

  it('logs in with an HttpOnly SameSite=Strict cookie and logs out', async () => {
    const res = await SELF.fetch(BASE + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'food-log' },
      body: JSON.stringify({ password: 'vitest-fixture-password' }),
    });
    const setCookie = res.headers.get('Set-Cookie') ?? '';
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Strict/i);
    const cookie = setCookie.split(';')[0]!;
    expect((await api(cookie, 'GET', '/auth/me')).status).toBe(200);
    expect((await api(cookie, 'POST', '/auth/logout')).status).toBe(204);
    expect((await api(cookie, 'GET', '/auth/me')).status).toBe(401);
  });

  it('answers a wrong password with 401 and a Chinese message', async () => {
    const res = await SELF.fetch(BASE + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'food-log' },
      body: JSON.stringify({ password: 'wrong' }),
    });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: { code: 'unauthorized', message: '密码不对' } });
  });
});
