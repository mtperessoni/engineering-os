// @ts-check
// Plan 063 S4: the v2 ticket page. On top, the tracker's facts, the PR and the card's action (the agent at work, with
// its live panel a click away); below, every run on the ticket, whatever its playbook: result, phases, time, active
// against waiting, tokens, cost, review rounds, failed gates and returns (D6), and the ticket's totals. The runs come
// from /api/v2/ticket (ticket-runs.mjs). Pure; main.js fetches and owns the DOM.
import { html } from '../js/html.js';
import { kindOf } from '../../shared/columns.mjs';
import { dur, tok, usd, plural } from '../../shared/format.mjs';
import { minutesBetween } from '../../shared/time.mjs';
import { prsOfTask, reviewSignal } from '../../shared/review.mjs';
import { action, prLine } from './board.js';
import { playbookLabel } from './play.js';

const STATUS_CLASS = { done: 'ok', partial: 'warn', abandoned: 'muted', blocked: 'bad', failed: 'bad', 'waiting-human': 'warn', 'waiting-review': 'warn', active: 'run' };
const PHASE_CLASS = { done: 'ok', current: 'run', waiting: 'warn', failed: 'bad', blocked: 'bad', skipped: 'muted', upcoming: 'muted' };
const day = (t) => (t ? String(t).slice(0, 10) : '');
const money = (v) => (v == null ? '—' : usd(v));

/** @param {{snap: any, project: any, id: string, data: any, error?: string|null, agent?: any, now: number}} a */
export function viewTicket({ snap, project, id, data, error = null, agent = null, now }) {
  const task = (snap.sources ?? []).find((s) => s.project === project.id)?.tasks?.find((t) => String(t.id).toUpperCase() === String(id).toUpperCase()) ?? null;
  const sig = reviewSignal(prsOfTask(snap, project.id, id));
  const title = task?.title ?? data?.title ?? id;
  const kind = task ? kindOf(task) : null;
  return html`<main class="v2-main v2-ticket" id="main">
    <p class="v2-back"><a href="#${encodeURIComponent(project.slug)}">← Board</a></p>
    <header class="v2-ticket-head">
      <div class="v2-card-top">${task?.url ? html`<a class="v2-key" href="${task.url}" target="_blank" rel="noopener noreferrer" title="Open in the tracker">${id}</a>` : html`<span class="v2-key">${id}</span>`}
        ${kind ? html`<span class="v2-kind v2-kind-${kind}">${kind}</span>` : ''}${task?.status ? html`<span class="v2-status">${task.status}</span>` : ''}${sig ? prLine(sig) : ''}</div>
      <h1>${title}</h1>
      ${task?.parent ? html`<p class="v2-parent">↳ <span class="v2-key">${task.parent}</span> ${task.parent_title ?? ''}</p>` : ''}
      <div class="v2-ticket-act">${task ? action(task, kind, agent, now, sig) : ''}<a class="v2-link" href="/v1#/t/${encodeURIComponent(project.slug)}/${encodeURIComponent(id)}" title="Sessions, tokens and the flow in time">More in v1</a></div>
    </header>
    ${agent ? html`<p class="v2-note">${playbookLabel(agent.playbook ?? '') || 'An agent'} is at work on it since ${dur(Math.max(0, minutesBetween(agent.started, now)))} ago: Watch opens its conversation.</p>` : ''}
    ${error ? html`<p class="v2-warn" role="alert">The runs could not be read: ${error}</p>` : !data ? html`<p class="v2-muted">Reading the runs…</p>` : runsHtml(data)}
  </main>`;
}

function runsHtml(data) {
  if (!data.runs.length) return html`<p class="v2-empty">No playbook has run on this ticket yet.</p>`;
  const t = data.totals;
  const tiles = [
    ['Runs', String(t.runs)], ['Time', dur(t.wall_min)], ['Active', dur(t.active_min)], ['Waiting', dur(Math.max(0, t.wall_min - t.active_min))],
    ['New tokens', tok(t.tokens_new)], ['Cost', t.cost_missing ? `${usd(t.cost_usd)}+` : usd(t.cost_usd)], ['Review rounds', String(t.review_rounds)], ['Failed gates', String(t.gates_failed)], ['Returns', String(t.returns)],
  ];
  return html`<section class="v2-totals" aria-label="Totals">${tiles.map(([k, v]) => html`<div class="v2-tile"><span class="v2-tile-k">${k}</span><span class="v2-tile-v">${v}</span></div>`)}</section>
    ${t.cost_missing ? html`<p class="v2-muted">${plural(t.cost_missing, 'session')} without a known cost: the cost shown is a floor.</p>` : ''}
    <h2 class="v2-h2">Runs</h2>
    <ol class="v2-runs">${data.runs.map(runHtml)}</ol>`;
}

function runHtml(r) {
  const cost = r.cost_missing ? `${money(r.cost_usd)}+` : money(r.cost_usd);
  const facts = [day(r.started), dur(r.wall_min), `active ${dur(r.active_min)}`, `waiting ${dur(r.wait_min)}`, `${tok(r.tokens_new)} tokens`, cost, plural(r.sessions, 'session')];
  const eff = [r.review_rounds ? plural(r.review_rounds, 'review round') : null, r.gates_failed ? plural(r.gates_failed, 'failed gate') : null, r.returns ? plural(r.returns, 'return') : null].filter(Boolean);
  return html`<li class="v2-run-row">
    <div class="v2-card-top"><strong>${playbookLabel(r.playbook)}</strong><span class="v2-badge v2-badge-${STATUS_CLASS[r.status] ?? 'muted'}">${r.status}</span><span class="v2-muted">${r.folder}</span></div>
    <p class="v2-run-facts">${facts.join(' · ')}</p>
    ${eff.length ? html`<p class="v2-run-eff">${eff.join(' · ')}</p>` : ''}
    ${r.phases.length ? html`<ol class="v2-phases" aria-label="Phases">${r.phases.map((p) => html`<li class="v2-phase v2-phase-${PHASE_CLASS[p.status] ?? 'muted'}" title="${p.status}${p.failed ? `, ${p.failed} failed gate` : ''}">${p.title}${p.failed ? html` <span aria-hidden="true">!</span>` : ''}</li>`)}</ol>` : ''}
    ${r.verdict ? html`<p class="v2-muted">${r.verdict}</p>` : ''}
  </li>`;
}
