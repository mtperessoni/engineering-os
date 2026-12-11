// Plan 077 slice 3 (M2): a refused append leaves one line in <run>/refusals.jsonl, written by the tool; the refusal itself is unchanged.
// Offline: a temporary run folder and a fake transcripts directory.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { append, appendMany, validateRun, scrubRefusalPaths } from './ledger.mjs';
import { layoutErrors, ROLE_FILES } from './layout.mjs';

const T = { timeout: 20000 };
const LEDGER = path.join(import.meta.dirname, 'ledger.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-refusals-')); made.push(d); return d; };
const STATE = 'playbook: feature-development\nsubject: x-1\nrun: r1\nprevious: ~\nstatus: active\nnext: S1\nstarted: 2026-11-06T10:00:00Z\nrepos: {}\nhandoff: {}\n';
const runDir = () => { const d = path.join(tmp(), '2026-11-18-feature-development-x-1-r1'); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'state.yaml'), STATE); return d; };
const refusals = (run) => { const f = path.join(run, 'refusals.jsonl'); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []; };
const cli = (...args) => spawnSync(process.execPath, [LEDGER, ...args], { encoding: 'utf8', windowsHide: true });

test('a refused field check writes one refusals.jsonl line and the CLI refusal is unchanged (exit 2, same message)', T, () => {
  const run = runDir();
  const bad = JSON.stringify({ id: 'G2.8', result: 'maybe', evidence: 'E-1' });
  const r = cli('append', run, 'gate', bad);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^ledger: .*result/m);
  assert.equal(fs.existsSync(path.join(run, 'ledger.jsonl')), false, 'nothing was appended');
  const rows = refusals(run);
  assert.equal(rows.length, 1);
  assert.deepEqual(Object.keys(rows[0]).sort(), ['check', 'id', 'kind', 'problem', 'ts']);
  assert.equal(rows[0].kind, 'gate');
  assert.equal(rows[0].id, 'G2.8');
  assert.equal(rows[0].check, 'fields');
  assert.match(rows[0].problem, /result/);
  assert.ok(!Number.isNaN(Date.parse(rows[0].ts)));
  const second = cli('append', run, 'step', JSON.stringify({ result: 'started' }));
  assert.equal(second.status, 2);
  assert.deepEqual(refusals(run).map((x) => [x.kind, x.id]), [['gate', 'G2.8'], ['step', null]], 'one line per refusal, appended');
});

// Plan 085 D13: a finding of form only is a warning row (level warning) beside the refusal rows; a safety refusal stays a refusal.
test('a form-only finding is recorded as a warning row and the line is written; a credential-shaped value is still refused, with no level', T, () => {
  const run = runDir();
  const warned = [];
  appendMany(run, [{ kind: 'step', entry: { step: 'S1', result: 'ok', late: 'yes' } }], { warnings: warned });
  assert.match(warned.join('\n'), /^warning: fields: step: late must be true or false/m);
  assert.equal(fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').trim().split('\n').length, 1, 'the line is written');
  assert.throws(() => append(run, 'step', { step: 'S2', result: 'Bearer abcdefghijklmnopqrstuvwxyz123456' }), /looks like a credential/);
  assert.equal(fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').trim().split('\n').length, 1, 'the credential line is not written');
  const rows = refusals(run);
  assert.deepEqual(rows.map((r) => [r.check, r.level ?? null]), [['fields', 'warning'], ['fields', null]]);
  assert.deepEqual(Object.keys(rows[0]).sort(), ['check', 'id', 'kind', 'level', 'problem', 'ts']);
});

test('an accepted append writes no refusals.jsonl', T, () => {
  const run = runDir();
  append(run, 'step', { step: 'S1', result: 'started' });
  assert.equal(fs.existsSync(path.join(run, 'refusals.jsonl')), false);
});

test('a batch names the refused line\'s kind and id, and the problem holds no absolute path of the run', T, () => {
  const run = runDir();
  assert.throws(() => appendMany(run, [{ kind: 'step', entry: { step: 'S1', result: 'started' } }, { kind: 'gate', entry: { id: 'G3.4', result: 'maybe', evidence: 'E-1' } }]), /line 2/);
  const [row] = refusals(run);
  assert.equal(row.kind, 'gate');
  assert.equal(row.id, 'G3.4');
  assert.ok(!row.problem.includes(run) && !row.problem.includes(run.replace(/\\/g, '/')), 'paths are relative to the run');
});

test('a refused answer (verbatim in no owner turn) is recorded as check answer-verbatim, without the owner\'s words', T, () => {
  const run = runDir();
  const dir = tmp(); fs.mkdirSync(path.join(dir, 'C--w'));
  const t = new Date(Date.now() + 5000).toISOString();
  fs.writeFileSync(path.join(dir, 'C--w', 's-1.jsonl'), `${JSON.stringify({ type: 'user', origin: { kind: 'human' }, timestamp: t, message: { content: 'a private sentence the owner typed here' } })}\n`);
  assert.throws(() => append(run, 'answer', { sheet: 'plan', item: 'Q1', verbatim: 'something the owner never said at all' }, { session: 's-1', transcripts: dir }), /no owner turn/);
  const [row] = refusals(run);
  assert.equal(row.kind, 'answer');
  assert.equal(row.check, 'answer-verbatim');
  assert.doesNotMatch(JSON.stringify(row), /private sentence/);
});

test('a refused proof gate is recorded as check proof, with its first problem', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE.replace('previous: ~', 'previous: ~\nlayout: 2'));
  assert.throws(() => append(run, 'gate', { id: 'G3.4', result: 'pass', evidence: 'E-1' }), /proof bars/);
  const rows = refusals(run);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'G3.4');
  assert.equal(rows[0].check, 'proof');
  assert.ok(rows[0].problem.length > 0 && rows[0].problem.length <= 300);
});

test('refusals.jsonl is a role file of a layout run: validate and the layout check do not flag it', T, () => {
  assert.ok(ROLE_FILES.includes('refusals.jsonl'));
  const run = runDir();
  fs.writeFileSync(path.join(run, 'state.yaml'), STATE.replace('previous: ~', 'previous: ~\nlayout: 2'));
  fs.writeFileSync(path.join(run, 'refusals.jsonl'), '{}\n');
  assert.deepEqual(layoutErrors(run, { layout: 2, status: 'active' }, []), []);
  assert.ok(!validateRun(run).some((e) => /refusals/.test(e)));
});

test('a refusal keeps no absolute path of this machine: the run goes, a worktree becomes <worktree:repo>, the home folder becomes ~', T, () => {
  const run = path.join(os.tmpdir(), 'eos-x', '2026-11-18-feature-development-x-1-r1');
  const wt = path.join(os.tmpdir(), 'eos-wt', 'fe');
  const fwd = (p) => p.replace(/\\/g, '/');
  const state = { repos: { fe: { worktree: wt }, be: { worktree: `${fwd(wt)}-be` } } };
  const out = scrubRefusalPaths(`fe: cannot read HEAD in ${wt}: not a repo; ${fwd(wt)}/src/a.ts; ${fwd(wt)}-be is gone; ${run}${path.sep}evidence/final.md; ${fwd(run)}; ${path.join(os.homedir(), 'notes')}${path.sep}x.md`, run, state);
  assert.equal(out, 'fe: cannot read HEAD in <worktree:fe>: not a repo; <worktree:fe>/src/a.ts; <worktree:be> is gone; evidence/final.md; .; ~/notes' + path.sep + 'x.md');
  assert.equal(scrubRefusalPaths('nothing to strip: AC-1', run, null), 'nothing to strip: AC-1');
  // the recorder reads the run's state.yaml: a refusal that names a worktree writes the placeholder, never the path
  const d = runDir();
  const real = path.join(os.tmpdir(), 'eos-wt-real', 'fe');
  fs.writeFileSync(path.join(d, 'state.yaml'), STATE.replace('repos: {}', `repos:\n  fe:\n    worktree: "${fwd(real)}"`));
  assert.throws(() => appendMany(d, [{ kind: real, entry: {} }]), /unknown kind/);
  const [row] = refusals(d);
  assert.ok(row, 'the refusal was recorded');
  assert.match(row.problem, /^unknown kind <worktree:fe> \(one of /);
});
