// Tests for tools/cockpit/shared/reply.mjs (plan 017 slice 3): how the cockpit continues a session. Pure, offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REPLY, continueMode, decisionsOf, gateRunOf, quickAnswers, replyLink, sheetAnswer, sheetChoices } from './reply.mjs';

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
  assert.deepEqual(quickAnswers(ask).map((a) => a.label), ['1 · Diagnosis', '2 · Plan', '3 · Out of scope', REPLY.goAhead], 'plan 025: each chip says what it means');
  assert.ok(quickAnswers({ options: [`1. ${'x'.repeat(90)}`] })[0].label.length <= 44, 'a long option is cut');
  assert.deepEqual(quickAnswers(null).map((a) => a.text), [REPLY.goAhead]);
});

test('plan 023 slice 5: a sheet\'s lettered choices are buttons; the picks are "1A 2B", typed into the session\'s tab', T, () => {
  const ask = { kind: 'decision', options: ['1. Escopo: A) seguir B) parar', '2. Estimativa: 40 min', '3) Push: A) agora, B) depois C) nunca', '1. repeated: A) x'] };
  const d = sheetChoices(ask);
  assert.deepEqual(d.map((x) => x.n), ['1', '3'], 'only numbered lines with lettered choices, first of each number');
  assert.deepEqual(d[0].choices, [{ letter: 'A', text: 'seguir' }, { letter: 'B', text: 'parar' }]);
  assert.deepEqual(d[1].choices.map((c) => c.text), ['agora', 'depois', 'nunca'], 'a trailing comma is not part of a choice');
  assert.equal(d[0].title, 'Escopo');
  assert.deepEqual(sheetChoices(null), []);
  assert.deepEqual(sheetChoices({ options: ['1. Plan', 'A) loose'] }), []);
  // The picks, in sheet order; a decision without a pick goes with the recommendation, so it is left out.
  assert.equal(sheetAnswer({ 3: 'B', 1: 'A' }), '1A 3B');
  assert.equal(sheetAnswer({ 1: 'A' }), '1A');
  assert.equal(sheetAnswer({}), '');
  assert.equal(sheetAnswer({ 1: 'a', 2: 'Z9', x: 'A' }), '', 'only a number and one capital letter count');
  // The click's result: the session's tab opens with "1A 3B" typed in, never sent.
  assert.equal(replyLink(ID, sheetAnswer({ 1: 'A', 3: 'B' })), `vscode://anthropic.claude-code/open?session=${ID}&prompt=1A%203B`);
});

test('review 1 (#5): an id that starts with "-" is no id, since after -r the CLI would read it as a flag', T, () => {
  assert.equal(continueMode(ses({ id: '--dangerously-skip-permissions' })).mode, 'none');
  assert.equal(replyLink('-x', 'y'), null);
});

test('plan 023 slice 6: the decisions come from a linked waiting run\'s structured ask before the session\'s prose', T, () => {
  const ask = { kind: 'decision', question: 'Go?', items: [{ n: 1, title: 'Scope', choices: [{ letter: 'A', text: 'go' }, { letter: 'B', text: 'stop' }], recommended: 'A' }] };
  const runs = [{ id: 'r1', waiting: { ask } }, { id: 'r2', waiting: null }];
  const prose = { kind: 'decision', options: ['1. Old: A) x B) y', '2. Other: A) p B) q'] };
  const d = decisionsOf({ runs: [{ run: 'r1', link: 'confirmed' }], ask: prose }, runs);
  assert.deepEqual(d, [{ n: '1', title: 'Scope', choices: [{ letter: 'A', text: 'go' }, { letter: 'B', text: 'stop' }], recommended: 'A' }]);
  assert.deepEqual(decisionsOf({ runs: [{ run: 'r2', link: 'confirmed' }], ask: prose }, runs).map((x) => x.n), ['1', '2'], 'no structured ask: the prose');
  assert.deepEqual(decisionsOf(null, runs), []);
});

test('review 1 of slice 5: a letter repeated in one decision counts once', T, () => {
  assert.deepEqual(sheetChoices({ options: ['1. X: A) x B) y A) z'] })[0].choices.map((c) => c.letter), ['A', 'B']);
});

test('review 1 of slice 6: only a confirmed run gives the buttons, the newest waiting one first', T, () => {
  const item = (t) => [{ n: 1, title: t, choices: [{ letter: 'A', text: 'a' }, { letter: 'B', text: 'b' }] }];
  const runs = [{ id: 'old', waiting: { since: '2026-11-07T10:00:00Z', ask: { items: item('Old') } } },
    { id: 'new', waiting: { since: '2026-11-08T01:00:00Z', ask: { items: item('New') } } },
    { id: 'guess', waiting: { since: '2026-11-08T02:00:00Z', ask: { items: item('Guess') } } }];
  const s = { runs: [{ run: 'old', link: 'confirmed' }, { run: 'new', link: 'confirmed' }, { run: 'guess', link: 'probable' }], ask: { options: ['1. Own: A) x B) y'] } };
  assert.equal(decisionsOf(s, runs)[0].title, 'New');
  assert.equal(decisionsOf({ ...s, runs: [{ run: 'guess', link: 'probable' }] }, runs)[0].title, 'Own', 'a probable link keeps the session\'s own question');
});

test('plan 026 review 2: the newest gate speaks for both the question and the choices, never one run each', T, () => {
  const old = { id: 'old', waiting: { since: '2026-11-07T10:00:00Z', ask: { items: [{ n: 1, title: 'Old', choices: [{ letter: 'A', text: 'a' }] }] } } };
  const fresh = { id: 'new', waiting: { since: '2026-11-08T01:00:00Z', ask: { question: 'New question' } } };
  const s = { runs: [{ run: 'old', link: 'confirmed' }, { run: 'new', link: 'confirmed' }], ask: { options: ['1. Own: A) x B) y'] } };
  assert.equal(gateRunOf(s, [old, fresh]).id, 'new');
  assert.equal(decisionsOf(s, [old, fresh])[0].title, 'Own', 'the newest gate has no structured ask: not the older run\'s choices');
});
