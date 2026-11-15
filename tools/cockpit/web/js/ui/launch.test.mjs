import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchInput, launchPick, launchRun, launchStart, launchState, launchText, runFolder, startPick, startRun, windowName } from './launch.js';

const T = { timeout: 5000 };

test('a window is named by its first folder and how many more it holds', T, () => {
  assert.equal(windowName({ folders: ['c:\\Projects\\engineering-os'] }), 'engineering-os');
  assert.equal(windowName({ folders: ['c:/a/shop', 'c:/a/svc', 'c:/a/x'] }), 'shop +2');
  assert.equal(windowName({ folders: [] }), 'no folder');
});

test('the only window is picked; a window that left is unpicked', T, () => {
  assert.equal(launchState([{ id: 1, folders: [] }]).window, 1);
  assert.equal(launchState([{ id: 1, folders: [] }, { id: 2, folders: [] }]).window, 1, 'still there, still picked');
  assert.equal(launchState([{ id: 2, folders: [] }, { id: 3, folders: [] }]).window, null);
});

test('start posts the form and clears the text; a refusal keeps it and says why', T, async () => {
  launchState([{ id: 5, folders: [] }]);
  launchPick('playbook', 'bug-resolution');
  launchInput({ dataset: { launchField: 'target' }, value: 'ABC-1' });
  launchInput({ dataset: { launchField: 'prompt' }, value: 'go' });
  assert.equal(launchText(), '/bug-resolution ABC-1 - go');
  await launchStart({ post: async () => { throw new Error('that VS Code window is no longer connected'); } });
  assert.equal(launchText(), '/bug-resolution ABC-1 - go');
  assert.match(launchState([{ id: 5, folders: [] }]).result, /Not opened: that VS Code window/);
  const posted = [];
  await launchStart({ post: async (p, b) => { posted.push([p, b]); return {}; } });
  assert.deepEqual(posted, [['/api/launch', { window: 5, playbook: 'bug-resolution', target: 'ABC-1', prompt: 'go' }]]);
  assert.equal(launchText(), '/bug-resolution', 'the playbook stays for the next one');
  assert.match(launchState([{ id: 5, folders: [] }]).result, /press Enter in VS Code/);
});

test('plan 038: Run here starts the session in the folder picked (the only one by default) and clears the text', T, async () => {
  const ws = [{ id: 8, folders: ['C:\\a\\shop', 'C:\\a\\svc'] }];
  assert.equal(launchState(ws).window, 8);
  assert.equal(runFolder(ws), null, 'two folders: none picked yet');
  launchPick('playbook', '');
  launchInput({ dataset: { launchField: 'target' }, value: '' });
  launchInput({ dataset: { launchField: 'prompt' }, value: 'fix it' });
  const posted = [];
  const start = async (b) => { posted.push(b); return { id: 'x', state: 'working' }; };
  await launchRun({ start });
  assert.deepEqual(posted, [], 'no folder: nothing starts');
  assert.match(launchState(ws).result, /Pick a folder/);
  launchPick('folder', 'C:\\a\\svc');
  assert.equal(runFolder(ws), 'C:\\a\\svc');
  await launchRun({ start });
  assert.deepEqual(posted, [{ cwd: 'C:\\a\\svc', playbook: '', target: '', prompt: 'fix it' }]);
  assert.equal(launchText(), '');
  assert.match(launchState(ws).result, /Running here/);
  assert.equal(runFolder([{ id: 9, folders: ['C:\\only'] }]), 'C:\\only', 'one folder: it');
  await launchRun({ start: async () => { throw new Error('its folder is not on disk'); } });
  assert.match(launchState(ws).result, /Not started: its folder is not on disk/);
});

test('plan 038: Work\'s Start runs the router playbook here, in the folder of the card\'s last session', T, async () => {
  const ws = [{ id: 4, folders: ['C:\\p\\one', 'C:\\p\\two'] }];
  startPick('ABC-7', 'C:\\p\\two\\src');
  launchState(ws);
  assert.equal(runFolder(ws), 'C:\\p\\two');
  const posted = [];
  const went = [];
  await startRun({ start: async (b) => { posted.push(b); return { id: 'x' }; }, go: (id) => went.push(id) });
  assert.deepEqual(went, ['x'], 'the session just run opens in Live');
  assert.deepEqual(posted, [{ cwd: 'C:\\p\\two', playbook: 'start-work', prompt: 'ABC-7' }]);
  assert.match(launchState(ws).startResult, /Running here/);
  await startRun({ start: async () => ({}) });
  assert.match(launchState(ws).startResult, /Write a ticket/, 'the box was cleared');
});

test('review 1: a second click while it opens opens no second tab', T, async () => {
  launchState([{ id: 5, folders: [] }]);
  launchPick('playbook', 'bug-resolution');
  const posted = [];
  const post = async () => { posted.push(1); await new Promise((r) => setTimeout(r, 5)); return {}; };
  await Promise.all([launchStart({ post }), launchStart({ post })]);
  assert.equal(posted.length, 1);
});
