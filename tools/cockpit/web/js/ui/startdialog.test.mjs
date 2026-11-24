// Owner, 2026-11-11: a card's play, or a drag into In progress, opens a dialog that asks which playbook and what to say,
// then starts "/<playbook> <ticket url> - <prompt>" in the folder picked. Plan 063 S7: a tracker ticket starts as v2's play,
// "/<playbook> <story> - Focus on <subtasks>. <context>", tied to its ticket. Offline: the options and the posts are fakes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dialogClose, dialogInput, dialogPick, dialogRun, dialogState, dialogStatus, dialogText, dialogVscode, openStart, startDialog } from './startdialog.js';

const T = { timeout: 5000 };
const URL_9 = 'https://acme.atlassian.net/browse/ABC-9';
const snap = {
  projects: [{ id: 'p', repos: [{ key: 'fe', name: 'shop-web' }, { key: 'bff', name: 'shop-api' }] }],
  sources: [{ project: 'p', source: 'jira', tasks: [{ id: 'ABC-9', title: 'Toast <b>never</b> closes', status: 'Triage', url: URL_9 }] }],
  subjects: [{ project: 'p', subject: 'ABC-5', title: 'Worked before' }],
};
const options = {
  windows: [{ id: 3, folders: ['C:/w/shop-web', 'C:/w/shop-api', 'C:/w/notes'] }],
  playbooks: ['cron', 'start-work', 'bug-resolution', 'feature-development'].map((name) => ({ name, summary: `does ${name}` })),
};
const read = async () => options;

test('the dialog shows the task, the playbooks with the router first, the folders, and the text it will send', T, async () => {
  await openStart({ key: 'p|ABC-9' }, { read, snap });
  const page = String(startDialog());
  assert.match(page, /ABC-9/);
  assert.match(page, /Toast &lt;b&gt;never&lt;\/b&gt; closes/, 'a title stays text');
  assert.ok(page.indexOf('data-dlg-playbook="start-work"') < page.indexOf('data-dlg-playbook="bug-resolution"'));
  assert.doesNotMatch(page, /data-dlg-playbook="cron"/, 'the playbooks that take no ticket wait under More');
  assert.match(page, /data-dlg-folder="C:\/w\/shop-web"/);
  assert.doesNotMatch(page, /data-dlg-folder="C:\/w\/notes"/, 'other folders wait under a toggle');
  assert.match(page, /<textarea[^>]*data-dlg-prompt/);
  assert.equal(dialogText(), '/start-work ABC-9');
  dialogInput('start from the toast');
  dialogPick('playbook', 'bug-resolution');
  assert.equal(dialogText(), '/bug-resolution ABC-9 - start from the toast');
  dialogPick('more', '');
  assert.match(String(startDialog()), /data-dlg-playbook="cron"/);
  dialogClose();
  assert.equal(dialogState().open, false);
});

test('Run here needs a folder; then it starts the session there and opens it in Live', T, async () => {
  await openStart({ key: 'p|ABC-9' }, { read, snap });
  assert.equal(dialogState().folder, null, 'two repositories: the owner picks');
  const posted = [];
  const went = [];
  const start = async (b) => { posted.push(b); return { id: 's1' }; };
  await dialogRun({ start, go: (id) => went.push(id) });
  assert.deepEqual(posted, []);
  assert.match(dialogState().result, /Pick a folder/);
  dialogPick('folder', 'C:/w/shop-api');
  dialogInput('look at the BFF first');
  await dialogRun({ start, go: (id) => went.push(id) });
  assert.deepEqual(posted, [{ project: 'p', cwd: 'C:/w/shop-api', playbook: 'start-work', ticket: 'ABC-9', scope: [], context: 'look at the BFF first' }]);
  assert.deepEqual(went, ['s1']);
  assert.equal(dialogState().open, false, 'it closes once started');
});

test('a refusal keeps the dialog open with its text; In VS Code opens a tab in the folder\'s window', T, async () => {
  await openStart({ key: 'p|ABC-9' }, { read, snap });
  dialogPick('folder', 'C:/w/shop-web');
  dialogInput('keep me');
  await dialogRun({ start: async () => { throw new Error('its folder is not on disk'); }, go: () => {} });
  assert.equal(dialogState().open, true);
  assert.match(dialogState().result, /Not started: its folder is not on disk/);
  assert.equal(dialogState().prompt, 'keep me');
  const posted = [];
  await dialogVscode({ post: async (p, b) => { posted.push([p, b]); return {}; } });
  assert.deepEqual(posted, [['/api/launch', { window: 3, playbook: 'start-work', target: 'ABC-9', prompt: 'keep me' }]]);
  assert.equal(dialogState().open, false);
});

test('a task with work and no tracker line starts from its key, in the folder of its last session', T, async () => {
  await openStart({ key: 'p|ABC-5', cwd: 'C:/w/shop-api/src' }, { read, snap });
  assert.equal(dialogState().folder, 'C:/w/shop-api');
  assert.equal(dialogText(), '/start-work ABC-5');
  assert.match(String(startDialog()), /Worked before/);
});

test('no connected window says how to connect one, and a second click while it starts starts nothing more', T, async () => {
  await openStart({ key: 'p|ABC-9' }, { read: async () => ({ windows: [], playbooks: options.playbooks }), snap });
  assert.match(String(startDialog()), /No VS Code window is connected/);
  await openStart({ key: 'p|ABC-9' }, { read, snap });
  dialogPick('folder', 'C:/w/shop-web');
  let n = 0;
  const start = async () => { n++; await new Promise((r) => setTimeout(r, 5)); return { id: 'x' }; };
  await Promise.all([dialogRun({ start, go: () => {} }), dialogRun({ start, go: () => {} })]);
  assert.equal(n, 1);
});

test('review 1: closed while it starts, a card reopens that start, never a second one; the last card clicked wins', T, async () => {
  await openStart({ key: 'p|ABC-9' }, { read, snap });
  dialogPick('folder', 'C:/w/shop-web');
  let n = 0;
  let release;
  const start = async () => { n++; await new Promise((r) => { release = r; }); throw new Error('refused'); };
  const running = dialogRun({ start, go: () => {} });
  dialogClose();
  await openStart({ key: 'p|ABC-5' }, { read, snap });
  assert.equal(dialogState().id, 'ABC-9', 'the start under way stays on screen');
  assert.equal(dialogState().open, true);
  await dialogRun({ start, go: () => {} });
  assert.equal(n, 1);
  release();
  await running;
  assert.match(dialogState().result, /Not started: refused/, 'its failure shows');
  let slow;
  const first = openStart({ key: 'p|ABC-9' }, { read: () => new Promise((r) => { slow = () => r(options); }), snap });
  await openStart({ key: 'p|ABC-5' }, { read, snap });
  slow();
  await first;
  assert.equal(dialogState().id, 'ABC-5', 'a slower answer for an earlier click is dropped');
  assert.equal(dialogStatus(), '');
});

test('plan 044 D10: a card\'s dialog is Start work for one task, by that name, on the card and in the dialog', T, async () => {
  await openStart({ key: 'p|ABC-9' }, { read, snap });
  assert.match(String(startDialog()), /<span class="sdlg-kind">Start work<\/span>/);
  dialogClose();
  const { startButton } = await import('./launch.js');
  const b = String(startButton({ project: 'p', subject: 'ABC-5', kind: 'ticket', work_state: 'unconcluded' }));
  assert.match(b, /title="Start work on ABC-5: /);
});

test('plan 048 D8: a PR that waits for your review starts pr-review on its PR, by its own title and link', T, async () => {
  const PR = 'https://github.com/acme/shop-web/pull/80';
  const withReview = { ...snap, reviews: [{ project: 'p', synced: null, prs: [{ repo: 'acme/shop-web', number: 80, title: 'Their change', url: PR, subject: 'pr-shop-web-80' }] }] };
  const opts = { ...options, playbooks: [...options.playbooks, { name: 'pr-review', summary: 'reviews a PR' }] };
  await openStart({ key: 'p|pr-shop-web-80' }, { read: async () => opts, snap: withReview });
  assert.equal(dialogState().playbook, 'pr-review');
  assert.equal(dialogState().title, 'Their change');
  assert.equal(dialogText(), `/pr-review ${PR}`);
  dialogClose();
});

test('plan 048 review: a story made from its subtasks starts by its own title and link, not its bare key', T, async () => {
  const made = { ...snap, sources: [{ project: 'p', source: 'jira', tasks: [{ id: 'ABC-12', title: 'Sub', subtask: true, parent: 'ABC-10', parent_title: 'Their story', url: 'https://acme.atlassian.net/browse/ABC-12' }] }] };
  await openStart({ key: 'p|ABC-10' }, { read, snap: made });
  assert.equal(dialogState().title, 'Their story');
  assert.equal(dialogText(), '/start-work ABC-10 - Focus on the subtask ABC-12.', 'by its key, its open subtask in scope');
  dialogClose();
});

const play = {
  ...snap,
  projects: [{ id: 'p', repos: snap.projects[0].repos, launch: { repos: [{ key: 'fe', name: 'shop-web', path: 'C:/r/shop-web' }, { key: 'bff', name: 'shop-api', path: 'C:/r/shop-api' }], default_repo: 'fe', types: { bff: ['BE Task'] } } }],
  sources: [{ project: 'p', source: 'jira', tasks: [
    { id: 'ABC-20', title: 'Squad filter', type: 'Story', status: 'To Do', url: 'https://acme.atlassian.net/browse/ABC-20' },
    { id: 'ABC-21', title: 'The filter <i>UI</i>', type: 'FE Task', subtask: true, parent: 'ABC-20', status: 'To Do' },
    { id: 'ABC-22', title: 'The query', type: 'BE Task', subtask: true, parent: 'ABC-20', status: 'To Do' },
    { id: 'ABC-23', title: 'Old one', type: 'FE Task', subtask: true, parent: 'ABC-20', status: 'Done', category: 'done' }] }],
};
const none = async () => ({ windows: [], playbooks: options.playbooks });

test("plan 063 S7: a subtask's play opens its story with that subtask in scope, in the repository its type maps to", T, async () => {
  await openStart({ key: 'p|ABC-22' }, { read: none, snap: play });
  assert.equal(dialogState().id, 'ABC-20', 'the story is the unit of work');
  assert.deepEqual(dialogState().scope.map((x) => [x.id, x.checked]), [['ABC-21', false], ['ABC-22', true], ['ABC-23', false]]);
  assert.equal(dialogState().folder, 'C:/r/shop-api', 'a BE Task: the BFF, a registered folder, with no VS Code window');
  const page = String(startDialog());
  assert.match(page, /data-dlg-scope="ABC-21"/);
  assert.ok(page.includes('The filter &lt;i&gt;UI&lt;/i&gt;'), 'a subtask title stays text');
  assert.ok(page.includes('data-dlg-folder="C:/r/shop-web"'));
  assert.match(page, /maxlength="3000"/);
  assert.equal(dialogText(), '/start-work ABC-20 - Focus on the subtask ABC-22.');
  dialogPick('scope', 'ABC-21');
  dialogInput('the layout is approved');
  assert.equal(dialogText(), '/start-work ABC-20 - Focus on the subtasks ABC-21, ABC-22. the layout is approved');
  const posted = [];
  await dialogRun({ start: async (b) => { posted.push(b); return { id: 'j9' }; }, go: () => {} });
  assert.deepEqual(posted, [{ project: 'p', cwd: 'C:/r/shop-api', playbook: 'start-work', ticket: 'ABC-20', scope: ['ABC-21', 'ABC-22'], context: 'the layout is approved' }]);
});

test("plan 063 S7: the story's own play has its open subtasks in scope, in its default repository; a PR review plays on its link", T, async () => {
  await openStart({ key: 'p|ABC-20' }, { read: none, snap: play });
  assert.deepEqual(dialogState().scope.filter((x) => x.checked).map((x) => x.id), ['ABC-21', 'ABC-22']);
  dialogPick('folder', 'C:/r/shop-web');
  dialogClose();
  const PR = 'https://github.com/acme/shop-web/pull/80';
  const withReview = { ...play, reviews: [{ project: 'p', synced: null, prs: [{ repo: 'acme/shop-web', number: 80, title: 'Their change', url: PR, subject: 'pr-shop-web-80' }] }] };
  const opts = { ...options, playbooks: [...options.playbooks, { name: 'pr-review', summary: 'reviews a PR' }] };
  await openStart({ key: 'p|pr-shop-web-80' }, { read: async () => opts, snap: withReview });
  dialogPick('folder', 'C:/w/shop-web');
  const posted = [];
  await dialogRun({ start: async (b) => { posted.push(b); return { id: 'j8' }; }, go: () => {} });
  assert.deepEqual(posted, [{ project: 'p', cwd: 'C:/w/shop-web', playbook: 'pr-review', ticket: null, pr: PR, scope: [], context: '' }]);
});

test('S7 review: a PR review names its ticket, a plan or a link-less review keeps the old start, the type beats a lone repository window', T, async () => {
  const PR = 'https://github.com/acme/shop-web/pull/81';
  const withReview = { ...play, reviews: [{ project: 'p', synced: null, prs: [{ repo: 'acme/shop-web', number: 81, title: 'Theirs', url: PR, subject: 'pr-shop-web-81', ticket: 'ABC-20' }, { repo: 'acme/shop-web', number: 82, title: 'No link', url: null, subject: 'pr-shop-web-82' }] }] };
  const opts = { ...options, playbooks: [...options.playbooks, { name: 'pr-review', summary: 'reviews a PR' }] };
  await openStart({ key: 'p|pr-shop-web-81' }, { read: async () => opts, snap: withReview });
  assert.equal(dialogText(), `/pr-review ${PR} - Ticket ABC-20.`);
  dialogPick('folder', 'C:/w/shop-web');
  const posted = [];
  await dialogRun({ start: async (b) => { posted.push(b); return { id: 'j7' }; }, go: () => {} });
  assert.equal(posted[0].ticket, 'ABC-20');
  await openStart({ key: 'p|pr-shop-web-82' }, { read: async () => opts, snap: withReview });
  assert.equal(dialogState().play, false, 'no link: nothing for the server to check');
  dialogClose();
  await openStart({ key: 'p|plan-041' }, { read, snap: { ...play, subjects: [{ project: 'p', subject: 'plan-041', title: 'A plan' }] } });
  assert.equal(dialogState().play, false, 'a plan is no tracker ticket');
  dialogClose();
  await openStart({ key: 'p|ABC-21' }, { read: async () => ({ windows: [{ id: 4, folders: ['C:/r/shop-api'] }], playbooks: options.playbooks }), snap: play });
  assert.equal(dialogState().folder, 'C:/r/shop-web', 'an FE Task: the front end, though only the BFF is open in VS Code');
  dialogClose();
});
