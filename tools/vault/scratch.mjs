// Test helper (slice 0.1c): scratch Vaults with a local bare remote, in temporary folders. Never touches the real Vault.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

export const CORE = path.resolve(import.meta.dirname, '../..');
const SEP = process.platform === 'win32' ? ';' : ':';
const EXE = process.platform === 'win32' ? 'gitleaks.exe' : 'gitleaks';

function gitleaksDir() {
  if (process.env.GITLEAKS_DIR) return process.env.GITLEAKS_DIR;
  for (const d of (process.env.PATH || '').split(SEP)) if (d && fs.existsSync(path.join(d, EXE))) return d;
  const pk = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Packages');
  if (fs.existsSync(pk)) for (const d of fs.readdirSync(pk)) if (/^Gitleaks\.Gitleaks/.test(d)) return path.join(pk, d);
  return null;
}
export const GL = gitleaksDir();
const basePath = (process.env.PATH || '').split(SEP).filter((d) => d && !fs.existsSync(path.join(d, EXE))).join(SEP);
export const envWith = (gl) => ({ ...process.env, PATH: gl ? `${gl}${SEP}${basePath}` : basePath });
export const env = envWith(GL);

export const made = [];
export const cleanup = () => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
export const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-vault-t-')); made.push(d); return d; };
export const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
export const posix = (p) => p.split(String.fromCharCode(92)).join('/');
export const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
export const gitr = (cwd, a, e = env) => spawnSync('git', a, { cwd, env: e, encoding: 'utf8', windowsHide: true });
export const commit = (cwd, msg = 'test', e = env) => gitr(cwd, ['commit', '-q', '-m', msg], e);
export const read = (p) => fs.readFileSync(p, 'utf8');

export const project = (id, { terms = [], key, remote = 'allowed', sens = 'confidential', related = [] } = {}) =>
  `id: ${id}\nname: "Fixture ${id}"\nsensitivity: ${sens}\nconfidential_terms: [${terms.join(', ')}]\nremote: ${remote}\nrelated: [${related.join(', ')}]\nbindings:\n  tracker: { kind: quux, key: ${key} }\noverrides: {}\n`;

export const FIXTURES = {
  a: { terms: ['alphaco'], key: 'ALP' },
  b: { terms: ['sharedorg', 'bravoco'], key: 'BRV' },
  c: { terms: ['sharedorg', 'charlieco'], key: 'CHA' },
  d: { terms: ['deltaco'], key: 'DEL', related: ['r'] },
  e: { terms: ['echoco'], key: 'ECH', related: ['a'] },
};
const CLEARED = ['a', 'b', 'c', 'd', 'e'];

/** Machine-local files of a clone: Core's path and the derived term list (the restricted fixture r is ignored by git). */
export function localFiles(vault, { withR = true } = {}) {
  write(path.join(vault, 'local', 'core.path'), posix(CORE) + '\n');
  if (withR) write(path.join(vault, 'projects', 'r', 'project.yaml'), project('r', { terms: ['zorblat'], key: 'ZRB', remote: 'local-only', sens: 'restricted' }));
  execFileSync(process.execPath, [path.join(CORE, 'tools', 'terms-derive.mjs'), '--vault', vault], { windowsHide: true });
}

export function userConfig(dir) {
  git(dir, 'config', 'user.email', 't@t'); git(dir, 'config', 'user.name', 't'); git(dir, 'config', 'core.hooksPath', 'hooks');
  git(dir, 'config', 'core.autocrlf', 'false'); git(dir, 'config', 'pull.rebase', 'false');
}

/** A bare remote, a working Vault `m1` with the proposed ignore files, both hooks, cleared fixtures a-e, and one pushed commit. */
export function scratchVault({ push = true } = {}) {
  const root = tmp(); const remote = path.join(root, 'remote.git'); const m1 = path.join(root, 'm1');
  git(root, 'init', '-q', '--bare', '-b', 'main', remote);
  git(root, 'init', '-q', '-b', 'main', m1);
  userConfig(m1); git(m1, 'remote', 'add', 'origin', remote);
  const tpl = (n) => read(path.join(CORE, 'tools', 'vault', 'templates', n));
  write(path.join(m1, '.gitignore'), tpl('gitignore') + CLEARED.map((i) => `!projects/${i}/\n`).join(''));
  write(path.join(m1, '.ignore'), tpl('ignore'));
  write(path.join(m1, '.gitattributes'), tpl('gitattributes'));
  write(path.join(m1, '.gitleaks.toml'), read(path.join(CORE, '.gitleaks.toml')));
  write(path.join(m1, 'hooks', 'pre-commit'), read(path.join(CORE, 'tools', 'hooks', 'vault-pre-commit-lc23')));
  write(path.join(m1, 'hooks', 'pre-push'), read(path.join(CORE, 'tools', 'hooks', 'vault-pre-push')));
  for (const h of ['pre-commit', 'pre-push']) fs.chmodSync(path.join(m1, 'hooks', h), 0o755); // git skips a hook without +x outside Windows
  for (const [id, o] of Object.entries(FIXTURES)) write(path.join(m1, 'projects', id, 'project.yaml'), project(id, o));
  write(path.join(m1, 'projects', 'a', 'learnings', 'alp-entry-one.md'), '# Entry\nfixture lesson\n');
  write(path.join(m1, 'projects', 'a', 'log.jsonl'), '{"n":0}\n');
  localFiles(m1);
  git(m1, 'add', '.');
  const c = commit(m1, 'seed');
  if (c.status !== 0) throw new Error(`seed commit refused: ${c.stderr}`);
  if (push) { const p = gitr(m1, ['push', '-q', '-u', 'origin', 'main']); if (p.status !== 0) throw new Error(`seed push refused: ${p.stderr}`); }
  return { root, remote, m1 };
}

export function clone(root, remote, name) {
  const d = path.join(root, name);
  git(root, 'clone', '-q', remote, d); userConfig(d); // the setup step: core.hooksPath hooks
  return d;
}
