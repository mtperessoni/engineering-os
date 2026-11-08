// New tokens hour by hour (plan 033): today stacked by project, in words first; yesterday on request. Pure markup over GET
// /api/hours (tools/cockpit/hours.mjs). The colour follows the project (alphabetical), never its rank; past six, Other.
import { plural, tok } from '../../../shared/format.mjs';
import { stackedBars } from '../charts/bars.js';
import { projName } from '../derive.js';
import { html } from '../html.js';
import { shown } from '../state.js';
import { card, empty, reveal } from './parts.js';

const COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];
const hourLabel = (h) => `${String(h).padStart(2, '0')}:00`;

/** `order`: the list that gives each project its colour, shared with the other charts of the page. */
function seriesOf(projects, order) {
  const main = projects.filter((p) => order.indexOf(p) < COLORS.length).map((p) => ({ key: p, name: projName(p), color: COLORS[order.indexOf(p)] }));
  return main.length < projects.length ? [...main, { key: 'other', name: 'Other', color: 'var(--muted)' }] : main;
}

/** A day's hours as chart rows; `kept`: the projects with a series of their own. */
function rowsOf(day, kept) {
  return day.hours.map((h) => {
    const values = {};
    for (const [p, n] of Object.entries(h.by_project)) { const k = kept.includes(p) ? p : 'other'; values[k] = (values[k] ?? 0) + n; }
    return { label: String(h.hour).padStart(2, '0'), values };
  });
}

const chart = (day, series, kept) => stackedBars(rowsOf(day, kept), series, { rowName: 'Hour', label: 'New tokens by hour' });

/** The card over the answer of GET /api/hours. `project`: only that project's tokens. `order`: see seriesOf. */
export function hoursCard(data, project = '', order = []) {
  if (data?.error) return card('New tokens by hour', html`<div class="notice">${data.error}</div>`);
  const projects = project ? [project] : data.projects ?? [];
  const series = seriesOf(projects, project ? projects : [...new Set([...order, ...projects])]);
  const kept = series.map((s) => s.key);
  const totalOf = (day) => (project ? day.hours.reduce((n, h) => n + (h.by_project[project] ?? 0), 0) : day.new);
  const peakOf = (day) => { const of = (h) => (project ? h.by_project[project] ?? 0 : h.new); const top = day.hours.reduce((a, b) => (of(b) > of(a) ? b : a)); return of(top) ? top.hour : null; };
  const today = totalOf(data.today);
  const peak = peakOf(data.today);
  const soFar = project ? data.so_far_by_project?.[project] ?? 0 : data.yesterday_so_far;
  const fact = (v, l) => html`<div class="fact"><b>${v}</b>${l}</div>`;
  const c = data.coverage ?? {};
  const missing = c.missing ? html`<p class="say muted note">${c.missing} of ${plural(c.sessions, 'session')} ${c.missing === 1 ? 'has' : 'have'} no transcript: ${c.missing === 1 ? 'its' : 'their'} tokens are not here.</p>` : '';
  const yesterday = totalOf(data.yesterday) ? html`<div class="mt-12">${reveal('hours-yesterday', 'yesterday')}</div>${shown('hours-yesterday')
    ? html`<h3 class="sub-h">Yesterday, ${data.yesterday.day}</h3>${chart(data.yesterday, series, kept)}` : ''}` : '';
  return card('New tokens by hour', html`<div class="facts mb-14">${fact(tok(today), 'today')}${fact(tok(soFar), 'yesterday by this hour')}${peak != null ? fact(hourLabel(peak), 'busiest hour') : ''}</div>
    ${today ? chart(data.today, series, kept) : empty('No tokens recorded today.')}${yesterday}${missing}`, { hint: 'from each message\'s own time, local' });
}
