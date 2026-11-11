// @ts-check
// Work: every task on a card, in the columns that say what it asks of the operator (plans 028 and 029). Work is started
// from one place, Start work (plan 044 slice 3, D10, views/new.js): its button sits in the heading.
import { html } from '../html.js';
import { S } from '../state.js';
import { board, inProgressCount } from '../ui/flowboard.js';
import { listControls } from '../ui/tasklist.js';

export async function viewWork() {
  const rows = S.snap.subjects.filter((r) => !r.alias_of && (S.project === 'all' || r.project === S.project));
  // Plan 044: the board's own count, so the heading and the In progress column never show two numbers.
  const n = inProgressCount(rows, { project: S.project === 'all' ? null : S.project });
  return html`<div class="page-head"><div><h1>Work</h1><div class="sub">${S.view === 'sessions' ? 'Every topic the sessions worked on, by its state' : 'Each task as its source lists it, with what the sessions say of it'}: ${n} in progress. Open one to see its pull requests, activities and sessions.</div></div>
    <div class="actions"><a class="btn primary" href="#/new" title="Say what to do, or pick a playbook">＋ Start work</a></div></div>
    ${listControls()}${board(rows, { withProject: true, project: S.project === 'all' ? null : S.project })}`;
}
