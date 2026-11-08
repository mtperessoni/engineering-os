// @ts-check
// A new session from the cockpit (plan 025): what lands in the box of the new chat tab. Pure, shared by the page and the
// server. A playbook is its slash command, then the target, then the owner's prompt.
import { REPLY } from './reply.mjs';

const oneLine = (/** @type {unknown} */ v) => String(v ?? '').replace(/\s+/g, ' ').trim();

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
