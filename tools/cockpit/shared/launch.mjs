// @ts-check
// A new session from the cockpit (plan 025): what lands in the box of the new chat tab. Pure, shared by the page and the
// server. A playbook is its slash command, then the target, then the owner's prompt.
import { REPLY } from './reply.mjs';

const oneLine = (/** @type {unknown} */ v) => String(v ?? '').replace(/\s+/g, ' ').trim();

/** The skill Work starts with (plan 029): it reads the request and hands over to the playbook that fits. */
export const START_PLAYBOOK = 'start-work';

/** A task to start again from its card: left open or with a problem, and a ticket, a plan or a PR.
 *  @param {{kind?: string, work_state?: string}} row */
export const startable = (row) => ['pending', 'unconcluded', 'problem'].includes(String(row?.work_state)) && ['ticket', 'plan', 'pr'].includes(String(row?.kind));

const folderKey = (/** @type {unknown} */ p) => String(p ?? '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

/** The window that holds a folder: the deepest of its folders that is it or contains it; null when none does.
 *  @template {{folders: string[]}} W
 *  @param {W[]} windows
 *  @param {string} cwd
 *  @returns {W|null} */
export function windowForCwd(windows, cwd) {
  const at = folderKey(cwd);
  if (!at) return null;
  /** @type {W|null} */
  let best = null;
  let depth = -1;
  for (const w of windows ?? []) for (const f of w.folders ?? []) {
    const k = folderKey(f);
    if (k && (at === k || at.startsWith(`${k}/`)) && k.length > depth) { best = w; depth = k.length; }
  }
  return best;
}

/** "/<playbook> <target> - <prompt>" (owner, 2026-11-11): the dash only when both a target and a prompt are there.
 *  @param {{playbook?: string, target?: string, prompt?: string}} a */
export function launchPrompt({ playbook, target, prompt }) {
  const text = String(prompt ?? '').trim();
  const where = oneLine(target);
  return [playbook ? `/${playbook}` : '', where, where && text ? `- ${text}` : text].filter(Boolean).join(' ');
}

/** The playbooks that take a ticket, after the router (START_PLAYBOOK) that picks one of them. */
const TICKET_PLAYBOOKS = ['bug-resolution', 'feature-development', 'ticket-tester'];

/** A card's choice of playbook: the router, those that take a ticket, then the rest (`more`), each with its summary.
 *  @param {{name: string, summary?: string}[]} playbooks */
export function playbookChoices(playbooks) {
  const rank = (/** @type {string} */ n) => (n === START_PLAYBOOK ? 0 : TICKET_PLAYBOOKS.includes(n) ? 1 + TICKET_PLAYBOOKS.indexOf(n) : 99);
  return [...(playbooks ?? [])].sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name))
    .map((p) => ({ name: p.name, summary: p.summary ?? '', more: rank(p.name) === 99 }));
}

const lastSegment = (/** @type {string} */ f) => folderKey(f).split('/').filter(Boolean).at(-1) ?? '';
const escapeRe = (/** @type {string} */ s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The folders of the connected VS Code windows a task can start in, best first: the one its last session worked in
 * (`last`), a worktree named after the ticket (`ticket`), its project's repositories (`repo`); `others` are the rest.
 * `pick` is the one to preselect, or null when the owner has to choose (two repositories and no better sign).
 * @param {{id: number, folders: string[]}[]} windows
 * @param {{id: string, repos: string[], cwd?: string|null}} task
 */
export function folderChoices(windows, { id, repos, cwd = null }) {
  const ticket = new RegExp(`(^|[^a-z0-9])${escapeRe(String(id ?? '').toLowerCase())}($|[^a-z0-9])`);
  const names = new Set((repos ?? []).map((r) => String(r).toLowerCase()));
  const last = cwd ? windowForCwd(windows, cwd) : null;
  const lastFolder = last ? last.folders.filter((f) => `${folderKey(cwd)}/`.startsWith(`${folderKey(f)}/`)).sort((a, b) => b.length - a.length)[0] : null;
  const ORDER = { last: 0, ticket: 1, repo: 2 };
  /** @type {{folder: string, window: number, why: 'last'|'ticket'|'repo'|null}[]} */
  const all = (windows ?? []).flatMap((w) => w.folders.map((folder) => {
    const seg = lastSegment(folder);
    const why = folder === lastFolder ? 'last' : id && ticket.test(seg) ? 'ticket' : names.has(seg) ? 'repo' : null;
    return { folder, window: w.id, why };
  }));
  const choices = all.filter((c) => c.why).sort((a, b) => ORDER[a.why ?? 'repo'] - ORDER[b.why ?? 'repo']);
  const of = (/** @type {string} */ why) => choices.filter((c) => c.why === why);
  const pick = of('last')[0] ?? (of('ticket').length === 1 ? of('ticket')[0] : null) ?? (!of('ticket').length && of('repo').length === 1 ? of('repo')[0] : null);
  return { choices, others: all.filter((c) => !c.why), pick: pick?.folder ?? null };
}

/** Why this cannot start, in words, or null.
 *  @param {{window?: unknown, playbook?: string, target?: string, prompt?: string}} a
 *  @param {{name: string}[]} playbooks */
export function launchProblem(a, playbooks) {
  if (!a.window) return 'pick a VS Code window';
  if (a.playbook && !playbooks.some((p) => p.name === a.playbook)) return `no playbook named ${a.playbook}`;
  const text = launchPrompt(a);
  if (!text) return 'pick a playbook or write a prompt';
  return text.length > REPLY.maxChars ? `the prompt is longer than ${REPLY.maxChars} characters` : null;
}
