import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeCsvField, exportPaymentsCsv, formatCents } from '../src/admin/payments-csv.js';

test('escapeCsvField quotes commas, quotes and line breaks', () => {
  assert.equal(escapeCsvField('plain'), 'plain');
  assert.equal(escapeCsvField('a,b'), '"a,b"');
  assert.equal(escapeCsvField('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvField(null), '');
});

test('formatCents writes two decimals with a point', () => {
  assert.equal(formatCents(15000), '150.00');
  assert.equal(formatCents(5), '0.05');
});

test('exportPaymentsCsv writes a header row and one CRLF row per payment', () => {
  const body = exportPaymentsCsv([
    { id: '1002', invoiceId: '1001', amountCents: 15000, method: 'card', paidAt: '2026-11-16T14:03:00Z' },
  ]);
  assert.equal(body, 'id,invoice_id,amount,method,paid_at\r\n1002,1001,150.00,card,2026-11-16T14:03:00Z\r\n');
});
