import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db.js';
import { createInvoice } from '../src/invoices/invoice-service.js';
import { dispatch } from '../src/http/routes.js';

const admin = { id: 'u1', role: 'admin' };
const customer = { id: 'c1', role: 'customer' };

function seed() {
  const db = createDb();
  db.customers.set('c1', { id: 'c1', profile: {} });
  const invoice = createInvoice(db, { customerId: 'c1', amountCents: 15000, dueAt: '2026-11-30T00:00:00Z' });
  return { db, invoice };
}

test('a customer pays an invoice through POST /invoices/:id/pay', () => {
  const { db, invoice } = seed();
  const res = dispatch(db, { method: 'POST', url: `/invoices/${invoice.id}/pay`, user: customer, body: { method: 'card', amountCents: 15000 } });
  assert.equal(res.status, 201);
  assert.equal(res.body.invoiceId, invoice.id);
});

test('an admin downloads the payments CSV', () => {
  const { db } = seed();
  const res = dispatch(db, { method: 'GET', url: '/admin/payments.csv', user: admin });
  assert.equal(res.status, 200);
  assert.equal(res.headers['content-type'], 'text/csv; charset=utf-8');
  assert.match(res.body, /^id,invoice_id,amount,method,paid_at\r\n/);
});

test('a customer cannot reach an admin route', () => {
  const { db } = seed();
  assert.equal(dispatch(db, { method: 'GET', url: '/admin/payments.csv', user: customer }).status, 403);
  assert.equal(dispatch(db, { method: 'GET', url: '/admin/reports/summary', user: undefined }).status, 401);
});

test('an unknown route answers 404', () => {
  const { db } = seed();
  assert.equal(dispatch(db, { method: 'GET', url: '/nope', user: admin }).status, 404);
});
