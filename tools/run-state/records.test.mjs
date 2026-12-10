// Offline tests for the two records the ledger tool writes itself (plan 081 slice F3): `stop_at_min`, stamped by `append`,
// and `ledger.mjs snapshot`, the main-checkout record E-S5 / E-S5-<n>. Temp folders and temp git repos only.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parse } from '../lib/yaml-subset.mjs';
import { appendMany, booksLines } from './ledger.mjs';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'ledger.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-records-')); made.push(d); return d; };
const iso = (minAgo) => new Date(Date.now() - minAgo * 60000).toISOString();
const state = (run) => parse(fs.readFileSync(path.join(run, 'state.yaml'), 'utf8'));
const cli = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', windowsHide: true });
const ledgerLines = (run) => fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

/** A run that started 30 minutes ago with two earlier lines (so the clock reads about 20 at the next line). */
function run({ playbook = 'feature-development', estimate = '~' } = {}) {
  const dir = path.join(tmp(), `${playbook}-20261210-ab12`);
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'state.yaml'), `playbook: ${playbook}\nsubject: x-1\nrun: ${path.basename(dir)}\nprevious: ~\nstatus: active\nnext: S0.1\nroute: ~\nstarted: "${iso(30)}"\nelapsed_min: 0\nestimate_min: ${estimate}\nstop_at_min: ~\nrepos: {}\nhandoff: {}\n`);
  fs.writeFileSync(path.join(dir, 'ledger.jsonl'), [
    { ts: iso(20), kind: 'step', step: 'S0.1', result: 'ok', session: 's1' },
    { ts: iso(10), kind: 'step', step: 'S0.2', result: 'ok', session: 's1' },
  ].map((l) => JSON.stringify(l)).join('\n') + '\n');
  return dir;
}
const GO = [{ kind: 'answer', entry: { sheet: 'plan', item: 1, verbatim: 'A', session: 's1' } }];
const gate = (extra = {}) => ({ kind: 'gate', entry: { id: 'G1.9', result: 'pass', evidence: 'E-G1.9', session: 's1', ...extra } });

test('stop_at_min is stamped from the estimate when the go-ahead passes, and the budget line shows it', T, () => {
  const dir = run({ estimate: 90 });
  appendMany(dir, [...GO, gate()]);
  const s = state(dir);
  assert.ok(s.elapsed_min >= 15, `the clock reads ${s.elapsed_min}`);
  assert.equal(s.stop_at_min, s.elapsed_min + 135, 'elapsed at the answer + 1.5 x 90');
  assert.match(booksLines(dir).join('\n'), new RegExp(`^budget: elapsed_min ${s.elapsed_min} · stop_at_min ${s.stop_at_min}$`, 'm'));
});

test('stop_at_min rounds up, and the estimate may ride on the line itself', T, () => {
  const dir = run();
  appendMany(dir, [...GO, gate({ state: { estimate_min: 45 } })]);
  const s = state(dir);
  assert.equal(s.estimate_min, 45);
  assert.equal(s.stop_at_min, s.elapsed_min + 68, '1.5 x 45 = 67.5, rounded up');
});

test('stop_at_min given on the line is kept, never overwritten', T, () => {
  const dir = run({ estimate: 90 });
  appendMany(dir, [...GO, gate({ state: { stop_at_min: 77 } })]);
  assert.equal(state(dir).stop_at_min, 77);
});

test('no estimate, no stop_at_min', T, () => {
  const dir = run();
  appendMany(dir, [...GO, gate()]);
  assert.equal(state(dir).stop_at_min, null);
});

test('only the first gate pass after the go-ahead answer stamps; a later pass leaves the stop alone', T, () => {
  const dir = run({ estimate: 60 });
  appendMany(dir, [...GO, gate()]);
  const first = state(dir).stop_at_min;
  assert.ok(first > 0);
  appendMany(dir, [gate({ id: 'G2.1' })]);
  assert.equal(state(dir).stop_at_min, first);
});

test('a waiting gate or a failed one before any answer does not stamp', T, () => {
  const dir = run({ estimate: 60 });
  appendMany(dir, [gate({ result: 'waiting', sheet: 'plan' })]);
  assert.equal(state(dir).stop_at_min, null);
});

const standing = [{ kind: 'answer', entry: { sheet: 'go-ahead', item: 1, verbatim: 'hyper', standing: true, session: 's1' } }];

test('hyper: the pass line precedes its standing answers in the batch, and the stop is stamped either way (own sheet, or an answer later in the batch)', T, () => {
  for (const [name, lines] of [
    ['pass first, own sheet', [gate({ sheet: 'go-ahead' }), ...standing]],
    ['pass first, no sheet, answer later', [gate(), ...standing]],
    ['answer first', [...standing, gate({ sheet: 'go-ahead' })]],
  ]) {
    const dir = run({ estimate: 60 });
    appendMany(dir, lines);
    const s = state(dir);
    assert.equal(s.stop_at_min, s.elapsed_min + 90, name);
  }
});

test('hyper: a pass line on its own sheet stamps once; a later pass, and a pass on another sheet before any go-ahead answer, do not', T, () => {
  const dir = run({ estimate: 60 });
  appendMany(dir, [gate({ id: 'G-PRE', sheet: 'preflight' }), ...standing]);
  assert.equal(state(dir).stop_at_min, null, 'a pass on another sheet is not the go-ahead');
  appendMany(dir, [gate({ id: 'G2', sheet: 'go-ahead' })]);
  const first = state(dir).stop_at_min;
  assert.ok(first > 0);
  appendMany(dir, [gate({ id: 'G3', sheet: 'plan' })]);
  assert.equal(state(dir).stop_at_min, first, 'stamped once');
});

test('pr-review and ticket-tester, which have no go-ahead gate, stamp at the scope line that sets the estimate', T, () => {
  for (const playbook of ['pr-review', 'ticket-tester']) {
    const dir = run({ playbook });
    appendMany(dir, [{ kind: 'step', entry: { step: 'S0.6', result: 'scope line', state: { estimate_min: 40 }, session: 's1' } }]);
    const s = state(dir);
    assert.equal(s.stop_at_min, s.elapsed_min + 60, playbook);
  }
});

test('ticket-tester: the pass of the fix sheet stamps stop_at_min again from its own fix_estimate_min and leaves the scope estimate_min; other playbooks and gates do not', T, () => {
  const fix = (extra) => ({ kind: 'gate', entry: { id: 'G-FIX', sheet: 'fix', result: 'pass', evidence: 'E-G-FIX', session: 's1', ...extra } });
  const scope = { kind: 'step', entry: { step: 'S0.6', result: 'scope line', state: { estimate_min: 40 }, session: 's1' } };
  const dir = run({ playbook: 'ticket-tester' });
  appendMany(dir, [scope]);
  const first = state(dir).stop_at_min;
  appendMany(dir, [fix({ state: { fix_estimate_min: 20 } })]);
  const s = state(dir);
  assert.equal(s.estimate_min, 40, 'the run\'s scope estimate stays beside its total elapsed time (run contract §6a)');
  assert.equal(s.fix_estimate_min, 20, 'the fix estimate has its own key');
  assert.equal(s.stop_at_min, s.elapsed_min + 30, 'elapsed at the fix answer + 1.5 x 20');
  assert.notEqual(s.stop_at_min, first);
  const keep = run({ playbook: 'ticket-tester' });
  appendMany(keep, [scope]);
  const was = state(keep).stop_at_min;
  appendMany(keep, [fix()]);
  assert.equal(state(keep).stop_at_min, was, 'no fix estimate on the line: the stop stays');
  appendMany(keep, [fix({ state: { estimate_min: 20 } })]);
  assert.equal(state(keep).stop_at_min, was, 'estimate_min on the fix line is the scope key: no restamp');
  appendMany(keep, [{ kind: 'gate', entry: { id: 'G-OTHER', sheet: 'plan', result: 'pass', evidence: 'E-G', state: { fix_estimate_min: 99 }, session: 's1' } }]);
  assert.equal(state(keep).stop_at_min, was, 'another sheet does not restamp');
  const other = run({ playbook: 'feature-development', estimate: 60 });
  appendMany(other, [fix({ state: { fix_estimate_min: 20 } })]);
  assert.equal(state(other).stop_at_min, null, 'only ticket-tester has a fix sheet');
});

test('the ticket-tester guard holds: a G-FIX-like pass in pr-review or bug-resolution keeps its stop, with either estimate key', T, () => {
  const fixLike = (state) => ({ kind: 'gate', entry: { id: 'G-FIX', sheet: 'fix', result: 'pass', evidence: 'E-G-FIX', state, session: 's1' } });
  const stamped = (playbook) => {
    const dir = run({ playbook, estimate: 60 });
    appendMany(dir, playbook === 'pr-review'
      ? [{ kind: 'step', entry: { step: 'S0.6', result: 'scope line', state: { estimate_min: 60 }, session: 's1' } }]
      : [...GO, gate({ sheet: 'plan' })]);
    const was = state(dir).stop_at_min;
    assert.ok(was > 0, `${playbook} is stamped at its own line`);
    return [dir, was];
  };
  for (const playbook of ['pr-review', 'bug-resolution']) {
    for (const keyed of [{ estimate_min: 20 }, { fix_estimate_min: 20 }]) {
      const [dir, was] = stamped(playbook);
      appendMany(dir, [fixLike(keyed)]);
      assert.equal(state(dir).stop_at_min, was, `${playbook} ${Object.keys(keyed)[0]}: the stop stays`);
    }
  }
});

// ---- snapshot -------------------------------------------------------------------------------------------------------

const git = (cwd, ...args) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
};
function repo() {
  const dir = tmp();
  git(dir, 'init', '-q');
  git(dir, 'config', 'user.email', 't@example.com');
  git(dir, 'config', 'user.name', 't');
  git(dir, 'config', 'commit.gpgsign', 'false');
  fs.writeFileSync(path.join(dir, 'a.txt'), 'one\n');
  git(dir, 'add', 'a.txt');
  git(dir, 'commit', '-q', '-m', 'first');
  return dir;
}

test('snapshot: the first call writes E-S5, an unchanged second call E-S5-1 and exits 0', T, () => {
  const fe = repo();
  const dir = run({ playbook: 'bug-resolution' });
  const first = cli('snapshot', dir, '--checkout', `fe=${fe}`);
  assert.equal(first.status, 0, first.stdout + first.stderr);
  assert.match(first.stdout, /^E-S5 written: fe HEAD [0-9a-f]{12} · 0 changed lines$/m);
  const second = cli('snapshot', dir);
  assert.equal(second.status, 0, second.stdout + second.stderr);
  assert.match(second.stdout, /^E-S5-1 unchanged$/m);
  const ev = ledgerLines(dir).filter((l) => l.kind === 'evidence');
  assert.deepEqual(ev.map((l) => l.id), ['E-S5', 'E-S5-1']);
  assert.equal(ev[0].status, 'confirmed');
  assert.match(ev[1].claim, /unchanged/);
  assert.equal(cli('validate', dir).status, 0);
});

test('snapshot: a changed checkout exits 1 and names the repository and what moved', T, () => {
  const fe = repo();
  const dir = run({ playbook: 'bug-resolution' });
  assert.equal(cli('snapshot', dir, '--checkout', `fe=${fe}`).status, 0);
  fs.writeFileSync(path.join(fe, 'b.txt'), 'stray\n');
  const r = cli('snapshot', dir);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /^E-S5-1 changed: fe .*changed lines 0 -> 1/m);
  fs.rmSync(path.join(fe, 'b.txt'));
  fs.writeFileSync(path.join(fe, 'a.txt'), 'two\n');
  git(fe, 'commit', '-q', '-am', 'second');
  const moved = cli('snapshot', dir);
  assert.equal(moved.status, 1);
  assert.match(moved.stdout, /^E-S5-2 changed: fe HEAD [0-9a-f]{12} -> [0-9a-f]{12}/m);
  assert.deepEqual(ledgerLines(dir).filter((l) => l.kind === 'evidence').map((l) => l.id), ['E-S5', 'E-S5-1', 'E-S5-2']);
});

test('snapshot: an E-S5 written by hand (no snapshot field) is no base: the call is a first snapshot, with a note, and the next compares with it', T, () => {
  const fe = repo();
  const dir = run({ playbook: 'bug-resolution' });
  fs.appendFileSync(path.join(dir, 'ledger.jsonl'), `${JSON.stringify({ ts: iso(5), kind: 'evidence', id: 'E-S5', claim: 'fe main checkout at abc123def456, 0 changed lines', status: 'confirmed', artifact: 'digest: git status --porcelain', evidence_kind: 'read', session: 's1' })}\n`);
  const first = cli('snapshot', dir, '--checkout', `fe=${fe}`);
  assert.equal(first.status, 0, first.stdout + first.stderr);
  assert.match(first.stdout, /^E-S5-1 written: fe HEAD [0-9a-f]{12} · 0 changed lines$/m);
  const written = ledgerLines(dir).filter((l) => l.kind === 'evidence').at(-1);
  assert.ok(written.snapshot.fe, 'the tool\'s first snapshot carries its snapshot');
  assert.match(written.claim, /written by hand/);
  const second = cli('snapshot', dir);
  assert.equal(second.status, 0, second.stdout + second.stderr);
  assert.match(second.stdout, /^E-S5-2 unchanged$/m);
  assert.match(ledgerLines(dir).at(-1).claim, /against E-S5-1/);
  const ids = ledgerLines(dir).filter((l) => l.kind === 'evidence').map((l) => l.id);
  assert.deepEqual(ids, ['E-S5', 'E-S5-1', 'E-S5-2'], 'every evidence ID stays unique');
});

test('snapshot without a main checkout to read is a usage error, nothing written', T, () => {
  const dir = run({ playbook: 'bug-resolution' });
  const r = cli('snapshot', dir, '--cwd', tmp(), '--vault', tmp());
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /--checkout/);
  assert.equal(ledgerLines(dir).some((l) => l.kind === 'evidence'), false);
});
