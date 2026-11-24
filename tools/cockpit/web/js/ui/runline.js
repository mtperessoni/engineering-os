// Plan 063 S6 (owner, 2026-11-24): a card whose ticket is being worked on says so at a glance: a ring around the card
// (turning while it runs, glowing while it waits for the owner, still when stopped), a status line with a spinner, the
// playbook, its phase and the time, and where the work runs: the run's worktree, with Orca's button, else the folder it
// began in. The state is shared/running.mjs's, over the sessions driven here and the snapshot's; the words never rely
// on the colour or the motion alone, and the motion stops under prefers-reduced-motion (tasklist.css).
import { dur } from '../../../shared/format.mjs';
import { runningByTicket } from '../../../shared/play.mjs';
import { runningOf } from '../../../shared/running.mjs';
import { minutesBetween } from '../../../shared/time.mjs';
import { pbName, taskRuns } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { driveJobs } from './drive.js';

const WORD = { running: 'Running', waiting: 'Waiting for you', stopped: 'Stopped' };
const MARK = { running: html`<span class="wspin" aria-hidden="true"></span>`, waiting: html`<span class="wdot" aria-hidden="true"></span>`, stopped: html`<span class="wstop" aria-hidden="true"></span>` };
const leaf = (p) => String(p).split(/[\\/]/).filter(Boolean).at(-1) ?? String(p);

// One map per snapshot and set of driven sessions: a column's sort asks for it many times.
let memo = { snap: null, jobs: '', map: new Map() };
function agentsNow() {
  const jobs = driveJobs();
  const key = jobs.map((j) => `${j.id}:${j.state}`).join();
  if (memo.snap !== S.snap || memo.jobs !== key) memo = { snap: S.snap, jobs: key, map: runningByTicket({ jobs, sessions: S.snap?.sessions ?? [] }) };
  return memo.map;
}

/** The ticket's run state now, from the sessions driven here and the snapshot's (keys: its ids; runs: its runs). */
export const runOf = ({ keys, runs = [] }) => runningOf({ keys, runs, agents: agentsNow() });

/** A task row's run state: its subjects (aliases included) and their runs. */
export function rowRun(row) {
  const runs = taskRuns(row);
  return runOf({ keys: [row.subject, ...runs.map((x) => x.subject)].filter(Boolean), runs });
}

/** The card's ring. */
export const runClass = (r) => (r ? ` wrun wrun-${r.state}` : '');

/** 1 for a card that goes to the top of its column: it runs or waits for the owner. It moves when a run starts or ends. */
export const lifted = (r) => (r && (r.state === 'running' || r.state === 'waiting') ? 1 : 0);

/** The Orca button (main.js routes data-orca-show here): it says on itself what Orca did; it never redraws the page. */
export async function orcaShow(t, { post }) {
  const [project, subject] = String(t.dataset.orcaShow).split('|');
  t.disabled = true;
  t.textContent = 'Opening…';
  try {
    const r = await post('/api/orca/show', { project, subject });
    t.textContent = r.followed ? 'In Orca · following' : 'In Orca';
    t.title = r.error ? `Named in Orca; the follow tab failed: ${r.error}` : `Named in Orca: ${r.shown}`;
  } catch (e) {
    t.textContent = 'Orca failed';
    t.title = e.message;
  }
  t.disabled = false;
}

/** The card's status line and where the work runs. */
export function runBlock(r, { project, subject, now = Date.now() }) {
  if (!r) return '';
  const facts = [pbName(r.playbook), r.phase, r.since ? dur(Math.max(0, minutesBetween(r.since, now))) : null].filter(Boolean);
  const where = !r.where ? ''
    : r.worktree
      ? html`<div class="wcard-where"><span class="wwhere-k">worktree</span> <code title="${r.where}">${leaf(r.where)}</code><button type="button" class="wbtn" data-orca-show="${project}|${r.subject ?? subject}" aria-label="Open ${subject} in Orca" title="Name it in Orca for this ticket and follow the session there">Open in Orca</button></div>`
      : html`<div class="wcard-where"><span class="wwhere-k">main folder</span> <code title="${r.where}">${leaf(r.where)}</code><span class="wwhere-n">no worktree yet</span></div>`;
  return html`<div class="wcard-run wcard-run-${r.state}" role="status">${MARK[r.state]}<b>${WORD[r.state]}</b>${facts.length ? html` <span>${facts.join(' · ')}</span>` : ''}</div>${where}`;
}
