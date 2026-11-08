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

/** @param {{playbook?: string, target?: string, prompt?: string}} a */
export function launchPrompt({ playbook, target, prompt }) {
  const text = String(prompt ?? '').trim();
  if (!playbook) return [oneLine(target), text].filter(Boolean).join(' ');
  return [`/${playbook}`, oneLine(target), text].filter(Boolean).join(' ');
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
