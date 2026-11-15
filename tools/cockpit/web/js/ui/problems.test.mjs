// Problems and improvements on Now (plan 033): the open alerts grouped by what to do, each with its number, link and
// action, and what the playbooks' cost says could improve. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../state.js';
import { problemsCard, problemsOf } from './problems.js';

const T = { timeout: 5000 };
const ses = (id, tokens_new = 1000000, o = {}) => ({ id, live: true, tokens_new, name: id, title: id, project: 'a', ...o });
const alert = (id, severity, session, o = {}) => ({ id, severity, session, title: `${id} on ${session}`, since: '2026-11-08T10:00:00Z', ...o });
const snap = (alerts, sessions = [ses('s1'), ses('s2', 3000000), ses('s3')], runs = []) => ({ alerts, sessions, runs, subjects: [], projects: [{ id: 'a', name: 'client-app' }] });
const text = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const pb = (o = {}) => ({ name: 'ticket-tester', calls: 700, reread: 100000000, weight: { files_tokens: 19000, declares_reads: false }, recording: { calls: 10, reread: 1000000 }, runs_count: 3, ...o });

test('alerts of one kind are one problem: how many, the tokens of their sessions, and what to do', T, () => {
  const list = problemsOf(snap([alert('ALR-CONTEXT', 'medium', 's1'), alert('ALR-CONTEXT', 'medium', 's2'), alert('ALR-CONTEXT', 'medium', 's1', { title: 'again' })]));
  assert.equal(list.length, 1);
  const [p] = list;
  assert.equal(p.count, 2, 'two sessions, whatever the number of alerts');
  assert.equal(p.tokens, 4000000);
  assert.match(p.what, /context/i);
  assert.match(p.action, /compact/);
  assert.equal(p.href, '#/alerts', 'several: the list');
});

test('review 1: the words count what the number counts', T, () => {
  const onRun = (id) => ({ id, severity: 'critical', run: 'a/T/x-r1', title: `${id} one` });
  const three = problemsOf(snap([onRun('ALR-WORKTREE'), onRun('ALR-WORKTREE'), onRun('ALR-WORKTREE')]))[0];
  assert.equal(three.count, 1);
  assert.match(three.what, /^Runs /);
  assert.match(problemsOf(snap([onRun('ALR-PROCESS')]))[0].what, /^Runs /);
  assert.match(problemsOf(snap([alert('ALR-STUCK', 'high', 's1')]))[0].what, /^Sessions /);
});

test('review 1: while the playbooks are being read, an empty list does not say all is well', T, () => {
  const t1 = text(problemsCard(problemsOf(snap([])), { reading: true }));
  assert.doesNotMatch(t1, /Nothing wrong/);
  assert.match(t1, /still reading/i);
  assert.match(text(problemsCard(problemsOf(snap([])))), /Nothing wrong in sight/);
});

test('one case links straight to it, and a run to its run', T, () => {
  assert.equal(problemsOf(snap([alert('ALR-RED', 'high', 's1')]))[0].href, '#/s/s1');
  const r = problemsOf(snap([{ id: 'ALR-BUDGET', severity: 'critical', run: 'a/T/x-r1', title: 'over' }]))[0];
  assert.equal(r.href, '#/r/a%2FT%2Fx-r1');
  assert.equal(r.tokens, null, 'no session, no tokens to say');
});

test('the worst comes first, then a fixed order, so a live update never shuffles them', T, () => {
  const a = problemsOf(snap([alert('ALR-CONTEXT', 'medium', 's1'), alert('ALR-AGENT', 'high', 's1'), alert('ALR-PROCESS', 'critical', 's2'), alert('ALR-RED', 'high', 's3')]));
  assert.deepEqual(a.map((p) => p.id), ['ALR-PROCESS', 'ALR-RED', 'ALR-AGENT', 'ALR-CONTEXT']);
  const b = problemsOf(snap([alert('ALR-RED', 'high', 's3'), alert('ALR-PROCESS', 'critical', 's2'), alert('ALR-AGENT', 'high', 's1'), alert('ALR-CONTEXT', 'medium', 's1')]));
  assert.deepEqual(b.map((p) => p.id), a.map((p) => p.id));
});

test('a problem goes away with its alert, and only what asks for something is here', T, () => {
  assert.deepEqual(problemsOf(snap([])), []);
  assert.deepEqual(problemsOf(snap([alert('ALR-WAITING', 'medium', 's1')])), [], 'the queue already holds what waits for the owner');
  const other = problemsOf(snap([alert('ALR-NEW', 'high', 's1')]));
  assert.equal(other[0].what, 'ALR-NEW on s1', 'an alert nobody worded yet still shows');
  assert.match(other[0].action, /Open it/);
});

test('a playbook that ran with no read table is an improvement, with what it weighs', T, () => {
  const list = problemsOf(snap([]), { playbooks: [pb(), pb({ name: 'bug-resolution', weight: { files_tokens: 25000, declares_reads: true } })] });
  assert.deepEqual(list.map((p) => [p.kind, p.href]), [['improvement', '#/runs/ticket-tester']]);
  assert.match(list[0].what, /Ticket test|ticket-tester/);
  assert.match(list[0].action, /read table/);
  assert.equal(list[0].count, 3);
});

test('many calls that only record are an improvement; a few are not', T, () => {
  assert.equal(problemsOf(snap([]), { playbooks: [pb({ weight: { declares_reads: true }, recording: { calls: 3, reread: 100 } })] }).length, 0);
  const [p] = problemsOf(snap([]), { playbooks: [pb({ weight: { declares_reads: true }, recording: { calls: 80, reread: 30000000 } })] });
  assert.equal(p.kind, 'improvement');
  assert.equal(p.tokens, 30000000);
  assert.match(p.action, /--batch/);
});

test('a failed read of the playbooks costs no problem, and problems come before improvements', T, () => {
  assert.deepEqual(problemsOf(snap([]), { error: 'old server' }), []);
  const list = problemsOf(snap([alert('ALR-CONTEXT', 'medium', 's1')]), { playbooks: [pb()] });
  assert.deepEqual(list.map((p) => p.kind), ['problem', 'improvement']);
});

test('the card: number, what, tokens, action and a link for each; a quiet day says so', T, () => {
  S.snap = snap([]);
  const h = String(problemsCard(problemsOf(snap([alert('ALR-CONTEXT', 'medium', 's1'), alert('ALR-CONTEXT', 'medium', 's2')]))));
  assert.match(h, /class="prob medium"/);
  assert.match(h, /href="#\/alerts"/);
  const t = text(h);
  assert.match(t, /Problems and improvements/);
  assert.match(t, /\b2\b/);
  assert.match(t, /4\.0M new tokens/);
  assert.match(t, /compact/);
  assert.match(text(problemsCard([])), /Nothing wrong in sight/);
});

test('words from an alert are escaped', T, () => {
  const h = String(problemsCard(problemsOf(snap([alert('ALR-NEW', 'high', 's1', { title: '<img src=x onerror=alert(1)>' })]))));
  assert.doesNotMatch(h, /<img/);
});

test('plan 044: a failed scheduled job is a problem that opens Crons', T, () => {
  const [p] = problemsOf(snap([{ id: 'ALR-CRON', severity: 'high', project: 'a', job: 'pr-review', title: 'Scheduled job pr-review failed' }]));
  assert.equal(p.href, '#/crons');
  assert.match(p.what, /Scheduled jobs/);
});

test('plan 052: usage near the last 5-hour limit is a problem that says what to do', T, () => {
  const [p] = problemsOf(snap([{ id: 'ALR-QUOTA', severity: 'medium', project: 'a', subject: null, title: '5-hour usage at 85 %', since: '2026-11-08T10:00:00Z' }]));
  assert.match(p.what, /5-hour/);
  assert.match(p.action, /heavy/i);
  assert.equal(p.href, '#/alerts');
});
