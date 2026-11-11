// @ts-check
// Work: start a task, and every task on a card, in the columns that say what it asks of the operator (plans 028 and 029).
import { launchOptions } from '../api.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { launchState, runFolder, windowName } from '../ui/launch.js';
import { card } from '../ui/parts.js';
import { board, inProgressCount } from '../ui/flowboard.js';
import { listControls } from '../ui/tasklist.js';

/** The Start box (plan 029): the owner's text goes to a session with the router skill. Run here (plan 038) runs it from
 *  the cockpit, in one of the picked window's folders; In VS Code puts it in a new chat tab, and the owner presses Enter. */
function startBox(data) {
  const windows = data?.windows ?? [];
  const st = launchState(windows);
  const on = (b) => (b ? 'true' : 'false');
  const picked = windows.find((w) => w.id === st.window);
  const folder = runFolder(windows);
  const folders = picked && picked.folders.length > 1 ? picked.folders.map((f) => html`<button class="chip${folder === f ? ' on' : ''}" data-launch-folder="${f}" aria-pressed="${on(folder === f)}" title="${f}">${
    String(f).split(/[\\/]/).filter(Boolean).at(-1) ?? f}</button>`) : '';
  const where = data?.error ? html`<div class="start-note">The VS Code windows could not be read: ${data.error}</div>`
    : windows.length ? html`<div class="filters">${windows.map((w) => html`<button class="chip${st.window === w.id ? ' on' : ''}" data-launch-window="${w.id}" aria-pressed="${on(st.window === w.id)}" title="${w.folders.join('\n')}">${windowName(w)}</button>`)}${
      folders ? html`<span class="muted fs-12">in</span>${folders}` : ''}</div>`
      : html`<div class="start-note">No VS Code window is connected. Open VS Code: its Engineering OS cockpit extension connects by itself.</div>`;
  return card('Start work', html`<div class="start-box">
      <input id="start-text" class="launch-input" data-key="start-text" data-launch-field="start" value="${st.start}" placeholder="Ticket, PR URL or what to do" aria-label="Ticket, PR URL or what to do" autocomplete="off">
      <button class="btn primary" data-start-run="1" title="${folder ? `Runs in ${folder}, driven from the cockpit; follow it in Now` : 'Pick the window and the folder first'}">▶ Run here</button>
      <button class="btn ghost" data-start-go="1" title="A new chat tab with the text in its box; press Enter there">↗ In VS Code</button>
    </div>
    ${where}
    <div class="start-note" role="status">${st.startResult ?? 'A session reads it, says which playbook fits and why, and follows that playbook. Tickets nobody started show on the board once the tracker is connected.'}</div>`);
}

export async function viewWork({ read = launchOptions } = {}) {
  const rows = S.snap.subjects.filter((r) => !r.alias_of && (S.project === 'all' || r.project === S.project));
  // Plan 044: the board's own count, so the heading and the In progress column never show two numbers.
  const n = inProgressCount(rows, { project: S.project === 'all' ? null : S.project });
  return html`<div class="page-head"><div><h1>Work</h1><div class="sub">One card per ticket or plan, ${n} in progress. Open one to see its pull requests, activities and sessions.</div></div></div>
    ${startBox(await read())}${listControls()}${board(rows, { withProject: true, project: S.project === 'all' ? null : S.project })}`;
}
