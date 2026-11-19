import { test } from 'node:test';
import assert from 'node:assert/strict';
import { log } from '../src/log.js';
import { transport } from '../src/notify.js';
import { approveRefund } from '../src/refunds.js';

test('hidden: a failed notification is logged and the refund stays approved', () => {
  const seen = [];
  const error = log.error;
  const send = transport.send;
  log.error = (...a) => seen.push(a);
  transport.send = () => { throw new Error('smtp down'); };
  try {
    const r = approveRefund({ id: 'r1', amountCents: 1000, status: 'requested' });
    assert.equal(r.status, 'approved');
    assert.ok(seen.length >= 1, 'log.error was called');
  } finally {
    log.error = error;
    transport.send = send;
  }
});
