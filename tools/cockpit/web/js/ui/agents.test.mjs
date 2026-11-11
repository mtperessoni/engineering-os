// Plan 049 slice 1: the Agents tab, the fleet on one screen. Rows, filters, selection and the bulk actions; offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agentFilter, agentRows, agentsBulk, agentsSummary, bulkReach, bulkTargets, pickAgent, picked, setAgentFilter } from './agents.js';

const T = { timeout: 5000 };
const NOW = Date.parse('2026-11-11T15:00:00Z');
const ago = (min) => new Date(NOW - min * 60000).toISOString();
const job = (id, state, o = {}) => ({ id, state, title: `job ${id}`, cwd: 'C:/w/fe', started: ago(o.min ?? 30), ended: o.ended ?? null, cost_usd: o.cost ?? 0.5, tools: 4, last_tool: o.tool ?? 'Bash', ...o.extra });
const ses = (id, o = {}) => ({ id, name: `ses ${id}`, title: null, live: o.live ?? true, status: o.status ?? 'idle', waits: o.waits ?? false, status_since: ago(5),
  project: 'p', subject: o.subject ?? 'ABC-1', started: ago(o.min ?? 60), tokens_new: 12000, activity: o.tool ? { now: { tool: o.tool, since: ago(1) } } : null });
const alert = (id, session) => ({ id, severity: 'high', title: id, session, project: 'p', subject: 'ABC-1', since: ago(2) });

const fleet = () => agentRows({
  jobs: [job('d1', 'working', { min: 10 }), job('d2', 'idle', { min: 50 }), job('d3', 'ended', { min: 90, ended: ago(5) }), job('old', 'ended', { min: 900, ended: ago(600) })],
  sessions: [ses('v1', { status: 'busy', tool: 'Edit', min: 20 }), ses('v2', { waits: true, min: 70 }), ses('v3', { min: 40 }), ses('gone', { live: false }), ses('d2', { subject: 'ABC-2' })],
  alerts: [alert('ALR-STUCK', 'v3'), alert('ALR-PROCESS', 'v3'), alert('ALR-RED', 'd1')],
  now: NOW,
});

test('one row per agent: each driven job still shown and each other live session; in the order they started, whatever their state', T, () => {
  const rows = fleet();
  assert.deepEqual(rows.map((r) => r.id), ['d3', 'v2', 'd2', 'v3', 'v1', 'd1'], 'by start, oldest first: a list never reorders itself (plan 033)');
  assert.ok(!rows.some((r) => r.id === 'old'), 'a job ended long ago has left, as on Live');
  assert.ok(!rows.some((r) => r.id === 'gone'), 'a closed session is no agent');
  assert.equal(rows.filter((r) => r.id === 'd2').length, 1, 'a driven session is one row, not two');
});

test('each row says its state, its task, its time, its cost or tokens, its last step and its signals', T, () => {
  const by = Object.fromEntries(fleet().map((r) => [r.id, r]));
  assert.equal(by.d2.state, 'needs', 'a driven one waiting for your message');
  assert.equal(by.v2.state, 'needs', 'a VS Code one that waits for you');
  assert.equal(by.d1.state, 'signal', 'working, but its last check was red');
  assert.deepEqual(by.d1.signals, ['ALR-RED']);
  assert.equal(by.v3.state, 'signal');
  assert.deepEqual(by.v3.signals, ['ALR-STUCK'], 'only the alerts about an agent\'s own work');
  assert.equal(by.v1.state, 'working');
  assert.equal(by.v1.last, 'Edit');
  assert.equal(by.d1.last, 'Bash');
  assert.equal(by.d3.state, 'ended');
  assert.equal(by.d2.subject, 'ABC-2', 'a driven job takes its task from its session record');
  assert.equal(by.d1.ran, 10);
  assert.equal(by.d1.cost, 0.5);
  assert.equal(by.v1.tokens, 12000);
  assert.equal(by.v1.driven, false);
});

test('the summary counts what needs you, what has a signal, what works, and the cost of the driven ones', T, () => {
  const s = agentsSummary(fleet());
  assert.deepEqual({ total: s.total, needs: s.needs, signal: s.signal, working: s.working }, { total: 6, needs: 2, signal: 2, working: 1 });
  assert.equal(s.cost, 1.5, 'three driven jobs shown, at US$ 0.50 each');
});

test('a filter keeps its rows in place; an unknown filter shows all', T, () => {
  setAgentFilter('needs');
  assert.equal(agentFilter(), 'needs');
  assert.deepEqual(fleet().filter((r) => r.state === agentFilter()).map((r) => r.id), ['v2', 'd2']);
  setAgentFilter('nonsense');
  assert.equal(agentFilter(), 'all');
});

test('only a driven agent still running can be picked for a bulk action; a pick that ended drops out', T, () => {
  const rows = fleet();
  for (const id of ['d1', 'd2', 'd3', 'v1']) pickAgent(id);
  assert.deepEqual(bulkTargets(rows).map((r) => r.id).sort(), ['d1', 'd2'], 'a VS Code session is read only here; an ended job has nothing to stop');
  pickAgent('d2');
  assert.deepEqual(bulkTargets(rows).map((r) => r.id), ['d1'], 'a second click unpicks');
  assert.ok(picked().has('d1'));
  pickAgent('d1');
});

test('the bulk action posts one stop per agent, or one interrupt per working agent, and reports each failure', T, async () => {
  const rows = fleet();
  const calls = [];
  const post = async (url, body) => { calls.push([url, body.id]); if (body.id === 'd2') throw new Error('gone'); return { ok: true }; };
  const stop = await agentsBulk('stop', rows.filter((r) => ['d1', 'd2'].includes(r.id)), { post });
  assert.deepEqual(calls, [['/api/drive/stop', 'd2'], ['/api/drive/stop', 'd1']], 'in the rows\' order: d2 started first');
  assert.deepEqual(stop, { done: 1, failed: [{ id: 'd2', error: 'gone' }] });
  calls.length = 0;
  const pause = await agentsBulk('interrupt', rows.filter((r) => ['d1', 'd2'].includes(r.id)), { post });
  assert.deepEqual(calls, [['/api/drive/interrupt', 'd1']], 'only a working agent has a turn to interrupt');
  assert.equal(pause.done, 1);
  await assert.rejects(agentsBulk('delete', rows, { post }), /unknown bulk action/);
});

// Review 1 of plan 049.
test('review 1: a driven session handed to VS Code is a VS Code row, read only; a job ended long ago hides no live session', T, () => {
  const rows = agentRows({
    jobs: [job('h1', 'vscode', { min: 30 }), job('h2', 'handing', { min: 20 }), job('old', 'ended', { min: 900, ended: ago(600) })],
    sessions: [ses('h1', { status: 'busy', tool: 'Edit', min: 30 }), ses('old', { min: 5, waits: true })],
    now: NOW,
  });
  const by = Object.fromEntries(rows.map((r) => [r.id, r]));
  assert.equal(by.h1?.driven, false, 'it works in VS Code now: no Stop from here');
  assert.equal(by.h1.state, 'working');
  assert.equal(by.h2, undefined, 'on its way to VS Code, and not live there yet');
  assert.equal(by.old?.driven, false, 'resumed in VS Code an hour after its driven job ended');
  for (const id of ['h1', 'h2', 'old']) pickAgent(id);
  assert.deepEqual(bulkTargets(rows), [], 'nothing here can be stopped from the cockpit');
});

test('review 1: the bulk action says how many it reaches, and keeps a failed pick to retry', T, async () => {
  const rows = fleet().filter((r) => ['d1', 'd2'].includes(r.id));
  assert.deepEqual(bulkReach('interrupt', rows).map((r) => r.id), ['d1'], 'only the working one has a turn to interrupt');
  assert.equal(bulkReach('stop', rows).length, 2);
  for (const r of rows) if (!picked().has(r.id)) pickAgent(r.id);
  const post = async (url, body) => { if (body.id === 'd2') throw new Error('gone'); };
  await agentsBulk('stop', rows, { post });
  assert.ok(!picked().has('d1'), 'a stopped agent is unpicked');
  assert.ok(picked().has('d2'), 'a failed one stays picked, to retry');
  pickAgent('d2');
});

test('review 1: the view filters its rows, marks the picks, and keeps the keyboard on a pick or a filter across a redraw', T, async () => {
  const { setDriveJobs } = await import('./drive.js');
  const { S } = await import('../state.js');
  const { viewAgents } = await import('../views/agents.js');
  const was = S.snap;
  S.snap = { projects: [], subjects: [], sessions: [ses('v2', { waits: true, min: 70 }), ses('v1', { status: 'busy', min: 20 })], alerts: [] };
  setDriveJobs([job('d1', 'working', { min: 10 }), job('d2', 'idle', { min: 50 })]);
  try {
    pickAgent('d1');
    setAgentFilter('all');
    const all = String(viewAgents({ now: NOW }));
    assert.match(all, /<input type="checkbox" class="agent-pick" data-agent-pick="d1" data-key="agent-pick-d1" aria-label="Select job d1" checked>/);
    assert.match(all, /data-agent-pick="d2" data-key="agent-pick-d2"[^>]*aria-label="Select job d2">/, 'd2 not picked');
    assert.doesNotMatch(all, /data-agent-pick="v1"/, 'a VS Code session has no pick');
    assert.match(all, /data-agent-filter="needs" data-key="agent-filter-needs"/);
    assert.match(all, /role="group" aria-label="The agents you picked"/);
    assert.equal((all.match(/role="status"/g) ?? []).length, 1, 'one live region for the bulk result, not one per row');
    setAgentFilter('needs');
    const needs = String(viewAgents({ now: NOW }));
    assert.match(needs, /href="#\/live\/v2"/);
    assert.match(needs, /href="#\/live\/d2"/);
    assert.doesNotMatch(needs, /href="#\/live\/d1"/, 'the filter keeps only what needs you');
  } finally { setAgentFilter('all'); pickAgent('d1'); setDriveJobs([]); S.snap = was; }
});
