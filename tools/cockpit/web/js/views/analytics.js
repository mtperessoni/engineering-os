// Analytics (PRD §6.8): cost, efficiency and reasons, per session and per task.
import { cut, dur, pct, plural, tok, usd } from '../../../shared/format.mjs';
import { dayOf } from '../../../shared/time.mjs';
import { KIND, table } from '../../../shared/vocab.mjs';
import { analytics, consumers, eosUsage, tokenHours } from '../api.js';
import { consumersTab } from '../ui/consumers.js';
import { hoursCard } from '../ui/hours.js';
import { eosTab } from '../ui/usage.js';
import { stackedBars } from '../charts/bars.js';
import { clock } from '../clock.js';
import { pbName, projName, projSlug, sesName, subjectTitle } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { card, empty, href, kindChip, kpi, link, pageOf, tipAttr } from '../ui/parts.js';

export const ANA_DRIVERS = table({
  agents: 'Subagents took most of the tokens: each one builds its own context.',
  context: 'The context grew large or was compacted: every turn re-reads all of it, and a compaction writes it again.',
  long: 'Many turns: each turn re-reads the whole conversation from the cache.',
  rework: 'Several red checks (tests, lint, build) before going green.',
  friction: 'Many tool errors for the calls made, denied permissions, or you stopped it.',
  chatty: 'Many of your messages in one session: steering instead of a clear brief.',
  no_result: 'A lot of new work with no commit, no file edit and no run.',
  sessions: 'The task was spread over many sessions: each one rebuilds its context.',
  retries: 'The task ran its playbook more than once.',
  reviews: 'Several review rounds.',
  wait: 'The task waited long for your answer.',
  backflows: 'The task went back more than once: tests red after a retest, a PR closed without merge, changes requested or reopened. The rework measure.',
});
export const OUTCOME = table({ done: ['ok', '✓', 'done'], delivered: ['ok', '✓', 'committed'], partial: ['partial', '◐', 'partly done'], abandoned: ['', '✕',
  'abandoned'], open: ['busy', '▶', 'in progress'], no_result: ['bad', '∅', 'no result'] });
export const outcomePill = (t) => { const [c, i, l] = OUTCOME[t.outcome] ?? ['', '?', t.outcome]; return html`<span class="pill ${c}" title="${
  t.outcome_from === 'run' ? 'from its playbook run' : 'probable, from its sessions: no playbook run'}"><span class="i" aria-hidden="true">${i}</span>${l}${
    t.outcome_from === 'run' ? '' : ' ≈'}</span>`; };
export const groupName = (g) => (KIND[g] ? KIND[g][0] : g === 'unfiled' ? 'Unfiled' : pbName(g));
export const ratioTag = (r) => (r.ratio == null ? '' : html`<span class="ana-ratio${r.outlier ? ' out' : ''}" title="${r.outlier
  ? 'above the p90 of its group' : 'against the median of its group'}">×${r.ratio >= 10 ? Math.round(r.ratio) : r.ratio.toFixed(1)}</span>`);
export const driverChips = (ds) => (ds.length ? html`<div class="rchips">${ds.map((d) => html`<span class="rc warn" ${tipAttr([d.label, d.evidence,
  ANA_DRIVERS[d.id]])}>${d.label}</span>`)}</div>` : html`<span class="muted">—</span>`);

/** "▲ 12 % vs the previous 7 days", neutral: more tokens is not always worse. */
export function trend(cur, prev, days) {
  if (cur == null || prev == null || !prev) return 'no earlier period to compare';
  const d = Math.round((100 * (cur - prev)) / prev);
  return `${d > 0 ? '▲' : d < 0 ? '▼' : '='} ${Math.abs(d)} % vs the previous ${days === 1 ? 'day' : `${days} days`}, up to this hour`;
}

/** The link to an analytics tab, of every project or of one (CKP-ANA-12). */
export const anaHref = (tab = '', project = '') => `#/insights${tab ? `/${tab}` : project ? '/overview' : ''}${project ? `/${encodeURIComponent(projSlug(project))}` : ''}`;

/** The tabs of Insights (plan 023 slice 7, D6): Analytics' views and Tokens, one screen. A tab keeps the project, except
 *  Engineering OS and Tokens, which have none. */
export function insightsTabs(tab, project = '') {
  const tabs = [['', 'Overview'], ['projects', 'Projects'], ['sessions', 'Sessions'], ['tasks', 'Tasks'], ['skills', 'Skills & agents'], ['eos', 'Engineering OS'], ['tokens', 'Tokens']];
  return html`<nav class="ana-tabs" aria-label="Insights views">${tabs.map(([k, l]) => html`<a href="${anaHref(k, k === 'eos' || k === 'tokens' ? '' : project)}" class="${
    tab === k ? 'on' : ''}" ${tab === k ? html`aria-current="page"` : ''}>${l}</a>`)}</nav>`;
}

/** "▲ 12 %": a small change against the previous period, the earlier value in the tooltip; empty without one. */
export function delta(cur, prev, fmt = String) {
  if (cur == null || prev == null || !prev) return '';
  const d = Math.round((100 * (cur - prev)) / prev);
  return html`<span class="ana-delta" title="${`before: ${fmt(prev)}`}">${d > 0 ? '▲' : d < 0 ? '▼' : '='} ${Math.abs(d)} %</span>`;
}
const rate = (x) => (x == null ? '—' : `${Math.round(100 * x)} %`);
/** "▲ 10 pp": a share's change in percentage points (20 % to 30 % is 10 points, not 50 %); empty without an earlier one. */
function deltaPoints(cur, prev) {
  if (cur == null || prev == null) return '';
  const d = Math.round(100 * (cur - prev));
  return html`<span class="ana-delta" title="${`before: ${rate(prev)}`}">${d > 0 ? '▲' : d < 0 ? '▼' : '='} ${Math.abs(d)} pp</span>`;
}

/** New tokens per day stacked by project: the colour follows the project (alphabetical), never its rank; past six, Other. */
const dayProjects = (a) => a.daily.flatMap((d) => Object.keys(d.by_project ?? {}));
function dailyByProject(a, order) {
  const COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];
  const keyOf = (p) => (order.indexOf(p) < 6 ? p : 'other');
  const here = new Set(dayProjects(a));
  const series = [...order.slice(0, 6).filter((p) => here.has(p)).map((p) => ({ key: p, name: projName(p), color: COLORS[order.indexOf(p)] })), ...(order.slice(6).some((p) => here.has(p)) ? [{ key: 'other', name: 'Other',
    color: 'var(--muted)' }] : [])];
  const rows = a.daily.map((d) => { const values = {}; for (const [p, n] of Object.entries(d.by_project ?? {})) values[keyOf(p)] = (values[keyOf(p)] ?? 0) + n;
    return { label: d.day.slice(5), values }; });
  return stackedBars(rows, series);
}

/** Friction over the range: sessions carrying each flag, by the day they started, of every project or of one. */
const FLAGS = ['last_check_red', 'agent_error', 'denied', 'interrupted', 'compacted', 'no_check_after_edit'];
function frictionHeat(a, project) {
  const days = a.daily.map((d) => d.day);
  const ses = S.snap.sessions.filter((x) => !x.eval && (!project || x.project === project));
  const n = (f, d) => ses.filter((x) => dayOf(x.started) === d && x.flags?.includes(f)).length;
  const max = Math.max(1, ...FLAGS.flatMap((f) => days.map((d) => n(f, d))));
  return html`<div class="table-wrap"><div class="heat" style="grid-template-columns: max-content repeat(${days.length}, minmax(14px, 1fr))"><span></span>${
    days.map((d) => html`<span class="day">${d.slice(8)}</span>`)}${FLAGS.map((f) => html`<span class="lbl">${f.replaceAll('_', ' ')}</span>${
      days.map((d) => { const k = n(f, d); return html`<span class="cell" style="${k
        ? html`background:color-mix(in srgb, var(--s1) ${20 + Math.round((80 * k) / max)}%, var(--surface-2))` : ''}" ${tipAttr([`${k} session(s)`, `${
          f.replaceAll('_', ' ')} · ${d}`])}></span>`; })}`)}</div></div>`;
}

export async function viewAnalytics(tab = '', project = '') {
  const days = S.anaDays;
  if (project && !S.snap.projects.some((x) => x.id === project) && !S.snap.sessions.some((x) => x.project === project)) return empty(`No project ${project}.`);
  const scoped = tab === 'eos' ? '' : project;
  const a = await analytics(days, scoped);
  const c = a.kpis.current, p = a.kpis.previous;
  const from = Date.parse(a.from);
  const inRange = [...new Set(S.snap.sessions.filter((x) => !x.eval && Date.parse(x.started ?? '') >= from).map((x) => x.project))];
  const picks = [...new Set([...inRange, ...(project ? [project] : [])])].sort((x, y) => projName(x).localeCompare(projName(y)));
  const picker = tab === 'eos' ? '' : html`<nav class="filters ana-filters" aria-label="Project"><span class="muted">Project</span><a class="chip${project ? '' : ' on'}" href="${
    anaHref(tab)}">All projects</a>${picks.map((id) => html`<a class="chip${project === id ? ' on' : ''}" href="${anaHref(tab, id)}">${projName(id)}</a>`)}</nav>`;
  const range = [1, 7, 14, 30].map((n) => html`<button class="chip${days === n ? ' on' : ''}" data-adays="${n}">${n === 1 ? 'Today'
    : html`${n} days`}</button>`);
  const cov = a.coverage;
  const notes = [cov.eval && `${plural(cov.eval, 'eval session')} left out`, cov.empty && `${cov.empty} with no work yet left out`, cov.live && `${cov.live} still open (in totals, not in medians)`,
    cov.no_split && `${cov.no_split} without a token split (their transcript is gone and the digest predates G1: in "recorded" only)`,
    cov.no_cost && `${cov.no_cost} without a full cost (older than the token days, transcript gone, or a model with no price)`,
      cov.adhoc && `${cov.adhoc} ad hoc (no task: in sessions, not in tasks)`].filter(Boolean);
  const head = html`
    ${project ? html`<div class="crumbs">${link(anaHref(tab === 'eos' ? '' : tab), 'Insights')} / ${link(href.project(project), 'project page')}</div>` : ''}
    <div class="page-head"><div><h1>Insights${project ? html` · ${projName(project)}` : ''}</h1><div class="sub">How much the work costs in tokens and time, how efficient it was, and why. Medians, because a few sessions weigh as much as all the others. Every reason shows the number behind it.${
      project ? ' Everything here is of this project only: its medians and outliers compare it with itself.' : ''}</div></div><div class="actions filters">${range}</div></div>
    ${insightsTabs(tab, project)}
    ${picker}
    ${notes.length ? html`<div class="notice">Of ${plural(cov.sessions, 'session')} in this range: ${notes.join('; ')}.</div>` : ''}`;
  if (tab === 'projects') return html`${head}${anaProjects(a, days)}`;
  if (tab === 'sessions') return html`${head}${anaSessions(a)}`;
  if (tab === 'tasks') return html`${head}${anaTasks(a)}`;
  if (tab === 'skills') return html`${head}${consumersTab(consumers(days, project), project)}`;
  if (tab === 'eos') return html`${head}${project ? html`<div class="notice">Engineering OS usage is not split by project: this tab shows every project.</div>` : ''}${
    eosTab(await eosUsage(days), groupName)}`;
  const m = (st) => st?.median;
  const k3 = (label, value, foot) => kpi(label, value, foot);
  const kpis = html`
    <div class="grid g-kpi">
      ${k3('Tasks worked on', String(c.tasks), `${c.tasks_finished} finished · ${c.tasks_open} in progress · ${c.tasks_other} no result, partial or abandoned · ${
        trend(c.tasks, p.tasks, days)}`)}
      ${k3('Finished tasks', String(c.tasks_finished), trend(c.tasks_finished, p.tasks_finished, days))}
      ${k3('Tasks with rework', rate(c.task_rework_rate), `${plural(c.backflows, 'move')} back · ${c.tasks_restarted} ran again · before: ${rate(p.task_rework_rate)}`)}
      ${k3('Review rounds', String(c.review_rounds), `over the tasks of the range · before: ${p.review_rounds}`)}
    </div>
    <div class="grid g-kpi">
      ${k3('Estimated cost', usd(c.cost_usd), `all tokens, re-reads included, at list price: not a bill · ${trend(c.cost_usd, p.cost_usd, days)}`)}
      ${k3('New tokens per session', tok(m(c.tokens_new)), `median of ${c.tokens_new.n}${c.tokens_new.p90 != null ? ` · p90 ${tok(c.tokens_new.p90)}`
        : ''} · ${trend(m(c.tokens_new), m(p.tokens_new), days)}`)}
      ${k3('New tokens per finished task', tok(m(c.tokens_per_task)), `median of ${plural(c.tokens_per_task.n, 'task')} done or committed · ${
        trend(m(c.tokens_per_task), m(p.tokens_per_task), days)}`)}
      ${k3('Active time per session', dur(m(c.active_min)), `median · ${dur(c.active_total)} summed over sessions, parallel ones each counting · ${trend(m(c.active_min), m(p.active_min), days)}`)}
      ${k3('Lead time per finished task', dur(m(c.lead_min) == null ? null : Math.round(m(c.lead_min))), 'median, first session to closing')}
    </div>
    <div class="grid g-kpi">
      ${k3('New tokens per active hour', tok(c.per_hour), `per hour of session time, not of the clock · ${trend(c.per_hour, p.per_hour, days)}`)}
      ${k3('New tokens per commit', tok(c.tokens_per_commit), trend(c.tokens_per_commit, p.tokens_per_commit, days))}
      ${k3('New tokens per message of yours', tok(c.tokens_per_owner_turn), 'higher: the agent went further on each instruction')}
      ${k3('Context re-read', c.reread_share == null ? '—' : html`${Math.round(100 * c.reread_share)} %`, 'of all tokens: the conversation re-sent each turn')}
    </div>
    <div class="grid g-kpi">
      ${k3('By subagents', c.agent_share == null ? '—' : html`${Math.round(100 * c.agent_share)} %`, `of ${tok(c.tokens_total)} tokens recorded`)}
      ${k3('Sessions with rework', c.rework_rate == null ? '—' : html`${Math.round(100 * c.rework_rate)} %`, `${a.limits.reworkRed}+ red checks · before: ${
        p.rework_rate == null ? '—' : `${Math.round(100 * p.rework_rate)} %`}`)}
      ${k3('Sessions with friction', c.friction_rate == null ? '—' : html`${Math.round(100 * c.friction_rate)} %`, 'tool errors, denials or interrupts')}
      ${k3('Outliers', String(c.outliers), `sessions above the p90 of their kind of work · ${c.compaction_rate == null ? '' : `${
        Math.round(100 * c.compaction_rate)} % compacted`}`)}
    </div>`;
  // One list gives a project its colour in both token charts, so it reads the same in each.
  const hours = await tokenHours();
  const order = [...new Set([...dayProjects(a), ...(hours.projects ?? [])])].sort();
  const daily = card(project ? 'New tokens per day' : 'New tokens per day, by project', project ? stackedBars(a.daily.map((d) => ({ label: d.day.slice(5),
    values: { fresh: d.tokens_new } })), [{ key: 'fresh', name: 'new tokens', color: 'var(--s1)' }]) : dailyByProject(a, order), { hint: `${plural(c.sessions, 'session')} · ${plural(c.tasks, 'task')} · ${c.tasks_finished} finished · plus ${
      tok(a.daily.reduce((n, d) => n + d.reread, 0))} tokens of context re-read from cache · each message on the day it ran${
        a.earlier_new ? `, ${tok(a.earlier_new)} of it from sessions started before the range` : ''}` });
  // Why: how often each reason appears, and the new tokens of the sessions that carry it.
  const why = new Map();
  for (const s of a.sessions) for (const d of s.drivers) { const w = why.get(d.id) ?? { id: d.id, label: d.label, n: 0,
    tokens: 0 }; w.n++; w.tokens += s.tokens_new ?? 0; why.set(d.id, w); }
  const whyRows = [...why.values()].sort((x, y) => y.tokens - x.tokens);
  const whyCard = card('Why sessions cost more', whyRows.length
    ? html`<div class="table-wrap"><table class="ana-table"><thead><tr><th>Reason</th><th class="num">Sessions</th><th class="num">Their new tokens</th><th class="ana-help">What it means</th></tr></thead><tbody>${whyRows.map((w) => html`<tr><td><b ${tipAttr([w.label, ANA_DRIVERS[w.id]])}>${w.label}</b></td><td class="num">${w.n} <span class="muted">(${pct(w.n, a.sessions.length)} %)</span></td><td class="num">${tok(w.tokens)}</td><td class="sub ana-help">${ANA_DRIVERS[w.id] ?? ''}</td></tr>`)}</tbody></table></div><p class="say muted note">A session can carry several reasons. They are probable explanations from its own record (thresholds in tools/cockpit/analytics.mjs); the Sessions tab shows the numbers per session.</p>` : empty('No session in this range carries a reason.'), { flush: true });
  const dims = [['group', 'Kind of work'], ['project', 'Project'], ['model', 'Model']];
  const dim = dims.some(([k]) => k === S.anaBy) ? S.anaBy : 'group';
  const label = (k) => (dim === 'group' ? groupName(k) : dim === 'project' ? projName(k) : k);
  const by = a.by[dim];
  const byCard = card('Compare', html`<div class="table-wrap"><table class="ana-table"><thead><tr><th>${
    dims.find(([k]) => k === dim)[1]}</th><th class="num">Sessions</th><th class="num">New tokens</th><th class="num">Estimated cost</th><th class="num">Median per session</th><th class="num">Active time</th><th class="num">Per active hour</th></tr></thead><tbody>${by.map((r) => html`<tr><td>${label(r.key)}</td><td class="num">${r.n}</td><td class="num">${tok(r.tokens_new)}</td><td class="num">${usd(r.cost_usd)}</td><td class="num">${tok(r.median)}</td><td class="num">${dur(r.active_min)}</td><td class="num">${tok(r.per_hour)}</td></tr>`)}</tbody></table></div>${dim === 'model' ? html`<p class="say muted note">Each message counts under its own model, so a session using two models is a row in each. Tokens of different models do not cost the same: compare within a model, or by estimated cost (at list price, not a bill). A session's time is not split by model.</p>` : ''}`, { flush: true, right: dims.map(([k, l]) => html`<button class="chip${dim === k ? ' on' : ''}" data-aby="${k}">${l}</button>`) });
  const heat = html`<div class="tech">${card('Friction over time', frictionHeat(a, project), { hint: 'sessions with each flag, by day started' })}</div>`;
  return html`${head}${hoursCard(hours, project, order)}${kpis}${daily}${whyCard}${heat}${byCard}`;
}

/** Projects tab (CKP-ANA-12): each project's progress, consumption, rework and efficiency, with its change against the
 *  previous period; a project's name opens the whole page for that project. */
export function anaProjects(a, days) {
  if (!a.projects.length) return empty('No session in this range.');
  const all = a.projects.reduce((n, x) => n + x.current.tokens_new_total, 0);
  const m = (st) => st?.median ?? null;
  const rows = a.projects.map(({ key, current: c, previous: p }) => html`<tr>
      <td>${link(anaHref('', key), projName(key))}<div class="sub">${link(href.project(key), 'project page')}</div></td>
      <td class="num">${c.sessions}${delta(c.sessions, p.sessions)}</td>
      <td class="num">${c.tasks}<div class="sub">${c.tasks_finished} finished · ${c.tasks_open} open${c.tasks_other ? ` · ${c.tasks_other} other` : ''}</div></td>
      <td class="num">${tok(c.tokens_new_total)}${delta(c.tokens_new_total, p.tokens_new_total, tok)}<div class="sub">${pct(c.tokens_new_total, all)} % of all</div></td>
      <td class="num">${tok(m(c.tokens_per_task))}${delta(m(c.tokens_per_task), m(p.tokens_per_task), tok)}</td>
      <td class="num">${dur(m(c.lead_min) == null ? null : Math.round(m(c.lead_min)))}</td>
      <td class="num">${rate(c.rework_rate)}${deltaPoints(c.rework_rate, p.rework_rate)}</td>
      <td class="num">${rate(c.task_rework_rate)}<div class="sub">${plural(c.backflows, 'move')} back · ${c.review_rounds} reviews</div></td>
      <td class="num">${rate(c.friction_rate)}</td>
      <td class="num">${tok(c.per_hour)}${delta(c.per_hour, p.per_hour, tok)}</td>
      <td class="num">${tok(c.tokens_per_commit)}</td>
      <td class="num">${rate(c.reread_share)}</td></tr>`);
  return card('Projects', html`<div class="table-wrap"><table class="ana-table"><thead><tr><th>Project</th><th class="num">Sessions</th><th class="num">Tasks</th><th class="num">New tokens</th><th class="num">Per finished task</th><th class="num">Lead time</th><th class="num">Sessions with rework</th><th class="num">Tasks with rework</th><th class="num">Friction</th><th class="num">Per active hour</th><th class="num">Per commit</th><th class="num">Re-read</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="say muted note">Each project with a session in this range, ranked by new tokens; ▲▼ against its previous ${days === 1 ? 'day' : `${days} days`} (the earlier value in the tooltip), in percentage points (pp) for a share. Per finished task and lead time are medians over its tasks done or committed. Tasks with rework: tasks that went back (a regression, a PR closed unmerged, changes requested, reopened) or ran their playbook again. Sessions with rework: ${a.limits.reworkRed}+ red checks before going green.</p>`, { flush: true, hint: plural(a.projects.length, 'project') });
}

export function anaSessions(a) {
  const list = a.sessions.filter((s) => (!S.anaOutliers || s.outlier) && (!S.anaReasons || s.drivers.length));
  const { items, pager } = pageOf('ana-sessions', list, 15);
  const filters = html`<button class="chip${S.anaOutliers ? ' on' : ''}" data-toggle="anaOutliers">Outliers only</button><button class="chip${S.anaReasons
    ? ' on' : ''}" data-toggle="anaReasons">With a reason</button>`;
  const groups = Object.entries(a.groups.sessions).map(([g, st]) => `${groupName(g)}: median ${tok(st.median)}${st.p90 != null ? `, p90 ${tok(st.p90)}`
    : ''} (${st.n})`).join(' · ');
  const rows = items.map((s) => {
    const subj = S.snap.subjects.find((r) => r.project === s.project && r.subject === s.subject);
    return html`<tr>
      <td>${link(href.session(s.id), cut(sesName(s), 70))}${s.live ? html` <span class="badge live">open</span>` : ''}<div class="sub">${
        projName(s.project)} · ${groupName(s.group)}${subj ? html` · ${link(href.ticket(s.project, s.subject), cut(subjectTitle(subj), 50))}` : ''} · ${
          clock(s.started)}</div></td>
      <td class="num">${tok(s.tokens_new)} ${ratioTag(s)}</td>
      <td class="num">${tok(s.reread)}</td>
      <td class="num">${dur(s.active_min)}</td>
      <td class="num">${s.turns}</td><td class="num">${s.owner_turns}</td><td class="num">${s.commits}</td>
      <td>${driverChips(s.drivers)}</td></tr>`;
  });
  return card('Sessions by new tokens', list.length
    ? html`<div class="table-wrap"><table class="ana-table"><thead><tr><th>Session</th><th class="num">New tokens</th><th class="num">Re-read</th><th class="num">Active</th><th class="num">Turns</th><th class="num">Your msgs</th><th class="num">Commits</th><th>Why</th></tr></thead><tbody>${rows}</tbody></table></div>${pager}<p class="say muted note">×N: new tokens against the median of the same kind of work (${groups || 'no group yet'}); red when above that group's p90 (only with ${a.limits.minPeers}+ sessions).</p>` : empty('No session matches.'), { flush: true, right: filters });
}
export const ANA_SORT = { tokens: ['New tokens', (t) => t.tokens_new ?? -1], ratio: ['Against its kind', (t) => t.ratio ?? -1], active: ['Active time',
  (t) => t.active_min], lead: ['Lead time', (t) => t.lead_min ?? -1], sessions: ['Sessions', (t) => t.sessions] };

export function anaTasks(a) {
  const want = S.anaOutcome;
  const list = a.tasks.filter((t) => want === 'all' || (want === 'finished' ? ['done', 'delivered'].includes(t.outcome) : want === 'open'
    ? t.outcome === 'open' : !['done', 'delivered', 'open'].includes(t.outcome)));
  const sort = ANA_SORT[S.anaSort] ? S.anaSort : 'tokens';
  list.sort((x, y) => ANA_SORT[sort][1](y) - ANA_SORT[sort][1](x));
  const { items, pager } = pageOf('ana-tasks', list, 15);
  const rows = items.map((t) => html`<tr>
      <td>${link(href.ticket(t.project, t.subject), cut(t.title ?? t.subject, 70))}<div class="sub">${projName(t.project)} · ${kindChip(t.kind)}${t.playbook
        ? html` · ${pbName(t.playbook)}` : ''}${t.title ? html` · <span class="mono">${t.subject}</span>` : ''}</div></td>
      <td>${outcomePill(t)}</td>
      <td class="num">${t.sessions}${t.links.weak ? html` <span class="muted" title="${
        html`${t.links.weak} filed by branch name or only mentioning the task: may belong elsewhere`}">(${t.links.weak} weak)</span>` : ''}</td>
      <td class="num">${t.split ? tok(t.tokens_new) : html`<span class="muted" title="some session has no token split">${
        tok(t.tokens_total)} all</span>`} ${ratioTag(t)}</td>
      <td class="num">${dur(t.active_min)}</td>
      <td class="num">${dur(t.lead_min)}</td>
      <td class="num">${t.wait_min ? dur(t.wait_min) : '—'}</td>
      <td class="num">${t.owner_turns}</td><td class="num">${t.commits}</td>
      <td>${driverChips(t.drivers)}</td></tr>`);
  const sortChips = Object.entries(ANA_SORT).map(([k, [l]]) => html`<button class="chip${sort === k ? ' on' : ''}" data-asort="${k}">${l}</button>`);
  const outChips = [['all', 'All'], ['finished', 'Finished'], ['open', 'In progress'], ['other',
    'No result, partial, abandoned']].map(([k, l]) => html`<button class="chip${want === k ? ' on' : ''}" data-aoutcome="${k}">${l}</button>`);
  const groups = Object.entries(a.groups.tasks).map(([g, st]) => `${groupName(g)}: median ${tok(st.median)} (${st.n})`).join(' · ');
  return html`<div class="filters ana-filters"><span class="muted">Show</span>${outChips}<span class="muted">Sort by</span>${sortChips}</div>
    ${card('Tasks', list.length ? html`<div class="table-wrap"><table class="ana-table"><thead><tr><th>Task</th><th>Outcome</th><th class="num">Sessions</th><th class="num">New tokens</th><th class="num">Active</th><th class="num">Lead time</th><th class="num">Waited for you</th><th class="num">Your msgs</th><th class="num">Commits</th><th>Why</th></tr></thead><tbody>${rows}</tbody></table></div>${pager}
      <p class="say muted note">Every task with a session in this range, counted over its whole life. Ad hoc days are not tasks. Outcome from the playbook run when there is one; ≈ marks a probable outcome read from the sessions (a commit or PR = committed). ×N compares finished tasks with the median of the same kind (${groups || 'none finished yet'}).</p>` : empty('No task matches.'), { flush: true, hint: html`${plural(list.length, 'task')}` })}`;
}
