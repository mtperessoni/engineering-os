// @ts-check
// Plan 063 S1: the v2 board, a pure function of the snapshot and the page's state (the cockpit's Rule 4). It draws the
// tracker board's own columns in its order (shared/columns.mjs) with the owner's tasks, the source's state, and the
// columns after review folded into Later. main.js owns the DOM and the events.
import { html } from '../js/html.js';
import { boardColumns, kindOf, sprintFilter } from '../../shared/columns.mjs';
import { dur, plural } from '../../shared/format.mjs';
import { minutesBetween } from '../../shared/time.mjs';
import { playbookFor } from '../../shared/play.mjs';
import { playbookLabel } from './play.js';

/** @typedef {{project?: string|null, later?: boolean, refreshing?: boolean, sprint?: string|null}} UI */
const KIND_LABEL = { bug: 'Bug', story: 'Story', task: 'Task', subtask: 'Subtask' };

const tracked = (s) => s && s.source && s.state !== 'none';
const SOURCE_NAME = { jira: 'Jira', clickup: 'ClickUp', plans: 'Plans' };

/** The project on screen: the one asked for (by its address or id), else the first whose source lists tasks. Null when
 *  no project has a task source. */
export function pickProject(snap, asked) {
  const withSource = (snap.sources ?? []).filter(tracked).map((s) => s.project);
  const known = (id) => withSource.includes(id);
  const byAddress = (snap.projects ?? []).find((p) => p.slug === asked || p.id === asked)?.id;
  if (byAddress && known(byAddress)) return byAddress;
  return withSource[0] ?? null;
}

/** @param {{snap: any, ui: UI, now: number, agents?: Map<string, any>}} args */
export function viewBoard({ snap, ui, now, agents = new Map() }) {
  const id = pickProject(snap, ui.project ?? null);
  if (!id) return html`<main class="v2-main" id="main"><p class="v2-empty">No project has a task source yet. Bind one in its project.yaml (bindings.tracker), as docs/guides/configure-projects.md says.</p></main>`;
  const project = (snap.projects ?? []).find((p) => p.id === id) ?? { id, slug: id, name: id };
  const src = (snap.sources ?? []).find((s) => s.project === id);
  return html`${top(snap, project, src, ui, now)}${strip(agents, now)}<main class="v2-main" id="main">${body(project, src, ui, agents, now)}</main>`;
}

/** Plan 063 S2: the agents at work now, one chip each, opening its live panel. */
function strip(agents, now) {
  const list = [...new Map([...agents.values()].map((a) => [a.id, a])).values()];
  if (!list.length) return '';
  return html`<nav class="v2-strip" aria-label="Agents running">${list.map((a) => html`<button type="button" class="v2-agent" data-v2-watch="${a.id}"><span class="v2-pulse" aria-hidden="true"></span><span class="v2-key">${a.ticket}</span> ${a.playbook ?? 'session'} · ${dur(Math.max(0, minutesBetween(a.started, now)))}</button>`)}</nav>`;
}

function top(snap, project, src, ui, now) {
  const options = (snap.sources ?? []).filter(tracked).map((s) => {
    const p = (snap.projects ?? []).find((x) => x.id === s.project) ?? { slug: s.project, name: s.project };
    return html`<option value="${p.slug}" ${p.slug === project.slug ? html`selected` : ''}>${p.name ?? p.slug}</option>`;
  });
  return html`<header class="v2-top">
    <a class="v2-brand" href="/v2">Cockpit</a>
    <label class="v2-pick"><span class="v2-sr">Project</span><select data-v2-project aria-label="Project">${options}</select></label>
    <p class="v2-source">${sourceLine(src, now)}</p>
    <button class="v2-btn" type="button" data-v2-refresh ${ui.refreshing ? html`disabled` : ''}>${ui.refreshing ? 'Syncing…' : 'Refresh'}</button>
    <a class="v2-link" href="/" title="The cockpit as it was">v1</a>
  </header>`;
}

function sourceLine(src, now) {
  const name = SOURCE_NAME[src.source] ?? src.source;
  const where = src.where ? ` · ${src.where}` : '';
  if (src.state === 'not_connected') return html`<span class="v2-dot v2-dot-bad"></span>${name}${where} · not connected`;
  const ago = src.synced ? `synced ${dur(Math.max(0, minutesBetween(src.synced, now)))} ago` : 'read live';
  const failed = src.state === 'failed' ? html` · <span class="v2-warn">last read failed: ${src.error}</span>` : '';
  return html`<span class="v2-dot ${src.state === 'ok' ? 'v2-dot-ok' : 'v2-dot-bad'}"></span>${name}${where} · ${ago}${failed}`;
}

function body(project, src, ui, agents, now) {
  if (src.state === 'not_connected') {
    return html`<section class="v2-connect"><h1>Connect ${project.name ?? project.slug}</h1><p>${src.error}</p>
      <ol>${src.steps.map((s) => html`<li class="${s.done ? 'v2-step-done' : ''}">${s.done ? '✓ ' : ''}${s.text}</li>`)}</ol></section>`;
  }
  // Plan 063 S1b: subtasks stay their own cards here (v1 folds them), each in its own status's column.
  const sp = sprintFilter(src.tasks ?? [], ui.sprint ?? 'active');
  const b = boardColumns({ columns: src.columns ?? [], tasks: sp.tasks });
  const note = src.columns_error ? html`<p class="v2-note">The board's columns could not be read (${src.columns_error}); the status categories stand in.</p>` : '';
  const total = b.columns.reduce((n, c) => n + c.cards.length, 0);
  const shown = ui.later ? [...b.columns, ...b.later] : b.columns;
  const toggle = b.later.length ? html`<button class="v2-later" type="button" data-v2-later aria-expanded="${ui.later ? 'true' : 'false'}">${ui.later ? 'Hide later' : 'Later'} <span class="v2-count">${b.laterCount}</span></button>` : '';
  return html`${note}<div class="v2-board-head"><h1>${plural(total, 'task')} on your side</h1>${sprintSwitch(sp)}${toggle}</div>
    <div class="v2-board" role="list">${shown.map((c) => column(c, project, b.columns.includes(c), agents, now))}</div>`;
}

/** Active sprint, Backlog, All, as Jira has them; none for a source without sprints. */
function sprintSwitch(sp) {
  if (!sp.hasSprints) return '';
  const label = { active: sp.sprints.length ? `Active sprint · ${sp.sprints.join(', ')}` : 'Active sprint', backlog: 'Backlog', all: 'All' };
  return html`<div class="v2-seg" role="group" aria-label="Sprint">${['active', 'backlog', 'all'].map((v) => html`<button type="button" class="v2-seg-btn" data-v2-sprint="${v}" aria-pressed="${sp.view === v ? 'true' : 'false'}">${label[v]} <span class="v2-count">${sp.counts[v]}</span></button>`)}</div>`;
}

function column(c, project, mine, agents, now) {
  return html`<section class="v2-col${mine ? '' : ' v2-col-later'}" role="listitem" aria-label="${c.name}">
    <h2 class="v2-col-head"><span>${c.name}</span><span class="v2-count">${c.cards.length}</span></h2>
    <ul class="v2-cards">${c.cards.map((t) => card(t, project, agents.get(String(t.id).toUpperCase()) ?? null, now))}</ul></section>`;
}

/** Plan 063 S2: the card's one action: the agent at work (watch it), else play; a subtask plays through its story. */
function action(t, kind, agent, now) {
  if (agent) return html`<button type="button" class="v2-run" data-v2-watch="${agent.id}"><span class="v2-pulse" aria-hidden="true"></span>${agent.playbook ?? 'agent'} · ${dur(Math.max(0, minutesBetween(agent.started, now)))}<span class="v2-run-watch">Watch</span></button>`;
  if (kind === 'subtask') return html`<button type="button" class="v2-play v2-play-sub" data-v2-play="${t.id}" title="A subtask runs through its story">▶ via story</button>`;
  return html`<button type="button" class="v2-play" data-v2-play="${t.id}">▶ ${playbookLabel(playbookFor(t))}</button>`;
}

/** A key that opens the tracker, or plain text when its address is unknown. */
const keyLink = (id, url, cls = 'v2-key') => (url ? html`<a class="${cls}" href="${url}" target="_blank" rel="noopener noreferrer" title="Open in the tracker">${id}</a>` : html`<span class="${cls}">${id}</span>`);
/** The parent's address: the child's with its key swapped, as tracker-sync writes `/browse/<key>`. */
const parentUrl = (t) => (t.url && t.parent ? String(t.url).replace(/[^/]+$/, encodeURIComponent(t.parent)) : null);

function card(t, project, agent, now) {
  const ticket = `/#/t/${encodeURIComponent(project.slug)}/${encodeURIComponent(t.id)}`;
  const kind = kindOf(t);
  const subs = t.subtask_keys?.length ? html`<span class="v2-chip">${plural(t.subtask_keys.length, 'subtask')}</span>` : '';
  const story = kind === 'subtask' && t.parent
    ? html`<p class="v2-parent"><span aria-hidden="true">↳ </span>${keyLink(t.parent, parentUrl(t), 'v2-key v2-key-parent')} <span class="v2-parent-title">${t.parent_title ?? ''}</span></p>` : '';
  return html`<li class="v2-card v2-k-${kind}">
    <div class="v2-card-top">
      ${keyLink(t.id, t.url)}
      <span class="v2-kind v2-kind-${kind}">${KIND_LABEL[kind]}</span>
      ${t.type && t.type.toLowerCase() !== KIND_LABEL[kind].toLowerCase() ? html`<span class="v2-chip">${t.type}</span>` : ''}
      ${t.priority ? html`<span class="v2-chip v2-prio">${t.priority}</span>` : ''}
    </div>
    ${story}
    <a class="v2-title" href="${ticket}">${t.title ?? t.id}</a>
    <div class="v2-card-foot"><span class="v2-status">${t.status ?? ''}</span>${subs}</div>
    <div class="v2-card-act">${action(t, kind, agent, now)}</div>
  </li>`;
}
