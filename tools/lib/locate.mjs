// Machine-local lookups for the resolver (plan 002 §3, D7). Node, no dependencies.
// - locateVault: the Vault folder from $EOS_VAULT, else <core>/local/vault.path (git-ignored), else the
//   deprecated eos.yaml `vault_path` (reported so the caller can warn).
// - repoRemotes / childRepos: read git remotes straight from the config files, so a workspace root with
//   dozens of checkouts is scanned without one git process per folder.
import fs from 'node:fs';
import path from 'node:path';
import { parse } from './yaml-subset.mjs';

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
