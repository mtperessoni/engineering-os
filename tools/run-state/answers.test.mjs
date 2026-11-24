// Offline tests for the strict-form owner answers (plan 064 slice 2): `ledger.mjs answers` and planAnswers.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { planAnswers } from './answers.mjs';

const T = { timeout: 30000 };
const LEDGER = path.join(import.meta.dirname, 'ledger.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-answers-')); made.push(d); return d; };

const items = (n) => Array.from({ length: n }, (_, i) => ({ n: i + 1, title: `item ${i + 1}`, choices: [{ letter: 'A', text: 'a' }, { letter: 'B', text: 'b' }], recommended: 'A' }));
const gate = (sheet, ts, n) => ({ kind: 'gate', id: `G-${sheet}`, result: 'waiting', evidence: 'E-1', sheet, ts, ...(n ? { ask: { kind: 'decision', question: 'q', items: items(n) } } : {}) });
const turn = (text, ts) => ({ ts, text });
const G = '2026-11-24T10:00:00.000Z'; const AFTER = '2026-11-24T10:05:00.000Z'; const BEFORE = '2026-11-24T09:00:00.000Z';

test('a whole-turn "1A 2B 3A" becomes one line per item, verbatim the whole turn', T, () => {
  const r = planAnswers([gate('go-ahead', G, 3)], [turn('1A 2B 3A', AFTER)], 'go-ahead');
  assert.deepEqual(r.lines.map((l) => [l.sheet, l.item, l.verbatim, l.choice]), [['go-ahead', 1, '1A 2B 3A', 'A'], ['go-ahead', 2, '1A 2B 3A', 'B'], ['go-ahead', 3, '1A 2B 3A', 'A']]);
  assert.equal(r.left, undefined);
});

test('a lone "1A" writes its item and says the others are left', T, () => {
  const r = planAnswers([gate('plan', G, 3)], [turn('1A', AFTER)], 'plan');
  assert.deepEqual(r.lines.map((l) => l.item), [1]);
  assert.match(r.note, /2, 3/);
});

test('a whole-turn go, sim, ok or yes answers a one-item sheet only', T, () => {
  for (const w of ['go', 'Sim', 'OK', 'yes.']) assert.equal(planAnswers([gate('ship', G, 1)], [turn(w, AFTER)], 'ship').lines.length, 1, w);
  const multi = planAnswers([gate('ship', G, 3)], [turn('go', AFTER)], 'ship');
  assert.deepEqual(multi.lines, []); assert.match(multi.left, /one-item/);
  assert.equal(planAnswers([gate('ship', G)], [turn('go', AFTER)], 'ship', { sheetItems: 1 }).lines.length, 1, 'the sheet file says one item');
  assert.deepEqual(planAnswers([gate('ship', G)], [turn('go', AFTER)], 'ship').lines, [], 'an unknown item count is left');
});

test('anything else is left to the model, and nothing is written', T, () => {
  for (const t of ['sim, mas troque o item 2', '1A and also rename it', 'Siga em frente', '1A 1B', '4A', '1C', '']) {
    const r = planAnswers([gate('go-ahead', G, 3)], [turn(t, AFTER)], 'go-ahead');
    assert.deepEqual(r.lines, [], JSON.stringify(t)); assert.ok(r.left, JSON.stringify(t));
  }
});

test('only the first owner turn after the waiting gate counts', T, () => {
  const r = planAnswers([gate('go-ahead', G, 2)], [turn('1B 2B', BEFORE), turn('1A 2A', AFTER), turn('1B 2B', '2026-11-24T11:00:00.000Z')], 'go-ahead');
  assert.equal(r.lines[0].verbatim, '1A 2A');
  assert.match(planAnswers([gate('go-ahead', G, 2)], [turn('1A 2A', BEFORE)], 'go-ahead').left, /no owner turn/);
  assert.match(planAnswers([], [turn('1A', AFTER)], 'go-ahead').left, /no waiting gate/);
});

test('the newest waiting gate of the sheet is the one read', T, () => {
  const entries = [gate('plan', BEFORE, 2), gate('plan', G, 2)];
  assert.equal(planAnswers(entries, [turn('1A 2A', '2026-11-24T09:30:00.000Z'), turn('1B 2B', AFTER)], 'plan').lines[0].verbatim, '1B 2B');
});

test('the CLI writes the strict lines from a transcript and leaves the rest', T, () => {
  const run = path.join(tmp(), 'bug-resolution-r1'); fs.mkdirSync(run);
  const g = gate('go-ahead', G, 2);
  fs.writeFileSync(path.join(run, 'ledger.jsonl'), JSON.stringify({ ...g, session: 'sess-1' }) + '\n');
  const proj = path.join(tmp(), 'proj'); fs.mkdirSync(proj);
  const tr = path.join(proj, 'sess-1.jsonl');
  const user = (text, ts) => JSON.stringify({ type: 'user', timestamp: ts, message: { role: 'user', content: text } });
  fs.writeFileSync(tr, [user('not an answer', BEFORE), user('1A 2B', AFTER)].join('\n') + '\n');
  const res = spawnSync(process.execPath, [LEDGER, 'answers', run, '--sheet', 'go-ahead', '--transcript', tr], { encoding: 'utf8', windowsHide: true, timeout: 25000 });
  assert.equal(res.status, 0, res.stderr);
  const rows = fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(rows.slice(1).map((r) => [r.kind, r.sheet, r.item, r.verbatim, r.choice]), [['answer', 'go-ahead', 1, '1A 2B', 'A'], ['answer', 'go-ahead', 2, '1A 2B', 'B']]);
  fs.writeFileSync(tr, user('sim, mas troque o item 2', AFTER) + '\n');
  fs.writeFileSync(path.join(run, 'ledger.jsonl'), JSON.stringify({ ...g, session: 'sess-1' }) + '\n');
  const left = spawnSync(process.execPath, [LEDGER, 'answers', run, '--sheet', 'go-ahead', '--transcript', tr], { encoding: 'utf8', windowsHide: true, timeout: 25000 });
  assert.equal(left.status, 1);
  assert.match(left.stdout, /left to the model/); assert.match(left.stdout, /troque o item 2/);
  assert.equal(fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').trim().split('\n').length, 1, 'nothing written');
});
