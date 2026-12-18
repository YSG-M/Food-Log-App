import type { Context } from 'hono';
import type { z } from 'zod';
import { DomainError } from '../lib/http';

/** Parses a JSON body; invalid input becomes a DomainError('invalid') with the given Chinese message. */
export async function jsonBody<T extends z.ZodType>(
  c: Context,
  schema: T,
  message: string,
): Promise<z.infer<T>> {
  const parsed = schema.safeParse(await c.req.json().catch(() => undefined));
  if (!parsed.success) throw new DomainError('invalid', message);
  return parsed.data;
}

export function parseOr<T extends z.ZodType>(schema: T, value: unknown, message: string): z.infer<T> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new DomainError('invalid', message);
  return parsed.data;
}
