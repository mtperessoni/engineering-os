#!/usr/bin/env node
// which-lite: project resolution (plan 001 D11, reworked by plan 002 §3). Resolves the active project from
// up to three signals that must agree on one project, and prints only that project's id, repository key,
// Vault and scope paths. It never prints another project's fields.
//   node tools/which-lite.mjs [--cwd <dir>] [--hint <PR URL | repo URL | ticket key>] [--locate] [--vault <dir>]
// Vault: --vault, else $EOS_VAULT, else $EOS_CORE/local/vault.path (git-ignored), else eos.yaml vault_path
// (deprecated: a warning line goes to stderr).
// Signals, in order: 1. the hint (a URL is normalised to its remote and matched against repos.<key>.remote;
// a ticket key, or a tracker URL's key, against bindings.tracker.key_prefix; a URL that matches no registered
// repository is a note and the directory decides); 2. the git remotes of --cwd; 3. when --cwd is not a
// repository, the remotes of its child checkouts (depth 1, and depth 2 under a `*-worktrees` folder);
// 4. only when 2 and 3 found nothing, the legacy repos.<key>.paths globs (optional).
// Exit 0: one project, printed as `key: value` lines (id, repo or `repo: ?` + candidates, vault, scope;
//   with --locate, checkout.<key> lines for the active project's checkouts under <Vault>/local/roots.yaml).
// Exit 1: no signal resolves a project: prints `inbox/unregistered`.
// Exit 2: unreadable registry, no Vault, two projects, or a hint that disagrees with the directory: a fixed
//   message on stderr, no ids.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parse } from './lib/yaml-subset.mjs';
import { normRemote, locateVault, repoRemotes, childRepos, findInRepo, gitCommonDir, externalRoots, inRepoRoots } from './lib/locate.mjs';

export { normRemote };

const CORE = path.resolve(import.meta.dirname, '..');
const fwd = (p) => p.replace(/\\/g, '/');
const real = (p) => { try { return fs.realpathSync.native(p); } catch { return p; } }; // 8.3 short names, junctions
const norm = (p) => {
  const s = fwd(path.resolve(p));
  const star = s.indexOf('*');
  const cut = star < 0 ? s.length : s.lastIndexOf('/', star); // resolve only the glob-free part
  const head = star < 0 ? s : s.slice(0, Math.max(cut, 0));
  return (fwd(real(head)) + s.slice(head.length)).replace(/\/+$/, '').toLowerCase();
};

const MSG = {
  unreadable: 'which-lite: the project registry is unreadable; fix it before a run',
  ambiguous: 'which-lite: more than one project matches; pass --hint with the PR URL or ticket key, or fix the registry',
  disagree: 'which-lite: the hint and the working directory belong to different projects; stop (project boundary)',
  novault: 'which-lite: no Vault path (set EOS_VAULT or write the Vault folder to local/vault.path)',
  deprecated: 'which-lite: warning: eos.yaml vault_path is deprecated; write the Vault folder to local/vault.path or set EOS_VAULT',
};

/** A scope path with optional `*` globs matches a directory when the directory is it or inside it. */
export function pathMatches(glob, dir) {
  const g = norm(glob);
  const re = new RegExp('^' + g.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*') + '(/|$)');
  return re.test(norm(dir));
}

function git(cwd, ...args) {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).trim(); } catch { return ''; }
}

export function gitFacts(cwd) {
  const toplevel = git(cwd, 'rev-parse', '--show-toplevel');
  if (!toplevel) return { repo: false, dirs: [cwd], remotes: [] };
  let common = git(cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir');
  if (!common) { const c = git(cwd, 'rev-parse', '--git-common-dir'); common = c ? path.resolve(cwd, c) : ''; }
  const remotes = git(cwd, 'remote', '-v').split('\n').map((l) => l.split(/\s+/)[1]).filter(Boolean).map(normRemote);
  const dirs = [cwd, toplevel, common && path.basename(common) === '.git' ? path.dirname(common) : ''].filter(Boolean);
  return { repo: true, dirs, remotes: [...new Set(remotes)] };
}

/** Every project of the registry; throws on any file it cannot parse (the caller fails closed). */
export function loadProjects(vault) {
  const root = path.join(vault, 'projects');
  const out = [];
  for (const dir of fs.existsSync(root) ? fs.readdirSync(root) : []) {
    const file = path.join(root, dir, 'project.yaml');
    if (!fs.existsSync(file)) continue;
    const p = parse(fs.readFileSync(file, 'utf8'));
    const kp = p.bindings?.tracker?.key_prefix;
    out.push({
      dir, id: p.id ?? dir,
      repos: Object.entries(p.repos ?? {}).map(([key, r]) => ({ key, remote: r?.remote ? normRemote(r.remote) : '', paths: r?.paths ?? [] })),
      prefixes: (Array.isArray(kp) ? kp : kp ? [kp] : []).map((s) => String(s).toLowerCase()),
    });
  }
  return out;
}

const TICKET_RE = /^([A-Za-z][A-Za-z0-9_]*)-\d+$/;
const add = (sig, dir, key) => { if (!sig.has(dir)) sig.set(dir, new Set()); if (key) sig.get(dir).add(key); };

function ticketSignal(key, projects) {
  const sig = new Map();
  for (const p of projects) if (p.prefixes.includes(TICKET_RE.exec(key)[1].toLowerCase())) add(sig, p.dir);
  return { kind: 'ticket', sig };
}

/** Signal 1. Returns { kind: 'url'|'ticket'|'unknown'|'none', sig: Map<projectDir, Set<repoKey>> }. A tracker URL
 *  (`.../browse/<KEY>`, or a last path segment that is a ticket key when no remote matches) is read as its ticket key. */
function hintSignal(hint, projects) {
  const sig = new Map();
  if (!hint) return { kind: 'none', sig };
  const h = hint.trim();
  if (TICKET_RE.test(h)) return ticketSignal(h, projects);
  if (!/^[a-z+]+:\/\//i.test(h) && !/^[^@\s/]+@[^:\s]+:/.test(h) && !h.includes('/')) return { kind: 'unknown', sig };
  const bare = h.replace(/[?#].*$/, '').replace(/\/+$/, '');
  const browse = /\/browse\/([^/]+)$/i.exec(bare)?.[1];
  if (browse && TICKET_RE.test(browse)) return ticketSignal(browse, projects);
  const u = normRemote(bare);
  let best = 0;
  for (const p of projects) for (const r of p.repos) {
    if (!r.remote || !(u === r.remote || u.startsWith(r.remote + '/'))) continue;
    if (r.remote.length > best) { best = r.remote.length; sig.clear(); }
    if (r.remote.length === best) add(sig, p.dir, r.key);
  }
  const last = bare.split('/').at(-1);
  if (sig.size === 0 && TICKET_RE.test(last)) return ticketSignal(last, projects);
  return { kind: 'url', sig };
}

/** Signals 2-4: the directory's own remotes, else its child checkouts, else the legacy path globs. */
function dirSignal(cwd, projects) {
  const sig = new Map();
  const facts = gitFacts(cwd);
  const remotes = facts.repo ? facts.remotes : childRepos(cwd).flatMap((c) => repoRemotes(c.dir));
  for (const p of projects) for (const r of p.repos) if (r.remote && remotes.includes(r.remote)) add(sig, p.dir, r.key);
  if (sig.size === 0) {
    for (const p of projects) for (const r of p.repos) {
      if (r.paths.some((g) => facts.dirs.some((d) => pathMatches(g, d)))) add(sig, p.dir, r.key);
    }
  }
  return sig;
}

/**
 * Resolve one project. Returns { status: 0, project, repo, candidates } or { status: 1 } or
 * { status: 2, reason }, plus `notes` for stderr. Throws when the registry is unreadable.
 */
export function resolveProject({ vault, cwd, hint }) {
  const projects = loadProjects(vault);
  const notes = [];
  const h = hintSignal(hint, projects);
  if (h.kind === 'url' && h.sig.size === 0) notes.push('which-lite: the URL hint matches no registered repository; resolved from the directory');
  if (h.kind === 'ticket' && h.sig.size === 0) notes.push('which-lite: the ticket key matches no tracker.key_prefix; resolved from the directory');
  if (h.kind === 'unknown') notes.push('which-lite: the hint is neither a URL nor a ticket key; resolved from the directory');
  const d = dirSignal(cwd, projects);
  const sigs = [h.sig, d].filter((s) => s.size > 0);
  if (sigs.length === 0) return { status: 1, notes };
  const common = [...sigs[0].keys()].filter((k) => sigs.every((s) => s.has(k)));
  if (common.length === 0) return { status: 2, reason: 'disagree', notes };
  if (common.length > 1) return { status: 2, reason: 'ambiguous', notes };
  const project = projects.find((p) => p.dir === common[0]);
  const order = project.repos.map((r) => r.key);
  const sorted = (set) => order.filter((k) => set.has(k));
  const fromHint = h.sig.get(project.dir) ?? new Set();
  const fromDir = d.get(project.dir) ?? new Set();
  const pick = fromHint.size > 0 ? fromHint : fromDir.size > 0 ? fromDir : new Set(order);
  if (pick.size === 1) return { status: 0, project, repo: [...pick][0], candidates: [], notes };
  return { status: 0, project, repo: '?', candidates: sorted(pick), notes };
}

/** --locate: the first checkout (main clones before linked worktrees) of each repository under the roots. */
export function locateCheckouts(vault, project) {
  const file = path.join(vault, 'local', 'roots.yaml');
  let roots;
  try { roots = parse(fs.readFileSync(file, 'utf8')).roots; } catch { return { found: [], note: 'which-lite: --locate needs <Vault>/local/roots.yaml with roots: [...]' }; }
  if (!Array.isArray(roots)) return { found: [], note: 'which-lite: <Vault>/local/roots.yaml has no roots: [...] list' };
  const best = new Map();
  for (const root of roots) {
    for (const c of childRepos(path.resolve(String(root)))) {
      const remotes = repoRemotes(c.dir);
      for (const r of project.repos) {
        if (!r.remote || !remotes.includes(r.remote)) continue;
        const prev = best.get(r.key);
        if (!prev || (!prev.main && c.main)) best.set(r.key, c);
      }
    }
  }
  return { found: project.repos.filter((r) => best.has(r.key)).map((r) => [r.key, fwd(best.get(r.key).dir)]) };
}

/** In-repo mode (plan 070 D6, D15): the repository holds `.eos/project.yaml` with `mode: in-repo`; no Vault is read.
 *  Returns null when the directory is no such repository, else the same result shape as resolveFor. Throws when the
 *  project file cannot be parsed (the caller fails closed). */
export function inRepoResult({ cwd, hint }) {
  const f = findInRepo(cwd);
  if (!f) return null;
  const p = f.project;
  const kp = p.bindings?.tracker?.key_prefix;
  const prefixes = (Array.isArray(kp) ? kp : kp ? [kp] : []).map((s) => String(s).toLowerCase());
  const key = hint ? TICKET_RE.exec(hint.trim().replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').at(-1))?.[1] : undefined;
  if (key && prefixes.length && !prefixes.includes(key.toLowerCase())) return { status: 2, reason: 'disagree', notes: [] };
  const common = gitCommonDir(cwd) || path.join(f.root, '.git');
  const commonReal = real(common);
  const main = path.basename(commonReal) === '.git' ? path.dirname(commonReal) : f.root;
  const remotes = gitFacts(cwd).remotes;
  const repos = Object.entries(p.repos ?? {}).map(([k, r]) => ({ key: k, remote: r?.remote ? normRemote(r.remote) : '' }));
  const hit = repos.filter((r) => r.remote && remotes.includes(r.remote));
  const keys = repos.map((r) => r.key);
  const picked = hit.length === 1 ? [hit[0].key] : keys.length === 1 ? keys : keys.length === 0 ? [path.basename(main)] : hit.length > 1 ? hit.map((r) => r.key) : keys;
  return {
    status: 0, mode: 'in-repo', id: String(p.id ?? path.basename(main)), prefixes, repo: picked.length === 1 ? picked[0] : '?', candidates: picked.length === 1 ? [] : picked,
    vault: null, scope: `${fwd(f.root)}/`, ...inRepoRoots(f.root, commonReal), checkout: picked.length === 1 ? [[picked[0], fwd(main)]] : [], notes: [],
  };
}

/** The roots and facts of the active project in either mode: the in-repo project of `cwd` first, else the Vault's
 *  registry. { status: 0, id, repo, candidates, vault, scope, mode, knowledge, method, artifacts, project_file, project?, notes }
 *  or { status: 1 } or { status: 2, reason }. Throws when the registry or the project file is unreadable. */
export function resolveFor({ vault, cwd, hint }) {
  const local = inRepoResult({ cwd, hint });
  if (local) return local;
  if (!vault) return { status: 2, reason: 'novault', notes: [] };
  const res = resolveProject({ vault, cwd, hint });
  if (res.status !== 0) return res;
  return { ...res, mode: 'external', id: res.project.id, vault: fwd(vault), scope: `${fwd(vault)}/projects/${res.project.dir}/`, ...externalRoots(vault, res.project.dir) }; // the project folder holds its tickets too (plan 011)
}

function main(argv) {
  const opt = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
  const cwd = path.resolve(opt('--cwd') ?? process.cwd());
  let res;
  try {
    // An in-repo project needs no Vault (plan 070 D15): the Vault is looked up only when the folder is not one.
    res = inRepoResult({ cwd, hint: opt('--hint') });
    if (!res) {
      let vault = opt('--vault');
      if (!vault) {
        const loc = locateVault({ env: process.env, core: CORE });
        vault = loc.vault;
        if (loc.source === 'eos.yaml') console.error(MSG.deprecated);
      }
      if (!vault) { console.error(MSG.novault); return 2; }
      res = resolveFor({ vault: path.resolve(vault), cwd, hint: opt('--hint') });
    }
  } catch {
    console.error(MSG.unreadable); return 2;
  }
  for (const n of res.notes) console.error(n);
  if (res.status === 1) { console.log('inbox/unregistered'); return 1; }
  if (res.status === 2) { console.error(MSG[res.reason]); return 2; }
  const out = [`id: ${res.id}`, `repo: ${res.repo}`];
  if (res.repo === '?') out.push(`candidates: ${res.candidates.join(', ')}`);
  if (res.vault) out.push(`vault: ${res.vault}`);
  out.push(`scope: ${res.scope}`, `mode: ${res.mode}`, `knowledge: ${res.knowledge}`, `method: ${res.method}`, `artifacts: ${res.artifacts}`, `project_file: ${res.project_file}`);
  if (argv.includes('--locate')) {
    const loc = res.mode === 'in-repo' ? { found: res.checkout } : locateCheckouts(res.vault, res.project);
    if (loc.note) console.error(loc.note);
    for (const [key, dir] of loc.found) out.push(`checkout.${key}: ${dir}`);
  }
  console.log(out.join('\n'));
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
