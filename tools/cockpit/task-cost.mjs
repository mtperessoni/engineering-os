// cockpit: everything one ticket cost (plan 010, PRD CKP-ANA-13): time, tokens, rework, subagents, commits and a day
// series, over the ticket's whole life with its branch aliases (plan 013 D1), from the snapshot. The task's own numbers
// and reasons come from analytics.mjs (one place for them); this adds the per-session, per-agent and per-day detail.
// Pure: no file, no clock.
import { analyticsOf, costOfAll, noCost, sessionDrivers } from './analytics.mjs';

const ms = (t) => Date.parse(t ?? '') || NaN;
const sum = (xs, f) => xs.reduce((n, x) => n + (Number(f(x)) || 0), 0);
const dayOf = (t) => { const d = new Date(ms(t)); return Number.isFinite(d.getTime()) ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : 'unknown'; };
const redOf = (s) => (s.checks ?? []).filter((c) => c.exit != null && Number(c.exit) !== 0).length;
const DAY = 86400000;
/** The window a ticket is compared over: finished tasks of its kind in the last 90 days (as the Analytics range does). */
export const COMPARE_DAYS = 90;
/** The finished tasks' medians per kind of work over the comparison window; the server computes it once per snapshot. */
export const compareGroups = (snap, now = Date.now()) => analyticsOf(snap, { days: COMPARE_DAYS, now }).groups.tasks;

/** One ticket's cost; a branch alias's name leads to its ticket. Null when there is no such subject. `groups`: the
 *  comparison medians (compareGroups), computed here when not given. */
export function taskCost(snap, project, subject, { now = Date.now(), groups = null } = {}) {
  let row = snap.subjects.find((x) => x.project === project && x.subject === subject);
  if (row?.alias_of) row = snap.subjects.find((x) => x.project === project && x.subject === row.alias_of) ?? row;
  if (!row) return null;
  const members = [row, ...(row.aliases ?? []).map((a) => snap.subjects.find((x) => x.project === project && x.subject === a)).filter(Boolean)];
  const ids = new Set(members.flatMap((m) => m.sessions));
  const own = snap.sessions.filter((s) => ids.has(s.id) && s.relation !== 'mentioned');
  const ss = own.filter((s) => !s.eval).sort((a, b) => (ms(a.started) || 0) - (ms(b.started) || 0));
  // The task's own numbers and reasons, from analytics over the span the ticket lived (its first session to now): the
  // day series stays as short as the ticket.
  const first = Math.min(...ss.map((s) => ms(s.started)).filter(Number.isFinite));
  const span = Number.isFinite(first) ? Math.max(1, Math.ceil((now - first) / DAY) + 1) : 1;
  const t = ss.length ? analyticsOf(snap, { days: span, now }).tasks.find((x) => x.project === row.project && x.subject === row.subject) ?? null : null;
  const group = t ? (groups ?? compareGroups(snap, now))[t.group] ?? null : null;
  const sessions = ss.map((s) => ({
    id: s.id, title: s.title ?? null, name: s.name ?? null, subject: s.subject, started: s.started, ended: s.ended ?? null, live: Boolean(s.live),
    active_min: s.active_min, tokens_new: s.tokens_new, reread: s.tokens_by?.cache_read ?? null, tokens_total: s.tokens_total,
    agents: s.agents.length, agents_share: s.tokens_total ? s.tokens_agents / s.tokens_total : 0,
    checks: s.checks.filter((c) => c.exit != null).length, red_checks: redOf(s), commits: s.commits.length, owner_turns: s.owner_turns,
    drivers: sessionDrivers(s),
  }));
  // Tokens on the day each message ran (the day it started once the transcript is gone); its time, on the day it started.
  const days = new Map();
  for (const s of ss) {
    const perDay = new Map();
    for (const u of s.usage_by_day ?? []) { const d = u.day ?? dayOf(s.started); perDay.set(d, (perDay.get(d) ?? 0) + u.new); }
    if (!perDay.size) perDay.set(dayOf(s.started), s.tokens_new ?? 0);
    const start = dayOf(s.started);
    if (!perDay.has(start)) perDay.set(start, 0);
    for (const [d, tokens] of perDay) (days.get(d) ?? days.set(d, []).get(d)).push({ id: s.id, label: s.title || s.name || s.id.slice(0, 8), tokens_new: tokens, active_min: d === start ? s.active_min : 0 });
  }
  return {
    project: row.project, subject: row.subject, title: row.title ?? null, kind: row.kind, playbook: row.playbook ?? null,
    members: members.map((m) => m.subject),
    outcome: t?.outcome ?? null, outcome_from: t?.outcome_from ?? null, group: t?.group ?? null,
    compare: group && t ? { n: group.n, median: group.median, p90: group.p90, window_days: COMPARE_DAYS,
      ratio: t.tokens_new != null && group.median ? t.tokens_new / group.median : null, outlier: group.p90 != null && t.tokens_new != null && t.tokens_new > group.p90 } : null,
    drivers: t?.drivers ?? [],
    totals: {
      sessions: ss.length, eval_left_out: own.length - ss.length, live: ss.filter((s) => s.live).length, active_min: sum(ss, (s) => s.active_min),
      lead_min: t?.lead_min ?? null, wait_min: t?.wait_min ?? 0, started: t?.started ?? null, last: t?.last ?? null,
      split: ss.every((s) => s.tokens_by), tokens_new: ss.every((s) => s.tokens_by) ? sum(ss, (s) => s.tokens_new) : null,
      tokens_total: sum(ss, (s) => s.tokens_total),
      cost_usd: costOfAll(ss), cost_missing: ss.filter(noCost).length,
      reread: ss.every((s) => s.tokens_by) ? sum(ss, (s) => s.tokens_by.cache_read) : null, out: ss.every((s) => s.tokens_by) ? sum(ss, (s) => s.tokens_by.out) : null,
      agents_tokens: sum(ss, (s) => s.tokens_agents), agents: sum(ss, (s) => s.agents.length),
      owner_turns: sum(ss, (s) => s.owner_turns), commits: sum(ss, (s) => s.commits.length), prs: sum(ss, (s) => s.prs), pushes: sum(ss, (s) => s.pushes), edits: sum(ss, (s) => s.edits),
    },
    rework: {
      checks: sum(ss, (s) => s.checks.filter((c) => c.exit != null).length), red_checks: sum(ss, redOf),
      tool_errors: sum(ss, (s) => Object.values(s.tool_errors ?? {}).reduce((n, v) => n + (Number(v) || 0), 0)),
      interrupts: sum(ss, (s) => s.interrupts), denials: sum(ss, (s) => s.denials), compactions: sum(ss, (s) => s.compactions),
      review_rounds: t?.review_rounds ?? 0, runs: t?.runs ?? 0, backflows: t?.backflows ?? 0,
    },
    daily: [...days].sort(([x], [y]) => x.localeCompare(y)).map(([day, list]) => ({ day, sessions: list })),
    sessions,
    agents: ss.flatMap((s) => s.agents.map((g) => ({ type: g.type ?? 'agent', desc: g.desc ?? null, result: g.result ?? null, active_min: g.active_min ?? null, tokens: g.tokens ?? null, started: g.started ?? null, session: s.id }))).sort((x, y) => (y.tokens ?? -1) - (x.tokens ?? -1)),
    commits: ss.flatMap((s) => s.commits.map((c) => ({ sha: c.sha, branch: c.branch ?? null, ts: c.ts ?? null, subject: c.subject ?? null, session: s.id }))).sort((x, y) => ms(x.ts) - ms(y.ts)),
  };
}
