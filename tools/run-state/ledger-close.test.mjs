// Plan 101: `ledger.mjs close` ends a run in one call. It writes final-message.md from the given file, report.md when the run
// has none, and the closing step line (status, next: END), so a run never discovers the core files by refusals.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { validateRun, dodRows } from './ledger.mjs';

const T = { timeout: 20000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const CLI = path.join(import.meta.dirname, 'ledger.mjs');
const put = (run, rel, text) => fs.writeFileSync(path.join(run, rel), text);

function openRun() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-close-')); made.push(root);
  const run = path.join(root, 'bug-resolution-20261217-ab12'); fs.mkdirSync(path.join(run, 'work'), { recursive: true });
  const tpl = fs.readFileSync(path.join(import.meta.dirname, '..', '..', 'playbooks', '_shared', 'state.yaml'), 'utf8');
  put(run, 'state.yaml', tpl.replace('"<playbook>"', 'bug-resolution').replace('"<subject>"', 'ABC-1').replace('"<project id>"', 'fixture')
    .replace('run: r1', 'run: bug-resolution-20261217-ab12').replace(/"<ISO 8601>"/g, '"2026-12-17T10:00:00Z"'));
  put(run, 'intake.md', '# intake\n');
  put(run, 'ledger.jsonl', JSON.stringify({ ts: '2026-12-17T10:00:00Z', kind: 'step', step: 'P1', result: 'intake read' }) + '\n');
  put(run, 'work/final.md', '# Final message\n\n1. Fixed: met (confirmed): the spec is red at the base and green at HEAD.\n');
  return { root, run };
}
const close = (...args) => spawnSync(process.execPath, [CLI, 'close', ...args], { encoding: 'utf8', windowsHide: true });

test('close writes the final message and the report, sets done with next END, and the run validates', T, () => {
  const { run } = openRun();
  const r = close(run, 'done', '--final', path.join(run, 'work/final.md'));
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.equal(fs.readFileSync(path.join(run, 'final-message.md'), 'utf8'), fs.readFileSync(path.join(run, 'work/final.md'), 'utf8'));
  assert.ok(fs.existsSync(path.join(run, 'report.md')), 'report.md written');
  const state = fs.readFileSync(path.join(run, 'state.yaml'), 'utf8');
  assert.match(state, /^status: "?done"?(\s|$)/m);
  assert.match(state, /^next: "?END"?(\s|$)/m);
  assert.deepEqual(validateRun(run), []);
});

test('close keeps a report.md the run already wrote', T, () => {
  const { run } = openRun();
  put(run, 'report.md', '# Report\n\nOwn report.\n');
  const r = close(run, 'partial', '--final', path.join(run, 'work/final.md'));
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.equal(fs.readFileSync(path.join(run, 'report.md'), 'utf8'), '# Report\n\nOwn report.\n');
  assert.match(fs.readFileSync(path.join(run, 'state.yaml'), 'utf8'), /^status: "?partial"?(\s|$)/m);
});

test('close refuses a status that is not a closed one, and a missing final file, and changes nothing', T, () => {
  const { run } = openRun();
  assert.equal(close(run, 'active', '--final', path.join(run, 'work/final.md')).status, 2);
  assert.equal(close(run, 'done', '--final', path.join(run, 'work/none.md')).status, 2);
  assert.ok(!fs.existsSync(path.join(run, 'final-message.md')));
  assert.ok(!fs.existsSync(path.join(run, 'report.md')));
  assert.match(fs.readFileSync(path.join(run, 'state.yaml'), 'utf8'), /^status: active\s/m);
});

test('close refuses a run without intake.md or one already closed, before writing anything', T, () => {
  const { run } = openRun();
  fs.rmSync(path.join(run, 'intake.md'));
  const r = close(run, 'done', '--final', path.join(run, 'work/final.md'));
  assert.equal(r.status, 2); assert.match(r.stderr, /intake\.md is missing/);
  assert.ok(!fs.existsSync(path.join(run, 'final-message.md')));
  put(run, 'intake.md', '# intake\n');
  assert.equal(close(run, 'abandoned', '--final', path.join(run, 'work/final.md')).status, 0);
  assert.match(fs.readFileSync(path.join(run, 'state.yaml'), 'utf8'), /^status: "?abandoned"?(\s|$)/m);
  const again = close(run, 'done', '--final', path.join(run, 'work/final.md'));
  assert.equal(again.status, 2); assert.match(again.stderr, /already closed/);
  const last = fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((o) => o.step === 'F');
  assert.equal(last.length, 1, 'one closing line');
  assert.equal(last[0].next, 'END');
});

test('a refused closing line restores the files close wrote', T, () => {
  const { run } = openRun();
  put(run, 'work/final.md', '# Final message\n\n1. Fixed: met (confirmed).\n2. Next: {ticket key}\n');
  const r = close(run, 'done', '--final', path.join(run, 'work/final.md'));
  assert.notEqual(r.status, 0, 'the append is refused');
  assert.ok(!fs.existsSync(path.join(run, 'final-message.md')), 'final-message.md removed');
  assert.ok(!fs.existsSync(path.join(run, 'report.md')), 'report.md removed');
});

// Plan 103 S2: labels are words. A lean final message ends its fact lines with (confirmed) or (probable), no evidence ID.
test('a lean final message whose lines end (confirmed) or (probable) closes with no label warning and H-3 yes', T, () => {
  const { run } = openRun();
  put(run, 'work/final.md', ['**Fixed:** the cart keeps its rows after a reload (confirmed).', '',
    '- The spec is red at the base and green at HEAD (confirmed).',
    '- The cause is the missing key in the cart reducer (confirmed).',
    '- The mobile layout was not checked (probable).', '',
    'Choices:', '1. Push the branch (recommended).', ''].join('\n'));
  const r = close(run, 'done', '--final', path.join(run, 'work/final.md'));
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.doesNotMatch(r.stdout + r.stderr, /label:/, 'no label warning');
  assert.deepEqual(validateRun(run), []);
  assert.match(dodRows(run).find((x) => x.startsWith('| H-3 ')), /\| yes \|$/);
});

test('a fact line with no label still warns and H-3 reads no (plan 103 S2)', T, () => {
  const { run } = openRun();
  put(run, 'work/final.md', '**Fixed:** the cart keeps its rows.\n\n- The spec is green at HEAD.\n- The cause is the missing key (confirmed).\n');
  const r = close(run, 'done', '--final', path.join(run, 'work/final.md'));
  assert.equal(r.status, 0, 'a label finding is a report, never a refusal');
  assert.match(dodRows(run).find((x) => x.startsWith('| H-3 ')), /\| no: .*states something with no label/);
});
