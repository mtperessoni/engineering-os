// Tests for "What it expects from you" in web/js/ui/session.js (plan 017, owner 2026-11-07): the agent's real message,
// whole and rendered as Markdown, its questions first. Markup only, offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askBlock } from './session.js';

const T = { timeout: 5000 };
const ses = (o = {}) => ({ id: 's1', live: true, entrypoint: 'claude-vscode', last_text: 'Short cut text…', ask: { kind: 'decision', questions: ['Posso seguir?'], options: ['1. A', '2. B'], summary: 'Plan.' }, ...o });

test('the whole message is rendered as Markdown, the questions stay on top', T, () => {
  const m = String(askBlock(ses(), { text: '## Plano\n\n1. **A**: faz X\n2. B\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\nPosso seguir?' }));
  assert.match(m, /🗳 It wants your decision/);
  assert.ok(m.indexOf('ask-q') < m.indexOf('class="md'), 'questions before the message');
  assert.match(m, /<div class="md-h md-h2">Plano<\/div>/);
  assert.match(m, /<ol><li><b>A<\/b>: faz X<\/li><li>B<\/li><\/ol>/);
  assert.match(m, /<table class="md-table">/);
  assert.doesNotMatch(m, /class="ask-opts"/, 'the choices are in the message, not repeated');
});

test('without the whole message yet, the snapshot text is shown as Markdown too; nothing to say is empty', T, () => {
  assert.match(String(askBlock(ses({ ask: null }), null)), /<p>Short cut text…<\/p>/);
  assert.equal(String(askBlock(ses({ ask: null, last_text: null }), null)), '');
});

test('plan 025: a session at work never says it finished or asks: its last text is only its last text', T, () => {
  const busy = String(askBlock(ses({ status: 'busy', ask: { kind: 'report', questions: [], options: [] } }), { text: 'Reading the files.' }));
  assert.doesNotMatch(busy, /It finished/);
  assert.match(busy, /It is working; its last message/);
  const asking = String(askBlock(ses({ status: 'busy', ask: { kind: 'question', questions: ['Pode?'], options: [] } }), { text: 'x' }));
  assert.doesNotMatch(asking, /It asks you|ask-q/, 'an earlier question is not a question now');
  const idle = String(askBlock(ses({ status: 'idle', ask: { kind: 'report', questions: [], options: [] } }), { text: 'Done.' }));
  assert.match(idle, /It finished and waits/);
});

test('plan 025: a session is named by where it runs', T, async () => {
  const { termName } = await import('../derive.js');
  assert.equal(termName({ id: 'abcdefgh1234', name: 'eos-a1', entrypoint: 'claude-vscode' }), 'VS Code eos-a1');
  assert.equal(termName({ id: 'abcdefgh1234', name: 'eos-a1', entrypoint: 'cli' }), 'terminal eos-a1');
  assert.equal(termName({ id: 'abcdefgh1234', entrypoint: 'claude-vscode' }), 'session abcdefgh');
});
