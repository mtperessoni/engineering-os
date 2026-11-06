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
  assert.ok(lines.includes(`scope: ${fwd(v)}/runs/a/`));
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
