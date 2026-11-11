// The left rail: the four sections (plan 044 slice 3, D9: Inbox, Work, Sessions, Insights, sections.js), one Start
// work button (D10), the snapshot's age; the tabs of a section on top of its views; and the search suggestions.
import { pipelineResult } from '../../../shared/pipeline.mjs';
import { SECTION_OF } from '../../../shared/stages.mjs';
import { clock } from '../clock.js';
import { alertsToLook, lastSeenAt, nowInbox, projName } from '../derive.js';
import { html } from '../html.js';
import { SECTIONS, sectionOf } from '../sections.js';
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

/** The badge of each view, by its address: a section shows the badges of its views, so none is lost (D9). */
function badges() {
  const s = S.snap;
  const top = alertsToLook(s, lastSeenAt()).length; // the same alerts as Now's "Needs a look"
  const needs = nowInbox().counts.answer; // plan 023: the same number as Now's header and the tab title
  const waitingRuns = (s.runs ?? []).filter((r) => pipelineResult(r) === 'waiting').length;
  // Plan 037: the tickets whose pipeline waits for the owner, as #/pipeline's "Waits for you" counts them.
  const yours = (s.subjects ?? []).filter((r) => !r.alias_of && r.delivery?.holder === 'you' && r.delivery.at !== 'done' && SECTION_OF[r.work_state] === 'active').length;
  return {
    '#/': needs ? html`<span class="badge" title="to answer">${needs}</span>` : '',
    '#/alerts': top ? html`<span class="badge critical" title="alerts to look at">${top}</span>` : '',
    '#/pipeline': yours ? html`<span class="badge" title="tickets waiting for you">${yours}</span>` : '',
    '#/live': liveBadge(),
    '#/playbook-runs': waitingRuns ? html`<span class="badge" title="runs waiting for you">${waitingRuns}</span>` : '',
  };
}

// By name, so a project never moves under the pointer when a session opens or works (plan 033).
const byName = (list) => [...list].sort((a, b) => projName(a.id).localeCompare(projName(b.id)) || a.id.localeCompare(b.id));

/** The projects under the sections (plan 047 D11, the owner's ask; ba3103b had moved them to Work's tabs only): by name,
 *  each with its open sessions; one with no work and no session is technical detail. Work's tabs keep them too. */
function projectsGroup(route) {
  const current = sectionOf(route).head === 'p' ? `#/p/${String(route).split('/')[2] ?? ''}` : null;
  const one = (p) => {
    const to = href.project(p.id);
    const a = html`<a class="nav-item${to === current ? ' active' : ''}" href="${to}"${to === current ? html` aria-current="page"` : ''}><span class="nav-ico" aria-hidden="true">◧</span><span class="grow">${
      projName(p.id)}</span>${p.live ? html`<span class="badge live" title="open sessions">${p.live}</span>` : ''}</a>`;
    return p.subjects || p.live ? a : html`<div class="tech">${a}</div>`;
  };
  return html`<nav class="nav-group" aria-label="Projects"><h4>Projects</h4>${byName(S.snap.projects).map(one)}</nav>`;
}

/** The rail for the current route, and the search suggestions (option elements). */
export function rail(route) {
  const s = S.snap;
  const at = sectionOf(route).section;
  const b = badges();
  const item = (x) => html`<a class="nav-item${x === at ? ' active' : ''}" href="${x.home}"${x === at ? html` aria-current="true"` : ''}><span class="nav-ico" aria-hidden="true">${
    x.ico}</span><span class="grow">${x.label}</span>${x.tabs.map((t) => b[t.to] ?? '')}</a>`;
  const nav = html`
    <div class="brand"><div class="brand-mark" aria-hidden="true">◎</div><div>Cockpit<small>your agents, live</small></div></div>
    <a class="btn primary rail-start" href="#/new">＋ Start work</a>
    <nav class="nav-group" aria-label="Sections">${SECTIONS.map(item)}</nav>
    ${projectsGroup(route)}
    <div class="rail-foot">Updated ${clock(s.generated)}${s.skipped.length ? tech(html` · <span title="${
      s.skipped.map((x) => `${x.file}: ${x.error}`).join('\n')}">${s.skipped.length} file(s) skipped</span>`) : ''}<br>Reads your work; changes only what you start or mark here · on this machine only</div>`;
  const opts = [...s.subjects.map((x) => x.title ?? x.subject), ...s.sessions.filter((x) => x.name).map((x) => x.name)];
  const options = [...new Set(opts)].slice(0, 800).map((o) => html`<option value="${o}">`);
  return { nav, options };
}

/** The tabs of the section an address sits in, on top of its view; '' on a detail page, in Focus and in the compact
 *  panel. Work's tabs end with the projects, each with its open sessions, as the rail listed them (D2). */
export function sectionTabs(route) {
  const { section, tab, strip, head } = sectionOf(route);
  if (!strip) return '';
  const b = badges();
  // The tab is the page itself only at its own address; on a tab of its view (#/runs, #/insights/tokens, #/live/<id>) it
  // is the current one of the section, not the page (review 3).
  const here = String(route || '#/') === '#' ? '#/' : String(route || '#/');
  const link = (to, label, on, badge = '') => html`<a href="${to}" class="${on ? 'on' : ''}"${on ? html` aria-current="${here === to ? 'page' : 'true'}"` : ''}>${label}${badge ? html` ${badge}` : ''}</a>`;
  const tabs = section.tabs.map((t) => link(t.to, t.label, t === tab, b[t.to] ?? ''));
  let projects = '';
  if (section.label === 'Work') {
    const current = head === 'p' ? `#/p/${String(route).split('/')[2] ?? ''}` : null; // the address after redirectOf: by folder
    const one = (p) => {
      const to = href.project(p.id);
      const a = link(to, projName(p.id), to === current, p.live ? html`<span class="badge live" title="open sessions">${p.live}</span>` : '');
      return p.subjects || p.live ? a : html`<span class="tech">${a}</span>`;
    };
    // A group of its own, so a screen reader hears "Projects" and not more tabs of Work (review 3).
    projects = html`<span class="section-projects" role="group" aria-label="Projects"><span class="section-sub" aria-hidden="true">Projects</span>${byName(S.snap.projects).map(one)}</span>`;
  }
  return html`<nav class="ana-tabs section-tabs" aria-label="${section.label}">${tabs}${projects}</nav>`;
}
