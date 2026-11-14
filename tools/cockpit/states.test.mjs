// Tests for plan 029: what a session concluded, and states that say what is true. Offline, over plain records.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertsOf } from './alerts.mjs';
import { conclusionOf, leftOf, sessionWaits, sharedOutcome, taskOutcome, taskState } from './progress.mjs';
import { usageOf } from './sources/transcripts.mjs';
import { LIGHTS, REVIEW, emptyTab, lightOf, orchestrate } from './shared/orchestrate.mjs';
import { SECTION_OF, WORK_STATES, taskProblems, taskStage, workState } from './shared/stages.mjs';
import { LIGHT_WORDS, NEXT_WORDS, WORK_STATE_WORDS } from './shared/vocab.mjs';

const T = { timeout: 5000 };
const NOW = Date.parse('2026-11-08T15:00:00Z');
const iso = (minAgo) => new Date(NOW - minAgo * 60000).toISOString();
const line = (o) => JSON.stringify(o);
const say = (minAgo, text) => line({ type: 'assistant', timestamp: iso(minAgo), message: { content: [{ type: 'text', text }], usage: { input_tokens: 1 } } });
const owner = (minAgo, text = 'do it') => line({ type: 'user', timestamp: iso(minAgo), origin: { kind: 'human' }, message: { content: text } });
const peer = (minAgo) => line({ type: 'user', isMeta: true, timestamp: iso(minAgo), origin: { kind: 'peer', name: 'engineering-os-fb' }, turnOrigin: 'peer', message: { content: 'are these yours?' } });
const bash = (minAgo, id, input) => line({ type: 'assistant', timestamp: iso(minAgo), message: { content: [{ type: 'tool_use', id, name: 'Bash', input }], usage: { input_tokens: 1 } } });
const started = (minAgo, id, task) => line({ type: 'user', timestamp: iso(minAgo), toolUseResult: { backgroundTaskId: task }, message: { content: [{ type: 'tool_result', tool_use_id: id, content: `Command running in background with ID: ${task}` }] } });
const notified = (minAgo, id) => line({ type: 'user', timestamp: iso(minAgo), origin: { kind: 'task-notification' }, message: { content: `<task-notification><tool-use-id>${id}</tool-use-id></task-notification>` } });

test('usageOf: a peer\'s turn hides neither the hand-back nor its time', T, () => {
  const u = usageOf([owner(100), say(90, 'All finished: pushed.'), peer(10), say(9, 'I replied that the edits are not mine.')], NOW);
  assert.match(u.last_text, /All finished/);
  assert.equal(u.handback_at, iso(90));
  assert.deepEqual(u.peer_reply, { from: 'engineering-os-fb', ts: iso(10) });
  assert.equal(u.ask.kind, 'report');
});

test('usageOf: a peer\'s turn that asks the owner is the hand-back', T, () => {
  const u = usageOf([say(90, 'All finished.'), peer(10), say(9, 'Should I push both branches?')], NOW);
  assert.match(u.last_text, /push both/);
  assert.equal(u.ask.kind, 'question');
  assert.equal(u.peer_reply, null);
  assert.equal(u.handback_at, iso(9));
});

test('usageOf: the owner writing after a peer ends the peer\'s turn', T, () => {
  const u = usageOf([say(90, 'Finished.'), peer(50), say(49, 'Replied.'), owner(20), say(10, 'Done again.')], NOW);
  assert.match(u.last_text, /Done again/);
  assert.equal(u.peer_reply, null);
  assert.equal(u.handback_at, iso(10));
});

test('usageOf: a session that only ever answered a peer still has a last message', T, () => {
  const u = usageOf([peer(10), say(9, 'I am not the one.')], NOW);
  assert.match(u.last_text, /not the one/);
  assert.equal(u.handback_at, null);
});

test('usageOf: a background job is open from its call until its notification', T, () => {
  const open = [bash(30, 'tu1', { command: 'npm test', description: 'Full suite', run_in_background: true }), started(30, 'tu1', 'b1')];
  assert.deepEqual(usageOf(open, NOW).background, [{ tool: 'Bash', desc: 'Full suite', since: iso(30) }]);
  assert.deepEqual(usageOf([...open, notified(5, 'tu1')], NOW).background, []);
});

test('usageOf: a command moved to the background counts; a stopped or failed job does not', T, () => {
  const moved = [bash(30, 'tu2', { command: 'long', description: 'Long' }), started(29, 'tu2', 'b2')];
  assert.equal(usageOf(moved, NOW).background.length, 1);
  const stop = line({ type: 'assistant', timestamp: iso(20), message: { content: [{ type: 'tool_use', id: 'tu3', name: 'TaskStop', input: { task_id: 'b2' } }], usage: { input_tokens: 1 } } });
  assert.deepEqual(usageOf([...moved, stop], NOW).background, []);
  const failed = line({ type: 'user', timestamp: iso(29), message: { content: [{ type: 'tool_result', tool_use_id: 'tu4', is_error: true, content: 'no' }] } });
  assert.deepEqual(usageOf([bash(30, 'tu4', { command: 'x', run_in_background: true }), failed], NOW).background, []);
});

test('usageOf: an interruption is a fact until the session speaks again', T, () => {
  const stopped = line({ type: 'user', timestamp: iso(5), message: { content: [{ type: 'text', text: '[Request interrupted by user for tool use]' }] } });
  assert.equal(usageOf([say(10, 'Running.'), stopped], NOW).interrupted, iso(5));
  assert.equal(usageOf([say(10, 'Running.'), stopped, owner(3), say(1, 'Back.')], NOW).interrupted, null);
});

const note = (o) => ({ session: 's1', ts: iso(10), result: 'ok', title: 'the fix', ...o });
const ses1 = { id: 's1', live: true, owner_last: iso(30) };

test('conclusionOf: only its own note says, and the owner writing after it reopens the question', T, () => {
  assert.equal(conclusionOf(ses1, []), null);
  assert.equal(conclusionOf(ses1, [note({ session: 'other' })]), null, 'another session\'s note says nothing of this one');
  assert.equal(conclusionOf(ses1, [note({ left: 'nothing' })]).value, 'done');
  assert.equal(conclusionOf(ses1, [note({ left: 'Nothing.' })]).value, 'done');
  assert.equal(conclusionOf(ses1, [note({})]).value, 'done');
  const pending = conclusionOf(ses1, [note({ left: 'slice 2' })]);
  assert.equal(pending.value, 'pending');
  assert.equal(pending.left, 'slice 2');
  assert.equal(conclusionOf(ses1, [note({ result: 'partial' })]).value, 'pending');
  assert.equal(conclusionOf(ses1, [note({ result: 'abandoned' })]).value, 'pending');
  assert.equal(conclusionOf(ses1, [note({ result: 'fail' })]).value, 'failed');
  assert.equal(conclusionOf({ ...ses1, owner_last: iso(1) }, [note({})]), null);
  assert.equal(conclusionOf({ id: 's1', live: false, owner_last: null }, [note({})]).value, 'done', 'an ended session has its note too');
});

test('taskOutcome: a note carries what it left, and a failed one its title', T, () => {
  assert.equal(taskOutcome({ notes: [note({ left: 'slice 2' })], now: NOW }).left, 'slice 2');
  assert.equal(taskOutcome({ notes: [note({ left: 'nothing' })], now: NOW }).left, undefined);
  assert.equal(taskOutcome({ notes: [note({ result: 'fail' })], now: NOW }).title, 'the fix');
});

test('sessionWaits: a task\'s partial note does not make every session on it wait', T, () => {
  const idle = { live: true, status: 'idle', status_since: NOW - 60000, ask: { kind: 'report' } };
  assert.equal(sessionWaits(idle, { now: NOW, outcome: { value: 'partial' } }), false);
});

const light = (o, opts = {}) => lightOf({ id: 's1', live: true, status: 'idle', status_since: NOW - 300000, asking: [], runs: [], ...o }, { now: NOW, ...opts });

test('lightOf: what it concluded', T, () => {
  assert.equal(light({ conclusion: { value: 'pending', left: 'slice 2' } }), 'pending');
  assert.equal(light({ conclusion: { value: 'pending' }, closed: { result: 'ok' } }), 'pending', 'a closing note with work left is not closed');
  assert.equal(light({ conclusion: { value: 'failed' }, closed: { result: 'fail' } }), 'problem');
  assert.equal(light({ conclusion: { value: 'done' }, closed: { result: 'ok' } }), 'closed');
  assert.equal(light({ conclusion: { value: 'failed' }, status_since: NOW - 20 * 3600000 }), 'problem', 'a failure does not go quiet');
  assert.equal(light({ conclusion: { value: 'pending' }, ask: { kind: 'question' } }), 'question', 'a question is first');
  assert.equal(light({}), 'report', 'nothing declared');
});

test('lightOf: an interrupted session has no result to check', T, () => {
  assert.equal(light({ prs: 1, interrupted: iso(5) }), 'report');
  assert.equal(light({ prs: 1 }), 'check');
});

test('lightOf: a background job is a wait, then a problem', T, () => {
  assert.equal(light({ background: [{ desc: 'suite', since: iso(30) }] }), 'process');
  assert.equal(light({ background: [{ desc: 'suite', since: iso(30) }], status_since: NOW - 20 * 3600000 }), 'process', 'a job in time does not go quiet');
  assert.equal(light({ background: [{ desc: 'suite', since: iso(200) }] }), 'problem', 'no news past processWaitMin');
  assert.equal(light({ background: [{ desc: 'suite', since: iso(200) }] }, { processWaitMin: 300 }), 'process');
  assert.equal(light({ background: [{ desc: 'suite', since: iso(30) }], ask: { kind: 'decision' } }), 'decision', 'what it asks is first');
  assert.equal(light({ status: 'busy', background: [{ desc: 'suite', since: iso(200) }] }), 'busy');
});

test('lights: order, needs and words', T, () => {
  assert.deepEqual(LIGHTS, ['waiting', 'question', 'decision', 'problem', 'check', 'pending', 'report', 'busy', 'process', 'seen', 'dormant', 'closed', 'ended']);
  assert.deepEqual([...REVIEW], ['problem', 'check', 'pending', 'report']);
  for (const l of LIGHTS) assert.ok(LIGHT_WORDS[l], l);
  assert.equal(LIGHT_WORDS.report[2], 'no conclusion');
  assert.equal(LIGHT_WORDS.dormant[2], 'quiet');
});

test('orchestrate: a tab that never ran a turn is not listed; a session starting up is', T, () => {
  const base = { project: 'p', subject: null, live: true, status: 'idle', status_since: NOW - 60000, asking: [], runs: [], relation: 'worked' };
  const snap = { subjects: [], runs: [], sessions: [{ ...base, id: 'empty', turns: 0 }, { ...base, id: 'real', turns: 3 }, { ...base, id: 'starting', turns: 0, status: 'busy' }, { ...base, id: 'prompt', turns: 0, on_prompt: true }] };
  const ids = orchestrate(snap, { now: NOW }).groups.flatMap((g) => g.rows.map((r) => r.id)).sort();
  assert.deepEqual(ids, ['prompt', 'real', 'starting']);
});

const stateOf = (lights, outcome = null, more = {}) => workState(taskStage({ outcome, lights, prs: more.prs ?? [] }), { outcome, runs: more.runs ?? [], problems: more.problems ?? [] });
const closedNote = (o) => ({ value: 'done', confidence: 'confirmed', closed: true, success: true, from: 'note', since: iso(60), ...o });

test('workState: stalled splits into work left and no conclusion', T, () => {
  assert.equal(stateOf([], { value: 'partial', confidence: 'confirmed', closed: true }), 'pending');
  assert.equal(stateOf([], { value: 'abandoned', confidence: 'confirmed', closed: true }), 'pending');
  assert.equal(stateOf([], closedNote({ left: 'slice 2' })), 'pending', 'ok with work left');
  assert.equal(stateOf([], closedNote()), 'done', 'ok with nothing left');
  assert.equal(stateOf([], { value: 'no_result', confidence: 'probable', closed: false }), 'unconcluded');
  assert.equal(stateOf([], { value: 'delivered', confidence: 'probable', closed: true }), 'unconcluded', 'a push does not say the work is finished');
  assert.equal(stateOf([]), 'unconcluded');
  assert.equal(stateOf(['report']), 'unconcluded');
  assert.equal(stateOf(['pending']), 'pending');
  assert.equal(stateOf(['check']), 'review');
});

test('workState: a merge after the note finishes the work; a note after the merge does not', T, () => {
  const merged = (at) => ({ number: 7, state: 'merged', merged: at });
  assert.equal(stateOf([], closedNote({ left: 'slice 2', since: iso(60) }), { prs: [merged(iso(10))] }), 'done');
  assert.equal(stateOf([], closedNote({ left: 'slice 2', since: iso(10) }), { prs: [merged(iso(60))] }), 'pending');
  assert.equal(stateOf(['report'], null, { prs: [merged(iso(10))] }), 'done', 'merged needs no note');
});

test('workState: problems, and an agent at work comes first', T, () => {
  const problems = [{ id: 'ALR-RED', severity: 'high', blocking: true, text: 'red' }];
  assert.equal(stateOf([], closedNote(), { problems }), 'problem');
  assert.equal(stateOf(['question'], null, { problems }), 'problem');
  assert.equal(stateOf(['busy'], null, { problems }), 'working');
  assert.equal(stateOf([], closedNote(), { problems: [{ id: 'ALR-WORKTREE', severity: 'medium', blocking: false, text: 'left' }] }), 'done', 'a minor one does not change the state');
  assert.equal(stateOf([], { value: 'failed', confidence: 'confirmed', closed: true }), 'problem');
  assert.equal(stateOf(['problem']), 'problem');
  assert.equal(stateOf(['process']), 'process');
});

test('states: each has its words and section; stalled is gone', T, () => {
  assert.deepEqual(WORK_STATES, ['problem', 'asks', 'pr_feedback', 'review', 'process', 'working', 'pr_waiting', 'pending', 'unconcluded', 'done']);
  for (const s of WORK_STATES) { assert.ok(WORK_STATE_WORDS[s], s); assert.ok(SECTION_OF[s], s); }
  assert.equal(WORK_STATE_WORDS.stalled, undefined);
  for (const n of ['conclude', 'finish', 'wait_process', 'fix_problem', 'address_comments']) assert.ok(NEXT_WORDS[n], n);
  assert.equal(SECTION_OF.pr_feedback, 'active');
  assert.equal(SECTION_OF.pr_waiting, 'active');
  assert.equal(SECTION_OF.process, 'active');
  assert.equal(SECTION_OF.problem, 'active');
  assert.equal(SECTION_OF.pending, 'open');
  assert.equal(SECTION_OF.unconcluded, 'open');
});

test('taskProblems: alerts in words, without what is no problem; a failed outcome first', T, () => {
  const alerts = [
    { id: 'ALR-RED', severity: 'high', title: 'Last check was red: npm test', since: iso(5), session: 's1' },
    { id: 'ALR-CONTEXT', severity: 'medium', title: 'Context at 366k', since: iso(5) },
    { id: 'ALR-WAITING', severity: 'medium', title: 'Waiting', since: iso(5) },
    { id: 'ALR-WORKTREE', severity: 'medium', title: 'Worktree left', since: iso(5), run: 'r1' },
  ];
  assert.deepEqual(taskProblems({ alerts }).map((p) => [p.id, p.blocking]), [['ALR-RED', true], ['ALR-WORKTREE', false]]);
  const failed = taskProblems({ alerts: [], outcome: { value: 'failed', title: 'the fix' } });
  assert.equal(failed[0].text, 'It ended failed: the fix');
  assert.equal(failed[0].blocking, true);
  const merged = { pr: { state: 'merged', merged: iso(1) } };
  assert.deepEqual(taskProblems({ outcome: { value: 'failed', since: iso(30) }, stage: merged }), [], 'a merge after it finished the work');
});

const alertSession = (o) => ({ id: 's1', name: 'a', project: 'p', subject: 'x', live: true, status: 'idle', status_since: iso(5), last: iso(5), peak_context: 0, context_window: 1000000, flags: [], agents: [], checks: [], waits: false, background: [], ...o });

test('alerts: a red check names its command; a job with no news is high', T, () => {
  const red = alertsOf({ runs: [], now: NOW, sessions: [alertSession({ flags: ['last_check_red'], checks: [{ cmd: 'npm test', exit: 0 }, { cmd: 'npx vitest run src/a.test.ts', exit: 1 }] })] }).find((a) => a.id === 'ALR-RED');
  assert.equal(red.title, 'Last check was red: npx vitest run src/a.test.ts');
  assert.equal(alertsOf({ runs: [], now: NOW, sessions: [alertSession({ flags: ['last_check_red'] })] }).find((a) => a.id === 'ALR-RED').title, 'Last check was red');
  const stuck = alertsOf({ runs: [], now: NOW, sessions: [alertSession({ background: [{ desc: 'Full suite', since: iso(200) }] })] }).find((a) => a.id === 'ALR-STUCK');
  assert.equal(stuck.severity, 'high');
  assert.match(stuck.title, /Full suite/);
  assert.equal(alertsOf({ runs: [], now: NOW, sessions: [alertSession({ background: [{ desc: 'x', since: iso(30) }] })] }).some((a) => a.id === 'ALR-STUCK'), false);
  assert.equal(alertsOf({ runs: [], now: NOW, sessions: [alertSession({ status: 'busy', background: [{ desc: 'x', since: iso(200) }] })] }).some((a) => a.id === 'ALR-STUCK'), false, 'busy: it is on it');
});

// Plan 029, found on the real sessions: each of these showed a state the session's own last message contradicted.
test('usageOf: a request blob copies old messages, and starts no job and ends no turn', T, () => {
  const blob = line({ type: 'api-request-blob', message: { content: [{ type: 'tool_use', id: 'j1', name: 'Bash', input: { run_in_background: true } }, { type: 'text', text: 'Copied?' }], usage: { input_tokens: 1 } } });
  const u = usageOf([say(90, 'Finished.'), blob], NOW);
  assert.deepEqual(u.background, []);
  assert.match(u.last_text, /Finished/);
  const j = usageOf([bash(90, 'j1', { run_in_background: true, description: 'suite' }), notified(80, 'j1'), blob], NOW);
  assert.deepEqual(j.background, [], 'an ended job stays ended');
});

test('workState: an open PR hides neither a session that never concluded nor work it left', T, () => {
  const pr = { number: 1, state: 'open' };
  assert.equal(workState({ stage: 'pr', pr, holder: 'you', next: 'conclude' }), 'unconcluded');
  assert.equal(workState({ stage: 'pr', pr, holder: 'you', next: 'finish' }), 'pending');
  assert.equal(workState({ stage: 'pr', pr, holder: 'others', next: 'wait_review' }), 'pr_waiting');
});

test('ALR-RED: names the command after its setup, dates the check, and says less when the record cut it', T, () => {
  const red = (checks) => alertsOf({ runs: [], now: NOW, sessions: [alertSession({ flags: ['last_check_red'], checks })] }).find((a) => a.id === 'ALR-RED');
  const a = red([{ kind: 'test', cmd: 'cd /c/x; S="C:/y z"; OUT=out && node --test a.test.mjs', exit: 1, ts: iso(40) }]);
  assert.equal(a.title, 'Last check was red: node --test a.test.mjs');
  assert.equal(a.since, iso(40), 'its own time: alertLifecycle sets it against the note that closed the task');
  assert.equal(red([{ kind: 'test', cmd: 'cd /c/x; S="C:/Users/PERESS~1/AppData…', exit: 1, ts: iso(40) }]).title, 'Last check was red (test)');
  assert.match(red([{ kind: 'test', cmd: 'npm test', exit: 1, ts: iso(50) }, { kind: 'test', cmd: 'npm run later', exit: null, ts: iso(40) }]).title, /npm test$/, 'an unknown exit is not the red one');
  assert.match(red([{ kind: 'test', cmd: 'main', exit: 1, ts: iso(50) }, { kind: 'test', cmd: 'sub', exit: 2, ts: iso(40), by: 'agent:x' }]).title, /main$/, 'the session\'s own check speaks, as the flag does');
});

// Plan 051 slice 5: the flag reads a subagent's type check when the main thread ran none, often red equal to its baseline;
// a G4 pass in the session's run, later than that check, is the proof that the run ended green.
test('ALR-RED: not raised when the session\'s run passed G4 after the red check; unchanged otherwise', T, () => {
  const run = (events) => ({ id: 'p/x/bug-resolution-r1', project: 'p', subject: 'x', status: 'done', updated: iso(1), running: [], problems: [], repos: [], events });
  const g4 = (minAgo, result = 'pass', id = 'G4') => ({ kind: 'gate', id, result, ts: iso(minAgo) });
  const ses = alertSession({ live: false, ended: iso(5), flags: ['last_check_red'], checks: [{ kind: 'types', cmd: 'npx tsc', exit: 1, ts: iso(40), by: 'agent:x' }] });
  const has = (runs, s = ses) => alertsOf({ runs, now: NOW, sessions: [s] }).some((a) => a.id === 'ALR-RED');
  assert.equal(has([run([g4(35)])]), false, 'G4 pass 5 minutes after the red check');
  assert.equal(has([run([g4(45)])]), true, 'G4 pass 5 minutes before it');
  assert.equal(has([]), true, 'no run');
  assert.equal(has([run([g4(35, 'fail')])]), true, 'a failed G4 proves nothing');
  assert.equal(has([run([g4(35, 'pass', 'G3')])]), true, 'another gate proves nothing');
  assert.equal(has([run([])]), true, 'a run with no gate line');
  assert.equal(has([{ ...run([g4(35)]), subject: 'other' }]), true, 'a run of another subject is not the session\'s');
  assert.equal(has([{ ...run([g4(35)]), subject: 'other' }], { ...ses, runs: [{ run: 'p/x/bug-resolution-r1', link: 'confirmed' }] }), false, 'a run the session is confirmed on, filed elsewhere');
  const undated = alertSession({ ...ses, checks: [{ kind: 'types', cmd: 'npx tsc', exit: 1, by: 'agent:x' }] });
  assert.equal(has([run([g4(35)])], undated), true, 'a red check with no time cannot be compared');
});

test('usageOf: a request\'s metadata that quotes a task notification does not end a peer\'s turn', T, () => {
  const shape = line({ type: 'api-request-shape', timestamp: iso(9), note: 'a <task-notification> in the prompt' });
  const u = usageOf([say(90, 'Should I go on with the fix?'), peer(10), shape, say(8, 'I answered that these edits are not mine.')], NOW);
  assert.match(u.last_text, /Should I go on/);
  assert.equal(u.ask.kind, 'question');
  assert.deepEqual(u.peer_reply, { from: 'engineering-os-fb', ts: iso(10) });
  assert.equal(u.handback_at, iso(90));
});

// Plan 029, review 1.
test('workState: work declared left holds against an open PR, a gate too; an open PR with nothing left waits on its PR', T, () => {
  const st = { stage: 'pr', pr: { number: 1, state: 'open' }, holder: 'others', next: 'wait_review' };
  assert.equal(workState(st, { outcome: { value: 'partial' } }), 'pending');
  assert.equal(workState(st, { outcome: { value: 'done', left: 'slice 2' } }), 'pending');
  assert.equal(workState(st, { outcome: { value: 'done' } }), 'pr_waiting');
  assert.equal(workState(st, { runs: [{ waiting: { gate: 'G2' } }] }), 'asks');
});

test('leftOf: only a note that says nothing is left leaves nothing', T, () => {
  for (const left of ['', 'nothing', 'Nothing left.', 'none', 'nada', 'n/a', '-', 'No work left', 'Nenhum', 'nothing: merged']) assert.equal(leftOf({ left }), null, left);
  for (const left of ['Nothing pushed yet; slice 2 to do', 'None of slice 2 is built', '-slice 2', 'nada foi testado ainda']) assert.equal(leftOf({ left }), left, left);
});

test('usageOf: the owner answering a question ends a peer\'s turn', T, () => {
  const ask = line({ type: 'assistant', timestamp: iso(49), message: { content: [{ type: 'tool_use', id: 'q1', name: 'AskUserQuestion', input: { questions: [] } }], usage: { input_tokens: 1 } } });
  const answer = line({ type: 'user', timestamp: iso(40), message: { content: [{ type: 'tool_result', tool_use_id: 'q1', content: 'yes' }] } });
  const u = usageOf([say(90, 'Finished.'), peer(50), ask, answer, say(30, 'Pushed and done.')], NOW);
  assert.match(u.last_text, /Pushed and done/);
  assert.equal(u.peer_reply, null);
  assert.equal(u.handback_at, iso(30));
});

test('a closed task keeps a session\'s failure and its running job, on Work as on Now', T, () => {
  assert.equal(stateOf(['problem'], closedNote()), 'problem');
  assert.equal(stateOf(['process'], closedNote()), 'process');
  assert.equal(stateOf([], closedNote()), 'done');
});

test('sharedOutcome: an ad hoc task\'s note speaks once every open session has said its own', T, () => {
  const note = { value: 'partial', left: 'x' };
  const ses = (conclusion) => ({ live: true, conclusion });
  assert.equal(sharedOutcome({ kind: 'adhoc' }, [ses(null)], note), null);
  assert.equal(sharedOutcome({ kind: 'adhoc' }, [ses({ value: 'done' }), ses(null)], note), null);
  assert.equal(sharedOutcome({ kind: 'adhoc' }, [ses({ value: 'pending' })], note), note);
  assert.equal(sharedOutcome({ kind: 'adhoc' }, [{ live: false }], note), note);
  assert.equal(sharedOutcome({ kind: 'ticket' }, [ses(null)], note), note);
});

test('an open tab that never ran a turn is no session: it moves no task and lights nothing', T, () => {
  const tab = { live: true, turns: 0, status: 'idle', status_since: iso(1), started: iso(1), last: iso(1), checks: [], commits: [] };
  assert.equal(emptyTab(tab), true);
  assert.equal(emptyTab({ ...tab, status: 'busy' }), false);
  assert.equal(emptyTab({ ...tab, on_prompt: true }), false);
  assert.equal(emptyTab({ ...tab, turns: 1 }), false);
  assert.equal(emptyTab({ ...tab, live: false }), false);
  assert.equal(taskState({ sessions: [tab], now: NOW }).moved, null);
});

// Plan 041 (owner, 2026-11-10): working is only an agent at work; an open PR waits, or has feedback to address.
const openPr = (o = {}) => ({ number: 7, state: 'open', ci: 'none', review: 'none', created: iso(300), ...o });
const ev = (kind, minAgo, by) => ({ kind, at: iso(minAgo), by, sha: null });
const prState = (pr, lights = []) => { const st = taskStage({ prs: [pr], lights }); return [st.next, workState(st)]; };

test('plan 041: an open PR waiting on CI or a reviewer is PR waiting, not working', T, () => {
  assert.deepEqual(prState(openPr()), ['wait_review', 'pr_waiting']);
  assert.deepEqual(prState(openPr({ ci: 'pending' })), ['wait_ci', 'pr_waiting']);
  assert.deepEqual(prState(openPr(), ['busy']), ['watch', 'working'], 'an agent at work on it is working');
  assert.deepEqual(prState(openPr({ review: 'approved' })), ['merge', 'asks'], 'approved: the merge is yours');
});

test('plan 041: red CI, requested changes and new comments are PR feedback', T, () => {
  assert.deepEqual(prState(openPr({ ci: 'red' })), ['fix_ci', 'pr_feedback']);
  assert.deepEqual(prState(openPr({ review: 'changes_requested' })), ['answer_review', 'pr_feedback']);
  const commented = openPr({ events: [ev('commit', 200, 'Ana Dev'), ev('comment', 100, 'reviewer1')] });
  assert.deepEqual(prState(commented), ['address_comments', 'pr_feedback']);
  assert.deepEqual(prState(openPr({ events: [ev('commit', 200, 'Ana Dev'), ev('reviewed', 100, 'reviewer1')] })), ['address_comments', 'pr_feedback'], 'a review with comments');
  assert.deepEqual(prState(commented, ['busy']), ['watch', 'working'], 'an agent addressing them is working');
});

test('plan 041: comments answered by a later push, by its own authors or by a bot, or approved since, ask nothing', T, () => {
  assert.equal(prState(openPr({ events: [ev('comment', 200, 'reviewer1'), ev('push', 100, 'Ana Dev')] }))[1], 'pr_waiting', 'a push after it');
  assert.equal(prState(openPr({ events: [ev('commit', 200, 'Ana Dev'), ev('comment', 100, 'Ana Dev')] }))[1], 'pr_waiting', 'its author replying');
  assert.equal(prState(openPr({ events: [ev('commit', 200, 'Ana Dev'), ev('comment', 100, 'sonarcloud[bot]')] }))[1], 'pr_waiting', 'a bot');
  assert.equal(prState(openPr({ events: [ev('commit', 200, 'Ana Dev'), ev('comment', 100, 'Bitbucket Pipelines Bot')] }))[1], 'pr_waiting', 'a bot by name');
  for (const bot of ['github-actions', 'app/dependabot']) assert.equal(prState(openPr({ events: [ev('commit', 200, 'Ana Dev'), ev('comment', 100, bot)] }))[1], 'pr_waiting', `found live: ${bot} is a GitHub app`);
  assert.equal(prState(openPr({ events: [ev('commit', 200, 'Ana Dev'), ev('comment', 100, 'reviewer1'), ev('approved', 50, 'reviewer1')] }))[1], 'pr_waiting', 'approved since');
  assert.equal(prState(openPr({ events: [] }))[1], 'pr_waiting');
});
