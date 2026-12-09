const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../app/logic.js');

test('isEmail needs an @ after the first character', () => {
  assert.equal(L.isEmail('ana@example.com'), true);
  assert.equal(L.isEmail('ana'), false);
  assert.equal(L.isEmail('@example.com'), false);
});

test('buildEntry keeps the address and the frequency', () => {
  assert.deepEqual(L.buildEntry('ana@example.com', 'monthly'), { email: 'ana@example.com', frequency: 'monthly' });
});
