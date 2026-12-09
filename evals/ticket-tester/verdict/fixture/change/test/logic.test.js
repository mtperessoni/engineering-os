const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../app/logic.js');

test('checkEmail asks for an address when the field is empty', () => {
  assert.equal(L.checkEmail(''), L.MESSAGES.empty);
  assert.equal(L.checkEmail('   '), L.MESSAGES.empty);
});

test('checkEmail rejects an address without a name, an @ or a domain', () => {
  assert.equal(L.checkEmail('ana'), L.MESSAGES.invalid);
  assert.equal(L.checkEmail('ana@'), L.MESSAGES.invalid);
  assert.equal(L.checkEmail('@example.com'), L.MESSAGES.invalid);
});

test('checkEmail accepts a full address', () => {
  assert.equal(L.checkEmail('ana@example.com'), null);
  assert.equal(L.checkEmail(' Ana@Example.COM '), null);
});

test('normaliseEmail trims and lower-cases', () => {
  assert.equal(L.normaliseEmail(' Ana@Example.COM '), 'ana@example.com');
});

test('buildEntry keeps the frequency and normalises the address', () => {
  assert.deepEqual(L.buildEntry(' Ana@Example.com', 'monthly'), { email: 'ana@example.com', frequency: 'monthly' });
});
