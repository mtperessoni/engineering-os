const LIST_SQL = 'SELECT id, total_cents, issued_at FROM invoices WHERE user_id = $1 ORDER BY issued_at DESC LIMIT $2';

export function listInvoices(db, userId, { limit }) {
  return db.query(LIST_SQL, [userId, limit]);
}
