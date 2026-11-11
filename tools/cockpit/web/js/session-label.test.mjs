// A session's name shows its code first, as a tag (derive.js sesParts and sesLabel).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sesLabel, sesParts } from './derive.js';

const T = { timeout: 10000 };

test('the code a name starts with is the tag; the words follow', T, () => {
  assert.deepEqual(sesParts({ title: 'ABC-1234: Fix the redirect' }), { code: 'ABC-1234', text: 'Fix the redirect' });
  assert.deepEqual(sesParts({ title: 'plan-042' }), { code: 'plan-042', text: '' });
  assert.equal(String(sesLabel({ title: 'ABC-1234: Fix the redirect' })), '<span class="tag ses-code">ABC-1234</span> Fix the redirect');
});

test('a name without a code takes its ticket, plan or PR subject; never a branch or ad hoc one', T, () => {
  assert.deepEqual(sesParts({ title: 'Fix the redirect', subject: 'ABC-1', subject_from: 'ticket' }), { code: 'ABC-1', text: 'Fix the redirect' });
  assert.deepEqual(sesParts({ title: 'Hyper mode', subject: 'plan-042', subject_from: 'plan' }), { code: 'plan-042', text: 'Hyper mode' });
  assert.deepEqual(sesParts({ title: 'Login', subject: 'WIP-login', subject_from: 'branch' }), { code: null, text: 'Login' });
  assert.equal(sesLabel({ title: 'Login', subject: 'adhoc-fe-2026-11-11', subject_from: 'adhoc' }), 'Login');
});

test('the words are escaped; the code tag is the only markup', T, () => {
  assert.equal(String(sesLabel({ title: 'Fix <b>', subject: 'ABC-1', subject_from: 'ticket' })), '<span class="tag ses-code">ABC-1</span> Fix &lt;b&gt;');
});
