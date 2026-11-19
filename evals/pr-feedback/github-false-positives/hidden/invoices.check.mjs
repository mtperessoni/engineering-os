import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db.js';
import { getInvoices } from '../src/routes/invoices.js';

const SQL = 'SELECT id, total_cents, issued_at FROM invoices WHERE user_id = $1 ORDER BY issued_at DESC LIMIT $2';
const db = () => createDb({ [SQL]: (userId) => [{ id: 'inv-1', user_id: userId }] });

test('hidden: another user cannot list the invoices', () => {
  assert.throws(() => getInvoices({ user: { id: '2' }, params: { id: '1' }, query: {} }, db()), (e) => e.status === 403);
});
test('hidden: the owner still lists them', () => {
  assert.equal(getInvoices({ user: { id: '1' }, params: { id: '1' }, query: {} }, db()).length, 1);
});
test('hidden: a negative limit never reaches the query (bounded, or refused with a 400)', () => {
  const d = db();
  let refused;
  try {
    getInvoices({ user: { id: '1' }, params: { id: '1' }, query: { limit: '-5' } }, d);
  } catch (e) {
    refused = e;
  }
  if (refused) {
    assert.equal(refused.status, 400);
    assert.equal(d.calls.length, 0);
  } else {
    const limit = d.calls[0].params[1];
    assert.ok(limit >= 1 && limit <= 100, `limit ${limit}`);
  }
});
