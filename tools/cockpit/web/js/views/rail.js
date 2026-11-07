// The left rail: views, projects, the snapshot's age; and the search suggestions.
import { ms } from '../../../shared/time.mjs';
import { clock } from '../clock.js';
import { projName, sessionState } from '../derive.js';
import { esc } from '../html.js';
import { S } from '../state.js';
import { href, projBadge, tech } from '../ui/parts.js';

/** The rail for the current route, and the search suggestions (option elements). */
export function rail(route) {
  const s = S.snap;
  const item = (h, ico, text, right = '') => `<a class="nav-item${route === h || (h !== '#/' && route.startsWith(`${h}/`)) ? ' active' : ''}" href="${esc(h)}"><span class="nav-ico" aria-hidden="true">${ico}</span><span class="grow">${esc(text)}</span>${right}</a>`;
  const top = s.alerts.filter((a) => a.severity === 'critical' || a.severity === 'high').length;
  const needs = s.runs.filter((r) => r.waiting).length + s.sessions.filter((x) => sessionState(x) === 'idle').length;
  const projects = [...s.projects].sort((a, b) => (b.live - a.live) || (ms(b.last) - ms(a.last)) || a.id.localeCompare(b.id));
  const active = projects.filter((p) => p.subjects || p.live);
  const quiet = projects.filter((p) => !p.subjects && !p.live);
  const projItem = (p) => item(href.project(p.id), '◧', projName(p.id), `${projBadge(p.id)}${p.live ? `<span class="badge live" title="open sessions">${p.live}</span>` : ''}`);
  const nav = `
    <div class="brand"><div class="brand-mark" aria-hidden="true">◎</div><div>Cockpit<small>your agents, live</small></div></div>
    <nav class="nav-group" aria-label="Views"><h4>Views</h4>
      ${item('#/', '◉', 'Now', needs ? `<span class="badge" title="waiting for you">${needs}</span>` : '')}
      ${item('#/work', '▦', 'Work board')}
      ${item('#/alerts', '⚑', 'Alerts', top ? `<span class="badge critical">${top}</span>` : '')}
      ${item('#/tokens', '▤', 'Tokens')}
      ${item('#/analytics', '◔', 'Analytics')}
    </nav>
    <nav class="nav-group" aria-label="Projects"><h4>Projects</h4>${active.map(projItem).join('')}${quiet.length ? `<div class="tech">${quiet.map(projItem).join('')}</div>` : ''}</nav>
    <div class="rail-foot">Updated ${esc(clock(s.generated))}${s.skipped.length ? tech(` · <span title="${esc(s.skipped.map((x) => `${x.file}: ${x.error}`).join('\n'))}">${s.skipped.length} file(s) skipped</span>`) : ''}<br>Read-only · on this machine only</div>`;
  const opts = [...s.subjects.map((x) => x.title ?? x.subject), ...s.sessions.filter((x) => x.name).map((x) => x.name)];
  const options = [...new Set(opts)].slice(0, 800).map((o) => `<option value="${esc(o)}">`).join('');
  return { nav, options };
}
