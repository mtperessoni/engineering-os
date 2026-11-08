// The left rail: views, projects, the snapshot's age; and the search suggestions. The views (plan 023 slice 7, D6; New session, plan 025): Now, New session,
// Work (its board and its Topics), Alerts, Insights (Analytics and Tokens), Crons.
import { ms } from '../../../shared/time.mjs';
import { clock } from '../clock.js';
import { alertsToLook, lastSeenAt, nowInbox, projName, topicBuckets } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { href, projBadge, tech } from '../ui/parts.js';

/** The rail for the current route, and the search suggestions (option elements). */
export function rail(route) {
  const s = S.snap;
  const item = (h, ico, text, right = '') => html`<a class="nav-item${route === h || (h !== '#/' && route.startsWith(`${h}/`)) ? ' active'
    : ''}" href="${h}"><span class="nav-ico" aria-hidden="true">${ico}</span><span class="grow">${text}</span>${right}</a>`;
  const top = alertsToLook(s, lastSeenAt()).length; // the same alerts as Now's "Needs a look"
  const needs = nowInbox().counts.answer; // plan 023: the same number as Now's header and the tab title
  const standby = topicBuckets().standby.length;
  const waitingRuns = (s.runs ?? []).filter((r) => r.waiting).length;
  const projects = [...s.projects].sort((a, b) => (b.live - a.live) || (ms(b.last) - ms(a.last)) || a.id.localeCompare(b.id));
  const active = projects.filter((p) => p.subjects || p.live);
  const quiet = projects.filter((p) => !p.subjects && !p.live);
  // The project's short id repeats its name to the owner: shown with Details only (plan 023 slice 2).
  const projItem = (p) => item(href.project(p.id), '◧', projName(p.id), html`${tech(projBadge(p.id))}${p.live
    ? html`<span class="badge live" title="open sessions">${p.live}</span>` : ''}`);
  const nav = html`
    <div class="brand"><div class="brand-mark" aria-hidden="true">◎</div><div>Cockpit<small>your agents, live</small></div></div>
    <nav class="nav-group" aria-label="Views"><h4>Views</h4>
      ${item('#/', '◉', 'Now', needs ? html`<span class="badge" title="to answer">${needs}</span>` : '')}
      ${item('#/new', '＋', 'New session')}
      ${item('#/work', '▦', 'Work', standby ? html`<span class="badge" title="topics on standby">${standby}</span>` : '')}
      ${item('#/runs', '▣', 'Runs', waitingRuns ? html`<span class="badge" title="runs waiting for you">${waitingRuns}</span>` : '')}
      ${item('#/alerts', '⚑', 'Alerts', top ? html`<span class="badge critical">${top}</span>` : '')}
      ${item('#/insights', '◔', 'Insights')}
      ${item('#/crons', '⟳', 'Crons')}
    </nav>
    <nav class="nav-group" aria-label="Projects"><h4>Projects</h4>${active.map(projItem)}${quiet.length ? html`<div class="tech">${
      quiet.map(projItem)}</div>` : ''}</nav>
    <div class="rail-foot">Updated ${clock(s.generated)}${s.skipped.length ? tech(html` · <span title="${
      s.skipped.map((x) => `${x.file}: ${x.error}`).join('\n')}">${s.skipped.length} file(s) skipped</span>`) : ''}<br>Writes to no store · on this machine only</div>`;
  const opts = [...s.subjects.map((x) => x.title ?? x.subject), ...s.sessions.filter((x) => x.name).map((x) => x.name)];
  const options = [...new Set(opts)].slice(0, 800).map((o) => html`<option value="${o}">`);
  return { nav, options };
}
