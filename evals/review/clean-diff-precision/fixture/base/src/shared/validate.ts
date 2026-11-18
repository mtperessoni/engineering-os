import type { ZodTypeAny, z } from 'zod';
import { BadRequestError } from './errors';

export function parseInput<S extends ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const detail = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'input'}: ${issue.message}`)
      .join('; ');
    throw new BadRequestError(detail);
  }
  return result.data;
}
