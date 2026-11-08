import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isOwnerTurn } from './live-check.mjs';

const T = { timeout: 5000 };
const line = (o) => JSON.stringify(o);

test('only the owner\'s own turn is evidence: a tool result that printed the mark is not', T, () => {
  const M = 'COCKPIT-CHECK-abc';
  assert.equal(isOwnerTurn(line({ type: 'user', message: { content: `${M}: reply ok` } }), M), true);
  assert.equal(isOwnerTurn(line({ type: 'user', message: { content: [{ type: 'text', text: `${M}: reply ok` }] } }), M), true);
  assert.equal(isOwnerTurn(line({ type: 'user', message: { content: [{ type: 'tool_result', content: `STEP 1 holds ${M}` }] } }), M), false);
  assert.equal(isOwnerTurn(line({ type: 'assistant', message: { content: [{ type: 'text', text: M }] } }), M), false);
  assert.equal(isOwnerTurn(line({ type: 'user', message: { content: `talking about ${M} here` } }), M), false, 'it must start with the mark');
  assert.equal(isOwnerTurn(line({ type: 'user', isSidechain: true, message: { content: M } }), M), false);
  assert.equal(isOwnerTurn('{nope', M), false);
});
