// cockpit analytics (PRD §6.8): how much the work costs in tokens and time, how efficient it was, and
// why a session or a task cost what it did. A pure projection of the snapshot's sessions, subjects and runs: it reads
// no file and writes nothing. Every reason carries the number behind it; what the data cannot say is counted, never
// guessed (CKP-ANA-04).
import { subjectKind } from './model.mjs';
import { contextLimit } from './limits.mjs';
import { decidingMembers } from './progress.mjs';
import { BACKFLOW_WORDS } from './shared/vocab.mjs';
import { ownerReplied } from '../run-state/ledger.mjs';

// Thresholds: changed by an edit here, never by a settings screen. A reason is a probable explanation, not a verdict.
export const ANALYTICS = {
  minPeers: 10, // p90 and the outlier mark only for a group with at least this many members
  agentShare: 0.5, // "subagents": their share of the session's recorded tokens
  longTurns: 150, // "long conversation": every turn re-reads the whole context
  reworkRed: 3, // "rework": red checks (test, lint, build) before it went green
  frictionErrorShare: 0.15, // "friction": tool errors over this share of the tool calls…
  frictionErrorsMin: 10, // …and at least this many (a grep with no match counts as an error)
  frictionDenials: 5, // "friction": denied permissions
  frictionInterrupts: 2, // "friction": the owner stopped it
  chattyOwnerTurns: 25, // "many back-and-forths": the owner's messages in one session
  noResultTokens: 200_000, // "no visible result": new work this large with no commit, edit or run
  noResultHours: 24, // a task without a run and without a commit is "no result" only after this long without activity
  manySessions: 4, // task: "spread over many sessions"
  manyReviews: 3, // task: review rounds
  longWaitMin: 120, // task: time waiting for the owner's answer
  manyBackflows: 2, // task: moves back (plan 015 stage: a regression, a PR closed unmerged, changes requested, reopened)
};
const DAY = 86400000;
const FINISHED = new Set(['done', 'delivered']);
const STRONG = new Set(['ticket', 'pr', 'plan', 'given']);
const ms = (t) => (typeof t === 'number' ? t : Date.parse(t ?? '') || NaN);
const dayOf = (t) => { const d = new Date(ms(t)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const k = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(Math.round(n)));
const sum = (xs, f) => xs.reduce((n, x) => n + (f(x) ?? 0), 0);

/** Count, sum, mean and median of a list; p90 (nearest rank) only from ANALYTICS.minPeers values. */
export function stats(values) {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  const n = v.length;
  if (!n) return { n: 0, median: null, p90: null, mean: null, sum: 0 };
  const total = v.reduce((a, b) => a + b, 0);
  const median = n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
  return { n, median, p90: n >= ANALYTICS.minPeers ? v[Math.ceil(0.9 * n) - 1] : null, mean: total / n, sum: total };
}

const redChecks = (s) => s.checks.filter((c) => c.exit != null && Number(c.exit) !== 0).length;
const toolErrors = (s) => Object.values(s.tool_errors ?? {}).reduce((n, x) => n + (Number(x) || 0), 0);
// The run log's tool errors include the subagents': so do these calls, or a share could pass 100 %.
const allCalls = (s) => s.tool_calls + sum(s.agents ?? [], (a) => a.tool_calls);
const errorShare = (s) => (allCalls(s) ? toolErrors(s) / allCalls(s) : 0);
/** A session with no work: a tab opened and nothing asked. It is said apart and weighs on no rate. */
const noWork = (s) => !s.turns && !s.tokens_total;
/** A session's tokens by local day and model, from its messages; without them (transcript gone, or started before the
 *  token days), all on the day it started and under its first model (`model: null`). */
const usageRows = (s) => (s.usage_by_day?.length ? s.usage_by_day : s.tokens_by ? [{ day: null, model: null, new: s.tokens_new, reread: s.tokens_by.cache_read, usd: null }] : []);
/** A sum of costs: null when none is known, since no price is not a price of zero. */
const knownSum = (xs, f) => (xs.some((x) => f(x) != null) ? sum(xs, f) : null);
/** A session's estimated cost in dollars, from its messages (prices.mjs); null when none of them has a price. */
export const costOf = (s) => knownSum(s.usage_by_day ?? [], (u) => u.usd);
/** Its cost is missing or partial: no messages to price, or a model with no price. Counted and said, never guessed. A
 *  session with no work cost nothing, so it is missing nothing. */
export const noCost = (s) => !noWork(s) && (!s.usage_by_day?.length || s.usage_by_day.some((u) => u.usd == null));
/** The cost of several sessions, or of a period. */
export const costOfAll = (xs, f = costOf) => knownSum(xs, f);
const hasFriction = (s) => (toolErrors(s) >= ANALYTICS.frictionErrorsMin && errorShare(s) >= ANALYTICS.frictionErrorShare) || s.denials >= ANALYTICS.frictionDenials || s.interrupts >= ANALYTICS.frictionInterrupts;

/** Why a session cost what it did: the reasons its own record supports, each with its evidence. Empty for a plain one. */
export function sessionDrivers(s) {
  const out = [];
  const add = (id, label, evidence) => out.push({ id, label, evidence });
  const share = s.tokens_total ? s.tokens_agents / s.tokens_total : 0;
  if (share >= ANALYTICS.agentShare) add('agents', 'Subagents', `${pct(s.tokens_agents, s.tokens_total)} % of the tokens went to ${s.agents.length || 'its'} subagent${s.agents.length === 1 ? '' : 's'}`);
  // "Large context": the hand-off point of ALR-CONTEXT (limits.mjs), so the alert and the driver agree.
  const large = Boolean(s.context_window) && s.peak_context >= contextLimit(s.context_window);
  if (large || s.compactions > 0) add('context', 'Large context', [large ? `peak ${k(s.peak_context)} of ${k(s.context_window)}` : null, s.compactions ? `${s.compactions} compaction${s.compactions === 1 ? '' : 's'}` : null].filter(Boolean).join(', '));
  if (s.turns >= ANALYTICS.longTurns) add('long', 'Long conversation', `${s.turns} turns; each one re-reads the whole context`);
  if (redChecks(s) >= ANALYTICS.reworkRed) add('rework', 'Rework', `${redChecks(s)} red checks of ${s.checks.filter((c) => c.exit != null).length} before going green`);
  const plural = (n, l) => `${n} ${l}${n === 1 ? '' : 's'}`;
  if (hasFriction(s)) add('friction', 'Friction', [toolErrors(s) ? `${plural(toolErrors(s), 'tool error')} in ${allCalls(s)} calls (${pct(toolErrors(s), allCalls(s))} %)` : null, s.interrupts ? plural(s.interrupts, 'interrupt') : null, s.denials ? plural(s.denials, 'denied permission') : null].filter(Boolean).join(', '));
  if (s.owner_turns >= ANALYTICS.chattyOwnerTurns) add('chatty', 'Many back-and-forths', `${s.owner_turns} of your messages`);
  if (!s.live && (s.tokens_new ?? 0) >= ANALYTICS.noResultTokens && !s.commits.length && !s.edits && !s.runs.length) add('no_result', 'No visible result', `${k(s.tokens_new)} new tokens with no commit, no file edit and no run`);
  return out;
}

/** A task's outcome: from its latest run when it has one (`from: 'run'`), else probable from its sessions. */
export function taskOutcome(row, runs, sessions, now) {
  const real = runs.filter((r) => r && !r.legacy).sort((a, b) => ms(a.started) - ms(b.started));
  const last = real.at(-1);
  if (last) return { outcome: ['done', 'partial', 'abandoned'].includes(last.status) ? last.status : 'open', from: 'run' };
  if (sessions.some((s) => s.live)) return { outcome: 'open', from: 'sessions' };
  if (sessions.some((s) => s.commits.length || s.prs)) return { outcome: 'delivered', from: 'sessions' };
  const lastAt = Math.max(...sessions.map((s) => ms(s.last ?? s.started)).filter(Number.isFinite), -Infinity);
  return { outcome: now - lastAt > ANALYTICS.noResultHours * 3600000 ? 'no_result' : 'open', from: 'sessions' };
}

/** Minutes a run waited for the owner: from each waiting gate to the next answer or resumed gate, or to `end`. */
export function waitMinutes(events, end) {
  let total = 0, since = null;
  for (const e of events ?? []) {
    if (e.kind === 'gate' && e.result === 'waiting') { if (since == null) since = ms(e.ts); continue; }
    // The owner's own answer ends the wait; a standing one (hyper mode, plan 042) or a revoke does not.
    if (since != null && (ownerReplied(e) || e.kind === 'gate') && Number.isFinite(ms(e.ts))) { total += ms(e.ts) - since; since = null; }
  }
  if (since != null && Number.isFinite(since)) total += Math.max(0, ms(end) - since);
  return Math.round(total / 60000);
}

/** A session's analytics row: its own numbers, its group, its reasons. */
function sessionRow(s, groupOf) {
  const by = s.tokens_by;
  return {
    id: s.id, name: s.name, title: s.title, project: s.project, subject: s.subject, group: groupOf(s), model: s.models[0] ?? 'unknown',
    started: s.started, live: s.live, split: Boolean(by),
    tokens_new: s.tokens_new, tokens_total: s.tokens_total, reread: by ? by.cache_read : null, out: by ? by.out : null, cost_usd: costOf(s),
    agents_share: s.tokens_total ? s.tokens_agents / s.tokens_total : 0, active_min: s.active_min,
    turns: s.turns, tool_calls: s.tool_calls, owner_turns: s.owner_turns, commits: s.commits.length, edits: s.edits,
    peak_share: s.context_window ? s.peak_context / s.context_window : 0, compactions: s.compactions, red_checks: redChecks(s), tool_errors: toolErrors(s), friction: hasFriction(s),
    per_hour: s.tokens_new != null && s.active_min ? (s.tokens_new * 60) / s.active_min : null,
    drivers: sessionDrivers(s), ratio: null, outlier: false,
  };
}

/** Where a session or task is compared: its playbook, else the kind of its subject, else "unfiled". */
function groupKey(row) { return row ? row.playbook ?? row.kind ?? subjectKind(row.subject) : 'unfiled'; }

/** Mark each row with its value against its group's median, and as an outlier above a real p90 (minPeers members). */
function compare(rows, value) {
  const groups = new Map();
  for (const r of rows) { const v = value(r); if (v == null) continue; (groups.get(r.group) ?? groups.set(r.group, []).get(r.group)).push(v); }
  const st = new Map([...groups].map(([g, vs]) => [g, stats(vs)]));
  for (const r of rows) {
    const g = st.get(r.group); const v = value(r);
    if (!g || v == null) continue;
    r.ratio = g.median ? v / g.median : null;
    r.outlier = g.p90 != null && v > g.p90;
  }
  return Object.fromEntries([...st].map(([g, x]) => [g, { n: x.n, median: x.median, p90: x.p90 }]));
}

function breakdown(rows, keyOf) {
  const m = new Map();
  for (const r of rows) { const key = keyOf(r); (m.get(key) ?? m.set(key, []).get(key)).push(r); }
  return [...m].map(([key, xs]) => {
    const split = xs.filter((x) => x.split && !x.live);
    const fresh = sum(xs.filter((x) => x.split), (x) => x.tokens_new);
    const active = sum(xs, (x) => x.active_min);
    return { key, n: xs.length, tokens_new: fresh, cost_usd: costOfAll(xs, (x) => x.cost_usd), tokens_total: sum(xs, (x) => x.tokens_total), median: stats(split.map((x) => x.tokens_new)).median, active_min: active, per_hour: active ? (fresh * 60) / active : null };
  }).sort((a, b) => b.tokens_new - a.tokens_new);
}

/** The Compare table by model: each session's tokens under the model of each message, so a session on two models (its
 *  subagents on another, say) is a row in each. Its time cannot be split by model, so that column stays empty. */
function byModel(rows, sessionOf) {
  const m = new Map();
  for (const r of rows) {
    const per = new Map();
    for (const u of usageRows(sessionOf.get(r.id))) {
      const key = u.model ?? r.model;
      const x = per.get(key) ?? per.set(key, { new: 0, reread: 0, usd: null }).get(key);
      x.new += u.new; x.reread += u.reread;
      if (u.usd != null) x.usd = (x.usd ?? 0) + u.usd;
    }
    // No split at all: what was recorded still shows, under its first model.
    if (!per.size) per.set(r.model, { new: 0, reread: r.tokens_total, unsplit: true });
    for (const [key, x] of per) (m.get(key) ?? m.set(key, []).get(key)).push({ ...x, counts: r.split && !r.live });
  }
  return [...m].map(([key, xs]) => ({
    key, n: xs.length, tokens_new: sum(xs, (x) => x.new), cost_usd: costOfAll(xs, (x) => x.usd), tokens_total: sum(xs, (x) => x.new + x.reread),
    median: stats(xs.filter((x) => x.counts).map((x) => x.new)).median, active_min: null, per_hour: null,
  })).sort((a, b) => b.tokens_new - a.tokens_new);
}

/** The numbers of one period: totals over every session, statistics over the finished ones with a token split. */
function periodKpis(rows, tasks) {
  const done = rows.filter((r) => !r.live && r.split);
  const split = rows.filter((r) => r.split);
  const fresh = sum(split, (r) => r.tokens_new);
  const reread = sum(split, (r) => r.reread);
  const total = sum(rows, (r) => r.tokens_total);
  const agentsT = sum(rows, (r) => r.agents_share * r.tokens_total);
  const active = sum(rows, (r) => r.active_min);
  const commits = sum(split, (r) => r.commits);
  const owner = sum(split, (r) => r.owner_turns);
  const finished = tasks.filter((t) => FINISHED.has(t.outcome) && t.split);
  return {
    sessions: rows.length, tasks: tasks.length, tasks_finished: tasks.filter((t) => FINISHED.has(t.outcome)).length,
    tokens_new: stats(done.map((r) => r.tokens_new)), tokens_new_total: fresh, tokens_total: total, cost_usd: costOfAll(rows, (r) => r.cost_usd),
    active_min: stats(rows.filter((r) => !r.live).map((r) => r.active_min)), active_total: active,
    per_hour: active ? (fresh * 60) / active : null,
    reread_share: fresh + reread ? reread / (fresh + reread) : null,
    agent_share: total ? agentsT / total : null,
    tokens_per_task: stats(finished.map((t) => t.tokens_new)),
    lead_min: stats(finished.map((t) => t.lead_min)),
    tokens_per_commit: commits ? fresh / commits : null,
    tokens_per_owner_turn: owner ? fresh / owner : null,
    rework_rate: rows.length ? rows.filter((r) => r.drivers.some((d) => d.id === 'rework')).length / rows.length : null,
    friction_rate: rows.length ? rows.filter((r) => r.friction).length / rows.length : null,
    // Progress and rework of the tasks (CKP-ANA-12): a task that went back (plan 015 backflows) or ran its playbook again.
    tasks_open: tasks.filter((t) => t.outcome === 'open').length,
    tasks_other: tasks.filter((t) => !FINISHED.has(t.outcome) && t.outcome !== 'open').length,
    backflows: sum(tasks, (t) => t.backflows),
    review_rounds: sum(tasks, (t) => t.review_rounds),
    tasks_restarted: tasks.filter((t) => t.runs >= 2).length,
    task_rework_rate: tasks.length ? tasks.filter((t) => t.backflows > 0 || t.runs >= 2).length / tasks.length : null,
    compaction_rate: rows.length ? rows.filter((r) => r.compactions > 0).length / rows.length : null,
    outliers: rows.filter((r) => r.outlier).length,
  };
}

/**
 * Analytics over the last `days` calendar days (today included) against the period before. Sessions: every non-eval
 * session with work, started in the range; statistics leave out live sessions and those without a token split. The day
 * series alone follows each message, so it also holds what sessions started earlier spent in the range (`earlier_new`).
 * Tasks: every
 * subject that is not an ad hoc day, with any session in the range, counted over its whole life (owner decision 5).
 * With `project`, everything is of that project only, its medians and outliers included (CKP-ANA-12).
 */
export function analyticsOf(whole, { days = 7, now = Date.now(), project = null } = {}) {
  const mine = (r) => (r.project ?? String(r.id ?? '').split('/')[0]) === project;
  const snap = project ? { ...whole, sessions: whole.sessions.filter(mine), subjects: whole.subjects.filter(mine), runs: whole.runs.filter(mine) } : whole;
  const from = startOfDay(now) - (days - 1) * DAY;
  const prevFrom = from - days * DAY;
  // The range holds a day under way, so the previous period stops at the same hour of its last day: equal time on each side.
  const prevTo = now - days * DAY;
  const subjects = new Map(snap.subjects.map((r) => [`${r.project}/${r.subject}`, r]));
  const runsById = new Map(snap.runs.map((r) => [r.id, r]));
  const subjectOfSession = (s) => (s.subject ? subjects.get(`${s.project}/${s.subject}`) ?? { project: s.project, subject: s.subject, kind: subjectKind(s.subject), playbook: null } : null);
  const groupOf = (s) => groupKey(subjectOfSession(s));
  const inRange = (s, a, b) => { const t = ms(s.started); return Number.isFinite(t) && t >= a && t < b; };
  const end = now + 1;

  const all = snap.sessions.filter((s) => inRange(s, from, end));
  const real = all.filter((s) => !s.eval && !noWork(s));
  const rows = real.map((s) => sessionRow(s, groupOf));
  const prevRows = snap.sessions.filter((s) => !s.eval && !noWork(s) && inRange(s, prevFrom, prevTo)).map((s) => sessionRow(s, groupOf));
  const sessionGroups = compare(rows.filter((r) => !r.live), (r) => r.tokens_new);
  rows.sort((a, b) => (b.tokens_new ?? -1) - (a.tokens_new ?? -1) || b.tokens_total - a.tokens_total);

  // Tasks: lifetime totals of every real subject.
  const byId = new Map(snap.sessions.filter((s) => !s.eval).map((s) => [s.id, s]));
  const subjectsByKey = new Map(snap.subjects.map((r) => [`${r.project}/${r.subject}`, r]));
  const taskRows = [];
  for (const row of snap.subjects) {
    // A branch subject that names a ticket (plan 013 D1) is part of that ticket, not a task of its own; a ticket takes its
    // aliases' sessions and runs, as the ticket page does, minus the sessions that only mentioned it.
    if (row.kind === 'adhoc' || row.alias_of) continue;
    const members = [row, ...(row.aliases ?? []).map((a) => subjectsByKey.get(`${row.project}/${a}`)).filter(Boolean)];
    const ss = [...new Set(members.flatMap((m) => m.sessions))].map((id) => byId.get(id)).filter((s) => s && s.relation !== 'mentioned' && !noWork(s));
    if (!ss.length) continue;
    const runs = members.flatMap((m) => m.runs).map((id) => runsById.get(id)).filter(Boolean);
    const ownRuns = decidingMembers(row, members).flatMap((m) => m.runs).map((id) => runsById.get(id)).filter(Boolean);
    const { outcome, from: outcomeFrom } = taskOutcome(row, ownRuns, ss, now);
    const split = ss.every((s) => s.tokens_by);
    const first = Math.min(...ss.map((s) => ms(s.started)).filter(Number.isFinite));
    const closedRun = outcomeFrom === 'run' && outcome !== 'open' ? ownRuns.filter((r) => !r.legacy).sort((a, b) => ms(a.started) - ms(b.started)).at(-1) : null;
    const lastAct = closedRun ? ms(closedRun.updated) : Math.max(...ss.map((s) => (s.live ? now : ms(s.last ?? s.started))).filter(Number.isFinite));
    const drivers = new Map();
    for (const s of ss) for (const d of sessionDrivers(s)) drivers.set(d.id, { id: d.id, label: d.label, sessions: (drivers.get(d.id)?.sessions ?? 0) + 1 });
    const t = {
      project: row.project, subject: row.subject, title: row.title ?? null, kind: row.kind, playbook: row.playbook ?? null, group: groupKey(row),
      outcome, outcome_from: outcomeFrom, sessions: ss.length, live: ss.some((s) => s.live), session_ids: ss.map((s) => s.id),
      links: { strong: ss.filter((s) => STRONG.has(s.subject_from) && s.relation !== 'mentioned').length, weak: ss.filter((s) => !STRONG.has(s.subject_from) || s.relation === 'mentioned').length },
      started: Number.isFinite(first) ? new Date(first).toISOString() : null, last: Number.isFinite(lastAct) ? new Date(lastAct).toISOString() : null,
      lead_min: Number.isFinite(first) && Number.isFinite(lastAct) ? Math.round((lastAct - first) / 60000) : null,
      wait_min: sum(runs.filter((r) => !r.legacy), (r) => waitMinutes(r.events, ['done', 'partial', 'abandoned'].includes(r.status) ? r.updated : now)),
      active_min: sum(ss, (s) => s.active_min), split,
      tokens_new: split ? sum(ss, (s) => s.tokens_new) : null, tokens_total: sum(ss, (s) => s.tokens_total),
      reread: split ? sum(ss, (s) => s.tokens_by.cache_read) : null,
      agents_share: sum(ss, (s) => s.tokens_total) ? sum(ss, (s) => s.tokens_agents) / sum(ss, (s) => s.tokens_total) : 0,
      owner_turns: sum(ss, (s) => s.owner_turns), commits: sum(ss, (s) => s.commits.length), edits: sum(ss, (s) => s.edits),
      red_checks: sum(ss, redChecks), runs: runs.filter((r) => !r.legacy).length, review_rounds: sum(runs, (r) => (r.reviews ?? []).length),
      backflows: row.stage?.backflows?.count ?? 0,
      ratio: null, outlier: false, drivers: [], session_drivers: [...drivers.values()].sort((a, b) => b.sessions - a.sessions),
      _starts: ss.map((s) => (s.live ? now : ms(s.started))),
    };
    if (t.sessions >= ANALYTICS.manySessions) t.drivers.push({ id: 'sessions', label: 'Many sessions', evidence: `${t.sessions} sessions` });
    if (t.runs >= 2) t.drivers.push({ id: 'retries', label: 'Restarted', evidence: `${t.runs} runs` });
    if (t.review_rounds >= ANALYTICS.manyReviews) t.drivers.push({ id: 'reviews', label: 'Review rounds', evidence: `${t.review_rounds} rounds` });
    if (t.backflows >= ANALYTICS.manyBackflows) {
      const kinds = [...new Set(row.stage.backflows.reasons.map((r) => BACKFLOW_WORDS[r.kind] ?? r.kind))].join(', ');
      t.drivers.push({ id: 'backflows', label: 'Went back', evidence: `${t.backflows} moves back: ${kinds}` });
    }
    if (t.wait_min >= ANALYTICS.longWaitMin) t.drivers.push({ id: 'wait', label: 'Waited for you', evidence: `${Math.round(t.wait_min / 60)} h waiting for your answer` });
    for (const d of t.session_drivers) t.drivers.push({ id: d.id, label: d.label, evidence: `in ${d.sessions} of ${t.sessions} session${t.sessions === 1 ? '' : 's'}` });
    taskRows.push(t);
  }
  const active = (t, a, b) => t._starts.some((x) => x >= a && x < b);
  const tasks = taskRows.filter((t) => active(t, from, end));
  const prevTasks = taskRows.filter((t) => active(t, prevFrom, prevTo));
  const taskGroups = compare(tasks.filter((t) => FINISHED.has(t.outcome)), (t) => t.tokens_new);
  tasks.sort((a, b) => (b.tokens_new ?? -1) - (a.tokens_new ?? -1) || b.tokens_total - a.tokens_total);
  for (const t of [...tasks, ...prevTasks]) delete t._starts;

  // Tokens go to the day each message ran; sessions and time stay with the day each session started.
  const spent = new Map();
  const firstDay = dayOf(from);
  let earlierNew = 0;
  for (const s of snap.sessions) {
    if (s.eval || noWork(s)) continue;
    for (const u of usageRows(s)) {
      const d = u.day ?? dayOf(s.started);
      if (d < firstDay) continue;
      const row = spent.get(d) ?? spent.set(d, { new: 0, reread: 0, by_project: {} }).get(d);
      row.new += u.new; row.reread += u.reread;
      row.by_project[s.project] = (row.by_project[s.project] ?? 0) + u.new;
      if (ms(s.started) < from) earlierNew += u.new;
    }
  }
  const daily = Array.from({ length: days }, (_, i) => {
    const d = dayOf(from + i * DAY + DAY / 2);
    const xs = rows.filter((r) => dayOf(r.started) === d);
    const row = spent.get(d);
    return { day: d, sessions: xs.length, tokens_new: row?.new ?? 0, reread: row?.reread ?? 0, active_min: sum(xs, (r) => r.active_min), by_project: row?.by_project ?? {} };
  });
  // Each project with a session or a task in the range (a live session started earlier keeps its task in the range):
  // the period's numbers and its own previous period (CKP-ANA-12).
  const of = (key) => (x) => x.project === key;
  const projects = [...new Set([...rows, ...tasks].map((r) => r.project))]
    .map((key) => ({ key, current: periodKpis(rows.filter(of(key)), tasks.filter(of(key))), previous: periodKpis(prevRows.filter(of(key)), prevTasks.filter(of(key))) }))
    .sort((x, y) => y.current.tokens_new_total - x.current.tokens_new_total);

  return {
    project, days, from: new Date(from).toISOString(), generated: new Date(now).toISOString(), limits: ANALYTICS,
    coverage: { sessions: all.length, eval: all.filter((s) => s.eval).length, empty: all.filter((s) => !s.eval && noWork(s)).length, no_cost: real.filter(noCost).length, live: rows.filter((r) => r.live).length, no_split: rows.filter((r) => !r.split).length, adhoc: real.filter((s) => s.subject && subjectKind(s.subject) === 'adhoc').length, unfiled: real.filter((s) => !s.subject).length },
    kpis: { current: periodKpis(rows, tasks), previous: periodKpis(prevRows, prevTasks) },
    groups: { sessions: sessionGroups, tasks: taskGroups },
    by: { project: breakdown(rows, (r) => r.project), group: breakdown(rows, (r) => r.group), model: byModel(rows, new Map(real.map((s) => [s.id, s]))) },
    daily,
    earlier_new: earlierNew,
    projects,
    sessions: rows,
    tasks,
  };
}
