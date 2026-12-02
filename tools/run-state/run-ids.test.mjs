// Plan 070 slice 4: run ids unique across developers, the old ids still read, the actor derived, `ledger.mjs new` in both modes (offline).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { append, validateRun } from './ledger.mjs';
import { auditRuns } from './audit.mjs';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'ledger.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-ids-')); made.push(d); return d; };
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const git = (cwd, ...a) => execFileSync('git', a, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
const lines = (run) => fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

function gitRepo(email, remote) {
  const d = tmp();
  git(d, 'init', '-q');
  if (email) git(d, 'config', 'user.email', email);
  if (remote) git(d, 'remote', 'add', 'origin', remote);
  return d;
}

const STATE = (run, extra = '') => `playbook: bug-resolution
subject: x-1
run: ${run}
previous: ~
status: active
next: S0.5
route: S
started: 2026-11-06T10:00:00Z
elapsed_min: 3
stop_at_min: ~
${extra}repos:
  fe:
    base: abc123
    anchor: abc123
    worktree: ~
handoff:
  resume_at: ~
  open: []
`;
const runIn = (name, state) => {
  const run = path.join(tmp(), 'x-1', 'runs', name);
  fs.mkdirSync(run, { recursive: true });
  write(path.join(run, 'state.yaml'), state);
  return run;
};

test('validate: a new-style folder needs run equal to the folder name; the old r<N> still validates', T, () => {
  const name = 'bug-resolution-20261202-a1f3';
  assert.deepEqual(validateRun(runIn(name, STATE(name))), []);
  assert.match(validateRun(runIn(name, STATE('r1'))).join(), /run r1 does not match the folder \(bug-resolution-20261202-a1f3\)/);
  assert.match(validateRun(runIn(name, STATE('bug-resolution-20261202-ffff'))).join(), /does not match the folder/);
  assert.deepEqual(validateRun(runIn('bug-resolution-r4', STATE('r4'))), []);
  assert.match(validateRun(runIn('bug-resolution-r4', STATE('r5'))).join(), /run r5 does not match the folder \(r4\)/);
  assert.match(validateRun(runIn('bug-resolution-r4', STATE('nonsense'))).join(), /run must be/);
});

test('audit: a new-style run folder follows the contract when its name is state.yaml run and starts with its playbook', T, () => {
  const root = tmp();
  const mk = (name, run, playbook = 'bug-resolution') => {
    const d = path.join(root, 'p', 'tickets', 'x-1', 'runs', name);
    write(path.join(d, 'state.yaml'), STATE(run).replace('playbook: bug-resolution', `playbook: ${playbook}`).replace('status: active', 'status: done').replace('next: S0.5', 'next: END'));
    write(path.join(d, 'ledger.jsonl'), `${JSON.stringify({ ts: '2026-11-06T10:00:00Z', kind: 'step', step: 'S0', result: 'ok' })}\n`);
  };
  mk('bug-resolution-20261202-a1f3', 'bug-resolution-20261202-a1f3');
  mk('bug-resolution-20261202-b2f3', 'bug-resolution-20261202-0000');
  mk('bug-resolution-20261203-c3f3', 'bug-resolution-20261203-c3f3', 'pr-review');
  const res = auditRuns(root);
  const by = (n) => res.runs.find((r) => r.run.endsWith(`/${n}`));
  assert.deepEqual(by('bug-resolution-20261202-a1f3').problems.filter((p) => /name/.test(p)), []);
  assert.ok(by('bug-resolution-20261202-b2f3').problems.some((p) => /name/.test(p)));
  assert.ok(by('bug-resolution-20261203-c3f3').problems.some((p) => /name/.test(p)));
});

test('actor (D8): append writes the git user.email of the run\'s repository into state.yaml once, never into a ledger line', T, () => {
  const mine = gitRepo('dev@example.org');
  const other = gitRepo('someone-else@example.org');
  const run = runIn('bug-resolution-20261202-a1f3', STATE('bug-resolution-20261202-a1f3').replace('worktree: ~', `worktree: "${mine.replace(/\\/g, '/')}"`));
  append(run, 'step', { step: 'S1', result: 'done' }, { cwd: other });
  const text = fs.readFileSync(path.join(run, 'state.yaml'), 'utf8');
  assert.match(text, /^actor: "?dev@example\.org"?$/m, 'the run\'s repository wins over the cwd');
  assert.equal((text.match(/^actor:/gm) ?? []).length, 1);
  assert.deepEqual(validateRun(run), []);
  append(run, 'step', { step: 'S2', result: 'done' }, { cwd: other });
  assert.equal((fs.readFileSync(path.join(run, 'state.yaml'), 'utf8').match(/^actor:/gm) ?? []).length, 1, 'derived once');
  for (const l of lines(run)) assert.ok(!('actor' in l) && !JSON.stringify(l).includes('dev@example.org'), 'never in the ledger lines');
  // Present: never overwritten.
  const kept = runIn('bug-resolution-20261202-b1b1', STATE('bug-resolution-20261202-b1b1', 'actor: "a@example.org"\n'));
  append(kept, 'step', { step: 'S1', result: 'done' }, { cwd: other });
  assert.match(fs.readFileSync(path.join(kept, 'state.yaml'), 'utf8'), /^actor: "a@example\.org"$/m);
});

test('actor falls back to the cwd when no repository of the run has a worktree', T, () => {
  const cwd = gitRepo('cwd-dev@example.org');
  const run = runIn('bug-resolution-20261202-c1c1', STATE('bug-resolution-20261202-c1c1'));
  append(run, 'step', { step: 'S1', result: 'done' }, { cwd });
  assert.match(fs.readFileSync(path.join(run, 'state.yaml'), 'utf8'), /^actor: "?cwd-dev@example\.org"?$/m);
});

const cli = (cwd, ...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: 'utf8', env: { ...process.env, EOS_VAULT: '', EOS_CORE: tmp() } });
const field = (out, k) => out.split('\n').find((l) => l.startsWith(`${k}: `))?.slice(k.length + 2);

test('ledger new, in-repo mode: creates <artifacts>/<subject>/runs/<playbook>-<yyyymmdd>-<4 hex> with a valid state.yaml, no Vault', T, () => {
  const d = gitRepo('dev@example.org', 'https://example.org/team/app.git');
  write(path.join(d, '.eos', 'project.yaml'), 'id: team\nmode: in-repo\nrepos:\n  app: { remote: "example.org/team/app" }\n');
  const r = cli(d, 'new', 'bug-resolution', 'ABC-7', '--cwd', d);
  assert.equal(r.status, 0, r.stderr);
  const run = field(r.stdout, 'run');
  const name = path.basename(run);
  assert.match(name, /^bug-resolution-\d{8}-[0-9a-f]{4}$/);
  assert.ok(run.replace(/\\/g, '/').toLowerCase().includes('/.git/eos-artifacts/tickets/abc-7/runs/'.replace('abc-7', 'ABC-7').toLowerCase()), run);
  assert.equal(field(r.stdout, 'previous'), '~');
  const state = fs.readFileSync(path.join(run, 'state.yaml'), 'utf8');
  assert.match(state, new RegExp(`^run: ${name}( |$)`, 'm'));
  assert.match(state, /^playbook: "bug-resolution"/m);
  assert.match(state, /^subject: "ABC-7"/m);
  assert.match(state, /^project: "team"/m);
  assert.match(state, /^layout: 2/m);
  assert.deepEqual(validateRun(run), []);
  const again = cli(d, 'new', 'bug-resolution', 'ABC-7', '--cwd', d);
  assert.equal(again.status, 1, 'the first run is still open: resume it, never a second run');
  assert.ok(again.stdout.includes(name), again.stdout);
  // Close it; the next run names it as previous.
  write(path.join(run, 'state.yaml'), state.replace('status: active', 'status: done').replace(/^next: .*$/m, 'next: END').replace(/^(\s+resume_at:).*$/m, '$1 ~'));
  const next = cli(d, 'new', 'bug-resolution', 'ABC-7', '--cwd', d, '--now', '2099-01-01T00:00:00Z');
  assert.equal(next.status, 0, next.stdout + next.stderr);
  assert.equal(field(next.stdout, 'previous'), name);
  assert.notEqual(path.basename(field(next.stdout, 'run')), name);
});

test('ledger new, in-repo mode: another developer\'s open run (synced from the branch) is not resumed; one of mine is', T, () => {
  const d = gitRepo('dev@example.org', 'https://example.org/team/app.git');
  write(path.join(d, '.eos', 'project.yaml'), 'id: team\nmode: in-repo\nrepos:\n  app: { remote: "example.org/team/app" }\n');
  const first = cli(d, 'new', 'bug-resolution', 'ABC-8', '--cwd', d);
  assert.equal(first.status, 0, first.stderr);
  const theirs = field(first.stdout, 'run');
  const st = path.join(theirs, 'state.yaml');
  fs.writeFileSync(st, `actor: "other@example.org"\n${fs.readFileSync(st, 'utf8')}`);
  const mine = cli(d, 'new', 'bug-resolution', 'ABC-8', '--cwd', d);
  assert.equal(mine.status, 0, 'another developer\'s open run is data, never a run to resume: ' + mine.stdout);
  assert.notEqual(field(mine.stdout, 'run'), theirs);
  fs.writeFileSync(path.join(field(mine.stdout, 'run'), 'state.yaml'), `actor: "dev@example.org"\n${fs.readFileSync(path.join(field(mine.stdout, 'run'), 'state.yaml'), 'utf8')}`);
  const again = cli(d, 'new', 'bug-resolution', 'ABC-8', '--cwd', d);
  assert.equal(again.status, 1, 'my own open run is resumed');
});

test('ledger new, external mode: the run folder is under <Vault>/projects/<id>/tickets/<subject>/runs/ and the old previous is named', T, () => {
  const d = gitRepo('dev@example.org', 'https://example.org/team/alpha-fe.git');
  const v = tmp();
  write(path.join(v, 'projects', 'a', 'project.yaml'), 'id: alpha\nname: "Alpha"\nsensitivity: confidential\nconfidential_terms: [secretalpha]\nrepos:\n  fe: { remote: "example.org/team/alpha-fe" }\n');
  const old = path.join(v, 'projects', 'a', 'tickets', 'T-1', 'runs', 'bug-resolution-r3');
  write(path.join(old, 'state.yaml'), STATE('r3').replace('status: active', 'status: done').replace('next: S0.5', 'next: END'));
  const r = cli(d, 'new', 'bug-resolution', 'T-1', '--cwd', d, '--vault', v);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const run = field(r.stdout, 'run');
  assert.equal(path.dirname(run).replace(/\\/g, '/').toLowerCase(), `${v}/projects/a/tickets/T-1/runs`.replace(/\\/g, '/').toLowerCase());
  assert.match(path.basename(run), /^bug-resolution-\d{8}-[0-9a-f]{4}$/);
  assert.equal(field(r.stdout, 'previous'), 'bug-resolution-r3');
  assert.deepEqual(validateRun(run), []);
  assert.match(fs.readFileSync(path.join(run, 'state.yaml'), 'utf8'), /^previous: "bug-resolution-r3"/m);
});

test('ledger new refuses an unregistered folder (no project, no .eos): nothing is created', T, () => {
  const d = gitRepo('dev@example.org');
  const r = cli(d, 'new', 'bug-resolution', 'T-1', '--cwd', d);
  assert.notEqual(r.status, 0);
  assert.ok(!r.stdout.includes('run: '));
});

test('run-log note accepts a new-style run id and still the old one', T, async () => {
  const { appendNote } = await import('../run-log/log.mjs');
  const v = tmp();
  const read = (f) => fs.readFileSync(f, 'utf8').trim().split('\n').at(-1);
  assert.match(read(appendNote(v, { project: 'shop', subject: 'ABC-1', result: 'ok', run: 'bug-resolution-20261202-a1f3' })), /run: bug-resolution-20261202-a1f3\b/);
  assert.match(read(appendNote(v, { project: 'shop', subject: 'ABC-1', result: 'ok', run: 'bug-resolution-r2' })), /run: bug-resolution-r2\b/);
  assert.throws(() => appendNote(v, { project: 'shop', subject: 'ABC-1', result: 'ok', run: 'bug-resolution-2026-a1f3' }), /run must look like/);
});
