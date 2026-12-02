// Machine-local lookups for the resolver (plan 002 §3, D7). Node, no dependencies.
// - locateVault: the Vault folder from $EOS_VAULT, else <core>/local/vault.path (git-ignored), else the
//   deprecated eos.yaml `vault_path` (reported so the caller can warn).
// - repoRemotes / childRepos: read git remotes straight from the config files, so a workspace root with
//   dozens of checkouts is scanned without one git process per folder.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { parse } from './yaml-subset.mjs';

// Plan 070 slice 4: the named roots of a project (run contract §1) and the run-folder helpers, in one place, so a tool
// never builds `<Vault>/projects/<id>/...` itself. External mode: the Vault's project folder. In-repo mode: `.eos/` in
// the repository, and the run artifacts under the git common dir (shared by every worktree of the clone).
const fwd = (p) => String(p).replace(/\\/g, '/');
const slash = (p) => fwd(p).replace(/\/+$/, '') + '/';

/** knowledge/method/artifacts/project_file of a registered Vault project; no Vault path is renamed. */
export function externalRoots(vault, projectDir) {
  const base = `${fwd(vault).replace(/\/+$/, '')}/projects/${projectDir}`;
  return { knowledge: `${base}/`, method: `${base}/`, artifacts: `${base}/tickets/`, project_file: `${base}/project.yaml` };
}

/** The same roots for an in-repo project: `repoRoot` is the checkout the session works in, `commonDir` its git common dir. */
export function inRepoRoots(repoRoot, commonDir) {
  const root = fwd(repoRoot).replace(/\/+$/, '');
  return { knowledge: `${root}/.eos/knowledge/`, method: `${root}/.eos/method/`, artifacts: `${slash(commonDir)}eos-artifacts/tickets/`, project_file: `${root}/.eos/project.yaml` };
}

/** `<Vault>/projects/<id>/tickets`, the external artifacts root as a path (callers that hold a Vault and a project id). */
export const ticketsDir = (vault, projectId) => path.join(vault, 'projects', projectId, 'tickets');
/** The runs folder of one subject under an artifacts root. */
export const runsDir = (artifacts, subject) => path.join(artifacts, subject, 'runs');

const gitOut = (cwd, ...args) => {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).trim(); } catch { return ''; }
};
/** Absolute git common dir of the checkout at `cwd` (the main clone's `.git`, also from a linked worktree), or ''. */
export function gitCommonDir(cwd) {
  const abs = gitOut(cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir');
  if (abs) return abs;
  const rel = gitOut(cwd, 'rev-parse', '--git-common-dir');
  return rel ? path.resolve(cwd, rel) : '';
}

const sameDir = (a, b) => { const n = (p) => { let r = path.resolve(p); try { r = fs.realpathSync.native(r); } catch { /* keep */ } return process.platform === 'win32' ? r.toLowerCase() : r; }; return n(a) === n(b); };

/** In-repo mode: the repository of `cwd` (or a folder inside it, up to the repository root) holds `.eos/project.yaml`
 *  with `mode: in-repo`. Returns { root, file, project, toplevel } or null; throws when that file cannot be parsed, so a
 *  caller fails closed. `root` is the folder that holds `.eos/`. */
export function findInRepo(cwd) {
  const top = gitOut(cwd, 'rev-parse', '--show-toplevel');
  let dir = path.resolve(cwd);
  for (;;) {
    const file = path.join(dir, '.eos', 'project.yaml');
    if (fs.existsSync(file)) {
      const project = parse(fs.readFileSync(file, 'utf8'));
      let root = dir;
      try { root = fs.realpathSync.native(dir); } catch { /* keep the given spelling */ }
      if (project.mode === 'in-repo') return { root, file: path.join(root, '.eos', 'project.yaml'), project };
      return null;
    }
    const parent = path.dirname(dir);
    if (!top || sameDir(dir, top) || parent === dir) return null;
    dir = parent;
  }
}

const RUN_OLD = /^(.+)-r([1-9]\d*)$/;
const RUN_NEW = /^(.+)-(\d{8})-([0-9a-f]{4})$/;
/** A run folder's name: the old `<playbook>-r<N>`, or `<playbook>-<yyyymmdd>-<4 hex>` (unique across developers). Null otherwise. */
export function parseRunName(name) {
  const s = String(name);
  let m = RUN_NEW.exec(s);
  if (m) return { playbook: m[1], legacy: false, date: m[2], hex: m[3] };
  m = RUN_OLD.exec(s);
  return m ? { playbook: m[1], legacy: true, n: Number(m[2]) } : null;
}

/** A new run name; `taken` (a Set of existing folder names) is never reused. `random` returns 2 bytes (a test seam). */
export function newRunName(playbook, { now = new Date(), taken = new Set(), random = () => randomBytes(2) } = {}) {
  const date = now.toISOString().slice(0, 10).replace(/-/g, '');
  for (;;) {
    const name = `${playbook}-${date}-${random().toString('hex')}`;
    if (!taken.has(name)) return name;
  }
}

/** The state.yaml `started` of a run folder, or ''. */
function startedOf(dir) {
  try { return /^started:\s*"?([^"\r\n#]*?)"?\s*(?:#.*)?$/m.exec(fs.readFileSync(path.join(dir, 'state.yaml'), 'utf8'))?.[1] ?? ''; } catch { return ''; }
}

/** The latest run of `playbook` in a subject's runs folder by `started` (the one before `before` when given; old and new
 *  ids alike; a run with no `started` sorts by its old number), or null. */
export function previousRun(runs, playbook, before) {
  let names;
  try { names = fs.readdirSync(runs, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name); } catch { return null; }
  const cutoff = before ? Date.parse(before) : Infinity;
  const rows = names.map((n) => ({ n, p: parseRunName(n), t: Date.parse(startedOf(path.join(runs, n))) }))
    .filter((r) => r.p && r.p.playbook === playbook && !(r.t >= cutoff));
  rows.sort((a, b) => (Number.isNaN(a.t) ? -1 : a.t) - (Number.isNaN(b.t) ? -1 : b.t) || (a.p.n ?? 0) - (b.p.n ?? 0) || a.n.localeCompare(b.n));
  return rows.at(-1)?.n ?? null;
}

/** Normalise a remote URL: no scheme, no user@, no .git, lower case (`host/owner/repo`). */
export function normRemote(u) {
  return String(u).trim().replace(/^[a-z+]+:\/\//i, '').replace(/^[^@/]+@/, '').replace(/:(?=[^/\d])/, '/')
    .replace(/\.git$/i, '').replace(/\/+$/, '').toLowerCase();
}

/** Returns { vault, source } or { vault: undefined }; source is 'env', 'local' or 'eos.yaml' (deprecated). */
export function locateVault({ env = process.env, core }) {
  if (env.EOS_VAULT && env.EOS_VAULT.trim()) return { vault: path.resolve(env.EOS_VAULT.trim()), source: 'env' };
  const dir = env.EOS_CORE && env.EOS_CORE.trim() ? env.EOS_CORE.trim() : core;
  try {
    const line = fs.readFileSync(path.join(dir, 'local', 'vault.path'), 'utf8').split(/\r?\n/).map((s) => s.trim()).find(Boolean);
    if (line) return { vault: path.resolve(line), source: 'local' };
  } catch { /* fall through */ }
  try {
    const v = parse(fs.readFileSync(path.join(dir, 'eos.yaml'), 'utf8')).vault_path;
    if (v) return { vault: path.resolve(v), source: 'eos.yaml' };
  } catch { /* fall through */ }
  return { vault: undefined };
}

/** The git dir of a checkout: `.git` folder, or the `gitdir:` of a `.git` file (linked worktree). */
function gitDirOf(dir) {
  const dotgit = path.join(dir, '.git');
  let st;
  try { st = fs.statSync(dotgit); } catch { return null; }
  if (st.isDirectory()) return { gitDir: dotgit, main: true };
  try {
    const m = /^gitdir:\s*(.+)$/m.exec(fs.readFileSync(dotgit, 'utf8'));
    return m ? { gitDir: path.resolve(dir, m[1].trim()), main: false } : null;
  } catch { return null; }
}

/** Remotes (normalised) of the checkout at `dir`, read from the common dir's config; [] when none. */
export function repoRemotes(dir) {
  const g = gitDirOf(dir);
  if (!g) return [];
  let common = g.gitDir;
  try { common = path.resolve(g.gitDir, fs.readFileSync(path.join(g.gitDir, 'commondir'), 'utf8').trim()); } catch { /* main repo */ }
  let text;
  try { text = fs.readFileSync(path.join(common, 'config'), 'utf8'); } catch { return []; }
  const out = new Set(); let inRemote = false;
  for (const line of text.split(/\r?\n/)) {
    const sec = /^\s*\[([^\]]+)\]/.exec(line);
    if (sec) { inRemote = /^remote\s+"/i.test(sec[1].trim()); continue; }
    const kv = /^\s*url\s*=\s*(.+?)\s*$/i.exec(line);
    if (inRemote && kv) out.add(normRemote(kv[1].replace(/^"(.*)"$/, '$1')));
  }
  return [...out];
}

/** Checkouts directly under `root` (depth 1) and under its `*-worktrees` folders (depth 2). */
export function childRepos(root) {
  const out = [];
  const subdirs = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(d, e.name)); } catch { return []; } };
  for (const d of subdirs(root)) {
    const g = gitDirOf(d);
    if (g) { out.push({ dir: d, main: g.main }); continue; }
    if (/-worktrees$/i.test(path.basename(d))) {
      for (const w of subdirs(d)) { const gw = gitDirOf(w); if (gw) out.push({ dir: w, main: gw.main }); }
    }
  }
  return out;
}
