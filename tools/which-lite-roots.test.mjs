// Plan 070 slice 4: the resolver's named roots (knowledge, method, artifacts, project_file) in both modes (offline).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'which-lite.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-roots-')); made.push(d); return d; };
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const git = (cwd, ...a) => execFileSync('git', a, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
const fwd = (p) => p.replace(/\\/g, '/');
const lc = (s) => String(s).toLowerCase();

function repo(remote) {
  const d = tmp();
  git(d, 'init', '-q');
  if (remote) git(d, 'remote', 'add', 'origin', remote);
  return d;
}

const withVault = (cwd) => {
  const v = tmp();
  write(path.join(v, 'projects', 'a', 'project.yaml'), 'id: alpha\nname: "Alpha"\nsensitivity: confidential\nconfidential_terms: [secretalpha]\nrepos:\n  fe: { remote: "example.org/team/alpha-fe" }\n');
  return { v, r: spawnSync(process.execPath, [SCRIPT, '--vault', v, '--cwd', cwd], { encoding: 'utf8' }) };
};
const noVault = (cwd, ...extra) => spawnSync(process.execPath, [SCRIPT, '--cwd', cwd, ...extra], { encoding: 'utf8', env: { ...process.env, EOS_VAULT: '', EOS_CORE: tmp() } });
const at = (r, k) => r.stdout.split('\n').find((l) => l.startsWith(`${k}: `))?.slice(k.length + 2);

function inRepo(yaml = 'id: team\nmode: in-repo\nrepos:\n  app: { remote: "example.org/team/app" }\n') {
  const d = repo('https://example.org/team/app.git');
  write(path.join(d, '.eos', 'project.yaml'), yaml);
  return d;
}

test('external mode prints the named roots on the Vault paths and keeps every old line', T, () => {
  const { v, r } = withVault(repo('https://user@example.org/team/alpha-fe.git'));
  assert.equal(r.status, 0, r.stderr);
  const lines = r.stdout.trim().split('\n');
  assert.deepEqual(lines.slice(0, 4), ['id: alpha', 'repo: fe', `vault: ${fwd(v)}`, `scope: ${fwd(v)}/projects/a/`]);
  assert.ok(lines.includes(`knowledge: ${fwd(v)}/projects/a/`));
  assert.ok(lines.includes(`method: ${fwd(v)}/projects/a/`));
  assert.ok(lines.includes(`artifacts: ${fwd(v)}/projects/a/tickets/`));
  assert.ok(lines.includes(`project_file: ${fwd(v)}/projects/a/project.yaml`));
  assert.ok(lines.includes('mode: external'));
});

test('in-repo mode resolves with no Vault: knowledge and method in .eos/, artifacts under the git common dir', T, () => {
  const d = inRepo();
  const r = noVault(d, '--locate');
  assert.equal(r.status, 0, r.stderr);
  const lines = r.stdout.trim().split('\n');
  const top = lc(fwd(fs.realpathSync.native(d)));
  assert.equal(lines[0], 'id: team');
  assert.equal(at(r, 'repo'), 'app');
  assert.equal(at(r, 'mode'), 'in-repo');
  assert.equal(lc(at(r, 'knowledge')), `${top}/.eos/knowledge/`);
  assert.equal(lc(at(r, 'method')), `${top}/.eos/method/`);
  assert.equal(lc(at(r, 'artifacts')), `${top}/.git/eos-artifacts/tickets/`);
  assert.equal(lc(at(r, 'project_file')), `${top}/.eos/project.yaml`);
  assert.equal(lc(at(r, 'scope')), `${top}/`);
  assert.equal(lc(at(r, 'checkout.app')), top);
  assert.ok(!lines.some((l) => l.startsWith('vault: ')), 'no Vault configured: no vault line');
});

test('in-repo mode from a subfolder and from a linked worktree shares one artifacts folder', T, () => {
  const d = inRepo();
  const id = ['-c', 'user.name=t', '-c', 'user.email=t@example.org'];
  git(d, ...id, 'add', '-A');
  git(d, ...id, 'commit', '-q', '-m', 'x');
  const wt = path.join(tmp(), 'wt');
  git(d, 'worktree', 'add', '-q', '-b', 'feat', wt);
  const sub = path.join(d, '.eos');
  const main = noVault(d, '--locate');
  const inSub = noVault(sub);
  const linked = noVault(wt, '--locate');
  for (const r of [main, inSub, linked]) assert.equal(r.status, 0, r.stderr);
  assert.equal(lc(at(inSub, 'artifacts')), lc(at(main, 'artifacts')));
  assert.equal(lc(at(linked, 'artifacts')), lc(at(main, 'artifacts')), 'a linked worktree writes into the main clone\'s common dir');
  assert.ok(lc(at(linked, 'knowledge')).startsWith(lc(fwd(fs.realpathSync.native(wt)))), '.eos/ is the worktree\'s own checkout');
  assert.equal(lc(at(linked, 'checkout.app')), lc(at(main, 'checkout.app')), 'the main checkout, as --locate says elsewhere');
});

test('in-repo mode: a ticket hint of another tracker prefix disagrees; an unreadable project.yaml fails closed', T, () => {
  const d = inRepo('id: team\nmode: in-repo\nbindings:\n  tracker: { key_prefix: TEAM }\n');
  assert.equal(noVault(d, '--hint', 'TEAM-12').status, 0);
  const bad = noVault(d, '--hint', 'OTHER-3');
  assert.equal(bad.status, 2);
  assert.equal(bad.stdout, '');
  write(path.join(d, '.eos', 'project.yaml'), 'id: team\nmode: in-repo\n  - broken\n');
  const r = noVault(d);
  assert.equal(r.status, 2);
  assert.equal(r.stdout, '');
});
