// @ts-check
// Work board: every subject, grouped the way the owner chooses.
import { html } from '../html.js';
import { visibleRows } from '../derive.js';
import { S } from '../state.js';
import { board, boardControls, workTabs } from '../ui/work.js';

export function viewWork() {
  const rows = visibleRows().filter((r) => S.project === 'all' || r.project === S.project);
  return html`<div class="page-head"><div><h1>Work board</h1><div class="sub">Every ticket, plan, PR and branch your agents touched, organised the way you choose.</div></div></div>
    ${workTabs('board')}${boardControls()}${board(rows)}`;
}
