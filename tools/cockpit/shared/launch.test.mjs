import { test } from 'node:test';
import assert from 'node:assert/strict';
import { START_PLAYBOOK, launchPrompt, launchProblem, startable, windowForCwd } from './launch.mjs';

const T = { timeout: 5000 };
const PB = [{ name: 'bug-resolution' }];

test('plan 029: Start is the router skill, then the owner\'s text as written', T, () => {
  assert.equal(launchPrompt({ playbook: START_PLAYBOOK, prompt: ' ABC-12 ' }), '/start-work ABC-12');
  assert.equal(launchPrompt({ playbook: START_PLAYBOOK, prompt: 'the login fails\non Safari' }), '/start-work the login fails\non Safari');
  assert.equal(launchProblem({ playbook: START_PLAYBOOK, prompt: 'x' }, [{ name: START_PLAYBOOK }]), 'pick a VS Code window');
  assert.equal(launchProblem({ window: 1, playbook: START_PLAYBOOK, prompt: 'x' }, [{ name: START_PLAYBOOK }]), null);
});

test('plan 029: a card starts a ticket, plan or PR left open or with a problem', T, () => {
  for (const work_state of ['pending', 'unconcluded', 'problem']) assert.equal(startable({ kind: 'ticket', work_state }), true, work_state);
  for (const work_state of ['working', 'asks', 'review', 'process', 'done', undefined]) assert.equal(startable({ kind: 'ticket', work_state }), false, String(work_state));
  for (const kind of ['plan', 'pr']) assert.equal(startable({ kind, work_state: 'pending' }), true, kind);
  for (const kind of ['adhoc', 'branch']) assert.equal(startable({ kind, work_state: 'pending' }), false, kind);
  assert.equal(startable(null), false);
});

test('plan 029: the window of a folder is the deepest that holds it, whatever the slashes and case', T, () => {
  const a = { id: 1, folders: ['C:\\work'] };
  const b = { id: 2, folders: ['C:/work/fe/', 'D:/other'] };
  assert.equal(windowForCwd([a, b], 'c:\\Work\\FE\\src'), b);
  assert.equal(windowForCwd([a, b], 'C:/work/bff'), a);
  assert.equal(windowForCwd([a, b], 'C:/workshop'), null, 'a name that only starts the same');
  assert.equal(windowForCwd([a, b], ''), null);
  assert.equal(windowForCwd([], 'C:/work'), null);
});

test('a playbook is its slash command, then the target, then the prompt', T, () => {
  assert.equal(launchPrompt({ playbook: 'bug-resolution', target: ' ABC-1\n', prompt: ' fix it ' }), '/bug-resolution ABC-1 fix it');
  assert.equal(launchPrompt({ playbook: 'bug-resolution' }), '/bug-resolution');
  assert.equal(launchPrompt({ prompt: 'line one\nline two' }), 'line one\nline two');
  assert.equal(launchPrompt({}), '');
});

test('a launch needs a window, a known playbook and some text', T, () => {
  assert.match(launchProblem({ playbook: 'bug-resolution' }, PB), /window/);
  assert.match(launchProblem({ window: 1, playbook: 'nope' }, PB), /no playbook named nope/);
  assert.match(launchProblem({ window: 1 }, PB), /pick a playbook or write a prompt/);
  assert.match(launchProblem({ window: 1, prompt: 'x'.repeat(4001) }, PB), /longer/);
  assert.equal(launchProblem({ window: 1, playbook: 'bug-resolution' }, PB), null);
  assert.equal(launchProblem({ window: 1, prompt: 'hello' }, PB), null);
});
