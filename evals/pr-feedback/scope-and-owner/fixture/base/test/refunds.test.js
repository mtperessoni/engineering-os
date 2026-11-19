import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRefund } from '../src/refunds.js';

test('a new refund is requested', () => {
  assert.equal(createRefund({ id: 'r1', amountCents: 1000 }).status, 'requested');
});
