// LC-23, the Vault's project boundary (slice 0.1c; stores-and-layout "Vault remote and the project boundary", plan D8).
// Usage: node tools/vault/lc23.mjs --vault <path> --staged
//        node tools/vault/lc23.mjs --vault <path> --pre-push <remote>   (reads git's pre-push lines on stdin)
//        node tools/vault/lc23.mjs --vault <path> --rev <rev>            (every commit reachable from <rev>)
// Exit 0 clean · 1 boundary broken · 2 failed closed (no list, stale list, self-test, git error).
// Prints file (registered values masked), line and kind; never a value or a project id, which may be a term (plan 045).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadTerms, findHits, FailClosed, maskTerms } from '../lib/terms.mjs';
import { parse } from '../lib/yaml-subset.mjs';

// projects/<id>/ holds the project's tickets, metrics and archived memory (plan 011); the older roots tickets/<id>/,
// runs/<id>/, archive/memory/<id>/ and metrics/<kind>/<id>/ stay keyed so a leftover is still checked.
const KEYED = [/^projects\/([^/]+)\//, /^tickets\/([^/]+)\//, /^runs\/([^/]+)\//, /^archive\/memory\/([^/]+)\//, /^metrics\/(?!reports\/|history\/)[^/]+\/([^/]+)\//];
const ALWAYS_LOCAL = [/^os-plan\//, /^local\//, /^inbox\//];
const ALLOW_LINE = /^!\s*\/?(?:projects|tickets|runs|archive\/memory|metrics\/[^/]+)\/([^/*\s]+)\/?\s*$/;
const ZERO = /^0+$/;

export const keyedId = (p) => { for (const re of KEYED) { const m = re.exec(p); if (m) return m[1]; } return null; };

/** Ids of cleared projects: those with an allowlist line (`!projects/<id>/` and the like) in .gitignore. */
export function clearedIds(gitignoreText) {
  const out = new Set();
  for (const l of String(gitignoreText || '').split('\n')) { const m = ALLOW_LINE.exec(l.replace(/\r$/, '').trim()); if (m) out.add(m[1]); }
  return out;
}

export function loadRegistry(vault) {
  const reg = new Map(); const dir = path.join(vault, 'projects');
  if (!fs.existsSync(dir)) return reg;
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, d.name, 'project.yaml');
    if (!d.isDirectory() || !fs.existsSync(f)) continue;
    let o; try { o = parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new FailClosed(`projects/${d.name}/project.yaml ${e.message}`); }
    reg.set(d.name, { remote: o.remote, sensitivity: o.sensitivity, related: Array.isArray(o.related) ? o.related.map(String) : [] });
  }
  return reg;
}

/**
 * Pure check. files: [{ path, text }]. ignoreText / dotIgnoreText: the revision's .gitignore and .ignore.
 * Returns hits [{ file, line, kind, ids }] (kind is a row kind, 'local-only-project' or 'local-only-path').
 */
export function evaluate({ files, gitignoreText, terms, registry }) {
  const cleared = clearedIds(gitignoreText);
  const localOnly = (id) => { const r = registry.get(id); return !r || r.remote !== 'allowed' || r.sensitivity === 'restricted' || !cleared.has(id); };
  const rank = (id) => (localOnly(id) ? 0 : 1);
  const byValue = new Map();
  for (const r of terms.rows) {
    const v = r.value.toLowerCase();
    if (!byValue.has(v)) byValue.set(v, { rows: [], owners: new Set() });
    const e = byValue.get(v); e.rows.push(r); e.owners.add(r.id);
  }
  const hits = []; const seen = new Set();
  const add = (file, line, kind, ids) => {
    const k = `${file}\t${line}\t${kind}\t${ids}`; if (seen.has(k)) return; seen.add(k); hits.push({ file, line, kind, ids });
  };
  const allowedIn = (k, owners) => k && ([...owners].includes(k) || [...owners].some((o) => registry.get(k)?.related.includes(o) && rank(k) <= rank(o)));
  for (const f of files) {
    const k = keyedId(f.path);
    if (/[\n\r]/.test(f.path)) { add('(unsafe path)', 0, 'local-only-path', '-'); continue; }
    if (ALWAYS_LOCAL.some((re) => re.test(f.path))) add(f.path, 0, 'local-only-path', '-');
    else if (k && localOnly(k)) add(f.path, 0, 'local-only-project', k);
    if (f.text === null || f.text === undefined) continue;
    const lower = f.text.toLowerCase();
    const isIgnoreFile = f.path === '.gitignore' || f.path === '.ignore';
    for (const [v, e] of byValue) {
      if (!lower.includes(v)) continue;
      if (allowedIn(k, e.owners)) continue;
      const probe = { rows: [e.rows[0]], allow: terms.allow, selftest: terms.selftest };
      if (!findHits(f.path, f.text, probe).length) continue;
      const kinds = [...new Set(e.rows.map((r) => r.kind))].sort().join('/');
      const ids = [...e.owners].sort().join('/');
      f.text.split('\n').forEach((l, i) => {
        if (!findHits(f.path, l, probe).length) return;
        if (isIgnoreFile) {
          const m = ALLOW_LINE.exec(l.replace(/\r$/, '').trim());
          if (m && cleared.has(m[1]) && !localOnly(m[1]) && e.owners.has(m[1])) return;
        }
        add(f.path, i + 1, kinds, ids);
      });
    }
  }
  return hits;
}

// ---- git layer -------------------------------------------------------------------------------------------------
class GitError extends Error {}
function git(repo, args, input) {
  const r = spawnSync('git', ['-C', repo, ...args], { input, maxBuffer: 256 * 1024 * 1024, windowsHide: true });
  if (r.error || (r.status !== 0)) throw new GitError(`git ${args[0]} failed (${r.status ?? r.error?.code}): ${String(r.stderr || '').trim()}`);
  return r.stdout;
}
const names = (buf) => buf.toString('utf8').split('\0').filter(Boolean);

/** Blob contents for specs like "<rev>:<path>" or ":<path>"; null when missing. */
function catBatch(repo, specs) {
  if (!specs.length) return [];
  const buf = git(repo, ['cat-file', '--batch'], specs.join('\n') + '\n');
  const out = []; let pos = 0;
  for (let i = 0; i < specs.length; i++) {
    const nl = buf.indexOf(10, pos); const header = buf.subarray(pos, nl).toString('utf8'); pos = nl + 1;
    const m = / (blob|tree|commit|tag) (\d+)$/.exec(header);
    if (!m) { out.push(null); continue; }
    const size = Number(m[2]); out.push(m[1] === 'blob' ? buf.subarray(pos, pos + size).toString('utf8') : null); pos += size + 1;
  }
  return out;
}

function checkRevision(repo, rev, paths, ctx, treePaths = []) {
  const prefix = rev ? `${rev}:` : ':';
  const specs = [...paths.map((p) => prefix + p), `${prefix}.gitignore`];
  const texts = catBatch(repo, specs);
  const gitignoreText = texts[texts.length - 1] || '';
  const changed = new Set(paths);
  // Changed files get the content check; every other tracked file of the revision gets the path rules only
  // (text null), so files of a project whose clearance was withdrawn are refused even when untouched.
  const files = [...paths.map((p, i) => ({ path: p, text: texts[i] })), ...treePaths.filter((p) => !changed.has(p)).map((p) => ({ path: p, text: null }))];
  return evaluate({ files, gitignoreText, terms: ctx.terms, registry: ctx.registry });
}

export function checkStaged(repo, ctx) {
  const paths = names(git(repo, ['diff', '--cached', '--name-only', '--diff-filter=ACMRT', '-z']));
  return checkRevision(repo, '', paths, ctx);
}

export function checkCommits(repo, shas, ctx) {
  const hits = [];
  for (const sha of shas) {
    const paths = [...new Set(names(git(repo, ['diff-tree', '-r', '-m', '--root', '--no-commit-id', '--name-only', '--diff-filter=ACMRT', '-z', sha])))];
    const tree = names(git(repo, ['ls-tree', '-r', '--name-only', '-z', sha]));
    for (const h of checkRevision(repo, sha, paths, ctx, tree)) hits.push({ ...h, commit: sha.slice(0, 8) });
  }
  return hits;
}

/** The commits a pre-push is about to send. A new branch covers everything the remote has not got (the first push: all history). */
export function pushCommits(repo, remote, stdinText) {
  const shas = new Set();
  for (const line of stdinText.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const [, lsha, , rsha] = line.split(/\s+/);
    if (!lsha || ZERO.test(lsha)) continue;
    let list;
    if (rsha && !ZERO.test(rsha)) { try { list = git(repo, ['rev-list', `${rsha}..${lsha}`]).toString(); } catch { list = undefined; } }
    if (list === undefined) list = git(repo, ['rev-list', lsha, '--not', `--remotes=${remote}`]).toString();
    for (const s of list.split('\n').filter(Boolean)) shas.add(s);
  }
  return [...shas];
}

function context(vault) {
  const terms = loadTerms(vault);
  const st = terms.rows.filter((r) => r.kind === 'selftest');
  const probe = { rows: st, allow: [], selftest: terms.selftest };
  if (!findHits('probe.txt', `x ${terms.selftest} y`, probe).length) throw new FailClosed('self-test failed: the list does not match its own self-test token');
  return { terms, registry: loadRegistry(vault) };
}

export function run({ vault, mode, remote, stdin, rev }) {
  const ctx = context(vault);
  if (mode === 'staged') return checkStaged(vault, ctx);
  if (mode === 'pre-push') return checkCommits(vault, pushCommits(vault, remote, stdin || ''), ctx);
  if (mode === 'rev') return checkCommits(vault, git(vault, ['rev-list', rev]).toString().split('\n').filter(Boolean), ctx);
  throw new Error('choose --staged, --pre-push <remote> or --rev <rev>');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const say = (m) => process.stderr.write(`lc23: ${m}\n`);
  const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
  const vault = path.resolve(arg('--vault') || '.');
  let mode; if (process.argv.includes('--staged')) mode = 'staged'; else if (arg('--pre-push')) mode = 'pre-push'; else if (arg('--rev')) mode = 'rev';
  try {
    const stdin = mode === 'pre-push' ? fs.readFileSync(0, 'utf8') : '';
    const hits = run({ vault, mode, remote: arg('--pre-push'), stdin, rev: arg('--rev') });
    let terms = null; try { terms = loadTerms(vault); } catch { /* run() already failed closed without the list */ }
    const masked = (f) => (terms ? maskTerms(f, terms) : f.replace(/^projects\/[^/]+\//, 'projects/***/'));
    for (const h of hits) {
      const file = masked(h.file); const where = h.line ? `${file}:${h.line}` : file; const c = h.commit ? ` (commit ${h.commit})` : '';
      if (h.kind === 'local-only-path') say(`${where}${c}: tracked path that stays on this machine`);
      else if (h.kind === 'local-only-project') say(`${where}${c}: tracked file of a local-only project`);
      else say(`${where}${c}: registered ${h.kind} outside its project's paths`);
    }
    if (hits.length) { say(`${hits.length} hit(s). Move the text to its project's keyed paths; a local-only project is never tracked.`); process.exit(1); }
  } catch (e) {
    say(e.message); process.exit(2);
  }
}
