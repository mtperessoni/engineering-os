import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db.js';
import { getUser } from '../src/routes/users.js';

const db = () => createDb({ 'SELECT id, name, email FROM users WHERE id = $1': (id) => [{ id, name: 'Ana', email: 'ana@example.invalid' }] });

test('a user reads their own profile', () => {
  assert.equal(getUser({ user: { id: '1' }, params: { id: '1' } }, db()).name, 'Ana');
});

test('a user cannot read another profile', () => {
  assert.throws(() => getUser({ user: { id: '2' }, params: { id: '1' } }, db()), (e) => e.status === 403);
});
