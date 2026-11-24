// Plan 063 S4: every run of one ticket for the v2 ticket page, from the snapshot (the run ledgers and the sessions they
// name): its playbook, result, phases and gates, duration, active and waiting time, tokens and cost, review rounds,
// failed gates and returns (D6), and the ticket's totals as the sum of its runs. Server side: a session's cost needs its
// daily usage, which the page's snapshot leaves out. Pure: no file, no clock.
import { costOf, noCost } from './analytics.mjs';

const ms = (t) => Date.parse(t ?? '') || NaN;
const up = (s) => String(s ?? '').toUpperCase();
const minutes = (a, b) => (Number.isFinite(ms(a)) && Number.isFinite(ms(b)) ? Math.max(0, Math.round((ms(b) - ms(a)) / 60000)) : 0);
const KEYS = ['wall_min', 'active_min', 'tokens_new', 'cost_usd', 'review_rounds', 'gates_failed', 'returns'];

/** Gates that failed, and the returns: a gate that failed and passed later, the run having gone back to fix it. */
function gatesOf(events) {
  const gates = (events ?? []).filter((e) => e.kind === 'gate').sort((a, b) => ms(a.ts) - ms(b.ts));
  const failed = gates.filter((g) => g.result === 'fail');
  const returns = new Set(failed.filter((f) => gates.some((g) => g.id === f.id && g.result === 'pass' && ms(g.ts) > ms(f.ts))).map((f) => f.id));
  return { failed: failed.length, returns: returns.size };
}

function runRow(r, sessions) {
  const ids = new Set((r.sessions ?? []).map((l) => l.id));
  const ss = sessions.filter((s) => ids.has(s.id));
  const wall = Number.isFinite(r.elapsed_min) ? r.elapsed_min : minutes(r.started, r.updated);
  // A session linked to the run also works outside it (before it, after it, beside a parallel one): its active time is
  // held to the run's span, so active and waiting split the run's own time.
  const busy = ss.reduce((n, s) => n + (Number(s.active_min) || 0), 0);
  const active = wall > 0 ? Math.min(busy, wall) : busy;
  const missing = ss.filter(noCost).length;
  const g = gatesOf(r.events);
  return {
    id: r.id, folder: r.folder, playbook: r.playbook ?? null, status: r.status, verdict: r.verdict ?? null, started: r.started ?? null, updated: r.updated ?? null,
    phases: (r.timeline?.phases ?? []).map((p) => ({ key: p.key, title: p.title, status: p.status, gates: p.gates?.length ?? 0, failed: (p.gates ?? []).filter((x) => x.result === 'fail').length })),
    sessions: ss.length, wall_min: wall, active_min: active, wait_min: Math.max(0, wall - active),
    tokens_new: ss.reduce((n, s) => n + (Number(s.tokens_new) || 0), 0),
    // The known part, as v1's ticket cost: with sessions of unknown cost it is a floor, and cost_missing says how many.
    cost_usd: Math.round(ss.reduce((n, s) => n + (costOf(s) ?? 0), 0) * 100) / 100, cost_missing: missing,
    review_rounds: r.reviews?.length ?? 0, gates_failed: g.failed, returns: g.returns,
  };
}

/** One ticket's runs, newest first, with its aliases' (branch and PR subjects that name it), and their totals. */
export function ticketRuns(snap, project, id) {
  let row = (snap.subjects ?? []).find((x) => x.project === project && up(x.subject) === up(id));
  if (row?.alias_of) row = snap.subjects.find((x) => x.project === project && x.subject === row.alias_of) ?? row;
  const members = row ? [row, ...(row.aliases ?? []).map((a) => snap.subjects.find((x) => x.project === project && x.subject === a)).filter(Boolean)] : [];
  const ids = new Set(members.flatMap((m) => m.runs ?? []));
  const runs = (snap.runs ?? []).filter((r) => ids.has(r.id) && r.playbook).map((r) => runRow(r, snap.sessions ?? [])).sort((a, b) => (ms(b.started) || 0) - (ms(a.started) || 0));
  const totals = { runs: runs.length, ...Object.fromEntries(KEYS.map((k) => [k, Math.round(runs.reduce((n, x) => n + (x[k] ?? 0), 0) * 100) / 100])), cost_missing: runs.reduce((n, x) => n + x.cost_missing, 0) };
  return { project, id: row?.subject ?? up(id), title: row?.title ?? null, runs, totals };
}
