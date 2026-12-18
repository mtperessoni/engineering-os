// Offline tests for tools/hooks/tier-check.mjs (plan 075 C1): a balanced-tier playbook started on the deep tier prints
// a one-line note (plan 103 S6: it never asks or blocks); every other case stays silent. Records go to a temp folder (EOS_TIER_DIR), never the real one.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { decide, invoked, note, readState, transcriptModel } from './tier-check.mjs';
import { tierOf } from '../eval/tiers.mjs';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'tier-check.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-tier-test-')); made.push(d); return d; };
const TIERS = { 'bug-resolution': 'balanced', 'pr-review': 'deep' };
const OPUS = 'claude-opus-5-5';
const ask = (prompt, state, extra = {}) => decide({ hook_event_name: 'UserPromptSubmit', session_id: 's', prompt }, { state, tierOf, tiers: () => TIERS, ...extra });
const context = (r) => JSON.parse(r.output).hookSpecificOutput.additionalContext;

test('a balanced-tier playbook on the deep tier adds a one-line note, once, and never asks', T, () => {
  const r = ask('/bug-resolution ABC-1', { model: OPUS, asked: [] });
  assert.equal(JSON.parse(r.output).hookSpecificOutput.hookEventName, 'UserPromptSubmit');
  assert.match(context(r), /\/bug-resolution .* runs on claude-opus-5-5/);
  assert.match(context(r), /\/model sonnet/);
  assert.match(context(r), /Continue without asking/);
  assert.doesNotMatch(context(r), /ask the owner|wait for the answer|\(1\)/);
  assert.equal(context(r).includes('\n'), false, 'one line');
  assert.match(JSON.parse(r.output).systemMessage, /claude-opus-5-5.*\/model sonnet/, 'the owner sees the note too');
  assert.deepEqual(r.write.asked, ['bug-resolution']);
  assert.deepEqual(ask('/bug-resolution ABC-2', r.write), {}, 'not asked again in the same session and model');
});

test('silent on the balanced tier, for a deep-tier playbook, a plain prompt and an unknown model', T, () => {
  assert.deepEqual(ask('/bug-resolution ABC-1', { model: 'claude-sonnet-5-5', asked: [] }), {});
  assert.deepEqual(ask('/pr-review 12', { model: OPUS, asked: [] }), {});
  assert.deepEqual(ask('fix /bug-resolution later', { model: OPUS, asked: [] }), {});
  assert.deepEqual(ask('/unknown-skill', { model: OPUS, asked: [] }), {});
});

test('a model name with no tier (`default`, a new name) or a switch with no target gets the conditional note (review round 2)', T, () => {
  const r = ask('/bug-resolution ABC-1', { model: 'default', asked: [] });
  assert.match(context(r), /only if you run on the deep tier/);
  const blank = decide({ hook_event_name: 'PostModelSwitch', session_id: 's', from_model: 'sonnet' }, { state: { model: 'sonnet', asked: [] }, now: 3 });
  assert.deepEqual(blank.write, { model: null, asked: [], at: 3 }, 'the old sonnet record is not kept');
  assert.match(context(ask('/bug-resolution ABC-1', blank.write)), /only if you run on the deep tier/);
});

test('an answer given while the model was unknown survives a later model report, and the record learns the model (review round 2)', T, () => {
  const asked = { model: null, asked: ['bug-resolution'] };
  const sw = decide({ hook_event_name: 'PostModelSwitch', session_id: 's', to_model: OPUS }, { state: asked, now: 4 });
  assert.deepEqual(sw.write.asked, ['bug-resolution']);
  const st = decide({ hook_event_name: 'SessionStart', session_id: 's', source: 'resume', model: OPUS }, { state: asked, now: 4 });
  assert.deepEqual(st.write.asked, ['bug-resolution']);
  const learned = ask('/bug-resolution ABC-2', asked, { fromTranscript: () => OPUS, now: 6 });
  assert.equal(learned.output, undefined, 'no second question');
  assert.deepEqual(learned.write, { model: OPUS, asked: ['bug-resolution'], at: 6 });
});

test('model unknown (no record, no transcript yet): a conditional note, once for the session (live probe 2026-12-10)', T, () => {
  const r = ask('/bug-resolution ABC-1', null);
  assert.match(context(r), /cannot tell the session's model/);
  assert.match(context(r), /only if you run on the deep tier/);
  assert.match(context(r), /On a balanced or light model, ignore this line\./);
  assert.deepEqual(r.write.asked, ['bug-resolution']);
  assert.equal(r.write.model, null);
  assert.deepEqual(ask('/bug-resolution ABC-2', r.write), {}, 'not again in the session');
  assert.equal(ask('/bug-resolution ABC-2', r.write, { fromTranscript: () => OPUS }).output, undefined, 'the unknown-model question covers the model the transcript later shows');
  const started = decide({ hook_event_name: 'SessionStart', session_id: 's', source: 'startup' });
  assert.deepEqual(started, { prune: true }, 'a SessionStart without model writes nothing');
  assert.doesNotMatch(context(ask('/bug-resolution ABC-1', { model: OPUS, asked: [] })), /ignore this line/);
});

test('a /model switch replaces the record and resets the question', T, () => {
  const sw = decide({ hook_event_name: 'PostModelSwitch', session_id: 's', from_model: OPUS, to_model: 'sonnet' }, { now: 1 });
  assert.deepEqual(sw.write, { model: 'sonnet', asked: [], at: 1 });
  assert.deepEqual(ask('/bug-resolution ABC-1', sw.write), {});
  const back = decide({ hook_event_name: 'PostModelSwitch', session_id: 's', to_model: 'opus' }, { now: 2 });
  assert.ok(ask('/bug-resolution ABC-1', back.write).output, 'back on the deep tier: asked again');
});

test('SessionStart records the model; a session without a record falls back to its transcript', T, () => {
  const st = decide({ hook_event_name: 'SessionStart', session_id: 's', model: OPUS }, { now: 5 });
  assert.deepEqual(st, { write: { model: OPUS, asked: [], at: 5 }, prune: true });
  assert.deepEqual(decide({ hook_event_name: 'SessionStart', session_id: 's' }), { prune: true });
  const r = ask('/bug-resolution ABC-1', null, { fromTranscript: () => OPUS });
  assert.match(context(r), /runs on claude-opus-5-5/);
  assert.deepEqual(ask('/bug-resolution ABC-1', null, { fromTranscript: () => 'claude-sonnet-5-5' }), {});
});

test('a resume, clear or compaction on the same model keeps the answer; another model resets it (review F2)', T, () => {
  const answered = { model: OPUS, asked: ['bug-resolution'] };
  const resumed = decide({ hook_event_name: 'SessionStart', session_id: 's', source: 'compact', model: OPUS }, { state: answered, now: 9 });
  assert.deepEqual(resumed.write.asked, ['bug-resolution']);
  assert.deepEqual(ask('/bug-resolution ABC-1', resumed.write), {}, 'not asked again after a compaction');
  const same = decide({ hook_event_name: 'PostModelSwitch', session_id: 's', to_model: OPUS }, { state: answered, now: 9 });
  assert.deepEqual(same.write.asked, ['bug-resolution']);
  const other = decide({ hook_event_name: 'SessionStart', session_id: 's', source: 'resume', model: 'claude-fable-5-2' }, { state: answered, now: 9 });
  assert.deepEqual(other.write.asked, []);
});

test('invoked reads the playbook at the start of the prompt, Core\'s plugin prefix included, another plugin\'s not', T, () => {
  assert.equal(invoked('/bug-resolution ABC-1'), 'bug-resolution');
  assert.equal(invoked('  /eos:ticket-tester'), 'ticket-tester');
  assert.equal(invoked('/other:start-work'), null);
  assert.equal(invoked('please run /bug-resolution'), null);
  assert.equal(invoked('/a/b/path'), null);
  assert.match(note('x', OPUS), /^tier-check: \/x /);
});

test('transcriptModel takes the last main-thread model, skipping sidechains and synthetic lines', T, () => {
  const f = path.join(tmp(), 't.jsonl');
  fs.writeFileSync(f, [
    JSON.stringify({ type: 'assistant', message: { model: 'claude-sonnet-5-5' } }),
    JSON.stringify({ type: 'assistant', message: { model: OPUS } }),
    JSON.stringify({ type: 'assistant', isSidechain: true, message: { model: 'claude-haiku-5-5' } }),
    JSON.stringify({ type: 'assistant', message: { model: '<synthetic>' } }),
    '{"type":"assistant","message":{"mo', // a line still being written (review F3)
  ].join('\n'));
  assert.equal(transcriptModel(f), OPUS);
  assert.equal(transcriptModel(path.join(tmp(), 'none.jsonl')), null);
});

test('the script, end to end: start on opus, the question on the playbook, silence after; bad input exits 0', T, () => {
  const dir = tmp();
  const run = (input) => spawnSync(process.execPath, [SCRIPT], { input: typeof input === 'string' ? input : JSON.stringify(input), encoding: 'utf8', windowsHide: true, env: { ...process.env, EOS_TIER_DIR: dir } });
  assert.equal(run({ hook_event_name: 'SessionStart', session_id: 'e2e', model: OPUS }).stdout, '');
  assert.equal(readState(dir, 'e2e').model, OPUS);
  const first = run({ hook_event_name: 'UserPromptSubmit', session_id: 'e2e', prompt: '/bug-resolution ABC-1' });
  assert.equal(first.status, 0);
  assert.match(JSON.parse(first.stdout).hookSpecificOutput.additionalContext, /balanced main tier/);
  assert.equal(first.stderr, '', 'a note, not an error');
  assert.equal(run({ hook_event_name: 'UserPromptSubmit', session_id: 'e2e', prompt: '/bug-resolution ABC-1' }).stdout, '');
  assert.equal(run({ hook_event_name: 'UserPromptSubmit', session_id: 'e2e', prompt: '/pr-review 3' }).stdout, '');
  const bad = run('not json');
  assert.equal(bad.status, 0);
  assert.equal(bad.stdout, '');
});

test('a Core whose tiers module fails to load: exit 0, nothing printed (review F1)', T, () => {
  const core = tmp();
  fs.mkdirSync(path.join(core, 'tools', 'hooks'), { recursive: true });
  fs.mkdirSync(path.join(core, 'tools', 'eval'), { recursive: true });
  fs.copyFileSync(SCRIPT, path.join(core, 'tools', 'hooks', 'tier-check.mjs'));
  fs.writeFileSync(path.join(core, 'tools', 'eval', 'tiers.mjs'), 'export const x = ;\n'); // a half-saved file
  const r = spawnSync(process.execPath, [path.join(core, 'tools', 'hooks', 'tier-check.mjs')], {
    input: JSON.stringify({ hook_event_name: 'UserPromptSubmit', session_id: 'f1', prompt: '/bug-resolution X' }),
    encoding: 'utf8', windowsHide: true, env: { ...process.env, EOS_TIER_DIR: tmp() },
  });
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
  assert.equal(r.stderr, '');
});
