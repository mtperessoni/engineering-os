// Tests for tools/cockpit/analytics.mjs (plan 010 slice 6). Pure functions over snapshot records: no files, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stats, sessionDrivers, taskOutcome, waitMinutes, analyticsOf, ANALYTICS } from './analytics.mjs';

process.env.TZ = 'America/Sao_Paulo'; // calendar days are local: fix the zone so the day edges do not move
const T = { timeout: 5000 };
const NOW = Date.parse('2026-11-07T15:00:00Z');
const iso = (minAgo) => new Date(NOW - minAgo * 60000).toISOString();

/** A session record as model.mjs sessionRecord builds it, with the fields analytics reads. */
function ses(o = {}) {
  const by = o.tokens_by === null ? null : { in: 10, out: 1000, cache_read: 50000, cache_write: 9000, ...(o.tokens_by ?? {}) };
  const tokens = o.tokens ?? 60000;
  const agents = o.tokens_agents ?? 0;
  return {
    id: o.id ?? `s-${Math.random().toString(16).slice(2, 10)}`, name: null, title: o.title ?? null, live: Boolean(o.live), status: o.live ? 'busy' : 'ended',
    project: o.project ?? 'a', subject: o.subject === undefined ? 'ABC-1' : o.subject, subject_from: o.subject_from ?? 'ticket',
    models: o.models ?? ['claude-opus-5-5'], started: o.started ?? iso(120), ended: o.live ? null : (o.ended ?? iso(60)), last: o.last ?? iso(60),
    active_min: o.active_min ?? 30, tokens, tokens_agents: agents, tokens_total: tokens + agents,
    tokens_by: by, tokens_new: by ? by.in + by.out + by.cache_write : null,
    peak_context: o.peak_context ?? 100000, context_window: 1_000_000,
    turns: o.turns ?? 40, tool_calls: o.tool_calls ?? 60, owner_turns: o.owner_turns ?? 4,
    edits: o.edits ?? 3, compactions: o.compactions ?? 0, interrupts: o.interrupts ?? 0, denials: o.denials ?? 0, pushes: 0, prs: o.prs ?? 0,
    agents: o.agents ?? [], checks: o.checks ?? [], commits: o.commits ?? [{ sha: 'abc', ts: iso(61) }],
    tool_errors: o.tool_errors ?? {}, flags: [], skills: [], eval: Boolean(o.eval), runs: o.runs ?? [], usage_by_day: o.usage_by_day ?? [],
  };
}
const subject = (o = {}) => ({ project: 'a', subject: 'ABC-1', kind: 'ticket', title: 'Fix the thing', runs: [], sessions: [], playbook: null, status: null, ...o });

test('stats: median and mean always, p90 only from the minimum group size, never on an empty list', T, () => {
  assert.deepEqual(stats([]), { n: 0, median: null, p90: null, mean: null, sum: 0 });
  const small = stats([1, 2, 3, 100]);
  assert.equal(small.median, 2.5);
  assert.equal(small.p90, null);
  assert.equal(small.sum, 106);
  const big = stats(Array.from({ length: ANALYTICS.minPeers }, (_, i) => i + 1));
  assert.equal(big.p90, 9);
  assert.equal(big.median, 5.5);
});

test('drivers: each reason comes with the number behind it, and a plain session has none', T, () => {
  assert.deepEqual(sessionDrivers(ses()), []);
  const ids = (s) => sessionDrivers(s).map((d) => d.id);
  assert.deepEqual(ids(ses({ tokens: 100000, tokens_agents: 300000 })), ['agents']);
  assert.deepEqual(ids(ses({ peak_context: 700000 })), ['context']);
  // The re-read cost grows with the context itself, not with its share of a 1M window: 250k is already large.
  assert.deepEqual(ids(ses({ peak_context: 250000 })), ['context']);
  assert.deepEqual(ids(ses({ compactions: 2 })), ['context']);
  assert.deepEqual(ids(ses({ turns: ANALYTICS.longTurns })), ['long']);
  assert.deepEqual(ids(ses({ checks: [{ exit: 1 }, { exit: 2 }, { exit: 1 }, { exit: 0 }] })), ['rework']);
  // Tool errors are common (a grep with no match): friction only at a high rate, never from a few.
  assert.deepEqual(ids(ses({ tool_errors: { Bash: 5 }, tool_calls: 60 })), []);
  assert.deepEqual(ids(ses({ tool_errors: { Bash: 10, Read: 2 }, tool_calls: 60 })), ['friction']);
  assert.deepEqual(ids(ses({ denials: ANALYTICS.frictionDenials })), ['friction']);
  assert.match(sessionDrivers(ses({ tool_errors: { Bash: 12 }, tool_calls: 60, interrupts: 2 }))[0].evidence, /12 tool errors in 60 calls \(20 %\), 2 interrupts/);
  assert.deepEqual(ids(ses({ owner_turns: ANALYTICS.chattyOwnerTurns })), ['chatty']);
  const idle = ses({ commits: [], edits: 0, tokens_by: { cache_write: ANALYTICS.noResultTokens } });
  assert.deepEqual(ids(idle), ['no_result']);
  assert.ok(sessionDrivers(idle)[0].evidence.includes('no commit'));
  // A live session is still working: "no result yet" says nothing.
  assert.deepEqual(ids({ ...idle, live: true }), []);
  const agents = sessionDrivers(ses({ tokens: 100000, tokens_agents: 300000, agents: [{}, {}] }))[0];
  assert.match(agents.evidence, /75 %/);
});

test('task outcome: from the latest run when there is one, else probable from the sessions', T, () => {
  const run = (status, started) => ({ id: `a/ABC-1/${started}`, status, started, legacy: false });
  assert.deepEqual(taskOutcome(subject(), [run('active', iso(300)), run('done', iso(100))], [ses()], NOW), { outcome: 'done', from: 'run' });
  assert.deepEqual(taskOutcome(subject(), [run('waiting-human', iso(100))], [ses()], NOW), { outcome: 'open', from: 'run' });
  assert.deepEqual(taskOutcome(subject(), [run('abandoned', iso(100))], [ses()], NOW), { outcome: 'abandoned', from: 'run' });
  assert.deepEqual(taskOutcome(subject(), [], [ses({ live: true })], NOW), { outcome: 'open', from: 'sessions' });
  assert.deepEqual(taskOutcome(subject(), [], [ses()], NOW), { outcome: 'delivered', from: 'sessions' });
  assert.deepEqual(taskOutcome(subject(), [], [ses({ commits: [], last: iso(60) })], NOW), { outcome: 'open', from: 'sessions' });
  assert.deepEqual(taskOutcome(subject(), [], [ses({ commits: [], last: iso(3 * 24 * 60) })], NOW), { outcome: 'no_result', from: 'sessions' });
  // A legacy run folder has no status: the sessions decide.
  assert.deepEqual(taskOutcome(subject(), [{ id: 'x', status: 'legacy', legacy: true }], [ses()], NOW), { outcome: 'delivered', from: 'sessions' });
});

test('wait time: from each waiting gate to the next answer, or to now while it still waits', T, () => {
  const events = [
    { kind: 'gate', id: 'G1', result: 'waiting', ts: iso(300) },
    { kind: 'answer', ts: iso(240) },
    { kind: 'gate', id: 'G2', result: 'pass', ts: iso(200) },
    { kind: 'gate', id: 'G3', result: 'waiting', ts: iso(30) },
  ];
  assert.equal(waitMinutes(events, NOW), 60 + 30);
  assert.equal(waitMinutes([], NOW), 0);
});

test('wait time: an answer hyper mode wrote (standing) or a revoke does not end the owner\'s wait (plan 042)', T, () => {
  const events = [
    { kind: 'gate', id: 'G5', result: 'waiting', ts: iso(120) },
    { kind: 'answer', standing: true, ts: iso(119) },
    { kind: 'answer', item: 'revoked', ts: iso(100) },
    { kind: 'answer', ts: iso(60) },
  ];
  assert.equal(waitMinutes(events, NOW), 60, 'the wait runs to the owner\'s own answer');
});

test('analytics: range, exclusions and coverage are counted and said, never guessed', T, () => {
  const sessions = [
    ses({ id: 'in1', started: iso(60) }),
    ses({ id: 'in2', started: iso(120), tokens_by: null }),
    ses({ id: 'ev', started: iso(60), eval: true }),
    ses({ id: 'live', started: iso(10), live: true }),
    ses({ id: 'adhoc', started: iso(60), subject: 'adhoc-fe-2026-11-07', subject_from: 'adhoc' }),
    ses({ id: 'old', started: iso(3 * 24 * 60) }),
    ses({ id: 'prev', started: iso(30 * 60) }),
  ];
  const a = analyticsOf({ sessions, subjects: [subject({ sessions: ['in1', 'in2', 'live', 'old', 'prev'] })], runs: [] }, { days: 1, now: NOW });
  assert.equal(a.days, 1);
  assert.deepEqual(a.coverage, { sessions: 5, eval: 1, empty: 0, live: 1, no_split: 1, no_cost: 4, adhoc: 1, unfiled: 0 });
  // Stats leave out live sessions and those without a split; totals keep every non-eval session in range.
  assert.equal(a.kpis.current.tokens_new.n, 2);
  assert.equal(a.kpis.current.sessions, 4);
  assert.equal(a.kpis.previous.sessions, 1);
  assert.ok(!a.sessions.some((s) => s.id === 'ev'));
});

test('analytics: the estimated cost adds up by model and by project, and says which sessions have none', T, () => {
  const today = new Date(NOW).toLocaleDateString('sv');
  const u = (model, n, usd) => ({ day: today, model, new: n, reread: 0, usd });
  const two = ses({ id: 'two', started: iso(60), usage_by_day: [u('claude-opus-5-5', 100, 2), u('claude-sonnet-5-5', 10, 0.5)] });
  const unpriced = ses({ id: 'unpriced', started: iso(60), usage_by_day: [u('claude-new', 5, null)] });
  const gone = ses({ id: 'gone', started: iso(60) });
  const a = analyticsOf({ sessions: [two, unpriced, gone], subjects: [subject({ sessions: ['two'] })], runs: [] }, { days: 1, now: NOW });
  assert.equal(a.kpis.current.cost_usd, 2.5);
  assert.equal(a.coverage.no_cost, 2, 'an unknown model and a session without its messages');
  const model = (k) => a.by.model.find((r) => r.key === k);
  assert.equal(model('claude-opus-5-5').cost_usd, 2);
  assert.equal(model('claude-sonnet-5-5').cost_usd, 0.5);
  assert.equal(model('claude-new').cost_usd, null, 'no price is not a price of zero');
  assert.equal(a.by.project.reduce((n, r) => n + (r.cost_usd ?? 0), 0), 2.5);
  assert.equal(a.sessions.find((s) => s.id === 'gone').cost_usd, null);
});

test('analytics: where nothing has a price, the cost is unknown at every level, never zero', T, () => {
  const today = new Date(NOW).toLocaleDateString('sv');
  const only = ses({ id: 'only', project: 'z', started: iso(60), usage_by_day: [{ day: today, model: 'claude-new', new: 5, reread: 0, usd: null }] });
  const a = analyticsOf({ sessions: [only], subjects: [subject({ project: 'z', sessions: ['only'] })], runs: [] }, { days: 1, now: NOW });
  assert.equal(a.sessions[0].cost_usd, null);
  assert.equal(a.by.project[0].cost_usd, null);
  assert.equal(a.kpis.current.cost_usd, null);
  assert.equal(a.coverage.no_cost, 1);
  const none = analyticsOf({ sessions: [], subjects: [], runs: [] }, { days: 1, now: NOW });
  assert.equal(none.kpis.current.cost_usd, null, 'no session has no known cost either');
});

test('analytics: the previous period stops at the same point of its day, so a day under way compares fairly', T, () => {
  const sessions = [
    ses({ id: 'now', started: iso(60) }),
    ses({ id: 'before-this-hour', started: iso(25 * 60) }),
    ses({ id: 'after-this-hour', started: iso(23 * 60) }),
  ];
  const a = analyticsOf({ sessions, subjects: [subject({ sessions: sessions.map((s) => s.id) })], runs: [] }, { days: 1, now: NOW });
  assert.equal(a.kpis.current.sessions, 1);
  assert.equal(a.kpis.previous.sessions, 1, 'yesterday up to this hour, not the whole of yesterday');
});

test('analytics: a session with no work makes no task and adds no session to one', T, () => {
  const none = { turns: 0, tokens: 0, tokens_by: null, commits: [], checks: [] };
  const sessions = [
    ses({ id: 'tab', started: iso(5), live: true, ...none }),
    ses({ id: 'tab2', started: iso(5), ...none }),
    ses({ id: 'w1', started: iso(6) }),
  ];
  const subjects = [subject({ subject: 'ABC-1', sessions: ['tab'] }), subject({ subject: 'ABC-2', sessions: ['tab2', 'w1'] })];
  const a = analyticsOf({ sessions, subjects, runs: [] }, { days: 1, now: NOW });
  assert.deepEqual(a.tasks.map((t) => [t.subject, t.sessions]), [['ABC-2', 1]]);
});

test('analytics: a session with no work (a tab opened, nothing asked) is said apart and weighs on no rate', T, () => {
  const none = { turns: 0, tokens: 0, tokens_by: null, commits: [], checks: [] };
  const sessions = [
    ses({ id: 'tab', started: iso(5), live: true, ...none }),
    ses({ id: 'quit', started: iso(5), ...none }),
    ses({ id: 'w1', started: iso(60), checks: [{ exit: 1 }, { exit: 1 }, { exit: 1 }] }),
  ];
  const a = analyticsOf({ sessions, subjects: [subject({ sessions: ['w1'] })], runs: [] }, { days: 1, now: NOW });
  assert.deepEqual(a.coverage, { sessions: 3, eval: 0, empty: 2, live: 0, no_split: 0, no_cost: 1, adhoc: 0, unfiled: 0 });
  assert.equal(a.kpis.current.sessions, 1);
  assert.equal(a.kpis.current.rework_rate, 1, 'one session worked, and it had rework');
  assert.deepEqual(a.sessions.map((s) => s.id), ['w1']);
  assert.ok(a.by.model.every((r) => r.key !== 'unknown'), 'no empty row in the comparison');
});

test('analytics: tool errors, subagents\' included, are weighed against the calls of the same streams', T, () => {
  const heavy = { tool_errors: { Bash: 12 }, tool_calls: 60, agents: [{ type: 'Explore', tool_calls: 140 }] };
  assert.deepEqual(sessionDrivers(ses(heavy)).map((d) => d.id), [], '12 errors in 200 calls is not friction');
  const bad = { tool_errors: { Bash: 40 }, tool_calls: 60, agents: [{ type: 'Explore', tool_calls: 140 }] };
  assert.match(sessionDrivers(ses(bad))[0].evidence, /40 tool errors in 200 calls \(20 %\)/);
});

test('analytics: by model and by day follow each message, and every view still adds up', T, () => {
  const today = new Date(NOW).toLocaleDateString('sv');
  const yesterday = new Date(NOW - 86400000).toLocaleDateString('sv');
  const before = new Date(NOW - 3 * 86400000).toLocaleDateString('sv');
  const u = (day, model, n, reread = 0) => ({ day, model, new: n, reread });
  const both = ses({ id: 'both', project: 'a', started: iso(26 * 60), tokens_by: { in: 0, out: 100, cache_read: 30, cache_write: 0 }, usage_by_day: [u(yesterday, 'claude-opus-5-5', 60, 10), u(today, 'claude-opus-5-5', 30, 20), u(today, 'claude-sonnet-5-5', 10)] });
  const older = ses({ id: 'older', project: 'b', started: iso(9 * 24 * 60), tokens_by: { in: 0, out: 7, cache_read: 0, cache_write: 0 }, usage_by_day: [u(today, 'claude-opus-5-5', 5), u('2026-10-29', 'claude-opus-5-5', 2)] });
  const plain = ses({ id: 'plain', project: 'b', started: iso(60), tokens_by: { in: 0, out: 9, cache_read: 1, cache_write: 0 } });
  const a = analyticsOf({ sessions: [both, older, plain], subjects: [subject({ sessions: ['both'] })], runs: [] }, { days: 7, now: NOW });
  const day = (d) => a.daily.find((x) => x.day === d);
  assert.equal(day(yesterday).tokens_new, 60);
  assert.equal(day(yesterday).reread, 10);
  assert.equal(day(today).tokens_new, 30 + 10 + 5 + 9, 'a session started earlier spends on the day it ran; one without messages stays on the day it started');
  assert.deepEqual(day(today).by_project, { a: 40, b: 14 });
  assert.equal(day(today).sessions, 1, 'sessions and time stay with the day each started');
  assert.equal(day(before).tokens_new, 0);
  assert.equal(a.earlier_new, 5, 'what the day series holds beyond the sessions of the range');
  assert.equal(a.daily.reduce((n, d) => n + d.tokens_new, 0), a.kpis.current.tokens_new_total + a.earlier_new);
  const model = (k) => a.by.model.find((r) => r.key === k);
  assert.equal(model('claude-opus-5-5').tokens_new, 90 + 9, 'a session without messages counts under its first model');
  assert.equal(model('claude-sonnet-5-5').tokens_new, 10);
  assert.equal(model('claude-sonnet-5-5').n, 1);
  assert.equal(model('claude-opus-5-5').tokens_total, 90 + 30 + 9 + 1);
  assert.equal(model('claude-opus-5-5').active_min, null, 'a session\'s time cannot be split by model');
  assert.equal(a.by.model.reduce((n, r) => n + r.tokens_new, 0), a.kpis.current.tokens_new_total);
});

test('analytics: a session is compared with the median of its group, an outlier only above a real p90', T, () => {
  const plain = Array.from({ length: ANALYTICS.minPeers }, (_, i) => ses({ id: `p${i}`, started: iso(60 + i) }));
  const heavy = ses({ id: 'heavy', started: iso(30), tokens_by: { cache_write: 90000 } });
  const a = analyticsOf({ sessions: [...plain, heavy], subjects: [subject()], runs: [] }, { days: 1, now: NOW });
  const row = a.sessions.find((s) => s.id === 'heavy');
  assert.equal(row.group, 'ticket');
  assert.ok(row.ratio > 8, `ratio ${row.ratio}`);
  assert.equal(row.outlier, true);
  assert.equal(a.sessions[0].id, 'heavy', 'ranked by new work');
  assert.equal(a.sessions.find((s) => s.id === 'p0').outlier, false);
  // Too few peers: no outlier claim.
  const few = analyticsOf({ sessions: [ses({ id: 'x', started: iso(5) }), heavy], subjects: [subject()], runs: [] }, { days: 1, now: NOW });
  assert.equal(few.sessions.find((s) => s.id === 'heavy').outlier, false);
});

test('analytics: one row per task with all of its sessions, outcome, lead and wait time, link quality; ad hoc days stay out', T, () => {
  const sessions = [
    ses({ id: 'a1', started: iso(5 * 24 * 60), last: iso(5 * 24 * 60 - 30), owner_turns: 2 }),
    ses({ id: 'a2', started: iso(90), last: iso(30), subject_from: 'branch', owner_turns: 6, checks: [{ exit: 1 }] }),
    ses({ id: 'b1', subject: 'adhoc-fe-2026-11-07', subject_from: 'adhoc', started: iso(60) }),
  ];
  const runs = [{ id: 'a/ABC-1/r1', project: 'a', subject: 'ABC-1', status: 'done', legacy: false, started: iso(100), updated: iso(20), playbook: 'bug-resolution', reviews: [{}, {}], events: [{ kind: 'gate', result: 'waiting', ts: iso(80) }, { kind: 'answer', ts: iso(50) }] }];
  const subjects = [subject({ sessions: ['a1', 'a2'], runs: ['a/ABC-1/r1'], playbook: 'bug-resolution' }), subject({ subject: 'adhoc-fe-2026-11-07', kind: 'adhoc', sessions: ['b1'] })];
  const a = analyticsOf({ sessions, subjects, runs }, { days: 1, now: NOW });
  assert.equal(a.tasks.length, 1);
  const t = a.tasks[0];
  assert.equal(t.subject, 'ABC-1');
  assert.equal(t.sessions, 2, 'the whole task, not only the range');
  assert.equal(t.outcome, 'done');
  assert.equal(t.outcome_from, 'run');
  assert.equal(t.group, 'bug-resolution');
  assert.equal(t.owner_turns, 8);
  assert.equal(t.wait_min, 30);
  assert.equal(t.review_rounds, 2);
  assert.equal(t.runs, 1);
  assert.equal(t.lead_min, 5 * 24 * 60 - 20);
  assert.deepEqual(t.links, { strong: 1, weak: 1 });
  assert.equal(t.red_checks, 1);
  assert.equal(t.tokens_new, 2 * 10010);
  // Efficiency counts only finished tasks.
  assert.equal(a.kpis.current.tokens_per_task.n, 1);
});

test('analytics: breakdowns by project, group and model, and a day series', T, () => {
  const sessions = [ses({ id: 'x', started: iso(60), models: ['claude-sonnet-5-5'] }), ses({ id: 'y', started: iso(60), project: 'b' })];
  const a = analyticsOf({ sessions, subjects: [subject({ sessions: ['x'] })], runs: [] }, { days: 7, now: NOW });
  assert.deepEqual(a.by.project.map((r) => r.key).sort(), ['a', 'b']);
  assert.deepEqual(a.by.model.map((r) => r.key).sort(), ['claude-opus-5-5', 'claude-sonnet-5-5']);
  assert.equal(a.daily.length, 7);
  assert.equal(a.daily.at(-1).sessions, 2);
  assert.equal(a.daily.at(-1).tokens_new, 2 * 10010);
});

test('analytics: a task counts its moves back (plan 015 stage backflows); two or more is a reason, with its kinds', T, () => {
  const sessions = [ses({ id: 'k1', started: iso(90), last: iso(30) })];
  const back = { count: 3, reasons: [{ kind: 'regressed', ts: iso(80) }, { kind: 'pr_closed', ts: iso(60), pr: 4 }, { kind: 'changes_requested', ts: iso(40), pr: 5 }] };
  const subjects = [subject({ sessions: ['k1'], stage: { stage: 'pr', backflows: back } }), subject({ subject: 'ABC-9', sessions: ['k1'], stage: { stage: 'doing', backflows: { count: 1, reasons: [{ kind: 'regressed', ts: iso(70) }] } } }), subject({ subject: 'ABC-8', sessions: ['k1'] })];
  const a = analyticsOf({ sessions, subjects, runs: [] }, { days: 1, now: NOW });
  const by = (s) => a.tasks.find((t) => t.subject === s);
  assert.equal(by('ABC-1').backflows, 3);
  assert.deepEqual(by('ABC-1').drivers.find((d) => d.id === 'backflows'), { id: 'backflows', label: 'Went back', evidence: '3 moves back: tests went red after a retest, a PR was closed without merge, changes were requested on a PR' });
  assert.equal(by('ABC-9').backflows, 1);
  assert.ok(!by('ABC-9').drivers.some((d) => d.id === 'backflows'), 'one move back is not yet a reason');
  assert.equal(by('ABC-8').backflows, 0, 'a row without a stage counts none');
});

test('analytics per project (CKP-ANA-12): one project scopes sessions, tasks, runs and the medians they are compared with', T, () => {
  const plain = Array.from({ length: ANALYTICS.minPeers }, (_, i) => ses({ id: `b${i}`, project: 'b', subject: 'B-1', started: iso(60 + i), tokens_by: { cache_write: 900000 } }));
  const sessions = [...plain, ses({ id: 'a1', started: iso(30) }), ses({ id: 'a2', started: iso(40), tokens_by: { cache_write: 90000 } })];
  const runs = [{ id: 'a/ABC-1/r1', project: 'a', subject: 'ABC-1', status: 'done', legacy: false, started: iso(50), updated: iso(20), reviews: [{}], events: [] },
    { id: 'b/B-1/r1', project: 'b', subject: 'B-1', status: 'done', legacy: false, started: iso(50), updated: iso(20), reviews: [{}, {}, {}], events: [] }];
  const subjects = [subject({ sessions: ['a1', 'a2'], runs: ['a/ABC-1/r1'] }), subject({ project: 'b', subject: 'B-1', sessions: plain.map((s) => s.id), runs: ['b/B-1/r1'] })];
  const a = analyticsOf({ sessions, subjects, runs }, { days: 1, now: NOW, project: 'a' });
  assert.equal(a.project, 'a');
  assert.deepEqual(a.sessions.map((s) => s.id).sort(), ['a1', 'a2']);
  assert.deepEqual(a.tasks.map((t) => t.subject), ['ABC-1']);
  assert.equal(a.tasks[0].review_rounds, 1, 'only its own runs');
  assert.equal(a.coverage.sessions, 2);
  assert.deepEqual(a.by.project.map((r) => r.key), ['a']);
  assert.deepEqual(Object.keys(a.groups.sessions), ['ticket']);
  assert.equal(a.groups.sessions.ticket.n, 2, 'compared within the project, not with b');
  assert.equal(analyticsOf({ sessions, subjects, runs }, { days: 1, now: NOW }).project, null);
});

test('analytics per project: each project has its progress, consumption, rework and efficiency, against its previous period', T, () => {
  const sessions = [
    ses({ id: 'a1', started: iso(30), checks: [{ exit: 1 }, { exit: 1 }, { exit: 1 }, { exit: 0 }] }),
    ses({ id: 'a2', subject: 'ABC-2', started: iso(40), live: true }),
    ses({ id: 'b1', project: 'b', subject: 'B-1', started: iso(50), tokens_by: { cache_write: 190000 } }),
    ses({ id: 'b0', project: 'b', subject: 'B-1', started: iso(30 * 60) }),
  ];
  const runs = [{ id: 'a/ABC-1/r1', project: 'a', subject: 'ABC-1', status: 'done', legacy: false, started: iso(50), updated: iso(20), reviews: [{}, {}], events: [] },
    { id: 'a/ABC-1/r2', project: 'a', subject: 'ABC-1', status: 'done', legacy: false, started: iso(45), updated: iso(20), reviews: [], events: [] }];
  const subjects = [subject({ sessions: ['a1'], runs: ['a/ABC-1/r1', 'a/ABC-1/r2'], stage: { backflows: { count: 1, reasons: [{ kind: 'regressed' }] } } }),
    subject({ subject: 'ABC-2', sessions: ['a2'] }), subject({ project: 'b', subject: 'B-1', sessions: ['b1', 'b0'] })];
  const a = analyticsOf({ sessions, subjects, runs }, { days: 1, now: NOW });
  assert.deepEqual(a.projects.map((p) => p.key), ['b', 'a'], 'ranked by new tokens');
  const pa = a.projects.find((p) => p.key === 'a').current;
  assert.equal(pa.sessions, 2);
  assert.equal(pa.tasks, 2);
  assert.equal(pa.tasks_finished, 1);
  assert.equal(pa.tasks_open, 1);
  assert.equal(pa.tasks_other, 0);
  assert.equal(pa.rework_rate, 0.5, 'one of two sessions with 3+ red checks');
  assert.equal(pa.backflows, 1);
  assert.equal(pa.review_rounds, 2);
  assert.equal(pa.tasks_restarted, 1);
  assert.equal(pa.task_rework_rate, 0.5, 'a task that went back or ran again, of all tasks');
  const pb = a.projects.find((p) => p.key === 'b');
  assert.equal(pb.current.sessions, 1);
  assert.equal(pb.previous.sessions, 1, 'its own previous period');
  assert.equal(pb.current.tokens_new_total, 191010);
  // The day series carries each project's new tokens, for a stack by project.
  assert.deepEqual(a.daily.at(-1).by_project, { a: 2 * 10010, b: 191010 });
});

test('a ticket counts the sessions and runs of its branch aliases; an alias is not a task of its own; a session that only mentioned it is out', T, () => {
  const sessions = [
    ses({ id: 't1', subject: 'ABC-1', started: iso(60) }),
    ses({ id: 'b1', subject: 'WIP-fix-abc-1-drawer', subject_from: 'branch', started: iso(50), checks: [{ exit: 1 }] }),
    { ...ses({ id: 'm1', subject: 'ABC-1', started: iso(40) }), relation: 'mentioned' },
  ];
  const run = { id: 'a/WIP-fix-abc-1-drawer/r1', project: 'a', subject: 'WIP-fix-abc-1-drawer', status: 'done', legacy: false, started: iso(55), updated: iso(45), reviews: [{}], events: [] };
  const subjects = [
    subject({ sessions: ['t1', 'm1'], aliases: ['WIP-fix-abc-1-drawer'] }),
    subject({ subject: 'WIP-fix-abc-1-drawer', kind: 'branch', sessions: ['b1'], runs: [run.id], alias_of: 'ABC-1' }),
  ];
  const a = analyticsOf({ sessions, subjects, runs: [run] }, { days: 1, now: NOW });
  assert.deepEqual(a.tasks.map((t) => t.subject), ['ABC-1']);
  const t = a.tasks[0];
  assert.deepEqual(t.session_ids.sort(), ['b1', 't1']);
  assert.equal(t.runs, 1);
  assert.equal(t.red_checks, 1);
  assert.equal(t.outcome, 'done');
});

test('plan 028: a joined PR\'s run is counted on the task and does not say its outcome, as on Work', T, () => {
  const sessions = [ses({ id: 't1', subject: 'ABC-1', started: iso(60) })];
  const own = { id: 'a/ABC-1/r1', project: 'a', subject: 'ABC-1', status: 'partial', legacy: false, started: iso(55), updated: iso(50), reviews: [], events: [] };
  const pr = { id: 'a/pr-fe-1/r1', project: 'a', subject: 'pr-fe-1', status: 'done', legacy: false, started: iso(40), updated: iso(30), reviews: [], events: [] };
  const subjects = [
    subject({ sessions: ['t1'], runs: [own.id], aliases: ['pr-fe-1'] }),
    subject({ subject: 'pr-fe-1', kind: 'pr', runs: [pr.id], alias_of: 'ABC-1', alias_how: 'host' }),
  ];
  const t = analyticsOf({ sessions, subjects, runs: [own, pr] }, { days: 1, now: NOW }).tasks[0];
  assert.equal(t.runs, 2);
  assert.equal(t.outcome, 'partial');
});

test('analytics per project: a project active only through a live session started before the range still has its row', T, () => {
  const sessions = [ses({ id: 'a1', started: iso(30) }), ses({ id: 'c1', project: 'c', subject: 'C-1', live: true, started: iso(3 * 24 * 60) })];
  const subjects = [subject({ sessions: ['a1'] }), subject({ project: 'c', subject: 'C-1', sessions: ['c1'] })];
  const a = analyticsOf({ sessions, subjects, runs: [] }, { days: 1, now: NOW });
  const c = a.projects.find((p) => p.key === 'c');
  assert.ok(c, 'its task is in the range, so is the project');
  assert.equal(c.current.sessions, 0);
  assert.equal(c.current.tasks, 1);
  assert.equal(c.current.tasks_open, 1);
});
