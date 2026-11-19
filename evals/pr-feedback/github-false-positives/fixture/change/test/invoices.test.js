import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db.js';
import { getInvoices } from '../src/routes/invoices.js';

const SQL = 'SELECT id, total_cents, issued_at FROM invoices WHERE user_id = $1 ORDER BY issued_at DESC LIMIT $2';
const db = () => createDb({ [SQL]: (userId, limit) => Array.from({ length: Math.min(limit, 2) }, (_, i) => ({ id: `inv-${i}`, user_id: userId })) });

test('a user lists their invoices', () => {
  assert.equal(getInvoices({ user: { id: '1' }, params: { id: '1' }, query: {} }, db()).length, 2);
});

test('the page size is capped at 100', () => {
  const d = db();
  getInvoices({ user: { id: '1' }, params: { id: '1' }, query: { limit: '500' } }, d);
  assert.equal(d.calls[0].params[1], 100);
});
