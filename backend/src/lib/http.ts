import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** Error shape from docs/api-v1.md. `message` is Chinese and safe to show; never internal details. */
export function fail(c: Context, status: ContentfulStatusCode, code: string, message: string) {
  return c.json({ error: { code, message } }, status);
}

/** Thrown by domain services for input the user can correct; routes turn it into a 400/404. */
export class DomainError extends Error {
  constructor(
    readonly code: 'invalid' | 'not_found',
    message: string,
  ) {
    super(message);
  }
}

export const newId = () => crypto.randomUUID();
export const nowMs = () => Date.now();
