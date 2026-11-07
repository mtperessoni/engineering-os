// A project: its board, new work per day, friction over time.
import { dur, plural, tok } from '../../../shared/format.mjs';
import { analytics } from '../api.js';
import { anaHref, trend } from './analytics.js';
import { dayOf, lastDays } from '../../../shared/time.mjs';
import { stackedBars } from '../charts/bars.js';
import { ago } from '../clock.js';
import { laneOfRow, projName } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { card, empty, kpi, link, pill, projBadge, tipAttr } from '../ui/parts.js';
import { board, boardControls } from '../ui/work.js';

/** The project's progress, consumption, rework and efficiency over the analytics range, with a link to the whole page
 *  for this project (CKP-ANA-12); a note when the analytics cannot be read. */
async function projectKpis(id) {
  const days = S.anaDays;
  let a;
  try { a = await analytics(days, id); } catch (e) { return html`<div class="notice">Analytics unavailable: ${e.message}</div>`; }
  const c = a.kpis.current, p = a.kpis.previous;
  const rate = (x) => (x == null ? '—' : `${Math.round(100 * x)} %`);
  const range = days === 1 ? 'today' : `last ${days} days`;
  return card(html`Analytics · ${range}`, html`<div class="grid g-kpi">
      ${kpi('Tasks worked on', String(c.tasks), `${c.tasks_finished} finished · ${c.tasks_open} in progress · ${trend(c.tasks, p.tasks, days)}`)}
      ${kpi('New tokens', tok(c.tokens_new_total), `${plural(c.sessions, 'session')} · ${tok(c.per_hour)} per active hour · ${tok(c.tokens_per_commit)} per commit · ${
        trend(c.tokens_new_total, p.tokens_new_total, days)}`)}
      ${kpi('Per finished task', tok(c.tokens_per_task.median), `median of ${plural(c.tokens_per_task.n, 'task')} · lead time ${dur(c.lead_min.median == null ? null
        : Math.round(c.lead_min.median))}`)}
      ${kpi('Tasks with rework', rate(c.task_rework_rate), `${plural(c.backflows, 'move')} back · ${c.tasks_restarted} ran again · sessions with rework ${
        rate(c.rework_rate)} (before: ${rate(p.rework_rate)}) · friction ${rate(c.friction_rate)}`)}
    </div>`, { right: link(anaHref('', id), 'Open the analytics of this project') });
}

export async function viewProject(id) {
  const s = S.snap;
  const p = s.projects.find((x) => x.id === id);
  if (!p) return empty(`No project ${id}.`);
  const all = s.subjects.filter((r) => r.project === id && !r.alias_of);
  const rows = all.filter((r) => S.adhoc || S.details || r.kind !== 'adhoc');
  const lanes = all.map(laneOfRow);
  const count = (k) => lanes.filter((l) => l === k).length;
  const days = lastDays(14);
  const ses = s.sessions.filter((x) => x.project === id);
  const daily = days.map((d) => { const xs = ses.filter((x) => dayOf(x.started) === d); return { label: d.slice(5),
    values: { fresh: xs.reduce((n, x) => n + (x.tokens_new ?? 0), 0) } }; });
  const reads = ses.filter((x) => days.includes(dayOf(x.started))).reduce((n, x) => n + (x.tokens_by?.cache_read ?? 0), 0);
  const flags = ['last_check_red', 'agent_error', 'denied', 'interrupted', 'compacted', 'no_check_after_edit'];
  const heatMax = Math.max(1, ...flags.flatMap((f) => days.map((d) => ses.filter((x) => dayOf(x.started) === d && x.flags.includes(f)).length)));
  const heat = html`<div class="heat" style="grid-template-columns: max-content repeat(${days.length}, minmax(14px, 1fr))"><span></span>${
    days.map((d) => html`<span class="day">${d.slice(8)}</span>`)}${flags.map((f) => html`<span class="lbl">${f.replaceAll('_', ' ')}</span>${
      days.map((d) => { const n = ses.filter((x) => dayOf(x.started) === d && x.flags.includes(f)).length; return html`<span class="cell" style="${n
        ? html`background:color-mix(in srgb, var(--s1) ${20 + Math.round((80 * n) / heatMax)}%, var(--surface-2))` : ''}" ${tipAttr([`${n} session(s)`, `${
          f.replaceAll('_', ' ')} · ${d}`])}></span>`; })}`)}</div>`;
  return html`
    <div><div class="crumbs">${link('#/', 'Now')} / project</div>
    <div class="hero"><div><h1>${projName(id)}</h1><div class="status-text">${count('working') ? html`${pill('busy', `${count('working')} working`)}` : ''}${
      count('needs') ? pill('idle', `${count('needs')} need you`) : ''}${count('stalled') ? pill('partial', `${count('stalled')} stalled`) : ''}${
        count('finished') ? pill('done', `${count('finished')} finished`) : ''}<span class="muted">${plural(all.length,
          'subject')} · last activity ${ago(p.last)}</span></div>
    <div class="meta">${p.registered ? '' : 'Work whose folder matches no registered project. '}${p.repos?.length ? html`Repositories: ${
      p.repos.map((r) => (r.name !== r.key ? `${r.key} · ${r.name}` : r.key)).join(', ')}. ` : ''}${p.lessons ? html`${plural(p.lessons,
        'lesson')} waiting for triage in the Vault inbox.` : ''} ${projBadge(id)}</div></div></div></div>
    ${await projectKpis(id)}
    ${boardControls(false)}
    ${board(rows)}
    <div class="grid g-2">
      ${card('New work per day', stackedBars(daily, [{ key: 'fresh', name: 'new tokens', color: 'var(--s1)' }]),
        { hint: html`last 14 days · plus ${tok(reads)} tokens of context re-read from cache` })}
      <div class="tech">${card('Friction over time', heat, { hint: 'sessions with each flag, by day started' })}</div>
    </div>`;
}
