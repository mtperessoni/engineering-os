// The left rail: views, projects, the snapshot's age; and the search suggestions. The views (plan 023 slice 7, D6; New session, plan 025): Now, New session,
// Live (plan 038), Work (its board and its Topics), Alerts, Insights (Analytics and Tokens), Crons.
import { pipelineResult } from '../../../shared/pipeline.mjs';
import { SECTION_OF } from '../../../shared/stages.mjs';
import { clock } from '../clock.js';
import { alertsToLook, lastSeenAt, nowInbox, projName } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { driveJobs } from '../ui/drive.js';
import { href, tech } from '../ui/parts.js';

// Live: the driven sessions that wait for the owner; a dot while one works and none waits.
function liveBadge() {
  const jobs = driveJobs();
  const waiting = jobs.filter((j) => j.state === 'idle').length;
  if (waiting) return html`<span class="badge" title="driven sessions waiting for you">${waiting}</span>`;
  return jobs.some((j) => j.state === 'working') ? html`<span class="badge live" title="a driven session is working">●</span>` : '';
}

/** The rail for the current route, and the search suggestions (option elements). */
export function rail(route) {
  const s = S.snap;
  const on = (h) => route === h || (h !== '#/' && route.startsWith(`${h}/`));
  const item = (h, ico, text, right = '', also = '') => html`<a class="nav-item${on(h) || (also && on(also)) ? ' active'
    : ''}" href="${h}"><span class="nav-ico" aria-hidden="true">${ico}</span><span class="grow">${text}</span>${right}</a>`;
  const top = alertsToLook(s, lastSeenAt()).length; // the same alerts as Now's "Needs a look"
  const needs = nowInbox().counts.answer; // plan 023: the same number as Now's header and the tab title
  const waitingRuns = (s.runs ?? []).filter((r) => pipelineResult(r) === 'waiting').length;
  // Plan 037: the tickets whose pipeline waits for the owner, as #/pipeline's "Waits for you" counts them.
  const yours = (s.subjects ?? []).filter((r) => !r.alias_of && r.delivery?.holder === 'you' && r.delivery.at !== 'done' && SECTION_OF[r.work_state] === 'active').length;
  // By name, so a project never moves under the pointer when a session opens or works (plan 033).
  const projects = [...s.projects].sort((a, b) => projName(a.id).localeCompare(projName(b.id)) || a.id.localeCompare(b.id));
  // A project is named by its repositories; its opaque id says nothing to the owner (plan 032).
  const projItem = (p) => item(href.project(p.id), '◧', projName(p.id), p.live ? html`<span class="badge live" title="open sessions">${p.live}</span>` : '');
  const nav = html`
    <div class="brand"><div class="brand-mark" aria-hidden="true">◎</div><div>Cockpit<small>your agents, live</small></div></div>
    <nav class="nav-group" aria-label="Views"><h4>Views</h4>
      ${item('#/', '◉', 'Now', needs ? html`<span class="badge" title="to answer">${needs}</span>` : '')}
      ${item('#/new', '＋', 'New session')}
      ${item('#/live', '◍', 'Live', liveBadge())}
      ${item('#/work', '▦', 'Work')}
      ${item('#/pipeline', '⇶', 'Pipeline', yours ? html`<span class="badge" title="tickets waiting for you">${yours}</span>` : '')}
      ${item('#/playbook-runs', '▣', 'Playbooks', waitingRuns ? html`<span class="badge" title="runs waiting for you">${waitingRuns}</span>` : '', '#/runs')}
      ${item('#/alerts', '⚑', 'Alerts', top ? html`<span class="badge critical">${top}</span>` : '')}
      ${item('#/insights', '◔', 'Insights')}
      ${item('#/crons', '⟳', 'Crons')}
    </nav>
    <nav class="nav-group" aria-label="Projects"><h4>Projects</h4>${projects.map((p) => (p.subjects || p.live ? projItem(p) : html`<div class="tech">${projItem(p)}</div>`))}</nav>
    <div class="rail-foot">Updated ${clock(s.generated)}${s.skipped.length ? tech(html` · <span title="${
      s.skipped.map((x) => `${x.file}: ${x.error}`).join('\n')}">${s.skipped.length} file(s) skipped</span>`) : ''}<br>Reads your work; changes only what you start or mark here · on this machine only</div>`;
  const opts = [...s.subjects.map((x) => x.title ?? x.subject), ...s.sessions.filter((x) => x.name).map((x) => x.name)];
  const options = [...new Set(opts)].slice(0, 800).map((o) => html`<option value="${o}">`);
  return { nav, options };
}
