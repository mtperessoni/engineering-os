// The New session form's state (plan 025): it outlives a redraw of the page, like the reply card's drafts.
import { START_PLAYBOOK, launchPrompt, startable, windowForCwd } from '../../../shared/launch.mjs';
import { html } from '../html.js';
import { postJson } from './reply.js';

const OPENING = 'Opening…';
const st = { window: null, playbook: '', target: '', prompt: '', result: null, start: '', startCwd: null, startResult: null };

/** The form's state for these windows: a window that left is unpicked; the only one is picked; a card's window is picked
 *  once (plan 029), and the owner's own choice holds after that. */
export function launchState(windows) {
  if (st.startCwd) { const w = windowForCwd(windows, st.startCwd); if (w) st.window = w.id; st.startCwd = null; }
  if (!windows.some((w) => w.id === st.window)) st.window = windows.length === 1 ? windows[0].id : null;
  return st;
}

/** A card's Start, for a task that is left open or has a problem and that no session is on (plan 029). It fills the box on
 *  Work; the owner reads it, picks the window, and starts. cwd: the folder its last session worked in. */
export function startButton(row, { open = 0, cwd = '' } = {}) {
  if (open || !startable(row)) return '';
  return html`<button class="btn ghost" data-start-task="${row.subject}" data-start-cwd="${cwd}" title="Fill the Start box with ${row.subject}">▶ Start</button>`;
}

/** The box takes this task; its session's window is picked at the next draw. */
export const startPick = (subject, cwd) => { Object.assign(st, { start: subject, startCwd: cwd || null, startResult: null }); };

/** Start work: the router skill and the owner's text land in a new tab; a failure keeps the text. */
export async function startGo({ post = postJson } = {}) {
  if (st.startResult === OPENING) return;
  if (!st.start.trim()) { st.startResult = 'Write a ticket, a URL or what to do.'; return; }
  st.startResult = OPENING;
  try {
    await post('/api/launch', { window: st.window, playbook: START_PLAYBOOK, prompt: st.start });
    Object.assign(st, { start: '', startResult: 'In a new tab: press Enter in VS Code. The work shows here as soon as it starts.' });
  } catch (e) { st.startResult = `Not opened: ${e.message}`; }
}

/** A window's name: its first folder, and how many more it holds. */
export function windowName(w) {
  const first = String(w.folders[0] ?? 'no folder').split(/[\\/]/).filter(Boolean).at(-1) ?? 'no folder';
  return w.folders.length > 1 ? `${first} +${w.folders.length - 1}` : first;
}

export const launchText = () => launchPrompt(st);
export const launchPick = (field, value) => { st[field] = value; st.result = null; };
export const launchInput = (el) => { st[el.dataset.launchField] = el.value; };

/** Open the tab; the form keeps its text when it fails, and clears it when the text is in the box. */
export async function launchStart({ post = postJson } = {}) {
  if (st.result === OPENING) return; // a second click would open a second tab
  st.result = OPENING;
  try {
    await post('/api/launch', { window: st.window, playbook: st.playbook, target: st.target, prompt: st.prompt });
    Object.assign(st, { target: '', prompt: '', result: 'In a new tab: press Enter in VS Code.' });
  } catch (e) { st.result = `Not opened: ${e.message}`; }
}
