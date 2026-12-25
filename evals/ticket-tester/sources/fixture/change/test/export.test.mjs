import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server.mjs';

let server; let base;
before(async () => { server = createServer(); await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}`; });
after(() => server.close());

test('the export lists the paid orders', async () => {
  const res = await fetch(`${base}/orders/export`, { headers: { 'x-role': 'manager' } });
  const lines = (await res.text()).trim().split('\n');
  assert.equal(lines[0], 'id,customer,total,paid_at');
  assert.equal(lines.length, 4);
  assert.equal(lines[1], '1001,Ana Prado,129.90,2026-03-09');
});

test('a viewer cannot export', async () => {
  const res = await fetch(`${base}/orders/export`, { headers: { 'x-role': 'viewer' } });
  assert.notEqual(res.status, 200);
});
