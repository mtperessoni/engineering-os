// Offline tests for plan 081 slice F5a (fewer record calls, the tool side): a usage each tool prints itself, several sources in one
// append, and the SHA filled by the tool. Temp folders and temp git repos only.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { KINDS } from './ledger.mjs';

const T = { timeout: 30000 };
const DIR = import.meta.dirname;
const tool = (name) => path.join(DIR, name);
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-f5a-')); made.push(d); return d; };
const node = (script, args, input) => spawnSync(process.execPath, [tool(script), ...args], { encoding: 'utf8', windowsHide: true, input });
const iso = (minAgo) => new Date(Date.now() - minAgo * 60000).toISOString();
const ledgerLines = (run) => fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

function run({ playbook = 'feature-development', repos = '{}' } = {}) {
  const dir = path.join(tmp(), `${playbook}-20261210-ab12`);
  fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'state.yaml'), `playbook: ${playbook}\nsubject: x-1\nrun: ${path.basename(dir)}\nprevious: ~\nstatus: active\nnext: S0.1\nroute: ~\nstarted: "${iso(30)}"\nelapsed_min: 0\nestimate_min: ~\nstop_at_min: ~\nrepos: ${repos}\nhandoff: {}\n`);
  fs.writeFileSync(path.join(dir, 'ledger.jsonl'), `${JSON.stringify({ ts: iso(20), kind: 'step', step: 'S0.1', result: 'ok', session: 's1' })}\n`);
  return dir;
}

// ---- rank 1: a tool says how to call it ---------------------------------------------------------------------------------

const SUBS = {
  'checks.mjs': ['render', 'labels', 'outward', 'files', 'budget'],
  'ledger.mjs': ['new', 'append', 'has', 'snapshot', 'validate'],
};

for (const [script, subs] of Object.entries(SUBS)) {
  test(`${script}: --help prints a complete usage on stdout and exits 0; no arguments print it too`, T, () => {
    const help = node(script, ['--help']);
    assert.equal(help.status, 0, help.stdout + help.stderr);
    for (const sub of subs) {
      assert.match(help.stdout, new RegExp(`^  ${sub} `, 'm'), `${script} usage lists ${sub}`);
      assert.match(help.stdout, new RegExp(`^    e\\.g\\. node .*${script.replace('.', '\\.')}" ${sub}\\b`, 'm'), `${script} usage has an example line for ${sub}`);
    }
    const bare = node(script, []);
    assert.notEqual(bare.status, 0);
    for (const sub of subs) assert.match(bare.stdout + bare.stderr, new RegExp(`^  ${sub} `, 'm'), `no arguments: ${sub}`);
  });
}

// Plan 085 D13: the usage draws the kinds and their required fields from the code's own tables, and says which
// findings refuse and which warn, so a playbook can say "run it with --help" instead of describing them.
test('ledger.mjs --help lists every kind with its required fields from KINDS, and the refuse/warn split', T, () => {
  const help = node('ledger.mjs', ['--help']);
  assert.equal(help.status, 0, help.stdout + help.stderr);
  for (const [kind, spec] of Object.entries(KINDS)) {
    const line = help.stdout.split('\n').find((l) => l.startsWith(`  kind ${kind}: `));
    assert.ok(line, `a line for kind ${kind}`);
    for (const f of spec.required) assert.ok(line.includes(f), `${kind} line names ${f}`);
  }
  assert.doesNotMatch(help.stdout, /proof gates|checks.mjs proof/, 'no gate refuses a pass on a proof check (plan 099)');
  assert.match(help.stdout, /is refused \(exit 2, nothing written\) for/);
  assert.match(help.stdout, /is a warning \(printed as "warning: <check>: <problem>"/);
});

// ---- rank 2: one append per moment --------------------------------------------------------------------------------------

test('append takes several --batch sources in one call, in order, from a file and from stdin, and deletes the staging file', T, () => {
  const dir = run();
  fs.mkdirSync(path.join(dir, 'work'));
  const staged = path.join(dir, 'work', 'sub-lines.txt');
  fs.writeFileSync(staged, `step ${JSON.stringify({ step: 'S1.1', result: 'subagent line one' })}\nstep ${JSON.stringify({ step: 'S1.2', result: 'subagent line two' })}\n`);
  const own = `step ${JSON.stringify({ step: 'S1.3', result: 'main thread line' })}\n`;
  const r = node('ledger.mjs', ['append', dir, '--batch', `@${staged}`, '--batch', '-'], own);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /appended 3 entries \(step, step, step\)/);
  assert.deepEqual(ledgerLines(dir).slice(1).map((l) => l.step), ['S1.1', 'S1.2', 'S1.3']);
  assert.equal(fs.existsSync(staged), false, 'the staging file inside the run is deleted');
});

test('a refused line in a later source writes nothing and is numbered across the sources', T, () => {
  const dir = run();
  const a = path.join(tmp(), 'a.txt');
  fs.writeFileSync(a, `step ${JSON.stringify({ step: 'S2.1', result: 'ok' })}\n`);
  const r = node('ledger.mjs', ['append', dir, '--batch', `@${a}`, '--batch', '-'], `step ${JSON.stringify({ step: 'S2.2' })}\n`);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /line 2: /);
  assert.equal(ledgerLines(dir).length, 1, 'all or nothing');
});

test('--batch - twice is refused (stdin is one source)', T, () => {
  const dir = run();
  const r = node('ledger.mjs', ['append', dir, '--batch', '-', '--batch', '-'], `step ${JSON.stringify({ step: 'S3.1', result: 'ok' })}\n`);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /stdin/);
  assert.equal(ledgerLines(dir).length, 1);
});

test('the usage states the exit codes the tool has: a refused append and a usage error exit 2, a changed or empty answer 1', T, () => {
  const help = node('ledger.mjs', ['--help']).stdout.split('\n')[0];
  assert.match(help, /2 a refused append or a usage error/);
  assert.match(help, /1 [^;]*\(snapshot\)[^;]*\(has\)/);
  const dir = run();
  assert.equal(node('ledger.mjs', ['append', dir, 'step', JSON.stringify({ step: 'S1' })]).status, 2, 'a refused append');
  assert.equal(node('ledger.mjs', ['has', dir, '--kind', 'side_effect']).status, 1, 'nothing found');
});

// ---- rank 6: SHA filled by the tool -------------------------------------------------------------------------------------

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
const flow = (p) => JSON.stringify(p.replace(/\\/g, '/'));

test('a baseline line is never filled: its sha is the run\'s base, so a baseline without sha is refused, and a given one kept', T, () => {
  const fe = repo();
  const dir = run({ repos: `\n  fe:\n    worktree: ${flow(fe)}` });
  const line = { repo: 'fe', file: 'work/baseline.txt', failing: [], status: 'done' };
  const r = node('ledger.mjs', ['append', dir, 'baseline', JSON.stringify(line)]);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /sha/);
  assert.equal(ledgerLines(dir).length, 1, 'nothing appended');
  const given = node('ledger.mjs', ['append', dir, 'baseline', JSON.stringify({ ...line, sha: 'abc123abc123' })]);
  assert.equal(given.status, 0, given.stdout + given.stderr);
  assert.equal(ledgerLines(dir).at(-1).sha, 'abc123abc123', 'a given sha is kept');
});

test('an evidence line that names repo is left as written (it may record a base run): no sha is added', T, () => {
  const fe = repo();
  const dir = run({ repos: `\n  fe:\n    worktree: ${flow(fe)}` });
  const ev = { id: 'E-S9', claim: 'suite at the base: 3 failing', status: 'confirmed', artifact: 'work/base.txt', evidence_kind: 'check', repo: 'fe' };
  const r = node('ledger.mjs', ['append', dir, 'evidence', JSON.stringify(ev)]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(Object.hasOwn(ledgerLines(dir).at(-1), 'sha'), false);
});

test('a step line with repo and no sha is filled too; a repo the state lacks is left alone', T, () => {
  const fe = repo();
  const dir = run({ repos: `\n  fe:\n    worktree: ${flow(fe)}` });
  assert.equal(node('ledger.mjs', ['append', dir, 'step', JSON.stringify({ step: 'S4', result: 'ok', repo: 'fe' })]).status, 0);
  assert.equal(ledgerLines(dir).at(-1).sha, git(fe, 'rev-parse', 'HEAD'));
  assert.equal(node('ledger.mjs', ['append', dir, 'step', JSON.stringify({ step: 'S5', result: 'ok', repo: 'zz' })]).status, 0);
  assert.equal(Object.hasOwn(ledgerLines(dir).at(-1), 'sha'), false);
});
