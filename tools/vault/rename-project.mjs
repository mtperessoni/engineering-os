// Renames a Vault project (plan 045 slice 2): the id becomes the repository name the owner calls the project by.
// Usage: node tools/vault/rename-project.mjs --from <id> --to <new-id> [--vault <path>] [--dry-run]
//   (default Vault: vault_path in Core's eos.yaml). Exit 0 done · 2 refused or failed (rolled back: nothing changed).
// Refuses while a live Claude session works in one of the project's repository paths, when the target exists, when the
// new id is malformed or would break the term list, for a cleared project (tracked paths and a .gitignore allow line:
// a reviewed edit), and while an older keyed root (tickets/<id>, runs/<id>, archive/memory/<id>, metrics/<kind>/<id>)
// still holds it. Holds the Vault's writer lock. Moves projects/<id>/ whole, then rewrites `id:` in project.yaml, every
// projects/<id> path and every `project: <id>` field line in the project's text files, and <id> in other projects'
// `related:` lists; never anything under runs/: a run is history, its ledger and artifacts are hashed and cite files
// relative to the run, so the move keeps them valid. A failed write rolls everything back. Then derives the term list
// again. Prints the two folder names it was given, nothing else from the Vault.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '../lib/yaml-subset.mjs';
import { derive, vaultFromCore } from '../terms-derive.mjs';
import { takeLock } from '../vault-sync.mjs';

const ID_RE = /^[a-z][a-z0-9-]{0,15}$/;
const TEXT = /\.(md|ya?ml|json|txt)$/i;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const slash = (p) => String(p).replace(/\\/g, '/').toLowerCase();

/** The harness's session registry: one entry per running Claude session, with its pid and folder. */
export function registrySessions(dir = path.join(os.homedir(), '.claude', 'sessions')) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const f of fs.readdirSync(dir).filter((x) => /^\d+\.json$/.test(x))) {
    try { out.push(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))); } catch { out.push({ pid: Number(f.split('.')[0]), cwd: null, name: 'unreadable entry' }); }
  }
  return out;
}

/** Live sessions whose folder is inside one of the project's repository paths (a trailing * matches worktrees). */
function sessionsIn(reg, list) {
  const prefixes = Object.values(reg.repos ?? {}).flatMap((r) => r?.paths ?? []).map(slash).map((p) => p.replace(/\/$/, ''));
  const inside = (cwd) => {
    if (cwd == null) return true; // an entry being written: nobody can tell, so it holds the project
    const c = slash(cwd);
    return prefixes.some((p) => (p.endsWith('*') ? c.startsWith(p.slice(0, -1)) : c === p || c.startsWith(p + '/')));
  };
  return list.filter((s) => { const pid = Number(s?.pid); return Number.isInteger(pid) && pid > 0 && alive(pid) && inside(s.cwd); });
}

function textFiles(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) { if (e.name !== 'runs') out.push(...textFiles(dir, r)); }
    else if (TEXT.test(e.name)) out.push(r);
  }
  return out;
}

/** The new text of `s`, with the id, its paths and its project fields renamed; `isRegistry` also renames `id:`. */
function rewrite(s, from, to, isRegistry) {
  let t = s.replace(new RegExp(`(^|[^A-Za-z0-9_.-])projects([\\\\/])${esc(from)}(?=[\\\\/]|$|[^A-Za-z0-9_.-])`, 'gm'), `$1projects$2${to}`);
  t = t.replace(new RegExp(`^(\\s*project:\\s*)(["']?)${esc(from)}\\2(\\s*)$`, 'gm'), `$1$2${to}$2$3`);
  if (isRegistry) t = t.replace(new RegExp(`^id:\\s*${esc(from)}\\s*$`, 'm'), `id: ${to}`);
  return t;
}

/** Another project's registry with `from` renamed in its `related:` flow list. */
const relatedRewrite = (s, from, to) => s.replace(/^(related:\s*\[)([^\]\n]*)(\])/m, (m, a, list, b) =>
  a + list.split(',').map((x) => (x.trim().replace(/^["']|["']$/g, '') === from ? x.replace(from, to) : x)).join(',') + b);

/** Rename project `from` to `to` in `vault`. Returns { files, held } (files rewritten, live sessions on a dry run). */
export function renameProject({ vault, from, to, dryRun = false, sessions = registrySessions, write = fs.writeFileSync }) {
  vault = path.resolve(vault);
  const root = path.join(vault, 'projects');
  const src = path.join(root, from); const dst = path.join(root, to);
  if (!fs.existsSync(path.join(src, 'project.yaml'))) throw new Error(`no projects/${from}/project.yaml`);
  if (!ID_RE.test(to)) throw new Error('the new id must be at most 16 lowercase letters, digits and dashes, starting with a letter');
  if (fs.existsSync(dst)) throw new Error(`projects/${to} already exists`);
  const reg = parse(fs.readFileSync(path.join(src, 'project.yaml'), 'utf8'));
  if (reg.remote === 'allowed') throw new Error('a cleared project (remote: allowed) has tracked paths and a .gitignore allow line: rename it by a reviewed edit');
  const metrics = path.join(vault, 'metrics');
  const legacy = [path.join(vault, 'tickets', from), path.join(vault, 'runs', from), path.join(vault, 'archive', 'memory', from),
    ...(fs.existsSync(metrics) ? fs.readdirSync(metrics, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => path.join(metrics, d.name, from)) : [])]
    .filter((p) => fs.existsSync(p));
  if (legacy.length) throw new Error(`${legacy.length} older keyed root(s) still hold the project (first: ${path.relative(vault, legacy[0]).replace(/\\/g, '/')}); move them under projects/${from}/ first`);

  // The term list must still derive with the new id: check it on a copy of every registry before anything moves.
  const others = fs.readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== from && fs.existsSync(path.join(root, d.name, 'project.yaml'))).map((d) => d.name);
  const probe = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-rename-probe-'));
  try {
    for (const [id, text] of [[to, rewrite(fs.readFileSync(path.join(src, 'project.yaml'), 'utf8'), from, to, true)],
      ...others.map((id) => [id, relatedRewrite(fs.readFileSync(path.join(root, id, 'project.yaml'), 'utf8'), from, to)])]) {
      fs.mkdirSync(path.join(probe, 'projects', id), { recursive: true });
      fs.writeFileSync(path.join(probe, 'projects', id, 'project.yaml'), text);
    }
    derive({ vault: probe, write: false });
  } finally { fs.rmSync(probe, { recursive: true, force: true }); }

  // Every edit, computed before anything moves: { at: the path after the move, prev, next }.
  const edits = [];
  for (const r of textFiles(src)) {
    const prev = fs.readFileSync(path.join(src, r), 'utf8'); const next = rewrite(prev, from, to, r === 'project.yaml');
    if (next !== prev) edits.push({ at: path.join(dst, r), prev, next });
  }
  for (const id of others) {
    const f = path.join(root, id, 'project.yaml'); const prev = fs.readFileSync(f, 'utf8'); const next = relatedRewrite(prev, from, to);
    if (next !== prev) edits.push({ at: f, prev, next });
  }
  const held = sessionsIn(reg, sessions());
  if (dryRun) return { files: edits.length, held: held.length, dryRun: true };
  if (held.length) throw new Error(`${held.length} live session(s) work in this project (pid ${held.map((s) => s.pid).join(', ')}); close them first`);

  const release = takeLock(vault);
  const done = []; let moved = false;
  try {
    fs.renameSync(src, dst); moved = true; // one step: a locked file stops the rename before any text changes
    for (const e of edits) { write(e.at, e.next); done.push(e); }
  } catch (err) {
    let stuck = 0;
    for (const e of done.reverse()) { try { fs.writeFileSync(e.at, e.prev); } catch { stuck++; } }
    if (moved) {
      try { fs.renameSync(dst, src); } catch (back) { throw new Error(`${err.message}; the rollback could not move the folder back (${back.message}): it is at projects/${to}`); }
    }
    if (stuck) throw new Error(`${err.message}; folder moved back, but ${stuck} file(s) could not be restored and keep the new id`);
    throw new Error(`${err.message}; rolled back, nothing changed`);
  } finally { release(); }
  try { derive({ vault }); } catch (e) { throw new Error(`renamed, but terms-derive failed (${e.message}); fix it and run node tools/terms-derive.mjs`); }
  return { files: edits.length, held: 0 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
  try {
    const vault = arg('--vault') || vaultFromCore(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'));
    const from = arg('--from'); const to = arg('--to');
    if (!from || !to) throw new Error('give --from <id> and --to <new-id>');
    const dryRun = process.argv.includes('--dry-run');
    const r = renameProject({ vault, from, to, dryRun });
    console.log(`rename-project: ${dryRun ? 'would move' : 'moved'} projects/${from} to projects/${to}; ${r.files} text file(s) ${dryRun ? 'to rewrite' : 'rewritten'}; runs/ untouched${dryRun && r.held ? `; ${r.held} live session(s) must close first` : ''}`);
  } catch (e) { console.error(`rename-project: ${e.message}`); process.exit(2); }
}
