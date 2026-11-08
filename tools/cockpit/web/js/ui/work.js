// Blocks about work items: alert lists and the "Recent only" switch. The board is ui/taskboard.js, its filters ui/tasklist.js.
import { limitsOf } from '../../../shared/topics.mjs';
import { ago } from '../clock.js';
import { projName, sesName } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { empty, href, pageOf, sevBadge, tech } from './parts.js';

export function alertList(all, key = 'alerts') {
  const { items: list, pager } = pageOf(key, all);
  return html`${alertRows(list)}${pager}`;
}

export function alertRows(list) {
  if (!list.length) return empty('Nothing needs a look.');
  const ses = new Map(S.snap.sessions.map((x) => [x.id, x]));
  return html`<div class="list">${list.map((a) => {
    const target = a.run ? href.run(a.run) : a.session ? href.session(a.session) : a.subject ? href.ticket(a.project, a.subject) : href.project(a.project);
    return html`<a class="row" href="${target}">${sevBadge(a.severity)}<div class="main"><div class="title">${a.title}</div><div class="meta"><span>${
      projName(a.project)}</span>${a.subject ? html`<span class="sep">${a.subject}</span>` : ''}${a.session ? html`<span class="sep">${
        sesName(ses.get(a.session) ?? { id: a.session })}</span>` : ''}${
          tech(html`<span class="sep mono">${a.id}</span>`)}</div></div><div class="side">${ago(a.since)}</div></a>`;
  })}</div>`;
}

/** The "Recent only" switch (owner request, 2026-11-08), on Now and the boards: on by default, kept per browser. */
export function recentChip() {
  const h = limitsOf(S.snap).recentHours;
  const tip = S.recent ? `Showing work active in the last ${h} h; topics you resolved are hidden. Click for everything.`
    : `Showing everything. Click to keep only work active in the last ${h} h, without the topics you resolved.`;
  return html`<button class="chip${S.recent ? ' on' : ''}" data-recent aria-pressed="${String(S.recent)}" title="${tip}">${S.recent ? '✓ ' : ''}Recent only</button>`;
}
