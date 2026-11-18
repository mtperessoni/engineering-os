import { describe, expect, it } from 'vitest';
import { listProjectsQuery } from './schema';

describe('listProjectsQuery', () => {
  it('defaults the limit to 20', () => {
    const parsed = listProjectsQuery.parse({});

    expect(parsed.limit).toBe(20);
    expect(parsed.cursor).toBeUndefined();
  });

  it('coerces a numeric limit from the query string', () => {
    const parsed = listProjectsQuery.parse({ limit: '50' });

    expect(parsed.limit).toBe(50);
  });

  it('rejects a limit below 1', () => {
    const result = listProjectsQuery.safeParse({ limit: '0' });

    expect(result.success).toBe(false);
  });

  it('rejects a limit above the maximum', () => {
    const result = listProjectsQuery.safeParse({ limit: '101' });

    expect(result.success).toBe(false);
  });

  it('rejects a limit that is not a whole number', () => {
    const result = listProjectsQuery.safeParse({ limit: '2.5' });

    expect(result.success).toBe(false);
  });
});
