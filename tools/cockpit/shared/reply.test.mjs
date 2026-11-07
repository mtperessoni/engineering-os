// Tests for tools/cockpit/shared/reply.mjs (plan 017 slice 3): how the cockpit continues a session. Pure, offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REPLY, continueMode, quickAnswers, replyLink } from './reply.mjs';

const T = { timeout: 5000 };
const ID = '409a0d95-6650-476b-8d16-0a54b1d9c749';
const ses = (o = {}) => ({ id: ID, live: false, entrypoint: 'claude-vscode', cwd: 'C:\\Projects\\x', ...o });

test('mode: a live VS Code session is answered in VS Code, an ended one here, a live terminal one nowhere', T, () => {
  assert.equal(continueMode(ses({ live: true })).mode, 'vscode');
  assert.equal(continueMode(ses()).mode, 'here');
  const term = continueMode(ses({ live: true, entrypoint: 'cli' }));
  assert.equal(term.mode, 'none');
  assert.match(term.why, /terminal/);
});

test('mode: no folder, an id the CLI would not take, or a running cockpit job means not here', T, () => {
  assert.equal(continueMode(ses({ cwd: null })).mode, 'none');
  assert.equal(continueMode(ses({ id: '../x' })).mode, 'none');
  assert.equal(continueMode(ses(), { running: true }).mode, 'none');
});

test('link: the extension opens the session with the text typed in, nothing sent', T, () => {
  const u = replyLink(ID, 'Siga em frente & 2?');
  assert.equal(u, `vscode://anthropic.claude-code/open?session=${ID}&prompt=Siga%20em%20frente%20%26%202%3F`);
  assert.equal(replyLink('a/b', 'x'), null);
  assert.equal(replyLink(ID, '   '), null);
  assert.ok(decodeURIComponent(replyLink(ID, 'x'.repeat(REPLY.maxChars + 50)).split('prompt=')[1]).length === REPLY.maxChars);
});

test('quick answers: one per numbered option (first of each number), then "go ahead"', T, () => {
  const ask = { kind: 'decision', options: ['1. Diagnosis', '2. Plan', '1. nested item', '3) Out of scope'] };
  assert.deepEqual(quickAnswers(ask).map((a) => a.text), ['1', '2', '3', REPLY.goAhead]);
  assert.equal(quickAnswers(ask)[0].title, '1. Diagnosis');
  assert.deepEqual(quickAnswers(null).map((a) => a.text), [REPLY.goAhead]);
});

test('review 1 (#5): an id that starts with "-" is no id, since after -r the CLI would read it as a flag', T, () => {
  assert.equal(continueMode(ses({ id: '--dangerously-skip-permissions' })).mode, 'none');
  assert.equal(replyLink('-x', 'y'), null);
});
