// Integration tests for the 0.1a pre-commit hooks, in temporary repositories (offline).
// Needs git, node and gitleaks; set GITLEAKS_DIR, or the test looks in the winget package folder.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';

const T = { timeout: 60000 };
const CORE = path.resolve(import.meta.dirname, '../..');
const SEP = process.platform === 'win32' ? ';' : ':';
const EXE = process.platform === 'win32' ? 'gitleaks.exe' : 'gitleaks';

function gitleaksDir() {
  if (process.env.GITLEAKS_DIR) return process.env.GITLEAKS_DIR;
  for (const d of (process.env.PATH || '').split(SEP)) if (d && fs.existsSync(path.join(d, EXE))) return d;
  const pk = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Packages');
  if (fs.existsSync(pk)) for (const d of fs.readdirSync(pk)) if (/^Gitleaks\.Gitleaks/.test(d)) return path.join(pk, d);
  return null;
}
const GL = gitleaksDir();
const basePath = (process.env.PATH || '').split(SEP).filter((d) => d && !fs.existsSync(path.join(d, EXE))).join(SEP);
// Without EOS_VAULT and EOS_CORE: a machine may set them, and the hooks must find the test's own Vault through eos.yaml.
const { EOS_VAULT: _v, EOS_CORE: _c, ...cleanEnv } = process.env;
const envWith = (gl) => ({ ...cleanEnv, PATH: gl ? `${gl}${SEP}${basePath}` : basePath });
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-hooks-')); made.push(d); return d; };
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const commit = (cwd, env, msg = 'test') => spawnSync('git', ['commit', '-q', '-m', msg], { cwd, env, encoding: 'utf8' });
const fakeToken = () => 'ghp_' + crypto.randomBytes(27).toString('base64').replace(/[^A-Za-z0-9]/g, 'A').slice(0, 36);

function setup() {
  const vault = tmp();
  write(path.join(vault, 'projects', 'a', 'project.yaml'),
    'id: a\nname: "Fixture"\nsensitivity: confidential\nconfidential_terms: [zorblat]\nremote: local-only\nrelated: []\nbindings:\n  tracker: { kind: jira, key: ZRB }\noverrides: {}\n');
  execFileSync(process.execPath, [path.join(CORE, 'tools', 'terms-derive.mjs'), '--vault', vault]);
  const core = tmp();
  for (const rel of ['hooks/pre-commit', 'hooks/commit-msg', '.gitleaks.toml', 'tools/hooks/term-check.mjs', 'tools/lib/terms.mjs', 'tools/lib/yaml-subset.mjs', 'tools/lib/locate.mjs', 'tools/terms-derive.mjs', 'tools/hooks/vault-pre-commit',
    'tools/doc-audit/check.mjs', 'tools/index/build.mjs', 'tools/rules/map-check.mjs']) {
    write(path.join(core, rel), fs.readFileSync(path.join(CORE, rel)));
  }
  write(path.join(core, 'eos.yaml'), `vault_path: "${vault.replace(/\\/g, '/')}"\n`);
  for (const r of [core, vault]) { git(r, 'init', '-q'); git(r, 'config', 'user.email', 't@t'); git(r, 'config', 'user.name', 't'); }
  git(core, 'config', 'core.hooksPath', 'hooks');
  write(path.join(vault, 'hooks', 'pre-commit'), fs.readFileSync(path.join(CORE, 'tools', 'hooks', 'vault-pre-commit')));
  write(path.join(vault, '.gitleaks.toml'), fs.readFileSync(path.join(CORE, '.gitleaks.toml')));
  write(path.join(vault, '.gitignore'), 'projects/*/\nlocal/\n');
  write(path.join(vault, 'local', 'core.path'), core.replace(/\\/g, '/') + '\n');
  git(vault, 'config', 'core.hooksPath', 'hooks');
  // Git runs a hook only when it is executable outside Windows; written copies lose the bit.
  for (const h of [path.join(core, 'hooks', 'pre-commit'), path.join(core, 'hooks', 'commit-msg'), path.join(vault, 'hooks', 'pre-commit')]) fs.chmodSync(h, 0o755);
  return { core, vault };
}

test('Core and Vault: a clean commit passes, a seeded secret and a registered term are rejected', { ...T, skip: GL ? false : 'gitleaks not found' }, () => {
  const { core, vault } = setup();
  const env = envWith(GL);
  git(core, 'add', '.');
  const ok = commit(core, env); assert.equal(ok.status, 0, ok.stderr);
  git(vault, 'add', '.gitignore', '.gitleaks.toml', 'hooks');
  const vok = commit(vault, env); assert.equal(vok.status, 0, vok.stderr);
  for (const repo of [core, vault]) {
    write(path.join(repo, 'cfg.txt'), `token = "${fakeToken()}"\n`); git(repo, 'add', 'cfg.txt');
    const s = commit(repo, env); assert.notEqual(s.status, 0, 'secret accepted'); assert.match(s.stderr, /gitleaks found a secret/);
    git(repo, 'rm', '-q', '--cached', 'cfg.txt'); fs.rmSync(path.join(repo, 'cfg.txt'));
    write(path.join(repo, 'notes.md'), 'the ZorblatWeb rollout of ZRB-9\n'); git(repo, 'add', 'notes.md');
    const t = commit(repo, env); assert.notEqual(t.status, 0, 'term accepted'); assert.match(t.stderr, /registered (term|key)/);
    assert.doesNotMatch(t.stderr, /of project a\b/, 'no project id printed: an id may be a term (plan 045)');
    assert.ok(!/zorblat/i.test(t.stderr), 'term printed');
    git(repo, 'rm', '-q', '--cached', 'notes.md');
  }
  assert.equal(git(vault, 'remote', '-v').trim(), '', 'the Vault has no remote');
});

test('Core: a term in a staged file\'s path or in the commit message is rejected, and never printed (plan 045)', { ...T, skip: GL ? false : 'gitleaks not found' }, () => {
  const { core } = setup();
  const env = envWith(GL);
  git(core, 'add', '.');
  assert.equal(commit(core, env).status, 0);
  write(path.join(core, 'docs', 'zorblat-notes.md'), 'clean text\n'); git(core, 'add', 'docs/zorblat-notes.md');
  const p = commit(core, env); assert.notEqual(p.status, 0, 'a term in a path accepted'); assert.match(p.stderr, /registered term/);
  assert.ok(!/zorblat/i.test(p.stderr), 'term printed');
  git(core, 'rm', '-q', '--cached', 'docs/zorblat-notes.md');
  write(path.join(core, 'docs', 'notes.md'), 'clean text\n'); git(core, 'add', 'docs/notes.md');
  const m = commit(core, env, 'Ship the Zorblat rollout'); assert.notEqual(m.status, 0, 'a term in the message accepted'); assert.match(m.stderr, /commit message/);
  assert.ok(!/zorblat/i.test(m.stderr), 'term printed');
  assert.equal(commit(core, env, 'Ship the notes').status, 0);
});

test('Core: a staged Markdown file with a dead link is rejected by the document check; a fixed one passes', { ...T, skip: GL ? false : 'gitleaks not found' }, () => {
  const { core } = setup();
  const env = envWith(GL);
  git(core, 'add', '.');
  assert.equal(commit(core, env).status, 0);
  write(path.join(core, 'docs', 'a.md'), '# A\n\n> Load this when testing.\n\nSee [b](gone.md).\n');
  git(core, 'add', 'docs/a.md');
  const bad = commit(core, env);
  assert.notEqual(bad.status, 0, 'dead link accepted');
  assert.match(bad.stderr, /check\.mjs found an error/);
  write(path.join(core, 'docs', 'a.md'), '# A\n\n> Load this when testing.\n');
  git(core, 'add', 'docs/a.md');
  const ok = commit(core, env);
  assert.equal(ok.status, 0, ok.stderr);
});

test('with gitleaks off the PATH a commit is rejected and the message names the install command', T, () => {
  const { core, vault } = setup();
  const env = envWith(null);
  for (const repo of [core, vault]) {
    write(path.join(repo, 'x.md'), 'x\n'); git(repo, 'add', 'x.md');
    const r = commit(repo, env);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /winget install Gitleaks\.Gitleaks/);
  }
});

test('the Vault hook fails closed without local/core.path', T, () => {
  const { vault } = setup();
  fs.rmSync(path.join(vault, 'local', 'core.path'));
  write(path.join(vault, 'x.md'), 'x\n'); git(vault, 'add', 'x.md');
  const r = commit(vault, envWith(GL));
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /local\/core\.path/);
});
