// Your move on the ticket page (plan 030): one panel, one question, one primary action.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../state.js';
import { moveOf, movePanel } from './move.js';

const T = { timeout: 5000 };
const s = (v) => String(v);
const now = new Date().toISOString();
const ses = (id, more = {}) => ({ id, name: id, live: true, status: 'idle', status_since: now, last: now, started: now, waits: false, runs: [], linkKind: 'subject', ...more });
const asks = (id, q = 'Quer que eu siga com ela?') => ses(id, { waits: true, ask: { kind: 'question', questions: [q], options: [], summary: 'Li o ticket.' }, last_text: `Tem um AC em risco. A recomendação é a opção A.\n\n${q}`, open: { session: `vscode://x/${id}` }, entrypoint: 'claude-vscode', cwd: 'C:/x' });
const row = (more = {}) => ({ project: 'a', subject: 'T-1', notes: [], stage: { stage: 'pr', holder: 'you', next: 'answer', stepper: [] }, ...more });
const countOf = (text, re) => (text.match(re) ?? []).length;

function setup() { Object.assign(S, { snap: { limits: { dormantHours: 12 }, sessions: [], runs: [], subjects: [] }, show: new Set(), page: {} }); }

test('a session that asks holds the move: its question once, what led to it, the reply box, one primary action', T, () => {
  setup();
  const x = asks('s1');
  const sessions = [x, ses('s2', { ask: { summary: 'Fixed two issues.' } }), ses('s3', { ask: { summary: 'Suite is running.' } })];
  const move = moveOf({ row: row(), sessions, onTask: new Set(['s1', 's2', 's3']) });
  assert.equal(move.kind, 'ask');
  assert.equal(move.session.id, 's1');
  const out = s(movePanel(move, { row: row() }));
  assert.match(out, /class="move wait"/);
  assert.match(out, /<h2 class="move-q">Quer que eu siga com ela\?<\/h2>/);
  assert.equal(countOf(out, /class="move-q"/g), 1, 'one question on top');
  assert.match(out, /A recomendação é a opção A/, 'the message behind it');
  assert.match(out, /data-reply-card="s1"/, 'answers here');
  assert.equal(countOf(out, /class="btn primary/g), 1, 'one primary action');
  assert.match(out, /2 other sessions finished/, 'the others fold under one line');
  assert.doesNotMatch(out, /Fixed two issues/, 'folded by default');
  assert.doesNotMatch(out, /Read it; then reply/);
  S.show.add('move-others');
  assert.match(s(movePanel(move, { row: row() })), /Fixed two issues/, 'opens on request');
});

test('a session off the task never holds the move', T, () => {
  setup();
  const off = asks('off');
  const move = moveOf({ row: row(), sessions: [off], onTask: new Set() });
  assert.notEqual(move.kind, 'ask');
  assert.doesNotMatch(s(movePanel(move, { row: row() })), /Quer que eu siga/);
});

test('the holder is the owner with nobody asking: the stage says what to do, and finished sessions are listed open', T, () => {
  setup();
  const r = row({ stage: { stage: 'doing', holder: 'you', next: 'check', stepper: [] } });
  const move = moveOf({ row: r, sessions: [ses('s2', { ask: { summary: 'All the checks are green and the fix is in.' } })], onTask: new Set(['s2']) });
  assert.equal(move.kind, 'next');
  const out = s(movePanel(move, { row: r }));
  assert.match(out, /check what it did/);
  assert.match(out, /All the checks are green/, 'what it said is on screen');
});

test('a run at a gate: its question, gate, wait and sheet once, and its choices', T, () => {
  setup();
  const run = { id: 'a/T-1/bug-r1', playbook: 'bug-resolution', folder: 'bug-r1', status: 'waiting-human', next: 'G2', waiting: { gate: 'G2', since: now, sheet_file: 'plan.md', ask: { question: 'Go ahead?', items: [{ n: 1, title: 'Scope', recommended: 'A', choices: [{ letter: 'A', text: 'keep it' }, { letter: 'B', text: 'cut it' }] }] }, answer_hint: 'Reply 1A' } };
  const move = moveOf({ row: row(), run, runs: [run], sessions: [], onTask: new Set() });
  assert.equal(move.kind, 'gate');
  const out = s(movePanel(move, { row: row() }));
  assert.equal(countOf(out, /Go ahead\?/g), 1);
  assert.match(out, /gate G2/);
  assert.match(out, /A\) keep it ★/);
  assert.match(out, /Reply 1A/);
  assert.equal(countOf(out, /data-file="plan\.md"/g), 1, 'one Open the sheet');
  assert.equal(countOf(out, /class="btn primary/g), 1);
});

test('a gate on another run sends the owner to that run', T, () => {
  setup();
  const waiting = { id: 'a/T-1/bug-r2', playbook: 'bug-resolution', folder: 'bug-r2', status: 'waiting-human', waiting: { gate: 'G5', since: now, sheet_title: 'Ship it?' } };
  const shown = { id: 'a/T-1/bug-r1', playbook: 'bug-resolution', folder: 'bug-r1', status: 'done' };
  const out = s(movePanel(moveOf({ row: row(), run: shown, runs: [shown, waiting], sessions: [], onTask: new Set() }), { row: row() }));
  assert.match(out, /Ship it\?/);
  assert.match(out, /href="#\/r\/a%2FT-1%2Fbug-r2"/);
});

test('an agent working, or nothing to do: one quiet line, no strong colour', T, () => {
  setup();
  const busy = moveOf({ row: row({ stage: { stage: 'doing', holder: 'agent', next: 'watch', stepper: [] } }), sessions: [ses('s1', { status: 'busy' })], onTask: new Set(['s1']) });
  assert.equal(busy.kind, 'busy');
  assert.match(s(movePanel(busy, { row: row() })), /class="move busy"/);
  const closed = row({ stage: { stage: 'closed', holder: null, stepper: [] }, last: now, outcome: { value: 'done', confidence: 'confirmed', from: 'note', closed: true, success: true } });
  const quiet = moveOf({ row: closed, sessions: [], onTask: new Set() });
  assert.equal(quiet.kind, 'quiet');
  const out = s(movePanel(quiet, { row: closed }));
  assert.match(out, /class="move done"/);
  assert.match(out, /nothing waits for you/);
});

test('a question that is asked while another session works still comes first', T, () => {
  setup();
  const move = moveOf({ row: row(), sessions: [ses('s1', { status: 'busy' }), asks('s2')], onTask: new Set(['s1', 's2']) });
  assert.equal(move.kind, 'ask');
  assert.equal(move.session.id, 's2');
});

test('a session stopped on a prompt is answered in its tab: no reply box, Open in VS Code leads', T, () => {
  setup();
  const x = { ...asks('s1'), on_prompt: true };
  const out = s(movePanel(moveOf({ row: row(), sessions: [x], onTask: new Set(['s1']) }), { row: row() }));
  assert.doesNotMatch(out, /data-reply-card/);
  assert.match(out, /class="btn primary open-vsc"/);
});

test('the owner rule: the panel shows the whole last message as Markdown, however long, and says when it only has the start', T, () => {
  setup();
  const x = asks('s1');
  const long = `**Bold start.** ${'A long sentence of the report. '.repeat(120)}\n\n- an item\n\nThe very last sentence. Quer que eu siga com ela?`;
  const whole = s(movePanel(moveOf({ row: row(), sessions: [x], onTask: new Set(['s1']) }), { row: row(), msg: { text: long } }));
  assert.match(whole, /class="md md-msg"/);
  assert.match(whole, /<strong>Bold start\.<\/strong>|<b>Bold start\.<\/b>/, 'rendered as Markdown');
  assert.match(whole, /<li>an item<\/li>/);
  assert.match(whole, /The very last sentence/, 'nothing is cut');
  assert.equal((whole.match(/A long sentence of the report/g) ?? []).length, 120);
  assert.doesNotMatch(whole, /The start of its last message/);
  assert.match(s(movePanel(moveOf({ row: row(), sessions: [x], onTask: new Set(['s1']) }), { row: row() })), /The start of its last message/, 'only the snapshot text: says so');
});

// Review 1 of plan 030.
const gateRun = (more = {}) => ({ id: 'a/T-1/bug-r1', playbook: 'bug-resolution', folder: 'bug-r1', status: 'waiting-human', next: 'G2', waiting: { gate: 'G2', since: now, sheet_file: 'plan.md', ask: { question: 'Go ahead?', items: [{ n: 3, title: 'Scope', choices: [{ letter: 'A', text: 'keep it' }] }] } }, ...more });
const linked = (x, run, link) => ({ ...x, runs: [{ run: run.id, link }] });

test('review 1: the reply at a gate goes only to a session that surely ran it, and says which', T, () => {
  setup();
  const run = gateRun();
  const sure = linked(asks('sure'), run, 'confirmed');
  const out = s(movePanel(moveOf({ row: row(), run, runs: [run], sessions: [sure], onTask: new Set() }), { row: row() }));
  assert.match(out, /data-reply-card="sure"/);
  assert.match(out, /Your reply goes to <a href="#\/s\/sure">sure<\/a>/);
  assert.match(out.match(/<div class="move-top">.*?<\/div>/s)[0], /class="move-who" href="#\/s\/sure"[^>]*>⏸ sure</, 'and it is named on top');
  const maybe = linked(asks('maybe'), run, 'probable');
  const other = s(movePanel(moveOf({ row: row(), run, runs: [run], sessions: [maybe], onTask: new Set() }), { row: row() }));
  assert.doesNotMatch(other, /data-reply-card/, 'a guess never gets the box');
  assert.match(other, /Reply in/, 'it is named, to open by hand');
});

test('owner, 2026-11-09: the session that waits for the answer is named in a chip on top, not in the small print', T, () => {
  setup();
  const x = asks('s1', 'Sigo?');
  x.title = 'ABC-9 bug fix';
  const ask = s(movePanel(moveOf({ row: row(), sessions: [x], onTask: new Set(['s1']) }), { row: row() }));
  const top = ask.match(/<div class="move-top">.*?<\/div>/s)?.[0] ?? '';
  assert.match(top, /<a class="move-who" href="#\/s\/s1" title="[^"]*">⏸ ABC-9 bug fix<\/a>/, 'the chip names it in the eyebrow');
  assert.doesNotMatch(top, /class="sep"><a/, 'not as a grey separator');
  const run = gateRun();
  const gate = s(movePanel(moveOf({ row: row(), run, runs: [run], sessions: [linked(asks('one'), run, 'confirmed'), linked(asks('two'), run, 'confirmed')], onTask: new Set() }), { row: row() }));
  assert.equal(countOf(gate, /class="move-who"/g), 2, 'two sessions wait at a gate: each line gets its chip');
  assert.doesNotMatch(gate.match(/<div class="move-top">.*?<\/div>/s)[0], /move-who/, 'which of them is a guess: none on top');
  const one = s(movePanel(moveOf({ row: row(), run, runs: [run], sessions: [linked(asks('maybe'), run, 'probable')], onTask: new Set() }), { row: row() }));
  assert.match(one.match(/<div class="move-top">.*?<\/div>/s)[0], /class="move-who" href="#\/s\/maybe"/, 'one session waits at the gate: named on top');
  assert.equal(countOf(one, /class="move-who"/g), 1, 'once');
});

test('recheck of review 1: two sessions surely on the run: no box, both named, the sheet leads', T, () => {
  setup();
  const run = gateRun();
  const sessions = [linked(asks('one'), run, 'confirmed'), linked(asks('two'), run, 'confirmed')];
  const out = s(movePanel(moveOf({ row: row(), run, runs: [run], sessions, onTask: new Set() }), { row: row() }));
  assert.doesNotMatch(out, /data-reply-card/, 'which one this gate is for would be a guess');
  assert.match(out, /href="#\/s\/one"/);
  assert.match(out, /href="#\/s\/two"/);
  assert.match(out, /class="btn primary" data-file="plan\.md"/);
});

test('review 1: a session stopped on a prompt at a gate gets no reply box, and its line stays', T, () => {
  setup();
  const run = gateRun();
  const out = s(movePanel(moveOf({ row: row(), run, runs: [run], sessions: [linked({ ...asks('p'), on_prompt: true }, run, 'confirmed')], onTask: new Set() }), { row: row() }));
  assert.doesNotMatch(out, /data-reply-card/);
  assert.match(out, /Stopped on a prompt/);
});

test('review 1: the owner holds a closed task too: its next move is said', T, () => {
  setup();
  const r = row({ stage: { stage: 'closed', holder: 'you', next: 'finish', stepper: [] }, last: now, outcome: { value: 'done', confidence: 'confirmed', from: 'note', closed: true, success: true } });
  const move = moveOf({ row: r, sessions: [], onTask: new Set() });
  assert.equal(move.kind, 'next');
  assert.match(s(movePanel(move, { row: r })), /continue it or close it/);
});

test('review 1: a session still asking is never called finished', T, () => {
  setup();
  S.show.add('move-others');
  const older = { ...asks('old'), status_since: new Date(Date.now() - 3600000).toISOString() };
  const out = s(movePanel(moveOf({ row: row(), sessions: [asks('new'), older, ses('done', { ask: { summary: 'All the checks are green and the fix is in.' } })], onTask: new Set(['new', 'old', 'done']) }), { row: row() }));
  assert.match(out, /1 other session also asks/);
  assert.match(out, /1 other session finished/);
  assert.match(out, /<a href="#\/s\/old">old<\/a> asks too/);
  assert.doesNotMatch(out, /<a href="#\/s\/old">old<\/a> finished/);
});

test('review 1: a gate keeps the rest in sight: other sessions fold, one that works is named; so does a question', T, () => {
  setup();
  const run = gateRun();
  const sessions = [ses('w', { status: 'busy' }), ses('f', { ask: { summary: 'All the checks are green and the fix is in.' } })];
  const out = s(movePanel(moveOf({ row: row(), run, runs: [run], sessions, onTask: new Set(['w', 'f']) }), { row: row() }));
  assert.match(out, /1 other session finished/);
  assert.match(out, /w<\/a> is working/);
  assert.match(s(movePanel(moveOf({ row: row(), sessions: [asks('q'), sessions[0]], onTask: new Set(['q', 'w']) }), { row: row() })), /w<\/a> is working/);
});

test('review 1: the next move keeps how sure the state is, and a reopened task says so', T, () => {
  setup();
  const r = row({ last: now, stage: { stage: 'pr', holder: 'you', next: 'merge', pr: { number: 7 }, stepper: [] }, outcome: { value: 'delivered', confidence: 'probable', from: 'sessions', closed: false } });
  assert.match(s(movePanel(moveOf({ row: r, sessions: [], onTask: new Set() }), { row: r })), /Probable: its sessions committed/);
  const again = { ...r, outcome: { value: 'delivered', confidence: 'confirmed', from: 'note', closed: false, reopened: true, previous: { value: 'done' } } };
  assert.match(s(movePanel(moveOf({ row: again, sessions: [], onTask: new Set() }), { row: again })), /Reopened/);
  const busy = moveOf({ row: r, sessions: [ses('w', { status: 'busy' })], onTask: new Set(['w']) });
  assert.match(s(movePanel(busy, { row: r })), /merge it/, 'an agent working does not hide the move of the owner');
});

test('review 1: the items of a sheet keep their own numbers', T, () => {
  setup();
  const run = gateRun();
  const out = s(movePanel(moveOf({ row: row(), run, runs: [run], sessions: [], onTask: new Set() }), { row: row() }));
  assert.match(out, /<b>3\. Scope<\/b>/);
  assert.doesNotMatch(out, /<ol class="move-items"/, 'a list that renumbers could send the wrong answer');
});

test('review 1: the message box says whose turn it shows, so a redraw keeps its place only on the same text', T, () => {
  setup();
  const out = s(movePanel(moveOf({ row: row(), sessions: [asks('s1')], onTask: new Set(['s1']) }), { row: row() }));
  assert.ok(out.includes(`data-msg-key="s1|${now}"`));
});

// Owner, 2026-11-10: a session that closed with pipeline work left still holds the move, read from its transcript.
const station = (key, state) => ({ key, state, signal: '' });
const leftRow = (more = {}) => row({ stage: { stage: 'doing', holder: 'nobody', next: 'pick_up', stepper: [] }, work_state: 'problem',
  problems: [{ id: 'ALR-STALE', severity: 'high', text: 'In progress, but no session has worked on it for 15 h 56' }],
  delivery: { at: 'pr', holder: 'nobody', next: 'pick_up', stations: [station('understand', 'passed'), station('build', 'passed'), station('pr', 'idle'), station('done', 'todo')], returns: [] }, ...more });
const closed = (id, more = {}) => ses(id, { live: false, status: 'ended', last_text: 'O e2e continua travado na porta 3000. 1. Você libera a porta 3000. 2. Sigo sem o e2e.', ...more });

test('owner, 2026-11-10: a closed session with work left: what is left, the problem, its last message and a box that resumes it', T, () => {
  setup();
  const r = leftRow();
  const move = moveOf({ row: r, sessions: [closed('s1')], onTask: new Set(['s1']) });
  assert.equal(move.kind, 'resume');
  assert.equal(move.session.id, 's1');
  const out = s(movePanel(move, { row: r, msg: { text: '**Decisão sua**\n\n1. Você libera a porta 3000.' } }));
  assert.match(out, /data-move="resume"/);
  assert.match(out, /class="move wait"/, 'it is the owner’s turn, in the strong colour');
  assert.match(out, /session closed/i);
  assert.match(out, /Pull request, Done/, 'the stations still to pass');
  assert.match(out, /no session has worked on it for 15 h 56/, 'the problem in words');
  assert.match(out, /<strong>Decisão sua<\/strong>|<b>Decisão sua<\/b>/, 'its whole last message, as Markdown');
  assert.match(out, /data-reply-card="s1"/, 'answered here: the reply resumes it');
  assert.match(out, /Close: copy the command/, 'the other way out is named');
});

test('owner, 2026-11-10: no closed session on the task, a live one, or nothing left: no resume panel', T, () => {
  setup();
  assert.notEqual(moveOf({ row: leftRow(), sessions: [], onTask: new Set() }).kind, 'resume');
  assert.notEqual(moveOf({ row: leftRow(), sessions: [closed('s1')], onTask: new Set() }).kind, 'resume', 'a session off the task');
  assert.notEqual(moveOf({ row: leftRow(), sessions: [closed('s1'), ses('s2')], onTask: new Set(['s1', 's2']) }).kind, 'resume', 'a live one is answered as before');
  const done = leftRow({ stage: { stage: 'closed', holder: null, stepper: [] }, outcome: { value: 'done', closed: true, success: true }, delivery: { at: 'done', holder: null, stations: [station('done', 'passed')], returns: [] } });
  assert.notEqual(moveOf({ row: done, sessions: [closed('s1')], onTask: new Set(['s1']) }).kind, 'resume');
});
