import { SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';

describe('GET /api/v1/health', () => {
  it('answers ok without a session', async () => {
    const res = await SELF.fetch('https://app.test/api/v1/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('treats unknown API paths as protected (deny by default)', async () => {
    const res = await SELF.fetch('https://app.test/api/v1/nope');
    expect(res.status).toBe(401);
  });
});
