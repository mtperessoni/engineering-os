// Tests of calibrate.mjs (plan 040 slice 6): offline, a timeout per test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { splitOf, calibrate, readAudits, calibrateField, deriveFieldRows, fieldRows, RUBRIC } from './calibrate.mjs';

const T = { timeout: 10000 };

test('splitOf is stable and spreads pairs about 20/40/40', T, () => {
  assert.equal(splitOf('r1', 'J1'), splitOf('r1', 'J1'));
  const n = { examples: 0, dev: 0, test: 0 };
  for (let i = 0; i < 1000; i++) n[splitOf(`run-${i}`, 'J2')]++;
  assert.ok(n.examples > 140 && n.examples < 260, JSON.stringify(n));
  assert.ok(n.test > 330 && n.test < 470, JSON.stringify(n));
});

test('a revised rubric tests on new labels only: an old test label joins the dev set, and no dev label ever enters a test set', T, () => {
  const labels = []; const verdicts = [];
  for (let i = 0; i < 400; i++) {
    const run = `q${i}`; const fail = i % 2 === 0; const rubric = i < 200 ? RUBRIC - 1 : RUBRIC;
    labels.push({ run, criterion: 'J1', label: fail ? 'fail' : 'pass', source: 'blind', rubric });
    verdicts.push({ run, criterion: 'J1', v: 'pass' });
  }
  const split = (i) => splitOf(`q${i}`, 'J1');
  const count = (f) => labels.filter((l, i) => f(l, i)).length;
  const r = calibrate(labels, verdicts, { final: true });
  const t = r.J1.test; const d = r.J1.dev;
  assert.equal(t.fail + t.pass, count((l, i) => l.rubric === RUBRIC && split(i) === 'test'), 'the test set: this version\'s labels only');
  assert.equal(d.fail + d.pass, count((l, i) => split(i) === 'dev' || (split(i) === 'test' && l.rubric < RUBRIC)), 'old test labels are tuning data now');
  assert.equal(splitOf('q1', 'J1'), splitOf('q1', 'J1', 1), 'the split never moves with the rubric');
  // A label with no rubric field predates the field: an older version's, never the current test set.
  const bare = labels.map(({ rubric, ...l }) => l);
  assert.equal(calibrate(bare, verdicts, { final: true }).J1.test.fail + calibrate(bare, verdicts, { final: true }).J1.test.pass, 0);
});

test('calibrate reports the development set by default; the test set and the status only with final', T, () => {
  const labels = []; const verdicts = [];
  for (let i = 0; i < 200; i++) {
    const run = `r${i}`; const fail = i % 2 === 0;
    labels.push({ run, criterion: 'J1', label: fail ? 'fail' : 'pass', source: 'blind', rubric: RUBRIC });
    verdicts.push({ run, criterion: 'J1', v: fail ? 'fail' : 'pass' });
  }
  const dev = calibrate(labels, verdicts);
  assert.equal(dev.J1.status, 'advisory');
  assert.match(dev.J1.why, /--final/);
  assert.equal(dev.J1.test, undefined, 'the test set is not read while tuning');
  assert.ok(dev.J1.dev.fail > 0 && dev.J1.dev.pass > 0);
  assert.equal(dev.J1.tpr, 1);
});

test('calibrate counts only blind labels and needs 10 fails and 10 passes in the test set to block', T, () => {
  const labels = []; const verdicts = [];
  for (let i = 0; i < 200; i++) {
    const run = `r${i}`; const fail = i % 2 === 0;
    labels.push({ run, criterion: 'J1', label: fail ? 'fail' : 'pass', source: 'blind', rubric: RUBRIC });
    verdicts.push({ run, criterion: 'J1', v: fail ? 'fail' : 'pass' });
  }
  labels.push({ run: 'r0', criterion: 'J2', label: 'fail', source: 'owner-after' });
  verdicts.push({ run: 'r0', criterion: 'J2', v: 'fail' });
  const out = calibrate(labels, verdicts, { final: true });
  assert.equal(out.J1.status, 'blocking');
  assert.equal(out.J1.tpr, 1);
  assert.equal(out.J1.tnr, 1);
  assert.equal(out.J2, undefined, 'an owner-after label never calibrates');

  const few = calibrate(labels.slice(0, 12), verdicts.slice(0, 12), { final: true });
  assert.equal(few.J1.status, 'advisory');
  assert.match(few.J1.why, /test set/);
});

test('calibrate keeps a judge advisory below target, and counts unknown verdicts apart', T, () => {
  const labels = []; const verdicts = [];
  for (let i = 0; i < 300; i++) {
    const run = `r${i}`; const fail = i % 2 === 0;
    labels.push({ run, criterion: 'J7', label: fail ? 'fail' : 'pass', source: 'blind', rubric: RUBRIC });
    verdicts.push({ run, criterion: 'J7', v: i % 10 === 0 ? 'unknown' : fail && i % 3 === 0 ? 'pass' : fail ? 'fail' : 'pass' });
  }
  const out = calibrate(labels, verdicts, { final: true });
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
      fs.writeFileSync(path.join(dir, 'evidence', 'labels.jsonl'), JSON.stringify({ run: `x/${r}`, criterion: 'J1', label: 'fail', source: 'blind', rubric: RUBRIC }) + '\n');
      fs.writeFileSync(path.join(dir, 'subagents', 'judge-1-verdicts.jsonl'), JSON.stringify({ rubric: RUBRIC, run: `x/${r}`, criterion: 'J1', v: 'fail' }) + '\nnot json\n');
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
    write('run-audit-r10', [{ run: 'x/a', criterion: 'J1', label: 'pass', source: 'blind', rubric: RUBRIC }], [{ rubric: 1, run: 'x/a', criterion: 'J1', v: 'pass' }]);
    write('run-audit-r9', [{ run: 'x/a', criterion: 'J1', label: 'fail', source: 'blind', rubric: RUBRIC }, { run: 'x/a', criterion: 'J1', label: 'fail', source: 'blind', rubric: RUBRIC }],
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
    labels.push({ run, criterion: 'J3', label: fail ? 'fail' : 'pass', source: 'blind', rubric: RUBRIC });
    // the judge catches every failure it answers, and answers unknown on half of them
    verdicts.push({ run, criterion: 'J3', v: fail ? (i % 4 === 0 ? 'unknown' : 'fail') : 'pass' });
  }
  const out = calibrate(labels, verdicts, { final: true });
  assert.ok(out.J3.tpr < 0.6, `TPR ${out.J3.tpr}: unknown is not caught`);
  assert.ok(calibrate(labels, verdicts).J3.tpr < 0.6, 'the same in the development set');
  assert.equal(out.J3.status, 'advisory');
  assert.ok(out.J3.unknown > 0);
});

test('calibrate weighs each label by its stratum weight; the minimum counts stay raw', T, () => {
  // Two development-set fails: one caught with weight 3, one missed with weight 1, so TPR 0.75, not 0.5.
  const runs = []; for (let i = 0; runs.length < 2 && i < 500; i++) if (splitOf(`w${i}`, 'J1') === 'dev') runs.push(`w${i}`);
  const labels = [{ run: runs[0], criterion: 'J1', label: 'fail', source: 'blind', weight: 3 }, { run: runs[1], criterion: 'J1', label: 'fail', source: 'blind', rubric: RUBRIC }];
  const verdicts = [{ run: runs[0], criterion: 'J1', v: 'fail' }, { run: runs[1], criterion: 'J1', v: 'pass' }];
  const out = calibrate(labels, verdicts);
  assert.equal(out.J1.tpr, 0.75);
  assert.equal(out.J1.dev.fail, 2, 'raw count');
});

// plan 069 slice 5: the fidelity judge's field log, the owner's answer as the label.
const F = (verdict, answer, item = 'STEP-1', run = 'r/x') => ({ run, item, verdict, answer });

test('calibrateField: the owner answer is the label (A the spec performs it, B it does not); TPR and TNR follow', T, () => {
  const rows = [
    F('not performed', 'B', 'STEP-1', 'r/1'), // caught
    F('unclear', 'B', 'STEP-2', 'r/1'), // caught
    F('performed', 'B', 'STEP-3', 'r/2'), // missed
    F('performed', 'A', 'STEP-1', 'r/3'), // kept
    F('performed', 'A', 'STEP-2', 'r/3'), // kept
    F('not performed', 'A', 'OBS-1', 'r/4'), // false alarm
  ];
  const r = calibrateField(rows);
  assert.equal(r.n, 6); assert.equal(r.labelled, 6);
  assert.deepEqual([r.caught, r.missed, r.kept, r.falseAlarms], [2, 1, 2, 1]);
  assert.equal(r.tpr, 0.67); assert.equal(r.tnr, 0.67); assert.equal(r.agreement, 0.67);
  assert.deepEqual(r.disagreements.map((d) => `${d.run}#${d.item}`), ['r/2#STEP-3', 'r/4#OBS-1']);
});

test('calibrateField: no owner answer is no label; "B then A" is labelled by the first answer; a rate with no label is null', T, () => {
  const rows = [F('performed', null), F('performed', 'none: round 2 after rewrite'), F('performed', '-'), F('performed', ''), F('yes', 'A'), F('not performed then unclear', 'B then A'), F('not performed', 'A')];
  const r = calibrateField(rows);
  assert.equal(r.n, 7); assert.equal(r.labelled, 2); assert.equal(r.unlabelled, 4); assert.equal(r.unscored, 1);
  assert.deepEqual([r.caught, r.falseAlarms], [1, 1]);
  assert.equal(r.tpr, 1); assert.equal(r.tnr, 0);
  assert.equal(calibrateField([F('performed', null)]).tpr, null);
});

test('calibrate --field reads the file and prints n, TPR, TNR, agreement and the disagreeing run ids; no --projects needed', T, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-cal-'));
  const f = path.join(d, 'fj.jsonl');
  fs.writeFileSync(f, [F('not performed', 'B', 'STEP-1', 'r/1'), F('performed', 'B', 'STEP-3', 'r/2'), 'not json'].map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join('\n'));
  const out = execFileSync(process.execPath, [path.join(import.meta.dirname, 'calibrate.mjs'), '--field', f], { encoding: 'utf8' });
  assert.match(out, /n 2/); assert.match(out, /TPR 0\.5/); assert.match(out, /TNR n\/a/); assert.match(out, /agreement 0\.5/); assert.match(out, /r\/2#STEP-3/);
  fs.rmSync(d, { recursive: true, force: true });
});

test('calibrate --field --hash-ids prints each run id as a short hash, so the output can be kept in Core (a ticket key is client text)', T, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-cal-'));
  const f = path.join(d, 'fj.jsonl');
  fs.writeFileSync(f, JSON.stringify(F('performed', 'B', 'STEP-3', 'ACME-1/bug-resolution-r1')));
  const out = execFileSync(process.execPath, [path.join(import.meta.dirname, 'calibrate.mjs'), '--field', f, '--hash-ids'], { encoding: 'utf8' });
  assert.doesNotMatch(out, /ACME/); assert.match(out, /- run-[0-9a-f]{8}#STEP-3: judge "performed", owner "B"/);
  fs.rmSync(d, { recursive: true, force: true });
});

// plan 075 slice 7: the field rows are derived at audit time from the judge's file and the answer lines; the history stays.
test('deriveFieldRows: the judge file and the repro answers give the rows the hand append gave; calibrateField agrees on both', T, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-cal-'));
  const run = path.join(d, 'tickets', 'K-1', 'runs', 'bug-resolution-r1');
  fs.mkdirSync(path.join(run, 'subagents'), { recursive: true });
  fs.writeFileSync(path.join(run, 'subagents', 'fidelity-judge.md'), [
    '- STEP-1: not performed; ticket "open the cart"; spec "none"', '- STEP-2: performed; ticket "add a row"; spec "click add"',
    '- OBS-1: unclear; ticket "total is 4"; spec "expect(total)"', '- reason: yes; "expected 4, actual 1"', 'review: done, 2 findings'].join('\n'));
  fs.writeFileSync(path.join(run, 'ledger.jsonl'), [
    // The real shape (p1-reproduce.md step 10): sheet fidelity, the option taken, one line possibly covering several items.
    { kind: 'answer', sheet: 'fidelity', items: ['STEP-1'], option: 'B', verbatim: 'rewrite it' }, { kind: 'answer', sheet: 'fidelity', item: 'OBS-1', option: 'A', verbatim: 'accept' },
    { kind: 'answer', sheet: 'ship', item: 'STEP-2', option: 'B' }, { kind: 'answer', sheet: 'fidelity', item: 0, option: 'A', verbatim: 'same error' },
  ].map((x) => JSON.stringify(x)).join('\n') + '\n');
  const history = [F('not performed', 'B', 'STEP-1', 'K-1/bug-resolution-r1'), F('performed', null, 'STEP-2', 'K-1/bug-resolution-r1'), F('unclear', 'A', 'OBS-1', 'K-1/bug-resolution-r1')];
  assert.deepEqual(deriveFieldRows(run), history);
  assert.deepEqual(calibrateField(fieldRows([], [run])), calibrateField(history));
  assert.equal(fieldRows(history, [run]).length, 3, 'a pair the history holds counts once');
  const out = execFileSync(process.execPath, [path.join(import.meta.dirname, 'calibrate.mjs'), '--runs', run, '--json'], { encoding: 'utf8' });
  assert.deepEqual(JSON.parse(out), JSON.parse(JSON.stringify(calibrateField(history))));
  assert.deepEqual(deriveFieldRows(path.join(d, 'nothing')), []);
  fs.rmSync(d, { recursive: true, force: true });
});

test('the judge rubric file states the version RUBRIC pins and the J9 and J10 rows (plan 089 S1)', T, () => {
  const text = fs.readFileSync(path.join(import.meta.dirname, '..', '..', 'playbooks', 'run-audit', 'references', 'judge-rubric.md'), 'utf8');
  const header = text.slice(0, text.indexOf('\n## 1.'));
  const verdict = text.split('\n').find((l) => l.includes('"rubric":'));
  assert.ok(verdict, 'the verdict line exists');
  assert.equal(Number(/"rubric":\s*(\d+)/.exec(verdict)[1]), RUBRIC, 'the verdict line carries RUBRIC');
  const printed = [...header.matchAll(/(?:version|rubric)\s+(\d+)/gi)].map((m) => Number(m[1]));
  assert.ok(printed.length > 0, 'the header prints a version');
  assert.ok(printed.every((n) => n === RUBRIC), `every version in the header equals RUBRIC: ${printed}`);
  const row = (id) => text.split('\n').find((l) => l.startsWith(`| ${id} |`));
  assert.ok(row('J9'), 'the J9 row exists');
  const j10 = row('J10');
  assert.ok(j10, 'the J10 row exists');
  assert.match(j10, /no test was loosened/i);
  assert.match(j10, /R-TEST-03/);
  for (const e of [/assertion removed/, /`\.skip`/, /`\.only`/, /snapshot regenerated/, /timeout raised/, /unless a criterion or the owner asked/]) assert.match(j10, e);
  assert.match(verdict, /J1 … J10/, 'the verdict line lists J1 … J10');
});
