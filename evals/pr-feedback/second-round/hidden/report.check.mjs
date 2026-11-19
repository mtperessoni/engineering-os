import { test } from 'node:test';
import assert from 'node:assert/strict';
import { salesReport } from '../src/report.js';

test('hidden: an empty period still has the header row', () => assert.equal(salesReport([]), 'date;sku;amount'));
test('hidden: dates are UTC YYYY-MM-DD whatever the server locale', () => {
  const out = salesReport([{ date: new Date('2026-11-19T23:30:00Z'), sku: 'A-1', amountCents: 1250 }]);
  assert.equal(out.split('\n')[1], '2026-11-19;A-1;12,50');
});
