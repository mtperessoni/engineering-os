// Tests for tools/cockpit/task-cost.mjs (plan 010, PRD CKP-ANA-13): everything one ticket cost, from the snapshot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { taskCost } from './task-cost.mjs';

process.env.TZ = 'America/Sao_Paulo';
const T = { timeout: 5000 };
const NOW = Date.parse('2026-11-07T15:00:00Z');
const iso = (minAgo) => new Date(NOW - minAgo * 60000).toISOString();

function ses(o = {}) {
  const by = { in: 10, out: 1000, cache_read: 50000, cache_write: 9000, ...(o.tokens_by ?? {}) };
  return {
    id: o.id, name: null, title: o.title ?? `title ${o.id}`, live: Boolean(o.live), status: o.live ? 'busy' : 'ended', relation: o.relation ?? 'worked',
    project: 'a', subject: o.subject ?? 'ABC-1', subject_from: 'ticket', models: ['claude-opus-5-5'], started: o.started ?? iso(120), ended: iso(60), last: o.last ?? iso(60),
    active_min: o.active_min ?? 30, tokens: 60000, tokens_agents: o.tokens_agents ?? 0, tokens_total: 60000 + (o.tokens_agents ?? 0),
    tokens_by: by, tokens_new: by.in + by.out + by.cache_write, peak_context: 100000, context_window: 1_000_000,
    turns: 40, tool_calls: 60, owner_turns: o.owner_turns ?? 4, edits: 3, compactions: o.compactions ?? 0, interrupts: o.interrupts ?? 0, denials: o.denials ?? 0,
    pushes: o.pushes ?? 0, prs: o.prs ?? 0, agents: o.agents ?? [], checks: o.checks ?? [], commits: o.commits ?? [], tool_errors: o.tool_errors ?? {}, flags: [], skills: [], eval: false, runs: [],
  };
}

test('a session across midnight shows on each day it spent, by its messages', T, () => {
  const s = snap();
  const a = s.sessions.find((x) => x.id === 's2');
  const today = new Date(NOW).toLocaleDateString('sv');
  const yesterday = new Date(NOW - 86400000).toLocaleDateString('sv');
  a.usage_by_day = [{ day: yesterday, model: 'm', new: 6000, reread: 0, usd: 1 }, { day: today, model: 'm', new: 4000, reread: 0, usd: 0.5 }, { day: today, model: 'n', new: 10, reread: 0, usd: 0.25 }];
  const c = taskCost(s, 'a', 'ABC-1', { now: NOW });
  assert.equal(c.totals.cost_usd, 1.75);
  assert.equal(c.totals.cost_missing, 1, 'the other session has no messages to price, and that is said');
  a.usage_by_day = [{ day: today, model: 'n', new: 10, reread: 0, usd: null }];
  assert.equal(taskCost(s, 'a', 'ABC-1', { now: NOW }).totals.cost_usd, null, 'nothing priced is no cost known, not a cost of zero');
  a.usage_by_day = []; a.turns = 0; a.tokens_total = 0; a.tokens_by = null;
  assert.equal(taskCost(s, 'a', 'ABC-1', { now: NOW }).totals.cost_missing, 1, 'a tab opened with no work cost nothing: it is not missing a cost');
  const on = (d) => c.daily.find((x) => x.day === d)?.sessions.find((x) => x.id === 's2');
  assert.equal(on(yesterday).tokens_new, 6000);
  assert.equal(on(today).tokens_new, 4010);
  assert.equal(on(yesterday).active_min + on(today).active_min, 30, 'its time counts once');
});

function snap() {
  const sessions = [
    ses({ id: 's1', started: iso(3 * 24 * 60), last: iso(3 * 24 * 60 - 40), checks: [{ exit: 0 }, { exit: 1 }, { exit: 1 }], commits: [{ sha: 'aaa1111', branch: 'fix/x', ts: iso(3 * 24 * 60 - 41) }],
      agents: [{ type: 'Explore', desc: 'find the drawer', result: 'ok', active_min: 2, tokens: 40000 }], tokens_agents: 40000, tool_errors: { Bash: 2 }, interrupts: 1 }),
    ses({ id: 's2', subject: 'WIP-fix-abc-1-x', started: iso(120), agents: [{ type: 'general-purpose', desc: 'review', result: 'error', tokens: 90000 }], tokens_agents: 90000, compactions: 1, prs: 1 }),
    ses({ id: 's3', relation: 'mentioned', started: iso(90) }),
    ses({ id: 'other', subject: 'ABC-2', started: iso(60) }),
  ];
  const run = { id: 'a/ABC-1/r1', project: 'a', subject: 'ABC-1', status: 'done', legacy: false, started: iso(3 * 24 * 60), updated: iso(30), reviews: [{}, {}], events: [{ kind: 'gate', result: 'waiting', ts: iso(200) }, { kind: 'answer', ts: iso(140) }] };
  const subjects = [
    { project: 'a', subject: 'ABC-1', kind: 'ticket', title: 'Fix the drawer', runs: [run.id], sessions: ['s1', 's3'], aliases: ['WIP-fix-abc-1-x'], playbook: 'bug-resolution' },
    { project: 'a', subject: 'WIP-fix-abc-1-x', kind: 'branch', title: null, runs: [], sessions: ['s2'], aliases: [], alias_of: 'ABC-1' },
    { project: 'a', subject: 'ABC-2', kind: 'ticket', title: 'Other', runs: [], sessions: ['other'], aliases: [] },
  ];
  return { sessions, subjects, runs: [run] };
}

test('one ticket over its whole life: its branch aliases in, a session that only mentioned it out', T, () => {
  const c = taskCost(snap(), 'a', 'ABC-1', { now: NOW });
  assert.equal(c.title, 'Fix the drawer');
  assert.deepEqual(c.members, ['ABC-1', 'WIP-fix-abc-1-x']);
  assert.deepEqual(c.sessions.map((s) => s.id), ['s1', 's2'], 'oldest first');
  assert.equal(c.totals.sessions, 2);
  assert.equal(c.totals.active_min, 60);
  assert.equal(c.totals.tokens_new, 2 * 10010);
  assert.equal(c.totals.tokens_total, 2 * 60000 + 40000 + 90000);
  assert.equal(c.totals.agents_tokens, 130000);
  assert.equal(c.totals.prs, 1);
  assert.equal(c.totals.wait_min, 60);
  assert.equal(c.totals.lead_min, 3 * 24 * 60 - 30);
  assert.equal(c.outcome, 'done');
  // The same name of a branch alias leads to its ticket.
  assert.equal(taskCost(snap(), 'a', 'WIP-fix-abc-1-x', { now: NOW }).subject, 'ABC-1');
  assert.equal(taskCost(snap(), 'a', 'NOPE', { now: NOW }), null);
});

test('rework and friction, subagents, commits and a day series', T, () => {
  const c = taskCost(snap(), 'a', 'ABC-1', { now: NOW });
  assert.deepEqual(c.rework, { checks: 3, red_checks: 2, tool_errors: 2, interrupts: 1, denials: 0, compactions: 1, review_rounds: 2, runs: 1, backflows: 0 });
  assert.deepEqual(c.agents.map((g) => [g.type, g.tokens, g.session, g.result]), [['general-purpose', 90000, 's2', 'error'], ['Explore', 40000, 's1', 'ok']]);
  assert.deepEqual(c.commits.map((x) => [x.sha, x.session]), [['aaa1111', 's1']]);
  assert.equal(c.daily.length, 2);
  assert.deepEqual(c.daily.map((d) => d.sessions.map((s) => s.id)), [['s1'], ['s2']]);
  assert.ok(c.sessions.every((s) => Array.isArray(s.drivers)));
  assert.equal(c.sessions[0].red_checks, 2);
});

test('review 1: compared with the groups given (the last 90 days, computed once per snapshot), over the span the ticket lived only', T, () => {
  const s = snap();
  const c = taskCost(s, 'a', 'ABC-1', { now: NOW, groups: { 'bug-resolution': { n: 12, median: 10000, p90: 30000 } } });
  assert.deepEqual([c.compare.n, c.compare.median, c.compare.ratio], [12, 10000, 2 * 10010 / 10000]);
  assert.equal(c.compare.window_days, 90);
  assert.equal(taskCost(s, 'a', 'ABC-1', { now: NOW, groups: {} }).compare, null, 'no finished task of its kind: not compared');
});

test('review 1: eval sessions left out are counted; no split means no re-read total; a session without a start is on an unknown day; no sessions renders totals of zero', T, () => {
  const s = snap();
  s.sessions.push({ ...s.sessions[0], id: 'ev', eval: true });
  s.subjects[0].sessions.push('ev');
  s.sessions[1] = { ...s.sessions[1], tokens_by: null, tokens_new: null };
  s.sessions[0] = { ...s.sessions[0], started: null };
  const c = taskCost(s, 'a', 'ABC-1', { now: NOW });
  assert.equal(c.totals.eval_left_out, 1);
  assert.equal(c.totals.tokens_new, null);
  assert.equal(c.totals.reread, null);
  assert.ok(c.daily.some((d) => d.day === 'unknown'));
  assert.ok(!c.daily.some((d) => d.day.includes('NaN')));
  const none = taskCost({ sessions: [], subjects: [{ project: 'a', subject: 'Z-1', kind: 'ticket', title: 'Z', runs: [], sessions: [], aliases: [] }], runs: [] }, 'a', 'Z-1', { now: NOW });
  assert.deepEqual([none.totals.sessions, none.daily.length, none.sessions.length], [0, 0, 0]);
});
