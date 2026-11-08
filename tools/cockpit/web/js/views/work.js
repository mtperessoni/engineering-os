// @ts-check
// Work: start a task, and every task on a card, in the columns that say what it asks of the operator (plans 028 and 029).
import { SECTION_OF } from '../../../shared/stages.mjs';
import { launchOptions } from '../api.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { launchState, windowName } from '../ui/launch.js';
import { card } from '../ui/parts.js';
import { board } from '../ui/flowboard.js';
import { listControls, rowResolved, wantedRows } from '../ui/tasklist.js';

/** The Start box (plan 029): the owner's text goes to a new chat tab with the router skill, and the owner presses Enter there. */
function startBox(data) {
  const windows = data?.windows ?? [];
  const st = launchState(windows);
  const where = data?.error ? html`<div class="start-note">The VS Code windows could not be read: ${data.error}</div>`
    : windows.length ? html`<div class="filters">${windows.map((w) => html`<button class="chip${st.window === w.id ? ' on' : ''}" data-launch-window="${w.id}" aria-pressed="${st.window === w.id ? 'true' : 'false'}" title="${w.folders.join('\n')}">${windowName(w)}</button>`)}</div>`
      : html`<div class="start-note">No VS Code window is connected. Open VS Code: its Engineering OS cockpit extension connects by itself.</div>`;
  return card('Start work', html`<div class="start-box">
      <input id="start-text" class="launch-input" data-key="start-text" data-launch-field="start" value="${st.start}" placeholder="Ticket, PR URL or what to do" aria-label="Ticket, PR URL or what to do" autocomplete="off">
      <button class="btn primary" data-start-go="1">▶ Start</button>
    </div>
    ${where}
    <div class="start-note" role="status">${st.startResult ?? 'A session reads it, says which playbook fits and why, and follows that playbook. Tickets nobody started show here once the tracker is connected (plan 027).'}</div>`);
}

export async function viewWork({ read = launchOptions } = {}) {
  const rows = S.snap.subjects.filter((r) => !r.alias_of && (S.project === 'all' || r.project === S.project));
  const n = wantedRows(rows).filter((r) => SECTION_OF[r.work_state] === 'active' && !rowResolved(r)).length;
  return html`<div class="page-head"><div><h1>Work</h1><div class="sub">One card per ticket or plan, ${n} in progress. Open one to see its pull requests, activities and sessions.</div></div></div>
    ${startBox(await read())}${listControls()}${board(rows, { withProject: true, project: S.project === 'all' ? null : S.project })}`;
}
