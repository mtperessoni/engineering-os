// Tests for tools/cockpit/shared/stages.mjs (plan 015 slice 2). Pure: outcome, milestones, lights and PR facts in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECTION_OF, STAGES, WORK_STATES, currentPr, taskStage, workAtOf, workState } from './stages.mjs';
import { STAGE_WORDS, HOLDER_WORDS, NEXT_WORDS, BACKFLOW_WORDS, PR_WORDS, WORK_STATE_WORDS } from './vocab.mjs';

const T = { timeout: 5000 };
const pr = (o = {}) => ({
  repo: 'acme/shop', number: 7, title: 'x', url: 'https://github.com/acme/shop/pull/7', state: 'open', ci: 'green',
  review: 'review_required', branch: 'b', created: '2026-11-01T10:00:00Z', updated: '2026-11-02T10:00:00Z', merged: null, closed: null, ...o,
});
const open = { value: 'open', confidence: 'probable', closed: false, since: null };
const started = { key: 'started', ts: '2026-10-30T09:00:00Z' };
const stage = (o) => taskStage({ outcome: open, milestones: [started], prs: [], lights: [], ...o });
const steps = (r) => r.stepper.map((s) => `${s.key}:${s.state}`).join(' ');

test('STAGES: the four stages of the card, in order', T, () => {
  assert.deepEqual(STAGES, ['doing', 'pr', 'merged', 'closed']);
});

test('currentPr: an open or draft PR first (newest), else the newest merged, else the newest', T, () => {
  assert.equal(currentPr([]), null);
  const a = pr({ number: 1, state: 'merged', created: '2026-10-01T00:00:00Z' });
  const b = pr({ number: 2, state: 'open', created: '2026-10-02T00:00:00Z' });
  const c = pr({ number: 3, state: 'closed', created: '2026-10-03T00:00:00Z' });
  assert.equal(currentPr([a, b, c]).number, 2);
  assert.equal(currentPr([a, c]).number, 1);
  assert.equal(currentPr([c]).number, 3);
});

test('doing: no PR, nobody on it, the owner should pick it up or close it', T, () => {
  const r = stage({});
  assert.equal(r.stage, 'doing');
  assert.equal(r.since, started.ts);
  assert.equal(steps(r), 'doing:current pr:todo merged:todo closed:todo');
  assert.equal(r.holder, 'nobody');
  assert.equal(r.next, 'pick_up');
  assert.equal(r.pr, null);
});

test('who holds it: a busy session is the agent; a question or decision is you; a session that never concluded asks you to read it', T, () => {
  assert.deepEqual([stage({ lights: ['busy', 'report'] }).holder, stage({ lights: ['busy'] }).next], ['agent', 'watch']);
  assert.deepEqual([stage({ lights: ['report', 'decision'] }).holder, stage({ lights: ['question'] }).next], ['you', 'answer']);
  assert.deepEqual([stage({ lights: ['report'] }).holder, stage({ lights: ['report'] }).next], ['you', 'conclude']);
  // Plan 016's `check` light (a session that opened a PR, or whose PR is ready): the same move, check the result.
  assert.deepEqual([stage({ lights: ['check'] }).holder, stage({ lights: ['check'] }).next], ['you', 'check']);
  // seen, dormant and ended sessions wait for nothing.
  assert.equal(stage({ lights: ['seen', 'dormant', 'ended'] }).next, 'pick_up');
});

test('PR stage from the code host: confirmed, since the PR opened, the next move from its CI and review', T, () => {
  const r = stage({ prs: [pr()] });
  assert.deepEqual([r.stage, r.confidence, r.since, r.pr.number], ['pr', 'confirmed', '2026-11-01T10:00:00Z', 7]);
  assert.equal(steps(r), 'doing:done pr:current merged:todo closed:todo');
  assert.deepEqual([r.holder, r.next], ['others', 'wait_review']);
  const next = (o) => { const x = stage({ prs: [pr(o)] }); return `${x.holder}:${x.next}`; };
  assert.equal(next({ ci: 'red' }), 'you:fix_ci');
  assert.equal(next({ review: 'changes_requested' }), 'you:answer_review');
  assert.equal(next({ state: 'draft' }), 'you:ready');
  assert.equal(next({ ci: 'pending' }), 'others:wait_ci');
  assert.equal(next({ review: 'approved' }), 'you:merge');
  assert.equal(next({ review: 'approved', ci: 'pending' }), 'others:wait_ci');
});

test('order of moves: a question beats a red CI; a red CI beats a finished turn; a busy agent beats both', T, () => {
  assert.equal(stage({ prs: [pr({ ci: 'red' })], lights: ['decision'] }).next, 'answer');
  assert.equal(stage({ prs: [pr({ ci: 'red' })], lights: ['report'] }).next, 'fix_ci');
  assert.equal(stage({ prs: [pr({ ci: 'red' })], lights: ['busy', 'question'] }).next, 'watch');
  assert.equal(stage({ prs: [pr()], lights: ['report'] }).next, 'conclude');
});

test('PR stage from a session only (no remote facts): probable, when a session opened a PR', T, () => {
  const r = stage({ prOpened: '2026-11-03T00:00:00Z' });
  assert.deepEqual([r.stage, r.confidence, r.since, r.pr], ['pr', 'probable', '2026-11-03T00:00:00Z', null]);
  assert.deepEqual([r.holder, r.next], ['others', 'wait_review']);
  // A push alone is plan 013's `shipped` too, but no PR: work pushed straight to a branch stays in doing.
  assert.equal(stage({ milestones: [started, { key: 'shipped', ts: '2026-11-03T00:00:00Z' }] }).stage, 'doing');
  // Remote facts win: every PR closed without merge sends the task back to doing.
  const back = stage({ prOpened: '2026-11-03T00:00:00Z', prs: [pr({ state: 'closed', closed: '2026-11-04T00:00:00Z' })] });
  assert.equal(back.stage, 'doing');
});

test('merged: delivered, it asks nothing of the owner (plan 028 D2); an open session or a follow-up PR still counts', T, () => {
  const m = pr({ state: 'merged', merged: '2026-11-05T00:00:00Z', review: 'approved' });
  const r = stage({ prs: [m] });
  assert.deepEqual([r.stage, r.confidence, r.since, r.holder, r.next], ['merged', 'confirmed', '2026-11-05T00:00:00Z', null, null]);
  assert.equal(steps(r), 'doing:done pr:done merged:current closed:todo');
  assert.deepEqual([stage({ prs: [m], lights: ['report'] }).holder, stage({ prs: [m], lights: ['report'] }).next], [null, null], 'plan 029: merged needs no word from it');
  assert.deepEqual([stage({ prs: [m], lights: ['check'] }).holder, stage({ prs: [m], lights: ['check'] }).next], ['you', 'check']);
  assert.equal(stage({ prs: [m, pr({ number: 9, created: '2026-11-06T00:00:00Z' })] }).stage, 'pr');
});

test('closed: only a confirmed closing outcome; then nobody holds it and nothing is next', T, () => {
  const done = { value: 'done', confidence: 'confirmed', closed: true, since: '2026-11-06T00:00:00Z' };
  const r = stage({ outcome: done, prs: [pr({ state: 'merged', merged: '2026-11-05T00:00:00Z' })] });
  assert.deepEqual([r.stage, r.confidence, r.since, r.holder, r.next], ['closed', 'confirmed', '2026-11-06T00:00:00Z', null, null]);
  assert.equal(steps(r), 'doing:done pr:done merged:done closed:done');
  // A probable "delivered" (commits, no note) is not closed: the stage comes from the PR.
  const delivered = { value: 'delivered', confidence: 'probable', closed: true, since: '2026-11-06T00:00:00Z' };
  assert.equal(stage({ outcome: delivered, prs: [pr({ state: 'merged', merged: '2026-11-05T00:00:00Z' })] }).stage, 'merged');
});

test('plan 028 review 4: a run at a gate on a task with an open PR asks, as on Now, not "working"', T, () => {
  const openPr = pr({ state: 'open', ci: 'green', review: 'review_required' });
  assert.equal(workState(stage({ prs: [openPr] }), { outcome: open, runs: [{ waiting: { gate: 'G1' } }] }), 'asks');
  assert.equal(workState(stage({ prs: [openPr] }), { outcome: open, runs: [] }), 'pr_waiting', 'plan 041');
});

test('plan 028 review 3: a slice stopped partly done with its session still waiting asks for the owner\'s yes; once nobody waits it is pending', T, () => {
  const partial = { value: 'partial', confidence: 'confirmed', closed: true, since: '2026-11-06T00:00:00Z' };
  const of = (lights, outcome = partial) => { const r = stage({ outcome, lights }); return [r.holder, r.next, workState(r, { outcome })]; };
  assert.deepEqual(of(['decision']), ['you', 'answer', 'asks']);
  assert.deepEqual(of(['question']), ['you', 'answer', 'asks']);
  assert.deepEqual(of(['pending']), ['you', 'finish', 'pending'], 'plan 029: your move on Work as on Now');
  assert.deepEqual(of(['dormant']), [null, null, 'pending']);
  assert.deepEqual(of([]), [null, null, 'pending']);
  assert.deepEqual(of(['decision'], { ...partial, value: 'done' }), [null, null, 'done'], 'a task that is finished asks nothing');
  assert.equal(workState(stage({ outcome: partial }), { outcome: partial, runs: [{ waiting: { gate: 'G1' } }] }), 'asks', 'a joined PR\'s run at a gate, on a slice stopped partly done');
});

test('plan 028: a task marked closed whose open PR needs a move says that move; a PR that waits on others asks nothing', T, () => {
  const done = { value: 'done', confidence: 'confirmed', closed: true, since: '2026-11-06T00:00:00Z' };
  const of = (p) => { const r = stage({ outcome: done, prs: [pr(p)] }); return [r.stage, r.holder, r.next, workState(r, { outcome: done })]; };
  assert.deepEqual(of({ ci: 'red' }), ['closed', 'you', 'fix_ci', 'pr_feedback']);
  assert.deepEqual(of({ ci: 'green', review: 'changes_requested' }), ['closed', 'you', 'answer_review', 'pr_feedback']);
  assert.deepEqual(of({ ci: 'green', review: 'review_required' }), ['closed', null, null, 'pr_waiting']);
  assert.deepEqual(of({ ci: 'pending' }), ['closed', null, null, 'pr_waiting']);
  assert.deepEqual(of({ state: 'merged', ci: 'red', merged: '2026-11-05T00:00:00Z' }), ['closed', null, null, 'done'], 'a merged PR needs no move');
});

test('backflows: regressions, PRs closed without merge, changes requested, a reopened task; each with its time', T, () => {
  const r = stage({
    outcome: { ...open, reopened: true, previous: { since: '2026-11-04T00:00:00Z' } },
    milestones: [started, { key: 'verified', ts: '2026-11-01T00:00:00Z' }, { key: 'regressed', ts: '2026-11-02T00:00:00Z' }],
    prs: [pr({ number: 1, state: 'closed', closed: '2026-11-03T00:00:00Z' }), pr({ number: 2, review: 'changes_requested', updated: '2026-11-05T00:00:00Z' })],
  });
  assert.equal(r.backflows.count, 4);
  assert.deepEqual(r.backflows.reasons.map((x) => `${x.kind}@${x.ts}${x.pr ? `#${x.pr}` : ''}`), [
    'regressed@2026-11-02T00:00:00Z', 'pr_closed@2026-11-03T00:00:00Z#1', 'reopened@2026-11-04T00:00:00Z', 'changes_requested@2026-11-05T00:00:00Z#2',
  ]);
  assert.equal(stage({}).backflows.count, 0);
});

test('plans 028 and 029: a task has one state, and each state one section', T, () => {
  const openPr = pr({ state: 'open', ci: 'green', review: 'review_required' });
  const merged = pr({ state: 'merged', merged: '2026-11-05T00:00:00Z', review: 'approved' });
  const done = { value: 'done', confidence: 'confirmed', closed: true, since: '2026-11-06T00:00:00Z' };
  const stateOf = (o, runs = []) => workState(stage(o), { outcome: o.outcome ?? open, runs });
  // Working: an agent on it; a PR waiting on others is PR waiting (plan 041).
  assert.equal(stateOf({ lights: ['busy'] }), 'working');
  assert.equal(stateOf({ prs: [openPr] }), 'pr_waiting');
  assert.equal(stateOf({ prs: [pr({ ci: 'pending' })] }), 'pr_waiting');
  // Asks you: a question, a session stopped on a prompt in its tab (review r1), or a PR only you can move.
  assert.equal(stateOf({ lights: ['question'] }), 'asks');
  assert.equal(stateOf({ lights: ['waiting'] }), 'asks');
  assert.deepEqual([stage({ lights: ['waiting'] }).holder, stage({ lights: ['waiting'] }).next], ['you', 'answer']);
  assert.equal(stateOf({ prs: [merged] }, [{ waiting: { gate: 'G1' } }]), 'asks', 'a gate waits for the owner, as on Now, even after a merge');
  for (const p of [pr({ state: 'draft' }), pr({ ci: 'green', review: 'approved' })]) assert.equal(stateOf({ prs: [p] }), 'asks', JSON.stringify(p));
  for (const p of [pr({ ci: 'red' }), pr({ review: 'changes_requested' })]) assert.equal(stateOf({ prs: [p] }), 'pr_feedback', JSON.stringify(p));
  assert.equal(stateOf({}, [{ waiting: { gate: 'G1' } }]), 'asks', 'a run waiting at a gate, its session gone');
  // A session once opened a PR and the host says nothing: no PR is known to wait on, so the outcome decides.
  const delivered = { value: 'delivered', confidence: 'probable', closed: true };
  assert.equal(stage({ prOpened: '2026-10-01T00:00:00Z', outcome: delivered }).next, 'wait_review', 'its stage still says PR');
  assert.equal(stateOf({ prOpened: '2026-10-01T00:00:00Z', outcome: delivered }), 'unconcluded', 'plan 029: a push does not say it is finished');
  assert.equal(stateOf({ prOpened: '2026-10-01T00:00:00Z' }), 'unconcluded');
  // To review: a turn that ended with a result. No conclusion: one that never said.
  assert.equal(stateOf({ lights: ['check'] }), 'review');
  assert.equal(stateOf({ lights: ['report'] }), 'unconcluded');
  // Done: merged or closed by a note with nothing left; delivered by its sessions is no conclusion (plan 029).
  assert.equal(stateOf({ prs: [merged] }), 'done');
  assert.equal(stateOf({ outcome: done }), 'done');
  assert.equal(stateOf({ outcome: { value: 'delivered', confidence: 'probable', closed: true } }), 'unconcluded');
  assert.equal(stateOf({ outcome: done }, [{ waiting: { gate: 'G1' } }]), 'done', 'closed: an old gate asks nothing');
  // A note says done while a PR is open: the PR is a fact, the task is not over.
  assert.equal(stateOf({ outcome: done, prs: [merged, openPr] }), 'pr_waiting');
  // Plan 029 splits what was stalled: nobody said, work left, failed.
  assert.equal(stateOf({}), 'unconcluded');
  assert.equal(stateOf({ outcome: { value: 'no_result', confidence: 'probable', closed: false } }), 'unconcluded');
  assert.equal(stateOf({ outcome: { value: 'abandoned', confidence: 'confirmed', closed: true } }), 'pending', 'abandoned is not done');
  assert.equal(stateOf({ outcome: { value: 'failed', confidence: 'confirmed', closed: true } }), 'problem', 'failed is not done');
  // Work was left: it counts unless a merge came after it (review r1).
  const partial = (since) => ({ value: 'partial', confidence: 'confirmed', closed: true, since });
  assert.equal(stateOf({ prs: [merged], outcome: partial('2026-11-06T00:00:00Z') }), 'pending', 'left after the merge');
  assert.equal(stateOf({ prs: [merged], outcome: partial('2026-11-01T00:00:00Z') }), 'done', 'left, then merged');
  assert.equal(stateOf({ outcome: partial('2026-11-01T00:00:00Z') }), 'pending', 'no merge');
  assert.deepEqual(['problem', 'asks', 'working', 'review', 'process', 'pending', 'unconcluded', 'done'].map((s) => SECTION_OF[s]), ['active', 'active', 'active', 'active', 'active', 'open', 'open', 'done']);
  for (const s of WORK_STATES) assert.ok(WORK_STATE_WORDS[s], s);
});

test('words: every stage, holder, next move, backflow and PR state has its words in vocab.mjs', T, () => {
  for (const s of STAGES) assert.ok(STAGE_WORDS[s], s);
  for (const h of ['agent', 'you', 'others', 'nobody']) assert.ok(HOLDER_WORDS[h], h);
  for (const n of ['watch', 'answer', 'fix_ci', 'answer_review', 'ready', 'check', 'wait_ci', 'merge', 'wait_review', 'pick_up']) assert.ok(NEXT_WORDS[n], n);
  for (const b of ['regressed', 'pr_closed', 'changes_requested', 'reopened']) assert.ok(BACKFLOW_WORDS[b], b);
  for (const k of ['draft', 'open', 'merged', 'closed', 'green', 'red', 'pending', 'approved', 'review_required']) assert.ok(PR_WORDS[k], k);
  assert.equal(NEXT_WORDS.constructor, undefined, 'no prototype');
});

test('bad input never throws: missing fields, null PRs, unknown lights', T, () => {
  const r = taskStage({});
  assert.equal(r.stage, 'doing');
  assert.equal(taskStage({ prs: [null, { state: 'weird' }], lights: [null, 'nope'] }).stage, 'doing');
});

test('plan 017 review: a task waiting for the owner\'s answer is held by the owner, even when its session is asleep', T, () => {
  const waiting = { value: 'waiting', confidence: 'confirmed', closed: false, since: '2026-11-07T10:00:00Z', previous: { value: 'done' } };
  const s = taskStage({ outcome: waiting, milestones: [started], prs: [], lights: ['dormant'] });
  assert.deepEqual([s.stage, s.holder, s.next], ['doing', 'you', 'answer']);
});

// Plan 053: when real work last happened, never a session that only opened or read the task.
test('plan 053: real work is a commit, a pipeline stage passed, a milestone, a run, a note or a PR event; reading in a session is not', T, () => {
  const ts = (h) => new Date(Date.parse('2026-11-16T12:00:00Z') - h * 3600000).toISOString();
  const none = { sessions: [{ commits: [] }], runs: [], notes: [], milestones: { events: [{ key: 'started', ts: ts(1) }] }, delivery: { stations: [{ key: 'understand', signal: 'Started', passedAt: ts(1) }] }, stage: { stage: 'doing', since: ts(1) }, prs: [] };
  assert.equal(workAtOf(none), null, 'a session that was opened and read: no work');
  assert.equal(workAtOf({}), null, 'nothing at all');
  assert.equal(workAtOf({ ...none, sessions: [{ commits: [{ ts: ts(30) }, { ts: ts(5) }] }] }), ts(5), 'the newest commit');
  assert.equal(workAtOf({ ...none, sessions: [{ relation: 'mentioned', commits: [{ ts: ts(2) }] }] }), null, 'a session that only mentioned the task did not work on it');
  assert.equal(workAtOf({ ...none, milestones: { events: [{ key: 'started', ts: ts(1) }, { key: 'reproduced', ts: ts(9) }] } }), ts(9), 'a milestone other than started');
  assert.equal(workAtOf({ ...none, milestones: { events: [{ key: 'closed', ts: ts(2), source: 'inferred' }] } }), null, 'a close the sessions only suggest is stamped at their last end, a reader\'s too: no work');
  assert.equal(workAtOf({ ...none, milestones: { events: [{ key: 'closed', ts: ts(2), source: 'recorded' }] } }), ts(2), 'a close a run or a note recorded is');
  assert.equal(workAtOf({ ...none, delivery: { stations: [{ key: 'understand', signal: 'Started', passedAt: ts(1) }, { key: 'plan', signal: 'Approved', passedAt: ts(20) }] } }), ts(20), 'a station passed, but not "Started"');
  assert.equal(workAtOf({ ...none, delivery: { stations: [{ key: 'understand', signal: 'Reproduced · cause found', passedAt: ts(3) }] } }), ts(3), 'a real understanding counts');
  assert.equal(workAtOf({ ...none, runs: [{ updated: ts(7), started: ts(80) }] }), ts(7), 'a run that advanced');
  assert.equal(workAtOf({ ...none, notes: [{ ts: ts(11) }, null] }), ts(11), 'a run note, a null line ignored');
  assert.equal(workAtOf({ ...none, prs: [{ created: ts(60), updated: ts(4), merged: null, closed: null }] }), ts(4), 'a PR event');
  assert.equal(workAtOf({ ...none, stage: { stage: 'merged', since: ts(6) } }), ts(6), 'a stage after doing began with a PR event');
  assert.equal(workAtOf({ ...none, stage: { stage: 'doing', since: ts(0.5) } }), null, 'the doing stage began with the session');
});
