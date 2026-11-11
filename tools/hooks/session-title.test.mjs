// Offline tests for tools/hooks/session-title.mjs: the session's name starts with the code it works on.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { codeIn, codeOfTitle, lastAiTitle, promptWords, titleFor } from './session-title.mjs';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'session-title.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-title-')); made.push(d); return d; };
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const P = ['abc', 'sc'];

test('finds a registered ticket key, a PR link or a plan in a prompt; never an unregistered key', T, () => {
  assert.equal(codeIn('pega o abc-1234 e corrige', P), 'ABC-1234');
  assert.equal(codeIn('review https://github.com/acme/Web_App/pull/9 please', P), 'pr-web-app-9');
  assert.equal(codeIn('review https://bitbucket.org/acme/web/pull-requests/12', P), 'pr-web-12');
  assert.equal(codeIn('continue o plano 42, slice 3', P), 'plan-042');
  assert.equal(codeIn('continue plan-042 slice 3', P), 'plan-042');
  assert.equal(codeIn('see UTF-8 and QRS-12', P), null, 'unregistered keys are not codes');
  assert.equal(codeIn('ABC-1 then plan 7', P), 'ABC-1', 'a ticket ranks before a plan');
  assert.equal(codeIn('', P), null);
});

test('a branch gives any ticket key or a plan; a plain branch gives none', T, () => {
  assert.equal(codeIn('feature/ABC-77-login', [], { branch: true }), 'ABC-77');
  assert.equal(codeIn('plan-042-hyper', [], { branch: true }), 'plan-042');
  assert.equal(codeIn('main', [], { branch: true }), null);
});

test('reads the code a title starts with', T, () => {
  assert.deepEqual(codeOfTitle('ABC-1234: fix the redirect'), { code: 'ABC-1234', rest: 'fix the redirect' });
  assert.deepEqual(codeOfTitle('plan-042'), { code: 'plan-042', rest: '' });
  assert.deepEqual(codeOfTitle('pr-web-12: review'), { code: 'pr-web-12', rest: 'review' });
  assert.equal(codeOfTitle('Fix the redirect'), null);
  assert.equal(codeOfTitle('Note: something'), null, 'a word and a colon is not a code');
});

test('names a new session after its code and the harness title, else the words of its prompt', T, () => {
  assert.equal(titleFor({ code: 'ABC-1', aiTitle: 'Fix the redirect', prompt: 'x' }), 'ABC-1: Fix the redirect');
  assert.equal(titleFor({ code: 'ABC-1', prompt: '/bug-resolution ABC-1 - the login redirect loops\nmore' }), 'ABC-1: the login redirect loops');
  assert.equal(titleFor({ code: 'plan-042', prompt: 'continue o plan 42: slice 3' }), 'plan-042: continue o slice 3');
  assert.equal(titleFor({ code: 'ABC-1', prompt: 'ABC-1' }), 'ABC-1', 'nothing but the code');
  assert.equal(titleFor({ code: null, aiTitle: 'Anything' }), null, 'no code: the harness keeps naming it');
});

test('the prompt words drop the code, a leading command and the separators', T, () => {
  assert.equal(promptWords('  \n/pb ABC-9 — fix it ', 'ABC-9'), 'fix it');
  assert.equal(promptWords('see https://github.com/a/web/pull/12 now', 'pr-web-12'), 'see now');
});

test('the first code stays; a bare code is completed; a custom name gets the code in front', T, () => {
  assert.equal(titleFor({ title: 'ABC-1: Fix it', code: 'ABC-2', aiTitle: 'X' }), null, 'set once, a later code never renames');
  assert.equal(titleFor({ title: 'ABC-1', code: 'ABC-2', aiTitle: 'Fix it' }), 'ABC-1: Fix it', 'keeps its own code');
  assert.equal(titleFor({ title: 'ABC-1', code: null, aiTitle: null }), null);
  assert.equal(titleFor({ title: 'My login work', code: 'ABC-1', aiTitle: 'X' }), 'ABC-1: My login work');
  assert.equal(titleFor({ title: 'My login work', code: null }), null);
  assert.ok(titleFor({ code: 'ABC-1', aiTitle: 'w '.repeat(100) }).length <= 80, 'stays short');
});

test('takes the last harness title of a transcript', T, () => {
  const f = path.join(tmp(), 't.jsonl');
  write(f, [{ type: 'user', message: { content: 'hi' } }, { type: 'ai-title', aiTitle: 'Old' }, { type: 'ai-title', aiTitle: ' New title ' }, { type: 'assistant' }].map((x) => JSON.stringify(x)).join('\n'));
  assert.equal(lastAiTitle(f), 'New title');
  assert.equal(lastAiTitle(path.join(tmp(), 'missing.jsonl')), null);
});

test('the hook prints sessionTitle JSON when a code is found and nothing otherwise; never fails', T, () => {
  const vault = tmp();
  write(path.join(vault, 'projects', 'p', 'project.yaml'), 'id: p\nbindings:\n  tracker: { key_prefix: ABC }\n');
  const env = { ...process.env, EOS_VAULT: vault };
  const run = (input) => spawnSync(process.execPath, [SCRIPT], { input, env, encoding: 'utf8', windowsHide: true });
  const cwd = tmp();
  const on = run(JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: 'work on ABC-9', cwd }));
  assert.equal(on.status, 0);
  assert.deepEqual(JSON.parse(on.stdout), { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', sessionTitle: 'ABC-9: work on' } });
  const named = run(JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: 'now ABC-10', session_title: 'ABC-9: work on', cwd }));
  assert.equal(named.stdout, '', 'named with its code: no rename');
  const off = run(JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: 'just a question', cwd }));
  assert.equal(off.status, 0);
  assert.equal(off.stdout, '');
  const bad = run('not json');
  assert.equal(bad.status, 0);
  assert.equal(bad.stdout, '');
});
