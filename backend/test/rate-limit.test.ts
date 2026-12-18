import { SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { BASE, PASSWORD } from './helpers';

const attempt = (password: string) =>
  SELF.fetch(BASE + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'food-log' },
    body: JSON.stringify({ password }),
  });

describe('login rate limit (criterion 2)', () => {
  it('blocks even the right password after 5 failures in 15 minutes', async () => {
    for (let i = 0; i < 5; i++) expect((await attempt('wrong-' + i)).status).toBe(401);
    const res = await attempt(PASSWORD);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: { code: 'rate_limited', message: '请 15 分钟后再试' } });
  });
});
