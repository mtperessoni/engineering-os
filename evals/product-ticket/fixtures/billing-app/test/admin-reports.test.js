import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db.js';
import { createInvoice, voidInvoice } from '../src/invoices/invoice-service.js';
import { payInvoice } from '../src/payments/payment-service.js';
import { invoiceSummaryReport, listOverdueInvoices } from '../src/admin/reports.js';

function seed() {
  const db = createDb();
  db.customers.set('c1', { id: 'c1', profile: {} });
  const mk = (amountCents, dueAt) => createInvoice(db, { customerId: 'c1', amountCents, dueAt, issuedAt: '2026-11-01T00:00:00Z' });
  const paid = mk(10000, '2026-11-10T00:00:00Z');
  payInvoice(db, paid.id, { method: 'card', amountCents: 10000, paidAt: '2026-11-05T00:00:00Z' });
  mk(5000, '2026-11-10T00:00:00Z');
  voidInvoice(db, mk(7000, '2026-11-20T00:00:00Z').id);
  mk(2000, '2026-12-10T00:00:00Z');
  return db;
}

test('invoiceSummaryReport counts by status and leaves void invoices out of the totals', () => {
  const report = invoiceSummaryReport(seed());
  assert.deepEqual(report.byStatus, { open: 2, paid: 1, void: 1 });
  assert.equal(report.totalCents, 17000);
  assert.equal(report.paidCents, 10000);
  assert.equal(report.openCents, 7000);
});

test('listOverdueInvoices returns open invoices past their due date', () => {
  const overdue = listOverdueInvoices(seed(), '2026-11-15T00:00:00Z');
  assert.deepEqual(overdue.map((invoice) => invoice.amountCents), [5000]);
});
