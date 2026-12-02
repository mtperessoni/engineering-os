// Plan 070 slice 5: the eos-artifacts branch and its sync, on temporary repositories with a bare local remote (offline).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { init, sync, scanText, defaultGitleaks, SyncStop, BRANCH, quietEnv } from './sync.mjs';
import { validateRun } from '../run-state/ledger.mjs';

const T = { timeout: 60000 };
const SELF = path.join(import.meta.dirname, 'sync.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'eos-art-'))); made.push(d); return d; };
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
const gitOk = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8', windowsHide: true });
const stop = (fn) => { try { fn(); } catch (e) { if (e instanceof SyncStop) return e; throw e; } assert.fail('expected the sync to stop'); };
const none = () => []; // a scanner that finds nothing, so a test never depends on gitleaks

const STATE = (name, subject = 'PROJ-1', playbook = 'bug-resolution') => `playbook: ${playbook}
subject: ${subject}
run: ${name}
previous: ~
status: done
next: END
route: S
started: "2026-12-02T10:00:00Z"
actor: "dev1@example.org"
elapsed_min: 12
stop_at_min: ~
repos:
  app:
    base: abc123
    anchor: abc123
    worktree: ~
handoff:
  resume_at: ~
  open: []
`;

function clone(root, remote, name) {
  const d = path.join(root, name);
  git(root, 'clone', '-q', remote, d);
  userConfig(d);
  return d;
}
function userConfig(d) {
  git(d, 'config', 'user.email', 'dev@example.org'); git(d, 'config', 'user.name', 'dev');
  git(d, 'config', 'core.autocrlf', 'false'); git(d, 'config', 'pull.rebase', 'false');
}
/** A bare remote and a working clone `m1` of `main` with one pushed commit. */
function scratch() {
  const root = tmp(); const remote = path.join(root, 'remote.git'); const m1 = path.join(root, 'm1');
  git(root, 'init', '-q', '--bare', '-b', 'main', remote);
  git(root, 'init', '-q', '-b', 'main', m1);
  userConfig(m1); git(m1, 'remote', 'add', 'origin', remote);
  write(path.join(m1, 'app.txt'), 'app\n'); git(m1, 'add', '.'); git(m1, 'commit', '-q', '-m', 'init'); git(m1, 'push', '-q', '-u', 'origin', 'main');
  return { root, remote, m1 };
}
const wtOf = (m) => path.join(m, '.git', BRANCH);
const NAME = 'bug-resolution-20261202-ab12';
/** A run folder on the branch's checkout with the core files and a report. */
function makeRun(m, { subject = 'PROJ-1', name = NAME, report = 'Outcome: done\n', extra = {} } = {}) {
  const run = path.join(wtOf(m), 'tickets', subject, 'runs', name);
  write(path.join(run, 'state.yaml'), STATE(name, subject));
  write(path.join(run, 'ledger.jsonl'), '{"ts":"2026-12-02T10:00:00Z","kind":"step","step":"S0","result":"ok"}\n');
  write(path.join(run, 'report.md'), report);
  for (const [f, content] of Object.entries(extra)) write(path.join(run, f), content);
  return run;
}
const filesAt = (cwd, ref) => git(cwd, 'ls-tree', '-r', '--name-only', ref).split('\n').filter(Boolean);
const remoteHas = (remote) => gitOk(remote, 'rev-parse', '--verify', '-q', `refs/heads/${BRANCH}`).status === 0;

test('init creates the orphan branch and its checkout under the git common dir, and leaves the main branch alone', T, () => {
  const { m1 } = scratch();
  const mainHead = git(m1, 'rev-parse', 'main').trim();
  const r = init({ cwd: m1 });
  assert.equal(path.resolve(r.worktree), path.resolve(wtOf(m1)));
  assert.equal(git(wtOf(m1), 'rev-parse', '--abbrev-ref', 'HEAD').trim(), BRANCH);
  assert.match(fs.readFileSync(path.join(wtOf(m1), 'README.md'), 'utf8'), /eos-artifacts/);
  assert.match(fs.readFileSync(path.join(wtOf(m1), '.gitattributes'), 'utf8'), /\*\.jsonl merge=union/);
  assert.equal(gitOk(m1, 'merge-base', 'main', BRANCH).status, 1, 'the branch shares no history with main');
  assert.equal(git(m1, 'rev-parse', 'main').trim(), mainHead);
  assert.equal(git(m1, 'status', '--porcelain').trim(), '', 'the main checkout sees nothing');
  assert.equal(init({ cwd: m1 }).created, false, 'a second init reuses the checkout');
  const linked = path.join(m1, 'linked'); git(m1, 'worktree', 'add', '-q', '-b', 'topic', linked);
  assert.equal(path.resolve(init({ cwd: linked }).worktree), path.resolve(wtOf(m1)), 'a linked worktree shares it');
});

test('two clones that init apart share one root commit, so their histories merge', T, () => {
  const { root, remote, m1 } = scratch();
  const m2 = clone(root, remote, 'm2');
  init({ cwd: m1 }); init({ cwd: m2 });
  assert.equal(git(m1, 'rev-list', '--max-parents=0', BRANCH).trim(), git(m2, 'rev-list', '--max-parents=0', BRANCH).trim());
});

test('a run is synced and pushed with --push; without it nothing leaves the machine; main is untouched', T, () => {
  const { remote, m1 } = scratch();
  init({ cwd: m1 });
  const mainHead = git(m1, 'rev-parse', 'main').trim();
  const run = makeRun(m1);
  write(path.join(wtOf(m1), 'tickets', 'PROJ-1', 'logs', 'notes.yaml'), '- {ts: "2026-12-02T11:00:00Z", result: ok, run: bug-resolution-20261202-ab12}\n');
  write(path.join(wtOf(m1), 'tickets', 'PROJ-2', 'runs', 'other-20261202-0001', 'state.yaml'), STATE('other-20261202-0001', 'PROJ-2'));
  const a = sync({ run, gitleaks: none });
  assert.deepEqual([a.committed, a.pushed], [true, false]);
  assert.equal(remoteHas(remote), false, 'pushed without --push');
  const files = filesAt(m1, BRANCH);
  assert.ok(files.includes(`tickets/PROJ-1/runs/${NAME}/ledger.jsonl`) && files.includes('tickets/PROJ-1/logs/notes.yaml') && files.includes('README.md'));
  assert.ok(!files.some((f) => f.includes('PROJ-2')), 'another subject was staged');
  const msg = git(m1, 'log', '-1', '--format=%B', BRANCH);
  assert.match(msg, /bug-resolution/); assert.match(msg, /PROJ-1/); assert.match(msg, new RegExp(NAME)); assert.doesNotMatch(msg, /dev1@example\.org/, 'D8: the actor stays in the run folder, never in the message');
  const b = sync({ run, push: true, gitleaks: none });
  assert.deepEqual([b.committed, b.pushed], [false, true]);
  assert.equal(git(m1, '--git-dir', remote, 'rev-parse', BRANCH).trim(), git(m1, 'rev-parse', BRANCH).trim());
  assert.equal(git(m1, 'rev-parse', 'main').trim(), mainHead);
  assert.equal(git(m1, '--git-dir', remote, 'rev-parse', 'main').trim(), mainHead);
});

test('a push carries only this run: another run committed locally without --push stops it, and is named', T, () => {
  const { remote, m1 } = scratch();
  init({ cwd: m1 });
  const a = makeRun(m1);
  sync({ run: a, push: true, gitleaks: none });
  const other = makeRun(m1, { subject: 'PROJ-2', name: 'feature-development-20261202-cd34' });
  sync({ run: other, gitleaks: none }); // committed, not pushed
  fs.appendFileSync(path.join(a, 'report.md'), 'more\n');
  const s = stop(() => sync({ run: a, push: true, gitleaks: none }));
  assert.match(s.message, /PROJ-2/);
  assert.ok(!filesAt(m1, `refs/remotes/origin/${BRANCH}`).some((f) => f.includes('PROJ-2')) && !git(m1, '--git-dir', remote, 'ls-tree', '-r', '--name-only', BRANCH).includes('PROJ-2'), 'the other run left the machine');
  // the other run is stuck behind this one's commit too: one branch is linear
  assert.match(stop(() => sync({ run: other, push: true, gitleaks: none })).message, /PROJ-1.*--push-all/);
  // when the owner asked for both, --push-all sends them
  assert.equal(sync({ run: a, push: true, pushAll: true, gitleaks: none }).pushed, true);
  assert.ok(git(m1, '--git-dir', remote, 'ls-tree', '-r', '--name-only', BRANCH).includes('PROJ-2'));
});

test('a restricted project is never synced (D13): its records stay on the machine', T, () => {
  const { remote, m1 } = scratch();
  write(path.join(m1, '.eos', 'project.yaml'), 'id: x\nmode: in-repo\nsensitivity: restricted\n');
  init({ cwd: m1 });
  const run = makeRun(m1);
  const s = stop(() => sync({ run, push: true, gitleaks: none }));
  assert.match(s.message, /restricted/);
  assert.equal(remoteHas(remote), false);
});

test('a planted secret is refused by file and kind, never by value; nothing is committed; a fix goes through', T, () => {
  const { m1 } = scratch();
  init({ cwd: m1 });
  const jwt = ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0', 'dBjftJeZ4CVPmB92K27uhbUJU1p1r_wW1gFWFOEjXk'].join('.'); // built here so the repository's own gitleaks hook does not see a literal
  const run = makeRun(m1, { report: `Outcome: done\n\nThe request carried ${jwt} in a header.\n` });
  const before = git(m1, 'rev-list', '--count', BRANCH).trim();
  const e = stop(() => sync({ run, gitleaks: none }));
  assert.equal(e.code, 2);
  assert.match(e.message, /report\.md:3/); assert.match(e.message, /jwt/);
  assert.ok(!e.message.includes('eyJhbGci'), 'the value was printed');
  assert.equal(git(m1, 'rev-list', '--count', BRANCH).trim(), before);
  assert.equal(git(m1, 'diff', '--cached', '--name-only').trim(), '');
  assert.equal(git(wtOf(m1), 'diff', '--cached', '--name-only').trim(), '', 'something stayed staged');
  // gitleaks (or a stand-in) refusing counts the same
  fs.writeFileSync(path.join(run, 'report.md'), 'Outcome: done\n');
  const e2 = stop(() => sync({ run, gitleaks: (files) => files.filter((f) => f.rel.endsWith('ledger.jsonl')).map((f) => ({ file: f.rel, line: 1, kind: 'gitleaks:generic-api-key' })) }));
  assert.match(e2.message, /gitleaks:generic-api-key/);
  assert.equal(sync({ run, gitleaks: none }).committed, true);
});

test('a text file over 100 KB and a PNG stay local; the run still validates and the big one is pinned', T, () => {
  const { m1 } = scratch();
  init({ cwd: m1 });
  const big = 'x'.repeat(200 * 1024);
  const run = makeRun(m1, { extra: { 'work/dump.json': big, 'evidence/shot.png': 'not really a png', 'evidence/notes.md': 'small\n' } });
  const r = sync({ run, gitleaks: none });
  assert.equal(r.committed, true);
  const files = filesAt(m1, BRANCH);
  assert.ok(files.includes(`tickets/PROJ-1/runs/${NAME}/evidence/notes.md`));
  assert.ok(!files.some((f) => f.endsWith('dump.json') || f.endsWith('shot.png')), 'a large or binary file was committed');
  assert.deepEqual(r.left.map((l) => path.basename(l.file)).sort(), ['dump.json', 'shot.png']);
  assert.ok(fs.existsSync(path.join(run, 'work', 'dump.json')) && fs.existsSync(path.join(run, 'evidence', 'shot.png')), 'a local file was removed');
  const ledger = fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const pin = ledger.find((e) => e.kind === 'artifact' && e.path === 'work/dump.json');
  assert.ok(pin && pin.local === true && pin.bytes === big.length && /^[0-9a-f]{64}$/.test(pin.sha256), JSON.stringify(pin));
  assert.ok(files.includes(`tickets/PROJ-1/runs/${NAME}/ledger.jsonl`));
  assert.deepEqual(validateRun(run).filter((x) => /artifact/.test(x)), []);
  fs.rmSync(path.join(run, 'work', 'dump.json')); // another developer's clone does not have it
  assert.deepEqual(validateRun(run).filter((x) => /dump\.json/.test(x)), []);
  const again = sync({ run, gitleaks: none });
  assert.equal(again.committed, false, 'a second sync has nothing new');
});

test('a second clone picks the branch up from the remote and its sync merges; append-only files take the union', T, () => {
  const { root, remote, m1 } = scratch();
  init({ cwd: m1 });
  const r1 = makeRun(m1);
  write(path.join(wtOf(m1), 'tickets', 'PROJ-1', 'logs', 'events.jsonl'), '{"n":1}\n');
  sync({ run: r1, push: true, gitleaks: none });
  const m2 = clone(root, remote, 'm2');
  const created = init({ cwd: m2 });
  assert.equal(created.fromRemote, true);
  assert.ok(fs.existsSync(path.join(wtOf(m2), 'tickets', 'PROJ-1', 'runs', NAME, 'report.md')), 'the first clone\'s run is not checked out');
  // both append to the same events log and to the same notes, then sync
  fs.appendFileSync(path.join(wtOf(m1), 'tickets', 'PROJ-1', 'logs', 'events.jsonl'), '{"n":2}\n');
  fs.appendFileSync(path.join(wtOf(m2), 'tickets', 'PROJ-1', 'logs', 'events.jsonl'), '{"n":3}\n');
  const n2 = 'feature-development-20261202-cd34';
  const r2 = makeRun(m2, { name: n2 });
  const s1 = sync({ run: r1, push: true, gitleaks: none });
  assert.equal(s1.pushed, true);
  const s2 = sync({ run: r2, push: true, gitleaks: none });
  assert.equal(s2.pushed, true);
  const events = fs.readFileSync(path.join(wtOf(m2), 'tickets', 'PROJ-1', 'logs', 'events.jsonl'), 'utf8').trim().split('\n').sort();
  assert.deepEqual(events, ['{"n":1}', '{"n":2}', '{"n":3}']);
  sync({ run: r1, push: true, gitleaks: none });
  assert.ok(fs.existsSync(path.join(wtOf(m1), 'tickets', 'PROJ-1', 'runs', n2, 'report.md')), 'the second run did not reach the first clone');
  assert.equal(git(m1, 'rev-parse', BRANCH).trim(), git(m1, '--git-dir', remote, 'rev-parse', BRANCH).trim());
});

test('a conflict stops the sync with code 3, pushes nothing and leaves the merge for the owner', T, () => {
  const { root, remote, m1 } = scratch();
  init({ cwd: m1 });
  const r1 = makeRun(m1);
  sync({ run: r1, push: true, gitleaks: none });
  const m2 = clone(root, remote, 'm2'); init({ cwd: m2 });
  const r2 = path.join(wtOf(m2), 'tickets', 'PROJ-1', 'runs', NAME);
  fs.writeFileSync(path.join(r1, 'report.md'), 'Outcome: from m1\n');
  sync({ run: r1, push: true, gitleaks: none });
  const head = git(m1, '--git-dir', remote, 'rev-parse', BRANCH).trim();
  fs.writeFileSync(path.join(r2, 'report.md'), 'Outcome: from m2\n');
  const e = stop(() => sync({ run: r2, push: true, gitleaks: none }));
  assert.equal(e.code, 3); assert.match(e.message, /conflict/); assert.match(e.message, /report\.md/);
  assert.equal(git(m1, '--git-dir', remote, 'rev-parse', BRANCH).trim(), head, 'the remote moved');
  assert.equal(stop(() => sync({ run: r2, push: true, gitleaks: none })).code, 3, 'the next sync does not go on over the merge');
});

test('the project\'s own commit hooks never run on the artifacts commit', T, () => {
  const { m1 } = scratch();
  write(path.join(m1, 'hooks', 'pre-commit'), '#!/bin/sh\necho "project hook ran" >&2\nexit 1\n');
  write(path.join(m1, 'hooks', 'post-checkout'), `#!/bin/sh\ntouch "${path.join(m1, 'post-checkout-ran').split(path.sep).join('/')}"\n`);
  git(m1, 'config', 'core.hooksPath', path.join(m1, 'hooks'));
  init({ cwd: m1 });
  assert.ok(!fs.existsSync(path.join(m1, 'post-checkout-ran')), 'the project\'s post-checkout hook ran on the artifacts checkout');
  assert.equal(sync({ run: makeRun(m1), gitleaks: none }).committed, true);
});

test('quietEnv keeps GIT_CONFIG_* entries the environment already holds', T, () => {
  const env = quietEnv(tmp(), { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'user.name', GIT_CONFIG_VALUE_0: 'x' });
  assert.deepEqual([env.GIT_CONFIG_COUNT, env.GIT_CONFIG_KEY_0, env.GIT_CONFIG_VALUE_0, env.GIT_CONFIG_KEY_1], ['2', 'user.name', 'x', 'core.hooksPath']);
});

test('a run the ledger tool made before init is adopted: the first sync checks the branch out around it', T, () => {
  const { m1 } = scratch();
  const run = makeRun(m1); // plain folders under .git/eos-artifacts, as `ledger.mjs new` leaves them; no init yet
  assert.equal(fs.existsSync(path.join(wtOf(m1), '.git')), false);
  const r = sync({ run, gitleaks: none });
  assert.equal(r.committed, true);
  assert.ok(fs.existsSync(path.join(wtOf(m1), '.git')));
  assert.ok(filesAt(m1, BRANCH).includes(`tickets/PROJ-1/runs/${NAME}/state.yaml`));
  assert.ok(fs.existsSync(path.join(run, 'report.md')));
  assert.ok(!fs.readdirSync(path.join(m1, '.git')).some((n) => n.includes('pending')), 'a stray folder was left');
});

test('only a run folder of the artifacts branch is synced', T, () => {
  const { m1 } = scratch();
  init({ cwd: m1 });
  const outside = path.join(m1, 'src', 'runs', NAME); write(path.join(outside, 'state.yaml'), STATE(NAME));
  assert.match(stop(() => sync({ run: outside, gitleaks: none })).message, /not a run folder of the eos-artifacts branch/);
  assert.match(stop(() => sync({ run: path.join(wtOf(m1), 'tickets'), gitleaks: none })).message, /no run folder|not a run folder/);
  assert.match(stop(() => sync({ run: path.join(wtOf(m1), 'tickets', 'PROJ-1', 'runs', 'nope'), gitleaks: none })).message, /no run folder|not a run folder/);
});

test('scanText: the redaction shapes of run contract 4a refuse, placeholders, counts, SHAs and e-mail actors do not', T, () => {
  const kinds = (s) => scanText(s).map((h) => h.kind);
  assert.deepEqual(kinds('-----BEGIN RSA PRIVATE KEY-----'), ['private-key']);
  assert.deepEqual(kinds('curl https://admin:hunter2pass@db.example.org/x'), ['url-credentials']);
  assert.deepEqual(kinds('Authorization: Bearer abcdef0123456789'), ['authorization']);
  assert.deepEqual(kinds('{"password": "s3cretValue!"}'), ['named-secret']);
  assert.deepEqual(kinds('api_key=Zx81kQ0pLm'), ['named-secret']);
  assert.deepEqual(kinds('x = AbCdEfGhIjKlMnOpQrStUvWxYz0123456789'), ['long-mixed']);
  assert.deepEqual(kinds('Cookie: session=abcdef123456; path=/'), ['cookie']);
  for (const ok of [
    'password: <redacted:password>', 'Authorization: <redacted:authorization>', '"total_tokens": 12345678901', 'token: none',
    'sha256: 3f786850e387550fdab836ed7e6dc881de23001b3f786850e387550fdab836ed', 'actor: "dev1@example.org"', 'secret_missing: api_key_missing',
    'Authorization: required for this call', 'run PROJ-1-feature-development-20261202-cd34 and docs/decisions/ADR-0003-six-component-types/README.md',
    'see /playbooks/e2e-kit/assets/kit-template/docs/capabilities/README next', 'see tools/run-state/ledger.mjs and playbooks/_shared/run-contract.md for the rest',
  ]) assert.deepEqual(kinds(ok), [], ok);
  assert.deepEqual(scanText('a\nb\nc eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig_nature').map((h) => h.line), [3]);
});

test('the real gitleaks, when installed, passes a clean file (the command line works)', { ...T, skip: spawnSync('gitleaks', ['version'], { windowsHide: true }).error ? 'gitleaks not found' : false }, () => {
  const d = tmp(); write(path.join(d, 'a', 'notes.md'), 'nothing secret here\n');
  assert.deepEqual(defaultGitleaks([{ rel: 'a/notes.md', abs: path.join(d, 'a', 'notes.md') }]), []);
  const body = [1, 2, 3].map((n) => createHash('sha512').update(`fixture-${n}`).digest('base64').replace(/=+$/, '')).join('\n');
  const key = [`-----BEGIN RSA ${'PRIVATE'} KEY-----`, body, `-----END RSA ${'PRIVATE'} KEY-----`].join('\n'); // built here: no literal key for the repository's own gitleaks hook
  write(path.join(d, 'b.txt'), `${key}\n`);
  const hits = defaultGitleaks([{ rel: 'b.txt', abs: path.join(d, 'b.txt') }]);
  assert.equal(hits.length, 1); assert.equal(hits[0].file, 'b.txt'); assert.match(hits[0].kind, /^gitleaks:/);
});

test('the command line: init, then sync of a run, exit codes and no value in the output', T, () => {
  const { m1 } = scratch();
  const i = spawnSync(process.execPath, [SELF, 'init', '--cwd', m1], { encoding: 'utf8', windowsHide: true });
  assert.equal(i.status, 0, i.stderr);
  const run = makeRun(m1, { report: 'ok\n' });
  const s = spawnSync(process.execPath, [SELF, 'sync', run], { encoding: 'utf8', windowsHide: true });
  assert.equal(s.status, 0, s.stderr);
  assert.match(s.stdout, /committed/);
  write(path.join(run, 'report.md'), 'bad -----BEGIN PRIVATE KEY----- here\n');
  const bad = spawnSync(process.execPath, [SELF, 'sync', run], { encoding: 'utf8', windowsHide: true });
  assert.equal(bad.status, 2); assert.match(bad.stderr, /private-key/);
});
