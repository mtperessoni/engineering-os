// Offline tests for plan 060 delivery 1: outward actions need the owner's answer (slice 1), and an answer line is the
// owner's words, checked against the session transcript at append (slice 2). Fake transcripts only; never the real ones.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as ledgerModule from './ledger.mjs';
import { append, validateRun } from './ledger.mjs';
import { outwardProblems, outwardClass, HYPER_WORDS } from './checks.mjs';
import { ownerWords, verbatimFound } from '../lib/owner-words.mjs';

const T = { timeout: 20000 };
const CHECKS = path.join(import.meta.dirname, 'checks.mjs');
const LEDGER = path.join(import.meta.dirname, 'ledger.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-owner-word-')); made.push(d); return d; };

const STATE = `playbook: bug-resolution
subject: x-1
run: r1
previous: ~
status: active
next: S1
route: S
started: 2026-11-06T10:00:00Z
elapsed_min: 3
stop_at_min: ~
repos: {}
handoff: {}
`;
const runDir = () => { const d = path.join(tmp(), '2026-11-18-bug-resolution-x-1-r1'); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'state.yaml'), STATE); return d; };
const line = (o) => JSON.stringify(o);

// A fake projects directory holding one session transcript; owner turns are dated after "now" so they follow any gate line.
const later = (s) => new Date(Date.now() + s * 1000).toISOString();
function transcripts(session, records) {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, 'C--w-proj'));
  fs.writeFileSync(path.join(dir, 'C--w-proj', `${session}.jsonl`), records.map(line).join('\n') + '\n');
  return dir;
}
const human = (text, s = 5) => ({ type: 'user', origin: { kind: 'human' }, timestamp: later(s), message: { content: text } });
const ask = (id, s = 6) => ({ type: 'assistant', timestamp: later(s), message: { content: [{ type: 'tool_use', id, name: 'AskUserQuestion', input: { questions: [] } }] } });
const askResult = (id, answers, s = 7) => ({
  type: 'user', timestamp: later(s), toolUseResult: { answers },
  message: { content: [{ type: 'tool_result', tool_use_id: id, content: `User has answered your questions: ${Object.entries(answers).map(([q, a]) => `"${q}"="${a}"`).join(', ')}.` }] },
});
const notice = (s = 8) => ({ type: 'user', origin: { kind: 'human' }, timestamp: later(s), message: { content: '<task-notification>done</task-notification>' } });

// --- the reader -------------------------------------------------------------------------------------------------

test('ownerWords: human turns and AskUserQuestion answers count; notifications and meta records do not', T, () => {
  const recs = [human('Sim, pode seguir'), ask('t1'), askResult('t1', { 'Which fix?': 'Option A (Recommended)' }), notice(), { ...human('meta'), isMeta: true }];
  const words = ownerWords(recs.map(line));
  assert.deepEqual(words.map((w) => w.text), ['Sim, pode seguir', 'Option A (Recommended)']);
});

test('ownerWords: the real shapes count: an SDK host\'s turn (turnOrigin sdk), a turn with no origin, a slash command; peers and system notices do not', T, () => {
  const sdk = { type: 'user', turnOrigin: 'sdk', timestamp: later(1), message: { content: [{ type: 'text', text: 'De acordo, pode seguir' }] } };
  const bare = { type: 'user', timestamp: later(2), message: { content: 'sim' } };
  const slash = { type: 'user', timestamp: later(3), message: { content: '<command-name>/bug-resolution</command-name><command-args>--hyper fix X-1</command-args>' } };
  const peer = { type: 'user', origin: { kind: 'peer' }, turnOrigin: 'peer', isMeta: true, timestamp: later(4), message: { content: 'Another Claude session sent a message' } };
  const sys = { type: 'user', turnOrigin: 'system', isMeta: true, timestamp: later(5), message: { content: '[Cross-session idle notice]' } };
  const note = { type: 'user', origin: { kind: 'task-notification' }, turnOrigin: 'task_notification', timestamp: later(6), message: { content: '<task-notification>x</task-notification>' } };
  const out = { type: 'user', timestamp: later(7), message: { content: '<local-command-stdout>1A</local-command-stdout>' } };
  const restart = { type: 'user', turnOrigin: 'sdk', timestamp: later(8), message: { content: 'Zorkapp restarted, so your previous reply was cut off partway through.' } };
  const words = ownerWords([sdk, bare, slash, peer, sys, note, out, restart].map(line));
  assert.deepEqual(words.map((w) => w.text), ['De acordo, pode seguir', 'sim', '/bug-resolution --hyper fix X-1']);
});

test('verbatimFound: a short answer must be a whole turn; a long one may be part of one; an ellipsis splits it', T, () => {
  const words = [{ ts: later(1), text: 'Eu levo o 058 a main. 1A 2B, e pode seguir com o resto do plano.' }, { ts: later(2), text: 'sim' }];
  assert.equal(verbatimFound('sim', words), true);
  assert.equal(verbatimFound('1A', words), false, 'a short answer is never matched inside a longer turn');
  assert.equal(verbatimFound('Pode seguir com o resto do plano', words), true, 'case and spacing are folded');
  assert.equal(verbatimFound('“Eu levo o 058 a main … resto do plano.”', words), true);
  assert.equal(verbatimFound('Eu levo o 059 a main', words), false);
});

// --- slice 2: answers are the owner's words -------------------------------------------------------------------

test('append: an answer whose verbatim is in no owner turn is refused, naming the nearest turn', T, () => {
  const run = runDir();
  const dir = transcripts('s-1', [human('Recommended, go')]);
  assert.throws(() => append(run, 'answer', { sheet: 'plan', item: 'Q1', verbatim: '1A/2A/3A' }, { session: 's-1', transcripts: dir }),
    /answer plan\/Q1 refused: .*no owner turn.*Recommended, go/);
  assert.equal(fs.existsSync(path.join(run, 'ledger.jsonl')), false, 'nothing appended');
});

test('append: the owner\'s words, typed or through AskUserQuestion, are accepted', T, () => {
  const run = runDir();
  const dir = transcripts('s-1', [human('1A 2B'), ask('t1'), askResult('t1', { 'Fix?': 'B: rewrite the spec' })]);
  append(run, 'answer', { sheet: 'go-ahead', item: '1', verbatim: '1A 2B', option: 'A' }, { session: 's-1', transcripts: dir });
  append(run, 'answer', { sheet: 'fidelity', item: 'OBS-1', verbatim: 'B: rewrite the spec', option: 'B' }, { session: 's-1', transcripts: dir });
  const got = fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(got.length, 2);
  assert.ok(got.every((o) => o.unverified === undefined));
});

test('append: only owner turns after the sheet\'s waiting gate count', T, () => {
  const run = runDir();
  const dir = transcripts('s-1', [{ ...human('sim'), timestamp: '2020-01-01T00:00:00Z' }]);
  append(run, 'gate', { id: 'G2', result: 'waiting', evidence: 'sheets/go-ahead.md', sheet: 'go-ahead' }, { session: 's-1', transcripts: dir });
  assert.throws(() => append(run, 'answer', { sheet: 'go-ahead', item: '1', verbatim: 'sim' }, { session: 's-1', transcripts: dir }), /after the go-ahead sheet/);
});

test('append: a gate written in the same batch as its answer does not bar the answer', T, () => {
  const run = runDir();
  const dir = transcripts('s-1', [{ ...human('sim'), timestamp: new Date(Date.now() - 60000).toISOString() }]);
  const { appendMany } = ledgerModule;
  appendMany(run, [{ kind: 'gate', entry: { id: 'G2', result: 'waiting', evidence: 'sheets/go-ahead.md', sheet: 'go-ahead' } }, { kind: 'answer', entry: { sheet: 'go-ahead', item: '1', verbatim: 'sim' } }], { session: 's-1', transcripts: dir });
});

test('append: a line naming another session needs that session\'s transcript; this session with none is unverified', T, () => {
  const run = runDir();
  const dir = transcripts('s-1', [human('sim')]);
  assert.throws(() => append(run, 'answer', { sheet: 'plan', item: 'Q1', verbatim: 'made up', session: 'x-other' }, { session: 's-1', transcripts: dir }), /session x-other has no transcript/);
  append(run, 'answer', { sheet: 'plan', item: 'Q1', verbatim: 'sim', session: 's-1' }, { session: 's-1', transcripts: dir });
});

test('append: no transcript found marks the line unverified instead of refusing it', T, () => {
  const run = runDir();
  const dir = tmp();
  append(run, 'answer', { sheet: 'plan', item: 'Q1', verbatim: 'yes' }, { session: 's-gone', transcripts: dir });
  const [got] = fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(got.unverified, true);
});

test('append: the hyper mode line needs the mode\'s words, and those words must be the owner\'s (a refusal: the line unlocks outward actions)', T, () => {
  const run = runDir();
  const dir = transcripts('s-1', [human('roda em modo silencioso, e2e headless'), human('corrige o bug, modo hyper', 9)]);
  assert.throws(() => append(run, 'answer', { sheet: 'hyper', item: 'mode', verbatim: 'roda em modo silencioso, e2e headless', standing: true }, { session: 's-1', transcripts: dir }),
    /hyper mode line refused: .*no trigger/);
  assert.equal(fs.existsSync(path.join(run, 'ledger.jsonl')), false, 'nothing written');
  const rows = fs.readFileSync(path.join(run, 'refusals.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(rows.map((r) => [r.check, r.level ?? null]), [['hyper-mode', null]]);
  assert.doesNotMatch(JSON.stringify(rows), /silencioso/, 'the owner\'s words are never kept in the record');
  assert.throws(() => append(run, 'answer', { sheet: 'hyper', item: 'mode', verbatim: 'fix it --hyper', standing: true }, { session: 's-1', transcripts: dir }), /no owner turn/);
  append(run, 'answer', { sheet: 'hyper', item: 'mode', verbatim: 'corrige o bug, modo hyper', standing: true }, { session: 's-1', transcripts: dir });
});

test('append: a standing answer that is not the mode line (hyper passing a gate) is not checked against the transcript', T, () => {
  const run = runDir();
  const dir = transcripts('s-1', [human('corrige, modo hyper')]);
  append(run, 'answer', { sheet: 'hyper', item: 'mode', verbatim: 'corrige, modo hyper', standing: true }, { session: 's-1', transcripts: dir });
  append(run, 'answer', { sheet: 'go-ahead', item: '1', verbatim: 'corrige, modo hyper', standing: true, assumed: true, option: 'A' }, { session: 's-1', transcripts: dir });
});

test('HYPER_WORDS matches every trigger phrase of shared/hyper.md and no passing mode', T, () => {
  const text = fs.readFileSync(path.resolve(import.meta.dirname, '..', '..', 'playbooks', '_shared', 'hyper.md'), 'utf8');
  const readWhen = text.split('\n').find((l) => l.startsWith('Read when:'));
  const phrases = [...readWhen.matchAll(/`(--hyper)`|"([^"]+)"/g)].map((m) => m[1] ?? m[2]);
  // "in hyper mode" and "rode em hyper": imperative forms of the owner's words in three field runs the regex missed
  // (runs audit, 2026-12-02). The bare name "hyper mode" stays out: it is how plans and docs mention the mode.
  assert.deepEqual(phrases, ['--hyper', 'modo hyper', 'run in hyper mode', 'rode em hyper', 'modo autônomo', 'run it autonomously']);
  assert.match('run it in hyper mode', HYPER_WORDS);
  assert.doesNotMatch('the stale line only shows in hyper mode, fix it', HYPER_WORDS, 'a description of the mode asks for nothing');
  assert.doesNotMatch('nunca rode em hyper', HYPER_WORDS);
  assert.doesNotMatch('não quero que rode em hyper', HYPER_WORDS, 'a negation a few words before asks for nothing');
  for (const p of phrases) assert.match(`please ${p} now`, HYPER_WORDS, p);
  assert.doesNotMatch('roda em modo silencioso', HYPER_WORDS);
  assert.doesNotMatch('plan 070 notes a hyper mode gap, fix it', HYPER_WORDS, 'the mode named in passing asks for nothing');
  assert.doesNotMatch('não rode em hyper desta vez', HYPER_WORDS, 'a negation asks for nothing');
  assert.doesNotMatch('nao rode em hyper', HYPER_WORDS, 'a negation without its accent asks for nothing');
});

// --- slice 1: outward actions need their answer ---------------------------------------------------------------

test('outwardClass: push and PR are hyper\'s; comments, replies, descriptions and uploads need an answer; commits are local', T, () => {
  for (const a of ['push', 'pr', 'PR_create', 'create-pr', 'open-pr', 'pr-ready']) assert.equal(outwardClass(a), 'hyper', a);
  assert.equal(outwardClass('force-push'), 'answer', 'hyper never covers a force push');
  assert.equal(outwardClass('description', 'fe#5908/draft-to-ready'), 'hyper', 'a PR marked ready, as older runs recorded it');
  assert.equal(outwardClass('description', 'fe#5910/ready-for-review'), 'hyper');
  for (const a of ['comment', 'ticket-comment', 'comment-edit', 'reply', 'resolve', 're-request', 'pr-description', 'description', 'upload', 'attachment', 'verdict', 'transition', 'pr-update']) assert.equal(outwardClass(a), 'answer', a);
  for (const a of ['commit', 'npm_install']) assert.equal(outwardClass(a), null, a);
});

const mode = { kind: 'answer', sheet: 'hyper', item: 'mode', verbatim: '--hyper', standing: true };
const owner = { kind: 'answer', sheet: 'ship', item: '2', verbatim: '2A', option: 'A' };
// R-OUT-01: a mode line with no trigger phrase (written by hand, past append) unlocks no push or PR.
test('outwardProblems: a mode line without a trigger phrase unlocks nothing, and validate-time check still stops the push', T, () => {
  const weak = { kind: 'answer', sheet: 'hyper', item: 'mode', verbatim: 'roda em modo silencioso', standing: true };
  assert.match(outwardProblems([weak], 'push', null).join(), /push needs the owner's answer/);
  assert.match(outwardProblems([weak], 'pr', null).join(), /pr needs the owner's answer/);
  assert.deepEqual(outwardProblems([mode], 'push', null), []);
});

test('outwardProblems: a comment under hyper needs an owner answer; a push under hyper does not; revoked hyper covers nothing', T, () => {
  assert.match(outwardProblems([mode], 'comment', null).join(), /comment needs the owner's answer/);
  assert.match(outwardProblems([mode], 'comment', 'ship/2').join(), /ship\/2 is not an owner answer/);
  assert.deepEqual(outwardProblems([mode, owner], 'comment', 'ship/2'), []);
  assert.deepEqual(outwardProblems([mode], 'push', null), []);
  assert.match(outwardProblems([mode, { kind: 'answer', sheet: 'hyper', item: 'revoked', verbatim: 'stop' }], 'push', null).join(), /push needs the owner's answer/);
  assert.match(outwardProblems([], 'pr', null).join(), /pr needs the owner's answer/);
  assert.deepEqual(outwardProblems([], 'commit', null), []);
});

test('outwardProblems: hyper\'s mode line covers the push of its own session only', T, () => {
  const m = { ...mode, session: 's-1' };
  assert.deepEqual(outwardProblems([m], 'push', null, { session: 's-1' }), []);
  assert.match(outwardProblems([m], 'push', null, { session: 's-2' }).join(), /push needs the owner's answer/);
});

test('checks.mjs outward: exit 1 before an unanswered comment, 0 once answered', T, () => {
  const run = runDir();
  fs.writeFileSync(path.join(run, 'ledger.jsonl'), [mode].map(line).join('\n') + '\n');
  const cli = (...a) => spawnSync(process.execPath, [CHECKS, 'outward', run, ...a], { encoding: 'utf8' });
  const bad = cli('--action', 'ticket-comment');
  assert.equal(bad.status, 1, bad.stdout + bad.stderr);
  assert.match(bad.stdout, /ticket-comment needs the owner's answer/);
  fs.appendFileSync(path.join(run, 'ledger.jsonl'), line(owner) + '\n');
  const ok = cli('--action', 'ticket-comment', '--answer', 'ship/2');
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
});

test('validate: a side_effect needing an answer fails without one; older lines and hyper\'s push pass', T, () => {
  const run = runDir();
  const ts = later(0);
  const se = (action, extra = {}) => ({ kind: 'side_effect', ts, action, target: 'fe#12/c1', host_id: 'c1', ...extra });
  const entries = [{ ...mode, ts }, se('comment'), se('comment', { answer: 'ship/2' }), { ...owner, ts }, se('reply', { answer: 'ship/2' }),
    { kind: 'side_effect', ts, action: 'push', target: 'fe@b@abc1234', host_id: 'abc1234' }, { ...se('comment'), ts: '2026-11-10T00:00:00Z' }];
  fs.writeFileSync(path.join(run, 'ledger.jsonl'), entries.map(line).join('\n') + '\n');
  const errs = validateRun(run, { outwardSince: '2026-11-15T00:00:00Z' }).filter((e) => /owner's answer|not an owner answer/.test(e));
  assert.equal(errs.length, 2, errs.join('\n'));
  assert.match(errs[0], /ledger\.jsonl:2: side_effect comment needs the owner's answer/);
  assert.match(errs[1], /ledger\.jsonl:3: .*ship\/2 is not an owner answer/, 'the answer must come before the action');
});

test('ledger.mjs CLI: EOS_TRANSCRIPTS_DIR points the answer check at a projects directory', T, () => {
  const run = runDir();
  const dir = transcripts('s-cli', [human('go ahead')]);
  const r = spawnSync(process.execPath, [LEDGER, 'append', run, 'answer', line({ sheet: 'plan', item: '1', verbatim: 'made up' })],
    { encoding: 'utf8', env: { ...process.env, EOS_TRANSCRIPTS_DIR: dir, CLAUDE_CODE_SESSION_ID: 's-cli' } });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /no owner turn/);
});
