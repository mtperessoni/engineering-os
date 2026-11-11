// #/agents (plan 049 slice 1): every agent on one screen, the first tab of Sessions. The rows and the actions' rules are
// ui/agents.js; this draws them. A driven agent is followed and answered in Live; a VS Code one opens in VS Code.
import { dur, plural, tok, usd } from '../../../shared/format.mjs';
import { folderName, projName } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { FILTERS, agentFilter, agentRows, agentsNote, agentsSummary, bulkTargets, picked } from '../ui/agents.js';
import { driveJobs, driveState } from '../ui/drive.js';
import { empty, href, link, openBtn, pill } from '../ui/parts.js';

const enc = encodeURIComponent;
const FILTER_WORDS = { all: 'All', needs: 'Needs you', signal: 'Signals', working: 'Working' };
// What each signal says on a row; the whole alert is in Alerts.
const SIGNAL_WORDS = { 'ALR-STUCK': 'stuck', 'ALR-RED': 'red check', 'ALR-AGENT': 'subagent failed', 'ALR-CONTEXT': 'context high', 'ALR-WAITING': 'waiting long', 'ALR-BUDGET': 'over budget' };

function statePill(r) {
  if (r.state === 'needs') return pill('waiting', 'waits for you');
  if (r.state === 'signal') return pill('partial', 'needs a look');
  if (r.state === 'working') return pill('busy', 'working');
  if (r.state === 'ended') return r.driven ? pill(...driveState(r.job)) : pill('ended', 'finished');
  return pill('dormant', 'idle');
}

function row(r, on) {
  const task = r.subject ? link(href.ticket(r.project, r.subject), r.subject) : html`<span class="muted">no task yet</span>`;
  const where = [r.project ? projName(r.project) : '', folderName(r.cwd)].filter(Boolean).join(' · ');
  const spend = r.driven ? (r.cost != null ? usd(r.cost) : '') : r.tokens != null ? `${tok(r.tokens)} tokens` : '';
  const facts = [r.ran != null ? `${dur(r.ran)} running` : '', spend, r.last ? `last ${r.last}` : ''].filter(Boolean);
  const live = r.driven && r.state !== 'ended';
  const pick = live ? html`<input type="checkbox" class="agent-pick" data-agent-pick="${r.id}" data-key="agent-pick-${r.id}" aria-label="Select ${r.name}"${on ? ' checked' : ''}>` : html`<span class="agent-pick" aria-hidden="true"></span>`;
  const acts = live
    ? html`${r.job.state === 'working' ? html`<button class="chip" data-drive-interrupt="${r.id}" title="Stop this turn; it waits for your next message">⏸ Interrupt</button>` : ''}<button class="chip" data-drive-stop="${r.id}" title="Stop the claude process the cockpit started">■ Stop</button>`
    : r.driven ? '' : openBtn(r.session);
  return html`<li class="agent ${r.state}">
    ${pick}
    <div class="agent-main"><div class="agent-name">${link(`#/live/${enc(r.id)}`, r.name)} <span class="tag">${r.driven ? 'driven here' : 'VS Code'}</span></div>
      <div class="agent-what">${task}${where ? html` <span class="muted">· ${where}</span>` : ''}</div>
      ${facts.length ? html`<div class="stats">${facts.join(' · ')}</div>` : ''}</div>
    <div class="agent-state">${statePill(r)}${r.signals.map((id) => html` <a class="tag warn" href="#/alerts" title="${id}: see Alerts">${SIGNAL_WORDS[id] ?? id}</a>`)}</div>
    <div class="agent-act"><span class="muted fs-12" data-drive-status="${r.id}"></span>${acts}</div>
  </li>`;
}

/** The Agents tab. */
export function viewAgents({ now = Date.now() } = {}) {
  const all = agentRows({ jobs: driveJobs(), sessions: S.snap?.sessions ?? [], alerts: S.snap?.alerts ?? [], now });
  const sum = agentsSummary(all);
  const f = agentFilter();
  const rows = f === 'all' ? all : all.filter((r) => r.state === f);
  const count = { all: sum.total, needs: sum.needs, signal: sum.signal, working: sum.working };
  const seg = html`<div class="seg" role="group" aria-label="Show">${FILTERS.map((k) => html`<button class="${f === k ? 'on' : ''}" data-agent-filter="${k}" data-key="agent-filter-${k}" aria-pressed="${f === k ? 'true' : 'false'}">${FILTER_WORDS[k]} <span class="count">${count[k]}</span></button>`)}</div>`;
  const targets = bulkTargets(all);
  const driven = all.some((r) => r.driven && r.state !== 'ended');
  const bulk = driven ? html`<div class="agents-bulk" role="group" aria-label="The agents you picked">
      <span class="muted fs-12">${targets.length ? `${plural(targets.length, 'agent')} picked` : 'Pick the agents driven here to act on them together'}</span>
      <button class="chip" data-agents-bulk="interrupt"${targets.some((r) => r.job?.state === 'working') ? '' : ' disabled'}>⏸ Interrupt</button>
      <button class="chip" data-agents-bulk="stop"${targets.length ? '' : ' disabled'}>■ Stop</button>
      <span class="muted fs-12" role="status" id="agents-status">${agentsNote()}</span></div>` : '';
  const sub = sum.total
    ? `${plural(sum.total, 'agent')}: ${sum.needs} wait for you, ${sum.signal} with a signal, ${sum.working} working${sum.cost ? ` · ${usd(sum.cost)} spent by the ones driven here` : ''}. In the order they started.`
    : 'No agent is running.';
  const list = rows.length ? html`<ul class="agents">${rows.map((r) => row(r, picked().has(r.id)))}</ul>`
    : sum.total ? empty(`No agent in ${FILTER_WORDS[f]} now.`)
      : html`<div class="empty">Nothing is running. <a class="btn primary" href="#/new">＋ Start work</a></div>`;
  return html`<div class="page-head"><div><h1 tabindex="-1">Agents</h1><div class="sub">${sub}</div></div>
    <div class="actions"><a class="btn primary" href="#/new">＋ Start work</a></div></div>
    <div class="filters">${seg}</div>${bulk}${list}`;
}
