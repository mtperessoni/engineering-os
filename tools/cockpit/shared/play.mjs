// @ts-check
// Plan 063 S2: what a play on the v2 board runs. A story is the unit of work (owner, 2026-11-24): a subtask plays through
// its story, with the subtasks to focus on and the owner's extra context in the prompt. Pure, shared by the page and the
// server, which builds the prompt again from the same parts so the page cannot send another text.
import { launchPrompt } from './launch.mjs';
import { kindOf } from './columns.mjs';

/** The longest extra context a play takes. */
export const PLAY_CONTEXT_MAX = 3000;
const RUNNING = new Set(['working', 'idle', 'handing']);
const up = (/** @type {unknown} */ s) => String(s ?? '').toUpperCase();

/** The playbook a card suggests: a bug its resolution, anything else feature development. The dialog can change it. */
export const playbookFor = (/** @type {any} */ t) => (kindOf(t) === 'bug' ? 'bug-resolution' : 'feature-development');

/**
 * The unit of work of a task: a subtask's story (the list's, else made from the subtask's own facts about it), else
 * the task itself.
 * @param {any} t
 * @param {any[]} tasks
 */
export function storyOf(t, tasks) {
  if (!t?.subtask || !t.parent) return t;
  return tasks.find((x) => up(x.id) === up(t.parent))
    ?? { id: t.parent, title: t.parent_title ?? null, type: null, url: t.url ? String(t.url).replace(/[^/]+$/, encodeURIComponent(t.parent)) : null, made: true };
}

/**
 * The story's subtasks on the owner's list, as the dialog's checkboxes: the open ones checked; from a subtask's button,
 * only that one.
 * @param {any} story
 * @param {any[]} tasks
 * @param {string|null} [asked]
 */
export function scopeOf(story, tasks, asked = null) {
  return tasks.filter((x) => x.subtask && up(x.parent) === up(story?.id)).map((x) => ({
    id: x.id, title: x.title ?? null, type: x.type ?? null, status: x.status ?? null,
    checked: asked ? up(x.id) === up(asked) : x.category !== 'done',
  }));
}

/**
 * The repository a play starts in: the one the project maps the scope's types to (`bindings.launch.types`, repo key →
 * type names), else its `default_repo`, else its first. `mixed` when the types map to more than one.
 * @param {{types: string[], launch: {default_repo?: string, types?: Record<string, string[]>}|null, repos: {key: string}[]}} a
 */
export function repoFor({ types, launch, repos }) {
  const known = new Set(repos.map((r) => r.key));
  const map = Object.entries(launch?.types ?? {}).flatMap(([repo, names]) => (Array.isArray(names) ? names : []).map((n) => [String(n).toLowerCase(), repo]));
  const hits = [...new Set(types.map((t) => map.find(([n]) => n === String(t).toLowerCase())?.[1]).filter((r) => r && known.has(r)))];
  if (hits.length) return { pick: hits[0], mixed: hits.length > 1, why: 'type' };
  if (launch?.default_repo && known.has(launch.default_repo)) return { pick: launch.default_repo, mixed: false, why: 'default' };
  return repos.length ? { pick: repos[0].key, mixed: false, why: 'first' } : { pick: null, mixed: false, why: null };
}

/**
 * "/<playbook> <story> - Focus on the subtasks <keys>. <context>": the focus only with a scope, the context only when
 * given (its own lines kept).
 * @param {{playbook: string, story: string, scope: string[], context?: string}} a
 */
export const playPrompt = (/** @type {any} */ a) => launchPrompt(playArgs(a));

/**
 * The parts launchPrompt joins: the playbook, the target (the story, or the PR) and the prompt after it. Plan 063 S7:
 * v1's In VS Code sends these, so its tab gets the same text as a play run here.
 * @param {{playbook: string, story: string|null, scope: string[], context?: string, pr?: string|null}} a
 */
export function playArgs({ playbook, story, scope, context = '', pr = null }) {
  const focus = scope.length ? `Focus on the ${scope.length === 1 ? 'subtask' : 'subtasks'} ${scope.join(', ')}.` : '';
  // Plan 063 S3: a play on a pull request (pr-feedback, pr-review) names the PR first and its ticket after.
  if (pr) return { playbook, target: pr, prompt: [story ? `Ticket ${story}.` : '', focus, String(context).trim()].filter(Boolean).join(' ') };
  return { playbook, target: story ?? '', prompt: [focus, String(context).trim()].filter(Boolean).join(' ') };
}

/**
 * The agent at work on each ticket key: a running job the cockpit drives (its ticket and the subtasks in its scope),
 * else a live session filed under the ticket. Keys in upper case.
 * @param {{jobs: any[], sessions: any[]}} a
 */
export function runningByTicket({ jobs, sessions }) {
  const out = new Map();
  for (const j of jobs ?? []) {
    if (!RUNNING.has(j.state) || !(j.meta?.ticket || j.meta?.pr)) continue;
    // Plan 063 S3: a play on a PR is also found by its link (`PR:<url>`); one with no ticket is named by its number.
    const label = j.meta.ticket ?? `#${String(j.meta.pr).split('/').at(-1)}`;
    const agent = { id: j.id, driven: true, playbook: j.meta.playbook ?? null, started: j.started ?? null, state: j.state, ticket: label, cwd: j.cwd ?? null };
    for (const k of [j.meta.ticket, ...(j.meta.scope ?? [])].filter(Boolean)) if (!out.has(up(k))) out.set(up(k), agent);
    if (j.meta.pr) out.set(up(`PR:${j.meta.pr}`), agent);
  }
  for (const s of sessions ?? []) {
    if (!s.live || !s.subject || out.has(up(s.subject))) continue;
    out.set(up(s.subject), { id: s.id, driven: false, playbook: s.playbook ?? null, started: s.started ?? null, state: 'working', ticket: s.subject, cwd: s.cwd ?? null });
  }
  return out;
}
