// Tests for tools/which-lite.mjs against a fixture Vault and throwaway git repositories (offline).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { normRemote, pathMatches } from './which-lite.mjs';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'which-lite.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-which-')); made.push(d); return d; };
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const git = (cwd, ...a) => execFileSync('git', a, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
const run = (vault, cwd) => spawnSync(process.execPath, [SCRIPT, '--vault', vault, '--cwd', cwd], { encoding: 'utf8' });
const fwd = (p) => p.replace(/\\/g, '/');

function repo(remote) {
  const d = tmp();
  git(d, 'init', '-q');
  if (remote) git(d, 'remote', 'add', 'origin', remote);
  return d;
}

function vaultWith(projects) {
  const v = tmp();
  for (const [id, yaml] of Object.entries(projects)) write(path.join(v, 'projects', id, 'project.yaml'), yaml);
  return v;
}

const projA = (extra = '') => `id: alpha\nname: "Alpha"\nsensitivity: confidential\nconfidential_terms: [secretalpha]\nrepos:\n  fe: { remote: "example.org/team/alpha-fe", paths: ["C:/nowhere/alpha-*"] }\n${extra}`;
const projB = 'id: bravo\nname: "Bravo"\nsensitivity: restricted\nconfidential_terms: [secretbravo]\nrepos:\n  main: { remote: "example.org/team/bravo", paths: ["C:/nowhere/bravo"] }\n';

test('normRemote and pathMatches', T, () => {
  assert.equal(normRemote('https://user@Bitbucket.org/Team/Repo.git'), 'bitbucket.org/team/repo');
  assert.equal(normRemote('git@bitbucket.org:Team/Repo.git'), 'bitbucket.org/team/repo');
  assert.ok(pathMatches('C:/Work/projx-*', 'c:\\Work\\projx-ABC-1'));
  assert.ok(pathMatches('C:/Work/projx-client', 'C:/Work/projx-client/libs/x'));
  assert.ok(!pathMatches('C:/Work/projx-client', 'C:/Work/projx-clientele'));
});

test('matches by remote and prints only the active id and scope paths', T, () => {
  const v = vaultWith({ a: projA(), b: projB });
  const r = run(v, repo('https://user@example.org/team/alpha-fe.git'));
  assert.equal(r.status, 0, r.stderr);
  const lines = r.stdout.trim().split('\n');
  assert.equal(lines[0], 'id: alpha');
  assert.ok(lines.includes(`scope: ${fwd(v)}/projects/a/`));
  assert.ok(lines.includes(`scope: ${fwd(v)}/tickets/a/`), 'plan 009: one folder per subject under tickets/');
  assert.ok(!lines.some((l) => l.includes('/runs/')), 'the old runs scope is gone');
  for (const leak of ['bravo', 'secretalpha', 'secretbravo', 'restricted', 'confidential', 'Alpha']) assert.ok(!r.stdout.includes(leak), `leaked ${leak}`);
});

test('matches by path glob when the remote does not match', T, () => {
  const base = tmp();
  const dir = path.join(base, 'alpha-ticket1');
  fs.mkdirSync(dir);
  git(dir, 'init', '-q');
  const v = vaultWith({ a: projA().replace('C:/nowhere/alpha-*', fwd(base) + '/alpha-*') });
  const r = run(v, dir);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^id: alpha/);
});

test('a linked worktree matches through the common git dir', T, () => {
  const main = repo('https://example.org/team/bravo.git');
  git(main, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x');
  const wt = path.join(tmp(), 'wt');
  git(main, 'worktree', 'add', '-q', '--detach', wt);
  git(wt, 'remote', 'remove', 'origin'); // remotes are shared, so only the common-dir path can match now
  const v = vaultWith({ a: projA(), b: projB.replace('C:/nowhere/bravo', fwd(main)) });
  const r = run(v, wt);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^id: bravo/);
});

test('unregistered directory prints inbox/unregistered and exits non-zero without naming a project', T, () => {
  const v = vaultWith({ a: projA(), b: projB });
  const r = run(v, repo('https://example.org/other/thing.git'));
  assert.notEqual(r.status, 0);
  assert.equal(r.stdout.trim(), 'inbox/unregistered');
  assert.ok(!/alpha|bravo|secret/i.test(r.stdout + r.stderr));
});

test('a directory that is not a git repository is unregistered', T, () => {
  const v = vaultWith({ a: projA() });
  const r = run(v, tmp());
  assert.notEqual(r.status, 0);
  assert.equal(r.stdout.trim(), 'inbox/unregistered');
});

test('an unreadable registry fails closed without printing content', T, () => {
  const v = vaultWith({ a: projA(), b: 'id: bravo\nconfidential_terms: [secretbravo\n' });
  const r = run(v, repo('https://example.org/team/alpha-fe.git'));
  assert.equal(r.status, 2);
  assert.equal(r.stdout, '');
  assert.ok(!/secretbravo|bravo/.test(r.stderr));
});

test('an ambiguous match prints no ids and exits non-zero', T, () => {
  const v = vaultWith({ a: projA(), b: projB.replace('example.org/team/bravo', 'example.org/team/alpha-fe') });
  const r = run(v, repo('https://example.org/team/alpha-fe.git'));
  assert.equal(r.status, 2);
  assert.equal(r.stdout, '');
  assert.ok(!/alpha|bravo/.test(r.stderr));
});

// ---- v0.3 resolver (plan 002 §3): hint, workspace roots, --locate, Vault location, no `paths:` ----
const SCRIPT_ENV = () => { const e = { ...process.env }; delete e.EOS_VAULT; delete e.EOS_CORE; return e; };
const runArgs = (args, env = SCRIPT_ENV()) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env });
const projAlpha = 'id: alpha\nname: "Alpha"\nsensitivity: confidential\nconfidential_terms: [secretalpha]\nrepos:\n  fe: { remote: "example.org/team/alpha-fe" }\n  bff: { remote: "example.org/team/alpha-bff" }\nbindings:\n  tracker: { kind: jira, key_prefix: ALP }\n';
const projBravo = 'id: bravo\nname: "Bravo"\nsensitivity: restricted\nconfidential_terms: [secretbravo]\nrepos:\n  main: { remote: "example.org/team/bravo" }\nbindings:\n  tracker: { kind: none }\n';
const vault2 = () => vaultWith({ a: projAlpha, b: projBravo });
const lines = (r) => r.stdout.trim().split('\n');
const noLeak = (r) => { for (const leak of ['bravo', 'secretalpha', 'secretbravo', 'restricted', 'Bravo']) assert.ok(!(r.stdout + r.stderr).includes(leak), `leaked ${leak}`); };
function child(parent, name, remote) {
  const d = path.join(parent, name);
  fs.mkdirSync(d, { recursive: true });
  git(d, 'init', '-q');
  if (remote) git(d, 'remote', 'add', 'origin', remote);
  return d;
}
function worktreeOf(main, at) {
  git(main, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x');
  fs.mkdirSync(path.dirname(at), { recursive: true });
  git(main, 'worktree', 'add', '-q', '--detach', at);
  return at;
}

test('repo cwd without any paths: matched by remote, prints id, repo, vault and scope', T, () => {
  const v = vault2();
  const r = runArgs(['--vault', v, '--cwd', repo('git@example.org:team/alpha-bff.git')]);
  assert.equal(r.status, 0, r.stderr);
  const l = lines(r);
  assert.equal(l[0], 'id: alpha');
  assert.ok(l.includes('repo: bff'));
  assert.ok(l.includes(`vault: ${fwd(v)}`));
  assert.ok(l.includes(`scope: ${fwd(v)}/projects/a/`));
  noLeak(r);
});

test('a linked worktree matches by its shared remote, without paths', T, () => {
  const main = repo('https://example.org/team/alpha-fe.git');
  const wt = worktreeOf(main, path.join(tmp(), 'alpha-worktrees', 'ALP-1'));
  const r = runArgs(['--vault', vault2(), '--cwd', wt]);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(lines(r).includes('repo: fe'));
});

test('workspace root: child repositories (depth 1, depth 2 under *-worktrees) decide the project; repo: ? lists candidates', T, () => {
  const ws = tmp();
  child(ws, 'alpha-fe', 'https://example.org/team/alpha-fe.git');
  child(ws, 'unrelated', 'https://example.org/other/thing.git');
  child(ws, 'nested/deep', 'https://example.org/team/bravo.git'); // depth 2 outside a *-worktrees folder: ignored
  const bff = child(tmp(), 'alpha-bff', 'https://example.org/team/alpha-bff.git');
  worktreeOf(bff, path.join(ws, 'alpha-bff-worktrees', 'ALP-2'));
  const r = runArgs(['--vault', vault2(), '--cwd', ws]);
  assert.equal(r.status, 0, r.stderr);
  const l = lines(r);
  assert.equal(l[0], 'id: alpha');
  assert.ok(l.includes('repo: ?'), r.stdout);
  assert.ok(l.includes('candidates: bff, fe') || l.includes('candidates: fe, bff'), r.stdout);
  noLeak(r);
});

test('workspace root holding two projects is ambiguous without a hint and resolved by one', T, () => {
  const ws = tmp();
  child(ws, 'alpha-fe', 'https://example.org/team/alpha-fe.git');
  child(ws, 'bravo', 'https://example.org/team/bravo.git');
  const v = vault2();
  const amb = runArgs(['--vault', v, '--cwd', ws]);
  assert.equal(amb.status, 2);
  assert.equal(amb.stdout, '');
  assert.ok(!/alpha|bravo/.test(amb.stderr));
  const r = runArgs(['--vault', v, '--cwd', ws, '--hint', 'ALP-77']);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(lines(r).includes('id: alpha'));
  assert.ok(lines(r).includes('repo: fe'), r.stdout);
});

test('PR URL hint: normalised to its remote, picks the project and the repository', T, () => {
  const v = vault2();
  for (const hint of ['https://example.org/team/alpha-bff/pull-requests/7', 'https://user@Example.org/Team/alpha-bff/pull/7/files?x=1#c']) {
    const r = runArgs(['--vault', v, '--cwd', tmp(), '--hint', hint]);
    assert.equal(r.status, 0, `${hint}: ${r.stderr}`);
    assert.equal(lines(r)[0], 'id: alpha');
    assert.ok(lines(r).includes('repo: bff'), r.stdout);
  }
  const ws = tmp();
  child(ws, 'alpha-fe', 'https://example.org/team/alpha-fe.git');
  child(ws, 'alpha-bff', 'https://example.org/team/alpha-bff.git');
  const r = runArgs(['--vault', v, '--cwd', ws, '--hint', 'https://example.org/team/alpha-fe.git']);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(lines(r).includes('repo: fe'), 'the hint decides between candidates');
});

test('a URL hint for an unregistered repository is a note when the directory resolves, else inbox/unregistered', T, () => {
  const v = vault2();
  const hint = 'https://example.org/other/thing/pull/1';
  const paired = runArgs(['--vault', v, '--cwd', repo('https://example.org/team/alpha-fe.git'), '--hint', hint]);
  assert.equal(paired.status, 0, paired.stderr);
  assert.ok(lines(paired).includes('id: alpha') && lines(paired).includes('repo: fe'), paired.stdout);
  assert.match(paired.stderr, /matches no registered repository; resolved from the directory/);
  const alone = runArgs(['--vault', v, '--cwd', tmp(), '--hint', hint]);
  assert.equal(alone.status, 1);
  assert.equal(alone.stdout.trim(), 'inbox/unregistered');
});

// Fix round 3: a tracker URL is a ticket key, not a repository.
test('a tracker URL hint yields its ticket key (browse/<KEY> or the last segment) and never reads as a repository', T, () => {
  const v = vault2();
  for (const hint of ['https://tracker.example/browse/ALP-5461', 'https://tracker.example/browse/ALP-5461?focusedId=1', 'https://tracker.example/jira/issue/alp-12/']) {
    const r = runArgs(['--vault', v, '--cwd', tmp(), '--hint', hint]);
    assert.equal(r.status, 0, `${hint}: ${r.stderr}`);
    assert.equal(lines(r)[0], 'id: alpha');
  }
  const cwd = repo('https://example.org/team/alpha-fe.git');
  const unknown = runArgs(['--vault', v, '--cwd', cwd, '--hint', 'https://tracker.example/browse/ZZZ-5461']);
  assert.equal(unknown.status, 0, unknown.stderr);
  assert.ok(lines(unknown).includes('repo: fe'), unknown.stdout);
  assert.match(unknown.stderr, /ticket key matches no tracker\.key_prefix/);
  const bravo = runArgs(['--vault', v, '--cwd', repo('https://example.org/team/bravo.git'), '--hint', 'https://tracker.example/browse/ALP-1']);
  assert.equal(bravo.status, 2, 'a ticket of another project still disagrees');
  noLeak({ stdout: unknown.stdout, stderr: unknown.stderr });
});

test('ticket-key hint matches tracker.key_prefix (any case); several repositories give repo: ?', T, () => {
  const r = runArgs(['--vault', vault2(), '--cwd', tmp(), '--hint', 'alp-123']);
  assert.equal(r.status, 0, r.stderr);
  const l = lines(r);
  assert.equal(l[0], 'id: alpha');
  assert.ok(l.includes('repo: ?'));
  assert.ok(l.some((x) => /^candidates: (fe, bff|bff, fe)$/.test(x)), r.stdout);
  noLeak(r);
});

test('hint and cwd that disagree exit 2 without naming either project', T, () => {
  const v = vault2();
  const bravo = repo('https://example.org/team/bravo.git');
  for (const hint of ['ALP-1', 'https://example.org/team/alpha-fe/pull-requests/3']) {
    const r = runArgs(['--vault', v, '--cwd', bravo, '--hint', hint]);
    assert.equal(r.status, 2, hint);
    assert.equal(r.stdout, '');
    assert.ok(!/alpha|bravo/.test(r.stderr), r.stderr);
  }
});

test('--locate prints a checkout line per repository of the active project found under the Vault roots', T, () => {
  const v = vault2();
  const root = tmp();
  const fe = child(root, 'alpha-fe', 'https://example.org/team/alpha-fe.git');
  worktreeOf(fe, path.join(root, 'alpha-fe-worktrees', 'ALP-9'));
  child(root, 'bravo', 'https://example.org/team/bravo.git');
  write(path.join(v, 'local', 'roots.yaml'), `roots: ["${fwd(root)}", "${fwd(path.join(root, 'missing'))}"]\n`);
  const r = runArgs(['--vault', v, '--cwd', tmp(), '--hint', 'ALP-5', '--locate']);
  assert.equal(r.status, 0, r.stderr);
  const l = lines(r);
  assert.ok(l.includes(`checkout.fe: ${fwd(fe)}`), r.stdout);
  assert.ok(!l.some((x) => x.startsWith('checkout.bff')), 'bff has no checkout');
  assert.ok(!r.stdout.includes(fwd(path.join(root, 'bravo'))), 'never another project\'s checkout');
  noLeak(r);
  const plain = runArgs(['--vault', v, '--cwd', tmp(), '--hint', 'ALP-5']);
  assert.ok(!plain.stdout.includes('checkout.'), 'no checkout lines without --locate');
});

test('Vault location: EOS_VAULT, then $EOS_CORE/local/vault.path, then eos.yaml vault_path with a deprecation warning', T, () => {
  const v = vault2();
  const cwd = repo('https://example.org/team/alpha-fe.git');
  const env = SCRIPT_ENV();
  const core = tmp();
  const viaEnv = runArgs(['--cwd', cwd], { ...env, EOS_VAULT: v, EOS_CORE: core });
  assert.equal(viaEnv.status, 0, viaEnv.stderr);
  assert.ok(lines(viaEnv).includes(`vault: ${fwd(v)}`));
  write(path.join(core, 'eos.yaml'), `version: 0\nvault_path: "${fwd(path.join(core, 'nowhere'))}"\n`);
  write(path.join(core, 'local', 'vault.path'), `${fwd(v)}\n`);
  const viaFile = runArgs(['--cwd', cwd], { ...env, EOS_CORE: core });
  assert.equal(viaFile.status, 0, viaFile.stderr);
  assert.ok(lines(viaFile).includes(`vault: ${fwd(v)}`));
  assert.equal(viaFile.stderr, '', 'no warning when local/vault.path is used');
  fs.rmSync(path.join(core, 'local'), { recursive: true });
  write(path.join(core, 'eos.yaml'), `version: 0\nvault_path: "${fwd(v)}"\n`);
  const viaYaml = runArgs(['--cwd', cwd], { ...env, EOS_CORE: core });
  assert.equal(viaYaml.status, 0, viaYaml.stderr);
  assert.ok(lines(viaYaml).includes(`vault: ${fwd(v)}`));
  assert.match(viaYaml.stderr, /warning: .*vault_path.*deprecated/i);
  fs.rmSync(path.join(core, 'eos.yaml'));
  const none = runArgs(['--cwd', cwd], { ...env, EOS_CORE: core });
  assert.equal(none.status, 2);
  assert.equal(none.stdout, '');
});
