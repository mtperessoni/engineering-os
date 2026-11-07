// The Vault's layout: subject folders, digest files, a subject's kind, a project's name and repositories, and the
// project a folder resolves to.
import os from 'node:os';
import path from 'node:path';
import { parse as parseSubset } from '../../lib/yaml-subset.mjs';
import { resolveProject } from '../../which-lite.mjs';
import { parseFlowYaml } from '../../run-log/flow-yaml.mjs';
import { cached, filesIn, isoOf, num, str, subdirs } from './read.mjs';

export function defaultProjectOf(vault, cwd, hint, cache) {
  const memo = cache.projects ??= new Map();
  const key = `${cwd}|${hint ?? ''}`;
  if (memo.has(key)) return memo.get(key);
  let id = '_unregistered';
  try {
    let r = resolveProject({ vault, cwd: cwd || os.tmpdir(), hint });
    if (r.status !== 0 && hint) r = resolveProject({ vault, cwd: cwd || os.tmpdir() });
    id = r.status === 0 ? r.project.id : r.status === 2 ? '_ambiguous' : '_unregistered';
  } catch { /* unregistered */ }
  memo.set(key, id);
  return id;
}

/** Subject folders: <Vault>/projects/<p>/tickets/<s>/ (plan 011), and <Vault>/tickets/<p>/<s>/ (plan 009) while a
 *  Vault still has it. The first layout wins when both hold the same subject. */
export function subjectDirs(vault) {
  const out = new Map();
  const pr = path.join(vault, 'projects');
  for (const p of subdirs(pr)) for (const s of subdirs(path.join(pr, p, 'tickets'))) out.set(`${p}/${s}`, { project: p, subject: s, dir: path.join(pr, p, 'tickets', s) });
  const t = path.join(vault, 'tickets');
  for (const p of subdirs(t)) for (const s of subdirs(path.join(t, p))) if (!out.has(`${p}/${s}`)) out.set(`${p}/${s}`, { project: p, subject: s, dir: path.join(t, p, s) });
  return [...out.values()];
}

/** Digest files and notes: <subject folder>/logs/*.yaml. */
export function digestFiles(vault) {
  const out = [];
  for (const { project, subject, dir } of subjectDirs(vault)) {
    const logs = path.join(dir, 'logs');
    for (const f of filesIn(logs, /\.yaml$/)) out.push({ file: path.join(logs, f), project, subject, notes: f === 'notes.yaml' });
  }
  return out;
}

/** The kind of a subject from the run log's naming (log.mjs subjectOf): plan-NNN, pr-<repo>-<n>, WIP-<branch>,
 *  adhoc-<repo>-<day>, else a ticket key or a title slug. */
export function subjectKind(subject) {
  const s = String(subject ?? '');
  return /^plan-/.test(s) ? 'plan' : /^pr-/.test(s) ? 'pr' : /^WIP-/.test(s) ? 'branch' : /^adhoc-/.test(s) ? 'adhoc' : 'ticket';
}

const PR_STATES = new Set(['draft', 'open', 'merged', 'closed']);
const ONE_OF = (v, set, d) => (set.has(v) ? v : d);
const CI = new Set(['green', 'red', 'pending', 'none']);
const REVIEW = new Set(['approved', 'changes_requested', 'review_required', 'none']);

/** A task's pull requests as the code host reported them (<subject folder>/remote.yaml, tools/pr-sync, plan 015):
 *  { synced, prs }, each PR coerced; an entry with an unknown state is dropped. null without a readable file. */
export function readRemote(dir, cache) {
  const r = cached(cache, path.join(dir, 'remote.yaml'), (t) => parseFlowYaml(t));
  if (!r.value || typeof r.value !== 'object' || !Array.isArray(r.value.prs)) return null;
  const prs = r.value.prs.filter((p) => p && typeof p === 'object' && PR_STATES.has(p.state) && Number.isFinite(Number(p.number))).map((p) => ({
    repo: str(p.repo), number: num(p.number), title: str(p.title), url: str(p.url), state: p.state,
    ci: ONE_OF(p.ci, CI, 'none'), review: ONE_OF(p.review, REVIEW, 'none'), branch: str(p.branch),
    created: isoOf(p.created), updated: isoOf(p.updated), merged: isoOf(p.merged), closed: isoOf(p.closed),
  }));
  return { synced: isoOf(r.value.synced), prs };
}

/** A project's display name (`name` in its project.yaml) and its repositories named by their remote's last segment,
 *  read at run time from the Vault: Core never holds these names. */
export function projectMeta(vault, p, cache) {
  if (!p) return { name: null, repos: [] };
  const r = cached(cache, path.join(vault, 'projects', p.dir, 'project.yaml'), (t) => parseSubset(t));
  const name = str(r.value?.name);
  const repos = p.repos.map((x) => ({ key: x.key, name: (String(x.remote || '').replace(/\.git$/, '').split(/[\\/]/).filter(Boolean).at(-1)) || x.key }));
  return { name, repos };
}
