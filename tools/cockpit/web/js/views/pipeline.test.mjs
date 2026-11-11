// #/pipeline (plan 037 slice 3): every ticket on the delivery pipeline, a column per station; the playbook runs moved to
// Playbooks. Offline, over the fixture with rows whose pipeline deliveryOf builds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from '../../../test/fixture.mjs';
import { buildSnapshot } from '../../../model.mjs';
import { lite } from '../../../serve.mjs';
import { deliveryOf } from '../../../shared/delivery.mjs';
import { S } from '../state.js';
import { redirectOf, route } from '../routes.js';
import { rail, sectionTabs } from './rail.js';

const T = { timeout: 20000 };
const { generated, ...rest } = lite(buildSnapshot(fixture().opts));
const NOW = Date.parse('2026-11-10T12:00:00Z');
const H = (h) => new Date(NOW - h * 3600000).toISOString();
const stage = (o = {}) => ({ stage: 'doing', holder: 'agent', next: 'watch', pr: null, backflows: { count: 0, reasons: [] }, ...o });
const ev = (key, h) => ({ key, ts: H(h), source: 'recorded', label: key });
const row = (subject, o, d) => ({ project: 'a', subject, kind: 'ticket', title: `Title of ${subject}`, alias_of: null, aliases: [], work_state: 'working', bug: false, runs: [], sessions: [], ...o, delivery: deliveryOf({ kind: o.kind ?? 'ticket', bug: o.bug ?? false, ...d }) });
const ROWS = [
  row('T-1', { bug: true }, { bug: true, milestones: { events: [ev('reproduced', 5)] }, stage: stage() }),
  row('T-2', { work_state: 'asks' }, { milestones: { events: [ev('implemented', 30)] }, stage: stage({ stage: 'pr', holder: 'you', next: 'merge', pr: { number: 9, state: 'open', ci: 'green', review: 'approved', created: H(20) } }) }),
  row('T-3', {}, { milestones: { events: [ev('implemented', 40)] }, stage: stage({ stage: 'pr', holder: 'others', next: 'wait_ci', pr: { number: 8, state: 'open', ci: 'pending', created: H(2) } }) }),
  row('T-4', {}, { milestones: { events: [ev('implemented', 9)] }, runs: [{ id: 'r', started: H(9), reviews: [{ round: 1, ts: H(3), high: 1 }] }], stage: stage() }),
  row('T-5', { work_state: 'pending' }, { milestones: { events: [ev('implemented', 50)] }, stage: stage({ holder: 'nobody', next: 'pick_up' }) }),
  row('T-6', { work_state: 'done' }, { stage: stage({ stage: 'merged', holder: null, next: null, since: H(30), pr: { number: 6, state: 'merged', merged: H(30) } }) }),
  row('T-7', { work_state: 'done' }, { stage: stage({ stage: 'merged', holder: null, next: null, since: H(400), pr: { number: 7, state: 'merged', merged: H(400) } }) }),
  row('T-8', { kind: 'pr', alias_of: 'T-2', work_state: 'working' }, { stage: stage() }),
];
const realNow = Date.now;
const at = async (hash, o = {}) => {
  Object.assign(S, { snap: { ...rest, version: 'v1', subjects: ROWS }, version: 'v1', details: false, page: {}, show: new Set(), dlScope: 'active', dlType: 'all', dlHolder: 'all', dlProject: 'all', ...o });
  Date.now = () => NOW;
  try { return String(await route(hash)); } finally { Date.now = realNow; }
};
const column = (page, name) => page.split('class="bcol"').find((c) => c.includes(`class="bcol-name">${name}<`)) ?? assert.fail(`no column ${name}`);
const keys = (html) => [...html.matchAll(/class="bcard [^"]*" href="#\/t\/[^/]+\/([^"]+)"/g)].map((m) => m[1]);

test('a column per station in the order of the work, each ticket in the column of its station', T, async () => {
  const page = await at('#/pipeline');
  const names = [...page.matchAll(/class="bcol-name">([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(names, ['Understand', 'Plan', 'Build', 'Review', 'Test', 'Pull request', 'Done']);
  assert.deepEqual(keys(column(page, 'Understand')), ['T-1']);
  assert.deepEqual(keys(column(page, 'Build')), ['T-4'], 'a review that left a High open sends it back to Build');
  assert.match(column(page, 'Build'), /↺ 1/);
  assert.match(column(page, 'Understand'), /class="bcol-count">1</);
  assert.doesNotMatch(page, /T-8/, 'a PR that belongs to a ticket shows inside it');
});

test('what waits for you glows and comes first in its column; the rest by how long they have been there', T, async () => {
  const pr = column(await at('#/pipeline'), 'Pull request');
  assert.deepEqual(keys(pr), ['T-2', 'T-3']);
  assert.match(pr, /class="bcard feature you"|class="bcard [a-z]+ you"/);
  assert.match(pr, /Waits for you: merge/);
  assert.match(pr, /class="bcol-sub">1 for you/);
});

test('active work by default; open work on request; Done keeps the last 7 days', T, async () => {
  const active = await at('#/pipeline');
  assert.doesNotMatch(active, /T-5/, 'work left but nobody on it is not active');
  assert.deepEqual(keys(column(active, 'Done')), ['T-6']);
  const open = await at('#/pipeline', { dlScope: 'open' });
  assert.match(open, /T-5/);
});

test('filters: by type and by who holds it', T, async () => {
  assert.deepEqual(keys(await at('#/pipeline', { dlType: 'bug' })), ['T-1']);
  assert.deepEqual(keys(await at('#/pipeline', { dlHolder: 'you' })), ['T-2']);
  assert.match(await at('#/pipeline'), /data-dl="dlHolder:you"[^>]*>⏸ Waits for you <span class="count">1</);
});

test('Lines: one ticket a line with its seven dots, its station and who holds it', T, async () => {
  const page = await at('#/pipeline/lines');
  assert.match(page, /href="#\/pipeline\/lines"[^>]*aria-current="page"/);
  const line = page.split('<a class="dline ').find((l) => l.includes('T-4'));
  assert.match(line, /class="dmini"/);
  assert.equal((line.match(/class="dm /g) ?? []).length, 7);
});

test('the rail: Pipeline with what waits for you; the playbook runs are a tab of Playbooks, the old address leads there', T, async () => {
  await at('#/pipeline');
  const nav = String(rail('#/pipeline').nav);
  // Plan 044 slice 3: Pipeline is a tab of Work; the Work section and the tab carry its badge.
  assert.match(nav, /class="nav-item active" href="#\/work"[^]*?title="tickets waiting for you">1</);
  assert.match(String(sectionTabs('#/pipeline')), /href="#\/pipeline" class="on" aria-current="page">Pipeline <span class="badge" title="tickets waiting for you">1</);
  assert.equal(redirectOf('#/pipelines'), '#/playbook-runs');
  assert.equal(redirectOf('#/pipelines/ticket-tester'), '#/playbook-runs/ticket-tester');
  assert.match(String(sectionTabs('#/playbook-runs')), /href="#\/playbook-runs" class="on"/, 'Playbooks lights itself on its Runs tab, where it links (plan 044)');
  const runs = await at('#/playbook-runs');
  assert.match(runs, /href="#\/playbook-runs"[^>]*aria-current="page"[^>]*>Runs</);
  assert.match(await at('#/runs'), /href="#\/runs"[^>]*aria-current="page"[^>]*>Cost</);
});

test('Health: time at each station by type, returns by gate, the age of the work in progress, done per week', T, async () => {
  const page = await at('#/pipeline/health');
  assert.match(page, /href="#\/pipeline\/health"[^>]*aria-current="page"/);
  for (const h of ['Time at each station', 'Returns by gate', 'Work in progress by age', 'Done per week']) assert.match(page, new RegExp(`<h2>${h}</h2>`));
  const gates = page.split('<h2>Returns by gate</h2>')[1].split('</section>')[0];
  assert.match(gates, /class="lbl">Review<\/div>[^]*?class="val">1</, 'the review that left a High open');
  assert.match(page, /<svg class="chart"[^>]*aria-label="Tickets done per week/);
  assert.match(page, /Table view/, 'each chart has its table');
});
