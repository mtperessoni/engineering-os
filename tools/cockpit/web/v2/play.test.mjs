// @ts-check
// Plan 063 S2: the play dialog and the live panel render from their state; every store text escaped once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playState, reviewState, viewPlay, playBody, playbookLabel, promptOf } from './play.js';
import { viewLive, liveItemsHtml } from './live.js';

const T = { timeout: 5000 };
const EVIL = '<img src=x onerror=alert(1)>';
const story = { id: 'A-10', title: `Feedback ${EVIL}`, type: 'História', category: 'doing', subtask_keys: ['A-11', 'A-12'] };
const sub = (id, type, over = {}) => ({ id, title: `Sub ${id}`, type, status: 'Dev In-Progress', category: 'doing', subtask: true, parent: 'A-10', parent_title: 'Feedback', ...over });
const tasks = [story, sub('A-11', 'FE Task'), sub('A-12', 'BE Task')];
const project = { id: 'a', slug: 'web', launch: { repos: [{ key: 'fe', name: 'web', path: 'C:/w/web' }, { key: 'bff', name: 'api', path: 'C:/w/api' }], default_repo: 'fe', types: { fe: ['FE Task'], bff: ['BE Task'] } } };
const playbooks = [{ name: 'feature-development' }, { name: 'bug-resolution' }, { name: 'start-work' }, { name: 'pr-feedback' }];

test('plan 063 S2: from a subtask the dialog opens on its story, that subtask checked, the repository its type maps to', T, () => {
  const st = playState({ id: 'A-12', tasks, project });
  assert.equal(st.story.id, 'A-10');
  assert.deepEqual(st.scope.map((x) => [x.id, x.checked]), [['A-11', false], ['A-12', true]]);
  assert.equal(st.playbook, 'feature-development');
  assert.equal(st.repo, 'bff');
  const fromStory = playState({ id: 'A-10', tasks, project });
  assert.deepEqual(fromStory.scope.map((x) => x.checked), [true, true]);
  assert.equal(fromStory.repo, 'fe', 'a mixed scope takes the first and says so');
  assert.equal(fromStory.mixed, true);
});

test('plan 063 S2: the dialog shows the story, the scope, the context and the prompt it will send, escaped once', T, () => {
  const st = { ...playState({ id: 'A-10', tasks, project }), context: `Keep ${EVIL}` };
  const out = String(viewPlay({ st, playbooks, project }));
  assert.ok(out.includes('role="dialog"') && out.includes('aria-modal="true"'));
  assert.ok(out.includes('Feedback &lt;img src=x onerror=alert(1)&gt;') && !out.includes(EVIL));
  assert.match(out, /data-v2-scope="A-11"[^>]*checked/);
  assert.ok(out.includes('/feature-development A-10 - Focus on the subtasks A-11, A-12. Keep &lt;img'), 'the final prompt');
  assert.ok(out.includes('value="bff"') && out.includes('data-v2-run'));
  assert.ok(out.includes('more than one repository'), 'a mixed scope says so');
  assert.ok(out.includes('>Bug Resolution<') && out.includes('>Feature Development<'));
});

test('plan 063 S2: the body the dialog posts: the story, the checked keys, the folder of the repository picked', T, () => {
  const st = playState({ id: 'A-12', tasks, project });
  assert.deepEqual(playBody(st, project), { project: 'a', cwd: 'C:/w/api', playbook: 'feature-development', ticket: 'A-10', scope: ['A-12'], context: '' });
  assert.equal(playbookLabel('bug-resolution'), 'Bug Resolution');
});

test('plan 063 S2: the live panel: the job\'s head, each item by kind, the controls only while the cockpit drives it', T, () => {
  const job = { id: 's-1', state: 'working', started: '2026-11-24T12:00:00Z', cost_usd: 0.42, meta: { ticket: 'A-10', playbook: 'feature-development' } };
  const items = [
    { id: '1', kind: 'you', text: '/feature-development A-10' }, { id: '2', kind: 'text', text: `Reading ${EVIL}` },
    { id: '3', kind: 'tool', name: 'Skill', summary: 'feature-development' }, { id: '4', kind: 'result', ok: false, text: 'exit 1' }, { id: '5', kind: 'interrupted' },
  ];
  const out = String(viewLive({ agent: { id: 's-1', driven: true, ticket: 'A-10', playbook: 'feature-development' }, job, items, now: Date.parse('2026-11-24T12:05:00Z') }));
  assert.ok(out.includes('A-10') && out.includes('Feature Development') && out.includes('5 min') && out.includes('US$ 0.42'));
  for (const a of ['data-v2-send', 'data-v2-interrupt', 'data-v2-stop', 'data-v2-takeover', 'data-v2-close-live']) assert.ok(out.includes(a), a);
  assert.ok(!out.includes(EVIL));
  const list = String(liveItemsHtml(items));
  assert.match(list, /v2-li-tool[\s\S]*Skill[\s\S]*feature-development/);
  assert.match(list, /v2-li-result v2-li-bad/);
  const watching = String(viewLive({ agent: { id: 's-2', driven: false, ticket: 'A-20' }, job: null, items: [], now: 0 }));
  assert.ok(!watching.includes('data-v2-send') && watching.includes('VS Code'), 'a session VS Code runs is only watched here');
});

test('plan 063 S2: a slash command the CLI expanded reads as the owner typed it', T, () => {
  const items = [{ id: '1', kind: 'you', text: '<command-message>feature-development</command-message>\n<command-name>/feature-development</command-name>\n<command-args>A-10 - Focus on the subtask A-11.</command-args>' }];
  const out = String(liveItemsHtml(items));
  assert.ok(out.includes('/feature-development A-10 - Focus on the subtask A-11.'));
  assert.ok(!out.includes('command-message'));
});

test('plan 063 S2: what the owner sent shows at once, until the transcript shows it as theirs', T, () => {
  const sent = [{ text: 'stop here' }];
  assert.match(String(liveItemsHtml([], sent)), /v2-li-sent[\s\S]*stop here/);
  assert.ok(!String(liveItemsHtml([{ id: '1', kind: 'you', text: 'stop here ' }], sent)).includes('v2-li-sent'));
  assert.match(String(viewLive({ agent: { id: 's', driven: true, ticket: 'A-1' }, job: { state: 'working' }, items: [], now: 0, sent })), /You · sent/);
});

test('plan 063 S2b: the live panel offers to follow the session in Orca only when Orca is there', T, () => {
  const agent = { id: 's-1', driven: true, ticket: 'A-10' };
  assert.ok(!String(viewLive({ agent, job: { state: 'working' }, items: [], now: 0 })).includes('data-v2-orca'));
  const can = String(viewLive({ agent, job: { state: 'working' }, items: [], now: 0, orca: 'can' }));
  assert.match(can, /data-v2-orca\s*title=[^>]*>Follow in Orca</);
  assert.match(String(viewLive({ agent, job: { state: 'working' }, items: [], now: 0, orca: 'open' })), /data-v2-orca disabled[^>]*>Following in Orca</);
  assert.ok(String(viewLive({ agent: { id: 's-2', driven: false, ticket: 'A-20' }, job: null, items: [], now: 0, orca: 'can' })).includes('data-v2-orca'), 'a session VS Code runs can be followed too');
});

test('plan 063 S3: Resolve and Review run on the PR, named first in the prompt, in the PR\'s repository', T, () => {
  const project = { id: 'a', launch: { default_repo: 'fe', repos: [{ key: 'fe', name: 'web', path: 'C:/w/web' }, { key: 'bff', name: 'api', path: 'C:/w/api' }], types: {} } };
  const tasks = [{ id: 'A-10', title: 'Feedback', type: 'Story' }];
  const res = playState({ id: 'A-10', tasks, project, playbook: 'pr-feedback', pr: 'https://bitbucket.org/acme/api/pull-requests/5' });
  assert.equal(res.repo, 'bff');
  assert.deepEqual(res.scope, []);
  assert.equal(promptOf(res), '/pr-feedback https://bitbucket.org/acme/api/pull-requests/5 - Ticket A-10.');
  assert.deepEqual(playBody(res, project), { project: 'a', cwd: 'C:/w/api', playbook: 'pr-feedback', ticket: 'A-10', scope: [], context: '', pr: 'https://bitbucket.org/acme/api/pull-requests/5' });
  const rev = reviewState({ pr: { url: 'https://bitbucket.org/acme/other/pull-requests/7', title: 'Theirs', ticket: null }, project });
  assert.equal(rev.playbook, 'pr-review');
  assert.equal(rev.repo, 'fe', 'an unregistered repository: the default');
  assert.equal(promptOf({ ...rev, context: 'Focus on the API.' }), '/pr-review https://bitbucket.org/acme/other/pull-requests/7 - Focus on the API.');
  assert.match(String(viewPlay({ st: rev, playbooks: [], project })), /On <a href="https:\/\/bitbucket\.org\/acme\/other\/pull-requests\/7"[^>]*>PR #7<\/a>/);
});
