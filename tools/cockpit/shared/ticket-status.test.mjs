// A ticket's type and status tags: from what the records say, in the order of the work; what nobody recorded says so.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { journeyOf, problemsOf, statusTags, workType } from './ticket-status.mjs';

const T = { timeout: 5000 };
const ev = (key, ts, source = 'recorded', more = {}) => ({ key, ts, source, label: key, ...more });
const base = { kind: 'ticket', bug: false, milestones: { events: [], regressed: false }, runs: [], stage: { stage: 'doing', pr: null } };
const tags = (o) => statusTags({ ...base, ...o });
const tag = (list, key) => list.find((t) => t.key === key);
const words = (list) => list.map((t) => t.key);

test('the type: a bug by its run or tracker, a feature by its run or tracker, the tracker\'s own word, or not recorded', T, () => {
  assert.equal(workType({ kind: 'ticket', bug: true }).key, 'bug');
  assert.equal(workType({ kind: 'ticket', runs: [{ playbook: 'feature-development' }] }).key, 'feature');
  assert.deepEqual(workType({ kind: 'ticket', trackerType: 'Story' }), { key: 'feature', word: 'Feature', from: 'the tracker says Story' });
  assert.deepEqual(workType({ kind: 'ticket', trackerType: 'Task' }), { key: 'other', word: 'Task', from: 'the tracker' });
  assert.deepEqual(workType({ kind: 'ticket' }), { key: 'unknown', word: 'Type not recorded', from: 'no run or tracker says it' });
  assert.equal(workType({ kind: 'plan' }).word, 'Core plan');
  assert.equal(workType({ kind: 'pr', bug: true }).key, 'bug', 'a bug stays a bug on any kind of work');
});

test('on a bug: reproduced or not and cause found or not; other work has neither', T, () => {
  const none = tags({ bug: true });
  assert.equal(tag(none, 'reproduced').state, 'todo');
  assert.equal(tag(none, 'reproduced').word, 'No reproduction recorded', 'what nobody recorded says so, not that it did not happen');
  assert.equal(tag(none, 'diagnosed').word, 'No cause recorded');
  assert.equal(tag(tags({}), 'reproduced'), undefined);
  const hit = tags({ bug: true, milestones: { events: [ev('reproduced', '2026-01-01T00:00:00Z'), ev('diagnosed', '2026-01-02T00:00:00Z')] } });
  assert.equal(tag(hit, 'reproduced').state, 'done');
  assert.equal(tag(hit, 'reproduced').word, 'Reproduced');
  assert.equal(tag(hit, 'reproduced').probable, false);
  assert.equal(tag(hit, 'diagnosed').word, 'Cause found');
});

test('a stage only a session suggests is probable; one any run recorded is not', T, () => {
  const inferred = tags({ bug: true, milestones: { events: [ev('reproduced', '2026-01-01T00:00:00Z', 'inferred')] } });
  assert.equal(tag(inferred, 'reproduced').probable, true);
  const both = tags({ bug: true, milestones: { events: [ev('reproduced', '2026-01-01T00:00:00Z', 'inferred'), ev('reproduced', '2026-01-02T00:00:00Z')] } });
  assert.equal(tag(both, 'reproduced').probable, false);
});

test('development: started once there is a commit, not before', T, () => {
  assert.equal(tag(tags({}), 'dev').word, 'No development recorded');
  assert.equal(tag(tags({}), 'dev').state, 'todo');
  const started = tags({ milestones: { events: [ev('implemented', '2026-01-01T00:00:00Z', 'inferred')] } });
  assert.equal(tag(started, 'dev').word, 'Development started');
  assert.equal(tag(started, 'dev').state, 'done');
  assert.equal(tag(started, 'dev').probable, false, 'a commit is a fact');
});

test('a plan shows once it exists, and draws nothing before', T, () => {
  assert.equal(tag(tags({}), 'plan'), undefined);
  assert.equal(tag(tags({ milestones: { events: [ev('planned', '2026-01-01T00:00:00Z')] } }), 'plan').word, 'Plan made');
  assert.equal(tag(tags({ milestones: { events: [ev('planned', '2026-01-01T00:00:00Z'), ev('approved', '2026-01-02T00:00:00Z')] } }), 'plan').word, 'Plan approved');
});

test('review: not done, done clean with its rounds, or only suggested by a skill', T, () => {
  assert.equal(tag(tags({}), 'review').word, 'No review recorded');
  const clean = tags({ runs: [{ id: 'r', reviews: [{ round: 1, critical: 0, high: 0, ts: '2026-01-01T00:00:00Z' }, { round: 2, critical: 0, high: 0, ts: '2026-01-02T00:00:00Z' }] }] });
  assert.equal(tag(clean, 'review').word, 'Review done · 2 rounds');
  assert.equal(tag(clean, 'review').state, 'done');
  assert.equal(tag(clean, 'problems'), undefined, 'nothing found: no tag');
  const skill = tags({ milestones: { events: [ev('reviewed', '2026-01-01T00:00:00Z', 'inferred')] } });
  assert.equal(tag(skill, 'review').probable, true);
});

test('problems: found in a review round and still open, then fixed by a later clean round', T, () => {
  const open = { id: 'r', reviews: [{ round: 1, critical: 1, high: 2, ts: '2026-01-01T00:00:00Z' }] };
  assert.deepEqual(problemsOf([open]), { found: 3, open: 3, notes: false });
  assert.equal(tag(tags({ runs: [open] }), 'problems').state, 'bad');
  assert.equal(tag(tags({ runs: [open] }), 'problems').word, '3 problems open');
  const fixed = { id: 'r', reviews: [...open.reviews, { round: 2, critical: 0, high: 0, ts: '2026-01-02T00:00:00Z' }] };
  assert.deepEqual(problemsOf([fixed]), { found: 3, open: 0, notes: false });
  assert.equal(tag(tags({ runs: [fixed] }), 'problems').word, '3 found · all resolved');
  assert.equal(tag(tags({ runs: [fixed] }), 'problems').state, 'done');
});

test('rounds that re-check the same problems count them once, by their worst round', T, () => {
  const run = { id: 'r', reviews: [{ round: 1, critical: 0, high: 2, ts: '2026-01-01T00:00:00Z' }, { round: 2, critical: 0, high: 1, ts: '2026-01-02T00:00:00Z' }, { round: 3, critical: 0, high: 0, ts: '2026-01-03T00:00:00Z' }] };
  assert.equal(problemsOf([run]).found, 2);
});

test('problems: findings of a test run stay open until a newer run passes; its notes say so', T, () => {
  const fail = (id, started) => ({ id, started, verdict: 'FAIL', why: { findings: [{ severity: 'High' }, { severity: 'Medium' }, { severity: 'Low' }] } });
  const r1 = fail('r1', '2026-01-01T00:00:00Z');
  assert.deepEqual(problemsOf([r1]), { found: 3, open: 3, notes: false });
  const r2 = fail('r2', '2026-01-02T00:00:00Z');
  assert.equal(problemsOf([r1, r2]).found, 3, 'the same findings, re-tested, count once');
  const r3 = { id: 'r3', started: '2026-01-03T00:00:00Z', verdict: 'PASS WITH NOTES' };
  assert.deepEqual(problemsOf([r1, r2, r3]), { found: 3, open: 0, notes: true });
  const list = tags({ runs: [r1, r2, r3] });
  assert.equal(tag(list, 'problems').state, 'warn');
  assert.equal(tag(list, 'problems').word, '3 found · resolved with notes');
  const passed = { id: 'r3', started: '2026-01-03T00:00:00Z', verdict: 'PASS' };
  assert.deepEqual(problemsOf([r1, passed]), { found: 3, open: 0, notes: false });
});

test('a later run with no verdict and no findings does not speak for the earlier failure', T, () => {
  const r1 = { id: 'r1', started: '2026-01-01T00:00:00Z', verdict: 'FAIL', why: { findings: [{ severity: 'High' }] } };
  const feedback = { id: 'r2', started: '2026-01-02T00:00:00Z', verdict: null };
  assert.equal(problemsOf([r1, feedback]).open, 1);
});

test('a failed verdict with no finding read still counts as open', T, () => {
  assert.equal(problemsOf([{ id: 'r', started: '2026-01-01T00:00:00Z', verdict: 'FAIL' }]).open, 1);
});

test('test: the newest verdict with its criteria, or the checks, or not tested', T, () => {
  assert.equal(tag(tags({}), 'test').word, 'No test recorded');
  const rows = [{ id: 'A', kind: 'ticket', status: 'confirmed' }, { id: 'B', kind: 'ticket', status: 'probable' }, { id: 'C', kind: 'derived', status: 'confirmed' }];
  const pass = tags({ runs: [{ id: 'r1', started: '2026-01-01T00:00:00Z', verdict: 'FAIL' }, { id: 'r2', started: '2026-01-02T00:00:00Z', verdict: 'PASS WITH NOTES', criteria: rows }] });
  assert.equal(tag(pass, 'test').word, 'Test passed with notes · 1/2 criteria');
  assert.equal(tag(pass, 'test').state, 'warn');
  assert.equal(tag(tags({ runs: [{ id: 'r', verdict: 'FAIL' }] }), 'test').state, 'bad');
  assert.equal(tag(tags({ runs: [{ id: 'r', verdict: 'PASS' }] }), 'test').state, 'done');
  const green = tags({ milestones: { events: [ev('verified', '2026-01-01T00:00:00Z', 'inferred')] } });
  assert.equal(tag(green, 'test').word, 'Checks green');
  assert.equal(tag(green, 'test').probable, true);
  assert.equal(tag(tags({ milestones: { events: [ev('verified', '2026-01-01T00:00:00Z', 'inferred')], regressed: true } }), 'test').state, 'bad');
});

test('a check gone red after a run passed speaks over its verdict; one before it does not', T, () => {
  const passed = { id: 'r', verdict: 'PASS', updated: '2026-01-02T00:00:00Z' };
  const red = (ts) => ({ events: [ev('regressed', ts, 'inferred')], regressed: true });
  const after = tag(tags({ runs: [passed], milestones: red('2026-01-03T00:00:00Z') }), 'test');
  assert.equal(after.state, 'bad');
  assert.equal(after.word, 'Checks red after a retest');
  assert.equal(tag(tags({ runs: [passed], milestones: red('2026-01-01T00:00:00Z') }), 'test').word, 'Test passed');
});

test('the pull request: none yet, open with its CI and review, draft, merged, closed', T, () => {
  const pr = (o) => ({ number: 5, state: 'open', ci: 'green', review: 'changes_requested', ...o });
  assert.equal(tag(tags({}), 'pr').word, 'No PR recorded');
  assert.equal(tag(tags({}), 'pr').state, 'todo');
  assert.equal(tag(tags({}), 'ci'), undefined);
  const open = tags({ stage: { stage: 'pr', pr: pr() } });
  assert.equal(tag(open, 'pr').word, 'PR #5 open');
  assert.equal(tag(open, 'ci').word, 'CI green');
  assert.equal(tag(open, 'ci').state, 'done');
  assert.equal(tag(open, 'host').word, 'Changes requested');
  assert.equal(tag(open, 'host').state, 'bad');
  assert.equal(tag(open, 'end').word, 'Not merged');
  assert.equal(tag(tags({ stage: { stage: 'pr', pr: pr({ ci: 'red', review: 'approved' }) } }), 'ci').state, 'bad');
  assert.equal(tag(tags({ stage: { stage: 'pr', pr: pr({ ci: 'pending', review: 'approved' }) } }), 'host').state, 'done');
  assert.equal(tag(tags({ stage: { stage: 'pr', pr: pr({ ci: 'none', review: 'review_required' }) } }), 'ci'), undefined);
  assert.equal(tag(tags({ stage: { stage: 'pr', pr: pr({ review: 'review_required' }) } }), 'host').state, 'now');
  assert.equal(tag(tags({ stage: { stage: 'pr', pr: pr({ state: 'draft' }) } }), 'pr').state, 'warn');
  const merged = tags({ stage: { stage: 'merged', pr: pr({ state: 'merged' }) } });
  assert.equal(tag(merged, 'pr').word, 'PR #5 merged');
  assert.equal(tag(merged, 'end').word, 'Merged');
  assert.equal(tag(merged, 'end').state, 'done');
  assert.equal(tag(merged, 'ci'), undefined, 'CI and review speak only while it is open');
  assert.equal(tag(tags({ stage: { stage: 'doing', pr: pr({ state: 'closed' }) } }), 'pr').state, 'warn');
});

test('with no PR recorded nothing says it was not merged', T, () => {
  assert.equal(tag(tags({}), 'end').word, 'No merge recorded');
});

test('a stage that reads closed with work left is no "Closed": the page would contradict itself', T, () => {
  assert.equal(tag(tags({ workState: 'pending', stage: { stage: 'closed', pr: null } }), 'end').state, 'todo');
  assert.equal(tag(tags({ workState: 'done', stage: { stage: 'closed', pr: null } }), 'end').word, 'Closed');
});

test('a PR only a session suggests is probable; a plan has no PR tags, and ends closed or not', T, () => {
  const only = tag(tags({ stage: { stage: 'pr', pr: null } }), 'pr');
  assert.equal(only.word, 'PR opened');
  assert.equal(only.probable, true);
  const plan = tags({ kind: 'plan' });
  assert.equal(tag(plan, 'pr'), undefined);
  assert.equal(tag(plan, 'end').word, 'Not closed');
  assert.equal(tag(tags({ kind: 'plan', stage: { stage: 'closed', pr: null } }), 'end').word, 'Closed');
  assert.equal(tag(tags({ kind: 'plan', stage: { stage: 'closed', pr: null } }), 'end').state, 'done');
});

test('the tags come in the order of the work', T, () => {
  const list = tags({ bug: true, milestones: { events: [ev('planned', '2026-01-01T00:00:00Z')] }, runs: [{ id: 'r', verdict: 'FAIL', why: { findings: [{ severity: 'High' }] } }], stage: { stage: 'pr', pr: { number: 5, state: 'open', ci: 'green', review: 'approved' } } });
  assert.deepEqual(words(list), ['reproduced', 'diagnosed', 'plan', 'dev', 'review', 'problems', 'test', 'pr', 'ci', 'host', 'end']);
});

test('the journey: stages in time order, a repeat in a row folds into one with its count, the newest kept', T, () => {
  const events = [ev('started', '2026-01-01T00:00:00Z'), ev('implemented', '2026-01-02T00:00:00Z'), ev('implemented', '2026-01-03T00:00:00Z'), ev('verified', '2026-01-04T00:00:00Z'), ev('implemented', '2026-01-05T00:00:00Z')];
  const { items, earlier } = journeyOf(events, 3);
  assert.deepEqual(items.map((x) => [x.key, x.count]), [['implemented', 2], ['verified', 1], ['implemented', 1]]);
  assert.equal(items[0].ts, '2026-01-03T00:00:00Z', 'a folded stage shows when it was last reached');
  assert.equal(earlier, 1);
  assert.deepEqual(journeyOf(undefined), { items: [], earlier: 0 });
});

test('the journey sorts by time, whatever order it gets', T, () => {
  const { items } = journeyOf([ev('closed', '2026-01-03T00:00:00Z'), ev('started', '2026-01-01T00:00:00Z')]);
  assert.deepEqual(items.map((x) => x.key), ['started', 'closed']);
});
