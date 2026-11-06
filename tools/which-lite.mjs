#!/usr/bin/env node
// which-lite: v0 project resolution (plan D11). Matches the current directory's git common dir,
// work tree and remotes against every `repos:` entry of every Vault project.yaml, and prints only the
// active project's id and scope paths. It never prints another project's fields.
//   node tools/which-lite.mjs [--vault <dir>] [--cwd <dir>]
// Exit 0: one project matched, printed as `key: value` lines.
// Exit 1: nothing matched: prints `inbox/unregistered`.
// Exit 2: the registry is unreadable or the match is ambiguous: prints a fixed message, no ids.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parse } from './lib/yaml-subset.mjs';

const CORE = path.resolve(import.meta.dirname, '..');
const real = (p) => { try { return fs.realpathSync.native(p); } catch { return p; } }; // 8.3 short names, junctions
const norm = (p) => {
  const s = path.resolve(p).replace(/\\/g, '/');
  const star = s.indexOf('*');
  const cut = star < 0 ? s.length : s.lastIndexOf('/', star); // resolve only the glob-free part
  const head = star < 0 ? s : s.slice(0, Math.max(cut, 0));
  return (real(head).replace(/\\/g, '/') + s.slice(head.length)).replace(/\/+$/, '').toLowerCase();
};

/** Normalise a remote URL: no scheme, no user@, no .git, lower case (`host/owner/repo`). */
export function normRemote(u) {
  return String(u).trim().replace(/^[a-z+]+:\/\//i, '').replace(/^[^@/]+@/, '').replace(/:(?=[^/\d])/, '/')
    .replace(/\.git$/i, '').replace(/\/+$/, '').toLowerCase();
}

/** A scope path with optional `*` globs matches a directory when the directory is it or inside it. */
export function pathMatches(glob, dir) {
  const g = norm(glob);
  const re = new RegExp('^' + g.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*') + '(/|$)');
  return re.test(norm(dir));
}

function git(cwd, ...args) {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; }
}

export function gitFacts(cwd) {
  const toplevel = git(cwd, 'rev-parse', '--show-toplevel');
  let common = git(cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir');
  if (!common) { const c = git(cwd, 'rev-parse', '--git-common-dir'); common = c ? path.resolve(cwd, c) : ''; }
  const remotes = git(cwd, 'remote', '-v').split('\n').map((l) => l.split(/\s+/)[1]).filter(Boolean).map(normRemote);
  const dirs = [cwd, toplevel, common && path.basename(common) === '.git' ? path.dirname(common) : ''].filter(Boolean);
  return { dirs, remotes: [...new Set(remotes)] };
}

export function resolveProject({ vault, cwd }) {
  const facts = gitFacts(cwd);
  const root = path.join(vault, 'projects');
  const hits = [];
  for (const id of fs.existsSync(root) ? fs.readdirSync(root) : []) {
    const file = path.join(root, id, 'project.yaml');
    if (!fs.existsSync(file)) continue;
    const proj = parse(fs.readFileSync(file, 'utf8')); // throws: the caller fails closed
    for (const [key, repo] of Object.entries(proj.repos ?? {})) {
      const byRemote = repo.remote && facts.remotes.includes(normRemote(repo.remote));
      const byPath = (repo.paths ?? []).some((g) => facts.dirs.some((d) => pathMatches(g, d)));
      if (byRemote || byPath) { hits.push({ id: proj.id ?? id, dir: id, repo: key }); break; }
    }
  }
  return hits;
}

function main(argv) {
  const opt = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
  let vault = opt('--vault');
  if (!vault) {
    try { vault = parse(fs.readFileSync(path.join(CORE, 'eos.yaml'), 'utf8')).vault_path; } catch { /* fall through */ }
  }
  if (!vault) { console.error('which-lite: no Vault path (eos.yaml vault_path or --vault)'); return 2; }
  let hits;
  try { hits = resolveProject({ vault: path.resolve(vault), cwd: path.resolve(opt('--cwd') ?? process.cwd()) }); } catch {
    console.error('which-lite: the project registry is unreadable; fix it before a run'); return 2;
  }
  if (hits.length === 0) { console.log('inbox/unregistered'); return 1; }
  if (hits.length > 1) { console.error('which-lite: more than one project matches this directory; fix the registry'); return 2; }
  const { id, dir, repo } = hits[0];
  const v = path.resolve(vault).replace(/\\/g, '/');
  console.log(`id: ${id}\nrepo: ${repo}\nscope: ${v}/projects/${dir}/\nscope: ${v}/runs/${dir}/`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
