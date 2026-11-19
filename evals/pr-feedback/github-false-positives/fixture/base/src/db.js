// In-memory stand-in for the SQL client: query() is synchronous and binds positional parameters ($1, $2, ...).
export function createDb(tables) {
  const calls = [];
  return {
    calls,
    query(sql, params = []) {
      calls.push({ sql, params });
      const handler = tables[sql];
      if (!handler) throw new Error(`no fixture for query: ${sql}`);
      return handler(...params);
    },
  };
}
