import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db.js';
import { createInvoice, listInvoices, voidInvoice, INVOICE_STATUS } from '../src/invoices/invoice-service.js';
import { payInvoice, listPaymentsForInvoice } from '../src/payments/payment-service.js';

function seed() {
  const db = createDb();
  db.customers.set('c1', { id: 'c1', profile: { company: { companyName: 'Padaria Sol' } } });
  return db;
}

const open = (db, extra = {}) =>
  createInvoice(db, { customerId: 'c1', amountCents: 15000, dueAt: '2026-11-30T00:00:00Z', issuedAt: '2026-11-01T10:00:00Z', ...extra });

test('createInvoice opens an invoice with a number', () => {
  const db = seed();
  const invoice = open(db);
  assert.equal(invoice.status, INVOICE_STATUS.OPEN);
  assert.equal(invoice.number, `INV-${invoice.id}`);
  assert.equal(invoice.paidAt, null);
});

test('createInvoice rejects an amount that is not a positive integer', () => {
  const db = seed();
  assert.throws(() => open(db, { amountCents: 10.5 }), { status: 400 });
});

test('listInvoices filters by status and issued period', () => {
  const db = seed();
  open(db, { issuedAt: '2026-10-15T00:00:00Z' });
  const nov = open(db, { issuedAt: '2026-11-02T00:00:00Z' });
  voidInvoice(db, nov.id);
  assert.equal(listInvoices(db, { from: '2026-11-01', to: '2026-12-01' }).length, 1);
  assert.equal(listInvoices(db, { status: INVOICE_STATUS.OPEN }).length, 1);
});

test('payInvoice records the payment and marks the invoice paid', () => {
  const db = seed();
  const invoice = open(db);
  const payment = payInvoice(db, invoice.id, { method: 'card', amountCents: 15000, paidAt: '2026-11-16T14:03:00Z' });
  assert.equal(payment.invoiceId, invoice.id);
  assert.equal(invoice.status, INVOICE_STATUS.PAID);
  assert.equal(invoice.paidAt, '2026-11-16T14:03:00Z');
  assert.equal(listPaymentsForInvoice(db, invoice.id).length, 1);
});

test('payInvoice rejects a void invoice', () => {
  const db = seed();
  const invoice = open(db);
  voidInvoice(db, invoice.id);
  assert.throws(() => payInvoice(db, invoice.id, { method: 'card', amountCents: 15000 }), { status: 409 });
});

test('payInvoice rejects an amount that differs from the invoice', () => {
  const db = seed();
  const invoice = open(db);
  assert.throws(() => payInvoice(db, invoice.id, { method: 'pix', amountCents: 100 }), { status: 400 });
});
