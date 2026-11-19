import { test } from 'node:test';
import assert from 'node:assert/strict';
import { salesReport } from '../src/report.js';

test('the report starts with the header', () => {
  const out = salesReport([{ date: new Date('2026-11-19T12:00:00Z'), sku: 'A-1', amountCents: 1250 }]);
  assert.equal(out.split('\n')[0], 'date;sku;amount');
});
