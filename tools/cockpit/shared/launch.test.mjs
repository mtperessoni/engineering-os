import { test } from 'node:test';
import assert from 'node:assert/strict';
import { START_PLAYBOOK, folderChoices, launchPrompt, launchProblem, playbookChoices, startable, windowForCwd } from './launch.mjs';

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
  assert.equal(launchPrompt({ playbook: 'bug-resolution', target: ' ABC-1\n', prompt: ' fix it ' }), '/bug-resolution ABC-1 - fix it');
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

// Owner, 2026-11-11: a card's play, or a drag into In progress, asks which playbook and what to say, then sends
// "/<playbook> <ticket url> - <prompt>".
test('a card\'s session text: the playbook, the ticket\'s address, then " - " and the owner\'s prompt', T, () => {
  const url = 'https://acme.atlassian.net/browse/ABC-9';
  assert.equal(launchPrompt({ playbook: 'bug-resolution', target: url, prompt: 'start from the toast' }), `/bug-resolution ${url} - start from the toast`);
  assert.equal(launchPrompt({ playbook: 'bug-resolution', target: url, prompt: '  ' }), `/bug-resolution ${url}`, 'no prompt, no dash');
  assert.equal(launchPrompt({ playbook: START_PLAYBOOK, prompt: 'ABC-9' }), '/start-work ABC-9', 'no target, no dash');
});

test('the folders a task can start in: the last session\'s, a worktree named after it, then its project\'s repositories', T, () => {
  const ws = [{ id: 1, folders: ['C:\\w\\shop-web', 'C:\\w\\shop-api', 'C:\\w\\shop-ABC-9', 'C:\\w\\other'] }, { id: 2, folders: ['D:/x'] }];
  const all = folderChoices(ws, { id: 'ABC-9', repos: ['shop-web', 'shop-api'] });
  assert.deepEqual(all.choices.map((c) => [c.folder, c.why, c.window]), [['C:\\w\\shop-ABC-9', 'ticket', 1], ['C:\\w\\shop-web', 'repo', 1], ['C:\\w\\shop-api', 'repo', 1]]);
  assert.equal(all.pick, 'C:\\w\\shop-ABC-9', 'one worktree of the ticket: it');
  assert.deepEqual(all.others.map((c) => c.folder), ['C:\\w\\other', 'D:/x']);
  assert.equal(folderChoices(ws, { id: 'ABC-1', repos: ['shop-web', 'shop-api'] }).pick, null, 'two repositories: the owner picks');
  assert.equal(folderChoices(ws, { id: 'ABC-1', repos: ['shop-web'] }).pick, 'C:\\w\\shop-web', 'one repository: it');
  assert.equal(folderChoices(ws, { id: 'ABC-1', repos: ['shop-web', 'shop-api'], cwd: 'c:/w/shop-api/src' }).pick, 'C:\\w\\shop-api', 'the last session\'s folder wins');
  assert.equal(folderChoices(ws, { id: 'abc-9x', repos: [] }).pick, null, 'a longer key is another ticket');
  assert.deepEqual(folderChoices([], { id: 'ABC-9', repos: ['shop-web'] }), { choices: [], others: [], pick: null });
});

test('the playbooks a card offers: the router first, then those that take a ticket, then the rest', T, () => {
  const pb = ['cron', 'feature-development', 'start-work', 'bug-resolution', 'housekeeping', 'ticket-tester'].map((name) => ({ name, summary: `does ${name}` }));
  const c = playbookChoices(pb);
  assert.deepEqual(c.map((x) => [x.name, x.more]), [['start-work', false], ['bug-resolution', false], ['feature-development', false], ['ticket-tester', false], ['cron', true], ['housekeeping', true]]);
  assert.equal(c[1].summary, 'does bug-resolution');
});
