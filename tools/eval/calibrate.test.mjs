// Tests of calibrate.mjs (plan 040 slice 6): offline, a timeout per test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { splitOf, calibrate, readAudits } from './calibrate.mjs';

const T = { timeout: 10000 };

test('splitOf is stable and spreads pairs about 20/40/40', T, () => {
  assert.equal(splitOf('r1', 'J1'), splitOf('r1', 'J1'));
  const n = { examples: 0, dev: 0, test: 0 };
  for (let i = 0; i < 1000; i++) n[splitOf(`run-${i}`, 'J2')]++;
  assert.ok(n.examples > 140 && n.examples < 260, JSON.stringify(n));
  assert.ok(n.test > 330 && n.test < 470, JSON.stringify(n));
});

test('calibrate counts only blind labels and needs 10 fails and 10 passes in the test set to block', T, () => {
  const labels = []; const verdicts = [];
  for (let i = 0; i < 200; i++) {
    const run = `r${i}`; const fail = i % 2 === 0;
    labels.push({ run, criterion: 'J1', label: fail ? 'fail' : 'pass', source: 'blind' });
    verdicts.push({ run, criterion: 'J1', v: fail ? 'fail' : 'pass' });
  }
  labels.push({ run: 'r0', criterion: 'J2', label: 'fail', source: 'owner-after' });
  verdicts.push({ run: 'r0', criterion: 'J2', v: 'fail' });
  const out = calibrate(labels, verdicts);
  assert.equal(out.J1.status, 'blocking');
  assert.equal(out.J1.tpr, 1);
  assert.equal(out.J1.tnr, 1);
  assert.equal(out.J2, undefined, 'an owner-after label never calibrates');

  const few = calibrate(labels.slice(0, 12), verdicts.slice(0, 12));
  assert.equal(few.J1.status, 'advisory');
  assert.match(few.J1.why, /test set/);
});

test('calibrate keeps a judge advisory below target, and counts unknown verdicts apart', T, () => {
  const labels = []; const verdicts = [];
  for (let i = 0; i < 300; i++) {
    const run = `r${i}`; const fail = i % 2 === 0;
    labels.push({ run, criterion: 'J7', label: fail ? 'fail' : 'pass', source: 'blind' });
    verdicts.push({ run, criterion: 'J7', v: i % 10 === 0 ? 'unknown' : fail && i % 3 === 0 ? 'pass' : fail ? 'fail' : 'pass' });
  }
  const out = calibrate(labels, verdicts);
  assert.equal(out.J7.status, 'advisory');
  assert.ok(out.J7.tpr < 0.85);
  assert.ok(out.J7.unknown > 0);
});

test('readAudits gathers labels and verdicts from every audit run of a project', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-calib-'));
  try {
    for (const r of ['run-audit-r1', 'run-audit-r2']) {
      const dir = path.join(root, 'p1', 'tickets', 'run-audit', 'runs', r);
      fs.mkdirSync(path.join(dir, 'evidence'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'subagents'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'evidence', 'labels.jsonl'), JSON.stringify({ run: `x/${r}`, criterion: 'J1', label: 'fail', source: 'blind' }) + '\n');
      fs.writeFileSync(path.join(dir, 'subagents', 'judge-1-verdicts.jsonl'), JSON.stringify({ rubric: 1, run: `x/${r}`, criterion: 'J1', v: 'fail' }) + '\nnot json\n');
    }
    const { labels, verdicts } = readAudits(root, 'p1');
    assert.equal(labels.length, 2);
    assert.equal(verdicts.length, 2);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('readAudits: the current rubric only, the newest audit wins, one label per pair', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-calib-'));
  try {
    // r10 is newer than r9 (numeric order, not text order).
    const write = (r, labels, verdicts) => {
      const dir = path.join(root, 'p1', 'tickets', 'run-audit', 'runs', r);
      fs.mkdirSync(path.join(dir, 'evidence'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'subagents'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'evidence', 'labels.jsonl'), labels.map((x) => JSON.stringify(x)).join('\n') + '\n');
      fs.writeFileSync(path.join(dir, 'subagents', 'judge-1-verdicts.jsonl'), verdicts.map((x) => JSON.stringify(x)).join('\n') + '\n');
    };
    write('run-audit-r10', [{ run: 'x/a', criterion: 'J1', label: 'pass', source: 'blind' }], [{ rubric: 1, run: 'x/a', criterion: 'J1', v: 'pass' }]);
    write('run-audit-r9', [{ run: 'x/a', criterion: 'J1', label: 'fail', source: 'blind' }, { run: 'x/a', criterion: 'J1', label: 'fail', source: 'blind' }],
      [{ rubric: 1, run: 'x/a', criterion: 'J1', v: 'fail' }, { rubric: 0, run: 'x/b', criterion: 'J1', v: 'fail' }]);
    const { labels, verdicts } = readAudits(root, 'p1', { rubric: 1 });
    assert.deepEqual(labels.map((l) => l.label), ['pass'], 'one label per (run, criterion), the newest audit');
    assert.deepEqual(verdicts.map((v) => `${v.run} ${v.v}`), ['x/a pass'], 'an older rubric is dropped; the newest verdict wins');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('calibrate: an unknown verdict in the test set counts as a miss, never leaves the denominators', T, () => {
  const labels = []; const verdicts = [];
  for (let i = 0; i < 400; i++) {
    const run = `u${i}`; const fail = i % 2 === 0;
    labels.push({ run, criterion: 'J3', label: fail ? 'fail' : 'pass', source: 'blind' });
    // the judge catches every failure it answers, and answers unknown on half of them
    verdicts.push({ run, criterion: 'J3', v: fail ? (i % 4 === 0 ? 'unknown' : 'fail') : 'pass' });
  }
  const out = calibrate(labels, verdicts);
  assert.ok(out.J3.tpr < 0.6, `TPR ${out.J3.tpr}: unknown is not caught`);
  assert.equal(out.J3.status, 'advisory');
  assert.ok(out.J3.unknown > 0);
});
