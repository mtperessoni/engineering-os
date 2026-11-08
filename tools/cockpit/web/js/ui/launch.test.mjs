import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchInput, launchPick, launchStart, launchState, launchText, windowName } from './launch.js';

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
  assert.equal(launchText(), '/bug-resolution ABC-1 go');
  await launchStart({ post: async () => { throw new Error('that VS Code window is no longer connected'); } });
  assert.equal(launchText(), '/bug-resolution ABC-1 go');
  assert.match(launchState([{ id: 5, folders: [] }]).result, /Not opened: that VS Code window/);
  const posted = [];
  await launchStart({ post: async (p, b) => { posted.push([p, b]); return {}; } });
  assert.deepEqual(posted, [['/api/launch', { window: 5, playbook: 'bug-resolution', target: 'ABC-1', prompt: 'go' }]]);
  assert.equal(launchText(), '/bug-resolution', 'the playbook stays for the next one');
  assert.match(launchState([{ id: 5, folders: [] }]).result, /press Enter in VS Code/);
});

test('review 1: a second click while it opens opens no second tab', T, async () => {
  launchState([{ id: 5, folders: [] }]);
  launchPick('playbook', 'bug-resolution');
  const posted = [];
  const post = async () => { posted.push(1); await new Promise((r) => setTimeout(r, 5)); return {}; };
  await Promise.all([launchStart({ post }), launchStart({ post })]);
  assert.equal(posted.length, 1);
});
