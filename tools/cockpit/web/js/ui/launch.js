// The New session form's state (plan 025): it outlives a redraw of the page, like the reply card's drafts.
import { START_PLAYBOOK, launchPrompt, startable, windowForCwd } from '../../../shared/launch.mjs';
import { html } from '../html.js';
import { driveStart } from './drive.js';
import { postJson } from './reply.js';

const OPENING = 'Opening…';
const STARTING = 'Starting…';
const st = { window: null, folder: null, windows: [], playbook: '', target: '', prompt: '', result: null, start: '', startCwd: null, startResult: null };

/** The form's state for these windows: a window that left is unpicked; the only one is picked; a card's window is picked
 *  once (plan 029), and the owner's own choice holds after that. */
export function launchState(windows) {
  st.windows = windows;
  if (st.startCwd) {
    const w = windowForCwd(windows, st.startCwd);
    // The folder of the card's last session too (plan 038): the deepest of the window's that holds it.
    const key = (p) => String(p).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
    if (w) { st.window = w.id; st.folder = w.folders.filter((f) => `${key(st.startCwd)}/`.startsWith(`${key(f)}/`)).sort((a, b) => b.length - a.length)[0] ?? st.folder; }
    st.startCwd = null;
  }
  if (!windows.some((w) => w.id === st.window)) st.window = windows.length === 1 ? windows[0].id : null;
  return st;
}

/** Plan 038: the folder Run here starts in, one of the picked window's (the only one, or the owner's pick); null when
 *  the owner has to pick. A take over opens the session in that window. */
export function runFolder(windows) {
  const w = windows.find((x) => x.id === st.window) ?? (windows.length === 1 ? windows[0] : null);
  if (!w) return null;
  if (w.folders.length === 1) return w.folders[0];
  return w.folders.includes(st.folder) ? st.folder : null;
}

// A session just run here opens in the Live tab, to be followed as it works.
const followLive = (id) => { if (globalThis.location) globalThis.location.hash = `#/live/${encodeURIComponent(id)}`; };

/** Plan 038: run the session here, driven by the cockpit; the form keeps its text when it fails. */
export async function launchRun({ start = driveStart, go = followLive } = {}) {
  if (st.result === STARTING) return; // a second click would start a second session
  const cwd = runFolder(st.windows);
  if (!cwd) { st.result = 'Pick a folder to run it in.'; return; }
  st.result = STARTING;
  try {
    const j = await start({ cwd, playbook: st.playbook, target: st.target, prompt: st.prompt });
    Object.assign(st, { target: '', prompt: '', result: 'Running here: follow it in Live.' });
    if (j?.id) go(j.id);
  } catch (e) { st.result = `Not started: ${e.message}`; }
}

/** A card's Start, for a task that is left open or has a problem and that no session is on (plan 029). It opens the start
 *  dialog (ui/startdialog.js), which asks the playbook and the prompt. cwd: the folder its last session worked in. */
export function startButton(row, { open = 0, cwd = '' } = {}) {
  if (open || !startable(row)) return '';
  return html`<button class="btn ghost" data-task-start="${row.project}|${row.subject}" data-task-cwd="${cwd}" title="Start work on ${row.subject}: pick a playbook, its folder and a prompt">▶ Start</button>`;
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

/** Plan 038: Start work run here, driven by the cockpit, with the router skill; a failure keeps the text. */
export async function startRun({ start = driveStart, go = followLive } = {}) {
  if (st.startResult === STARTING) return;
  if (!st.start.trim()) { st.startResult = 'Write a ticket, a URL or what to do.'; return; }
  const cwd = runFolder(st.windows);
  if (!cwd) { st.startResult = 'Pick the window and the folder to run it in.'; return; }
  st.startResult = STARTING;
  try {
    const j = await start({ cwd, playbook: START_PLAYBOOK, prompt: st.start });
    Object.assign(st, { start: '', startResult: 'Running here: follow it in Live.' });
    if (j?.id) go(j.id);
  } catch (e) { st.startResult = `Not started: ${e.message}`; }
}

/** A window's name: its first folder, and how many more it holds. */
export function windowName(w) {
  const first = String(w.folders[0] ?? 'no folder').split(/[\\/]/).filter(Boolean).at(-1) ?? 'no folder';
  return w.folders.length > 1 ? `${first} +${w.folders.length - 1}` : first;
}

export const launchText = () => launchPrompt(st);
export const launchPick = (field, value) => { st[field] = value; st.result = null; };
/** An alert's "Send an agent" (plan 044): New session with /alert-resolution and the alert as its prompt; the owner starts it. */
export const alertPick = (prompt) => { Object.assign(st, { playbook: 'alert-resolution', target: '', prompt: String(prompt ?? ''), result: null }); };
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
