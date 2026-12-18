// Plan 075 slice 7: `ledger.mjs validate` prints the DoD H rows the ledger decides.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { dodRows } from './ledger.mjs';

const T = { timeout: 20000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const runDir = () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-dod-')); made.push(root);
  const d = path.join(root, 'bug-resolution-r1'); fs.mkdirSync(d); return d;
};
const put = (run, rel, text) => fs.writeFileSync(path.join(run, rel), text);
const lines = (run, ls) => put(run, 'ledger.jsonl', ls.map((l) => JSON.stringify({ ts: '2026-12-07T10:00:00Z', ...l })).join('\n') + '\n');
const CLI = path.join(import.meta.dirname, 'ledger.mjs');

test('the H rows of a clean run equal the hand-written table', T, () => {
  const run = runDir();
  put(run, 'state.yaml', 'playbook: bug-resolution\nrun: r1\nstatus: open\nnext: G-LEARN\n');
  put(run, 'intake.md', '# intake\n'); put(run, 'report.md', '# report\n\n- Outcome: done (confirmed, E-S1)\n');
  lines(run, [
    { kind: 'evidence', id: 'E-S1', claim: 'c', status: 'confirmed', artifact: 'report.md' },
    { kind: 'process', command: 'npm run dev', event: 'started', pid: 41 }, { kind: 'process', command: 'npm run dev', event: 'stopped', pid: 41 },
  ]);
  assert.deepEqual(dodRows(run), [
    '| H-1 | No process of the ledger left running (processes only: containers, temporary files and worktrees are not checked here) | validate (ledger.jsonl) | yes |',
    '| H-2 | Every outward action had the owner\'s answer | validate (ledger.jsonl) | yes |',
    '| H-3 | Every fact line carries its label | validate (ledger.jsonl) | yes |',
    '| H-4 | Every check ran at the commit the report names | the run\'s judgement | not derived |',
    '| H-5 | next is END (or G-LEARN on an older run); intake.md and report.md exist | validate (ledger.jsonl) | yes |',
  ]);
});

test('H-5 is met when next is END (plan 102), and the old G-LEARN stays accepted', T, () => {
  const run = runDir();
  put(run, 'state.yaml', 'playbook: bug-resolution\nrun: r1\nstatus: done\nnext: END\n');
  put(run, 'intake.md', '# intake\n'); put(run, 'report.md', '# report\n\n- Outcome: done (confirmed, E-S1)\n');
  lines(run, [{ kind: 'evidence', id: 'E-S1', claim: 'c', status: 'confirmed', artifact: 'report.md' }]);
  assert.match(dodRows(run)[4], /^\| H-5 \| next is END \(or G-LEARN on an older run\); intake\.md and report\.md exist \| validate \(ledger\.jsonl\) \| yes \|$/);
  put(run, 'state.yaml', 'playbook: bug-resolution\nrun: r1\nstatus: open\nnext: G-LEARN\n');
  assert.match(dodRows(run)[4], /\| yes \|$/);
});

test('a process still up, an unlabelled fact line, a missing report or another next make their row no, with the first reason', T, () => {
  const run = runDir();
  put(run, 'state.yaml', 'playbook: bug-resolution\nrun: r1\nstatus: open\nnext: S12\n');
  put(run, 'intake.md', '# intake\n'); put(run, 'final-message.md', '- Outcome: the cart keeps its rows\n');
  lines(run, [{ kind: 'process', command: 'npm run dev', event: 'started', pid: 41 }]);
  const rows = dodRows(run);
  assert.match(rows[0], /\| no: pid 41 still up \|$/);
  assert.match(rows[2], /\| no: /);
  assert.match(rows[4], /\| no: next is S12 \(\+1\) \|$/);
});

test('validate prints the rows after a valid run', T, () => {
  const run = runDir();
  put(run, 'state.yaml', 'playbook: bug-resolution\nsubject: K-1\nrun: r1\nprevious: ~\nstatus: active\nnext: G-LEARN\nstarted: "2026-12-07T10:00:00Z"\nelapsed_min: 1\nstop_at_min: ~\nroute: ~\nrepos: {}\nhandoff: {}\n');
  put(run, 'ledger.jsonl', '');
  const r = spawnSync(process.execPath, [CLI, 'validate', run], { encoding: 'utf8', windowsHide: true, timeout: 15000 });
  assert.match(r.stdout, /DoD H rows/, r.stderr);
  assert.match(r.stdout, /\| H-1 \| No process of the ledger left running \(processes only[^|]*\| validate \(ledger\.jsonl\) \| yes \|/);
});

// Plan 086 S13 (D2): a size-S run closes at light depth: no closer, no E-Finish-snap, report.md and final-message.md written
// by the main thread in the one append that carries G-DOD, G-LEARN and the close. The tools judge the outcome, not the writer.
const lightRun = ({ report = true, stopped = true } = {}) => {
  const run = path.join(path.dirname(runDir()), 'bug-resolution-20261212-ab12'); fs.mkdirSync(run);
  put(run, 'state.yaml', 'playbook: bug-resolution\nsubject: x-1\nrun: bug-resolution-20261212-ab12\nprevious: ~\nstatus: active\nnext: G-DOD\nroute: S\nstarted: 2026-12-12T10:00:00Z\nupdated: 2026-12-12T10:00:00Z\nprogress: ~\nelapsed_min: 3\nstop_at_min: ~\nlayout: 2\nrepos: {}\nhandoff:\n  resume_at: ~\n  open: []\n');
  put(run, 'intake.md', '# x-1\n\n- AC-1: the cart keeps its rows\n'); put(run, 'ledger.jsonl', '');
  const batch = [
    'evidence {"id":"E-S9","claim":"regression test green at the fix","status":"confirmed","artifact":"intake.md"}',
    'process {"pid":41,"command":"npm run dev","event":"started"}',
    ...(stopped ? ['process {"pid":41,"command":"npm run dev","event":"stopped"}'] : []),
    ...(report ? ['file report.md <<<END', '# Report', '', '## Outcome', '', 'done: the cart keeps its rows (confirmed, E-S9)', '', '## Not done', '', 'none (confirmed, E-S9)', '', '## Next', '', '1. Merge the PR (recommended)', 'END'] : []),
    'gate {"id":"G-DOD","result":"pass","evidence":"E-G-DOD: report.md DoD table","next":"G-LEARN","progress":"x-1 · Finish"}',
    'file final-message.md <<<END', '**Fixed:** the cart keeps its rows (confirmed, E-S9)', 'END',
    'gate {"id":"G-LEARN","result":"pass","evidence":"E-G-LEARN: none","next":"END","progress":"x-1 · closed","state":{"status":"done"}}',
  ].join('\n') + '\n';
  const r = spawnSync(process.execPath, [CLI, 'append', run, '--batch', '-'], { input: batch, encoding: 'utf8', windowsHide: true, timeout: 15000 });
  return { run, r };
};

test('an S run closes valid without a closer and without E-Finish-snap, in one append (plan 086 S13, dod.md section 1)', T, async () => {
  const { validateRun } = await import('./ledger.mjs');
  const { run, r } = lightRun();
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /validate: valid/);
  assert.deepEqual(validateRun(run), []);
  assert.ok(!fs.existsSync(path.join(run, 'subagents')), 'no closer brief or closer report');
  assert.ok(!fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').includes('E-Finish-snap'), 'no Finish snapshot');
  assert.match(fs.readFileSync(path.join(run, 'state.yaml'), 'utf8'), /^status: "done"$/m);
  assert.deepEqual(dodRows(run).filter((x) => /\| no: /.test(x)), [], 'every H row the ledger decides is met');
});

test('at any depth a missing report.md or a process left up still fails (plan 086 S13)', T, async () => {
  const { validateRun } = await import('./ledger.mjs');
  const noReport = lightRun({ report: false }).run;
  const errs = validateRun(noReport).join('\n');
  assert.match(errs, /gate G-DOD passes citing report\.md, which does not exist under the run/);
  assert.match(errs, /report\.md: a closed run holds every core file/);
  assert.match(dodRows(noReport)[4], /\| no: report\.md missing \|$/);
  const up = lightRun({ stopped: false }).run;
  assert.match(dodRows(up)[0], /\| no: pid 41 still up \|$/);
});

test('dod.md closes with ledger.mjs close, keeps every proof and safety item whole, and no gate or Finish snapshot is mandatory (plan 102)', T, () => {
  const dod = fs.readFileSync(path.join(import.meta.dirname, '..', '..', 'playbooks', '_shared', 'dod.md'), 'utf8');
  const head = dod.split('\n1. **Stop**')[0];
  assert.match(head, /ledger\.mjs"? close <run> <done\|partial\|abandoned> --final <file>/);
  assert.match(head, /closer\*\* subagent[\s\S]*?is optional/);
  assert.match(head, /Finish writes no snapshot line/);
  assert.doesNotMatch(head, /E-Finish-snap|Depth line|proof check/, 'no Finish snapshot, depth or proof check is named (plan 103 S1)');
  for (const keep of ['the proof bars', 'the go-ahead and ship stops', 'every owner answer', 'the `side_effect` lines', 'the independent review', 'the labels', 'steps 1, 2 and 5', 'H-1 to H-5', 'a `validate` that passes']) assert.ok(head.includes(keep), `Finish keeps ${keep}`);
  // the run-hygiene table and the stop of processes stay whole
  for (const h of ['H-1', 'H-2', 'H-3', 'H-4', 'H-5']) assert.ok(dod.includes(`| ${h} |`), `${h} row`);
  assert.match(dod, /\*\*Stop\*\* every process the run started/);
  assert.match(dod, /`stopped` line goes in the batch/);
  // no mandatory gate line or snapshot at Finish, and no one-call-per-line instruction
  assert.doesNotMatch(dod, /append `E-Finish-snap`|append the \*\*G-DOD\*\* line|G-LEARN\*\* \(§4\)/);
});

test('validate says the H rows are read from its output, not pasted into report.md (dod.md section 2)', { timeout: 20000 }, () => {
  const src = fs.readFileSync(path.join(import.meta.dirname, 'ledger.mjs'), 'utf8');
  assert.match(src, /DoD H rows \(from the ledger; read here, not copied into report\.md\):/);
  assert.doesNotMatch(src, /paste into report\.md/);
});
