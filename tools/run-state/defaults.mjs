// The missing-binding defaults of run contract §2d, printed by `ledger.mjs defaults <run>` (plan 081): one line per binding the
// playbook uses that the project leaves unbound, with the default taken and the fact it rests on. The go-ahead's "Defaults taken
// and deviations" line lists these items, so the agent does not work each default out. Read-only: nothing is written.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parse } from '../lib/yaml-subset.mjs';
import { locateVault } from '../lib/locate.mjs';
import { resolveFor, locateCheckouts } from '../which-lite.mjs';

const CHECKS = ['tests', 'test_cmd', 'lint_cmd', 'typecheck_cmd', 'full_suite'];
const NO_CALL = 'every PR-host write stops at its sheet as X-DEP; reads still run';

// The run contract §2 default for a missing check binding: the project's own `bindings.check_defaults` (a command, or a map by
// repository), never a guess from the tree (the tool names no tool, script or ecosystem). Nothing there: not run, never
// counted green. The build runs only when bound.
function defaultCmd(bindings, name, repo) {
  if (name === 'build_cmd') return null;
  let v = bindings?.check_defaults?.[name];
  if (v && typeof v === 'object' && typeof v.cmd !== 'string') v = v[repo];
  if (v && typeof v === 'object') v = v.cmd;
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

/** A check binding for one repository: { cmd, source: 'binding' | 'default' } or { notRun: reason } (run contract §2). */
export function resolveCmd(bindings, name, repo, tree) {
  let v = bindings?.[name];
  const kinds = (o) => o && typeof o === 'object' && ['cmd', 'skill', 'recipe', 'kind'].some((k) => k in o);
  if (v && typeof v === 'object' && !kinds(v)) v = v[repo];
  if (typeof v === 'string' && v.trim()) return { cmd: v.trim(), source: 'binding' };
  if (v && typeof v === 'object') {
    if (typeof v.cmd === 'string') return { cmd: v.cmd, source: 'binding' };
    if (v.skill) return { notRun: `${name} bound as skill: ${v.skill}; run it and record its result` };
    if (v.recipe) return { notRun: `${name} bound as recipe: ${v.recipe}; run it and record its result` };
    if (v.kind === 'none') return { notRun: `${name} bound as kind: none` };
  }
  const d = defaultCmd(bindings, name, repo);
  if (d) return { cmd: d, source: 'default' };
  return { notRun: `no ${name} bound` };
}

/** The bindings each playbook uses (its phase file's Bindings table). A playbook with no entry reports every binding of §2d. */
const USES = {
  'bug-resolution': ['tracker', 'workspace', 'repro', 'e2e', 'design', ...CHECKS, 'ac_verify', 'review', 'pr', 'pr_base'],
};
const ALL = ['tracker', 'workspace', 'repro', 'e2e', 'design', ...CHECKS, 'build_cmd', 'lib_manifests', 'ac_verify', 'review', 'plan_dir', 'pr', 'pr_base'];

/** Fixed defaults (contract §2d): the text taken when the binding is missing. */
const FIXED = {
  tracker: 'kind: none; the owner pastes the ticket (external claims probable), no ticket comment is drafted',
  workspace: 'the worktree rule of contract §2a',
  repro: 'kind: none; drafted under <run>/evidence/repro/ and placed untracked in the detached tree when its runner needs it there (§2b)',
  e2e: "the repository's own browser suite, found by its runner config; none found means no UI runner is bound (§2b)",
  design: 'kind: none',
  ac_verify: 'kind: none',
  review: 'no lenses, core passes only',
  plan_dir: 'none; the plan stays <run>/work/plan.md, no changes/ folder in a team repository',
  build_cmd: 'none; the build runs only when bound',
  lib_manifests: "none; <lib> fills with the changed file's first folder",
};

const isMap = (v) => v && typeof v === 'object' && !Array.isArray(v);
/** One binding's value for one repository, or undefined when the project leaves it unbound: a map whose keys are repository keys
 *  (`bindings.<name>.<key>`) lacks the key; any other value, a command, a kind or a map of its own fields, is bound as it is. */
function boundFor(bindings, name, key, repoKeys) {
  const v = bindings?.[name];
  if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return undefined;
  if (isMap(v) && Object.keys(v).length && Object.keys(v).every((k) => repoKeys.includes(k))) return v[key] ?? undefined;
  return v;
}

function originHead(dir) {
  try {
    const ref = execFileSync('git', ['symbolic-ref', 'refs/remotes/origin/HEAD'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).trim();
    return ref.replace(/^refs\/remotes\/origin\//, '') || null;
  } catch { return null; }
}

/** The default lines for the bindings `used`, per repository key in `repos` (`[key, checkoutDir | undefined]`). */
export function defaultLines({ bindings = {}, used, repos, projectRepos = [] }) {
  const keys = [...new Set([...repos.map(([k]) => k), ...projectRepos])]; // a map whose keys are all repository keys is a map by repository
  const out = [];
  const tag = (name, key) => (repos.length > 1 ? `${name}[${key}]` : name);
  for (const name of used) {
    for (const [key, dir] of repos) {
      const t = tag(name, key);
      if (CHECKS.includes(name)) {
        if (boundFor(bindings, name, key, keys) !== undefined) continue;
        const r = resolveCmd(bindings, name, key);
        out.push(r.cmd ? `${t}: ${r.cmd}, resting on bindings.check_defaults` : `${t}: not run: no ${name} bound, listed as a default on the ship sheet; a command the repository's AGENTS.md, CLAUDE.md or README names is proposed to the owner to bind, not run as bound, resting on no ${name} binding`);
      } else if (name === 'pr') {
        if (boundFor(bindings, 'pr', key, keys) !== undefined || boundFor(bindings.pr_api, 'ep', key, keys) !== undefined) continue;
        out.push(`${t}: ${NO_CALL}, resting on no pr or pr_api.ep binding`);
      } else if (name === 'pr_base') {
        if (boundFor(bindings, 'pr_base', key, keys) !== undefined) continue;
        const head = dir ? originHead(dir) : null;
        out.push(head ? `${t}: ${head}, marked as a default on every sheet that shows it, resting on git symbolic-ref refs/remotes/origin/HEAD` : `${t}: unknown, no readable origin/HEAD${dir ? '' : ' (no main checkout found)'}: ask on the go-ahead sheet, resting on no pr_base binding`);
      } else if (FIXED[name]) {
        if (boundFor(bindings, name, key, keys) !== undefined) continue;
        out.push(`${t}: ${FIXED[name]}, resting on no ${name} binding`);
      }
    }
  }
  // A binding the project leaves unbound for every repository is one line, not one per repository.
  return [...new Set(repos.length > 1 ? collapse(out, repos.length) : out)];
}

/** `name[a]: x` and `name[b]: x` with the same text become `name: x` (all repositories). */
function collapse(lines, count) {
  const by = new Map();
  for (const l of lines) {
    const m = /^([a-z_]+)\[([^\]]+)\]: (.*)$/.exec(l);
    if (!m) continue;
    const id = `${m[1]}\u0000${m[3]}`;
    if (!by.has(id)) by.set(id, { name: m[1], text: m[3], keys: [] });
    by.get(id).keys.push(m[2]);
  }
  return lines.map((l) => {
    const m = /^([a-z_]+)\[([^\]]+)\]: (.*)$/.exec(l);
    const g = m && by.get(`${m[1]}\u0000${m[3]}`);
    return g && g.keys.length === count ? `${g.name}: ${g.text}` : l;
  });
}

const sameFile = (a, b) => {
  const real = (p) => { try { return fs.realpathSync.native(path.resolve(String(p))); } catch { return path.resolve(String(p)); } };
  const [x, y] = [real(a), real(b)];
  return process.platform === 'win32' ? x.toLowerCase() === y.toLowerCase() : x === y;
};

/** `defaults <run>`: reads the run's state (playbook, repositories) and the project's bindings. `project` is a project.yaml path
 *  (else the resolver's project file); `checkouts` is `[key, dir]` pairs (else the resolver's main checkouts, only when no other
 *  `project` is given: a `project` that is not the resolver's has none). Returns the lines. */
export function runDefaults(run, { project, checkouts = [], cwd = process.cwd(), vault } = {}) {
  if (!run || !fs.existsSync(path.join(run, 'state.yaml'))) throw new Error(`no run folder at ${run}`);
  const st = parse(fs.readFileSync(path.join(run, 'state.yaml'), 'utf8'));
  let file = project;
  let found = checkouts;
  if (!file || !found.length) {
    let res = { status: 2 };
    try {
      const v = vault ?? locateVault({ env: process.env, core: path.resolve(import.meta.dirname, '..', '..') }).vault;
      res = resolveFor({ vault: v ? path.resolve(v) : undefined, cwd, hint: typeof st.subject === 'string' ? st.subject : undefined });
    } catch { /* no resolver result: only what was passed */ }
    if (res.status === 0) {
      // A --project of another project than the resolver's takes none of the resolver's checkouts (the same repository key could name another repository).
      const same = !file || sameFile(file, res.project_file);
      file ||= res.project_file;
      if (!found.length && same) found = res.mode === 'in-repo' ? res.checkout : locateCheckouts(res.vault, res.project).found;
    }
  }
  if (!file) throw new Error('no project file: the resolver found none for this folder; pass --project <project.yaml>');
  const proj = parse(fs.readFileSync(file, 'utf8'));
  const bindings = proj.bindings ?? {};
  const keys = isMap(st.repos) ? Object.keys(st.repos).filter((k) => k !== 'repo_key') : [];
  const dirOf = new Map(found);
  const repos = (keys.length ? keys : found.map(([k]) => k)).map((k) => [k, dirOf.get(k)]);
  if (!repos.length) repos.push(['', undefined]);
  const used = USES[st.playbook] ?? ALL;
  return defaultLines({ bindings, used, repos, projectRepos: isMap(proj.repos) ? Object.keys(proj.repos) : [] });
}
