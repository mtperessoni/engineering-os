import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchPrompt, launchProblem } from './launch.mjs';

const T = { timeout: 5000 };
const PB = [{ name: 'bug-resolution' }];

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
