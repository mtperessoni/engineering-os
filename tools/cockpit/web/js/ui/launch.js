// The New session form's state (plan 025): it outlives a redraw of the page, like the reply card's drafts.
import { launchPrompt } from '../../../shared/launch.mjs';
import { postJson } from './reply.js';

const OPENING = 'Opening…';
const st = { window: null, playbook: '', target: '', prompt: '', result: null };

/** The form's state for these windows: a window that left is unpicked; the only one is picked. */
export function launchState(windows) {
  if (!windows.some((w) => w.id === st.window)) st.window = windows.length === 1 ? windows[0].id : null;
  return st;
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
