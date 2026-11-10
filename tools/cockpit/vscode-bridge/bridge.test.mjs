import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler, OPEN, FOCUS, PASTE } from './bridge.mjs';

const T = { timeout: 5000 };
const ID = '11111111-2222-3333-4444-555555555555';

/** A fake of the part of the vscode API the bridge uses. opensTab: the open command adds a chat tab. reveals: the open
 *  command makes a chat tab active, after that many checks; false: never. inView: another group shows a chat tab. */
function fakeVscode({ folders = ['c:/Projects/a'], opensTab = false, tabs = 0, reveals = 0, inView = false } = {}) {
  const log = [];
  const chat = () => ({ input: { viewType: 'mainThreadWebview-claudeVSCodePanel' } });
  const group = { tabs: [{ input: { viewType: 'other' } }, ...Array.from({ length: tabs }, chat)] };
  let opened = false, checks = 0;
  Object.defineProperty(group, 'activeTab', { get: () => {
    if (opened && reveals !== false && checks++ >= reveals) return group.tabs.at(-1);
    return group.tabs[0];
  } });
  const other = { tabs: [chat()], activeTab: chat() };
  const vscode = {
    workspace: { workspaceFolders: folders.map((f) => ({ uri: { fsPath: f } })) },
    window: { tabGroups: { all: inView ? [group, other] : [group], activeTabGroup: group } },
    env: { clipboard: { writeText: async (t) => { log.push(['clipboard', t]); } } },
    commands: {
      executeCommand: async (...a) => { log.push(a); if (a[0] === OPEN) { opened = true; if (opensTab) group.tabs.push(chat()); } },
    },
  };
  return { vscode, log };
}
const noWait = async () => {};

test('health names the window folders', T, async () => {
  const { vscode } = fakeVscode({ folders: ['c:/Projects/a', 'c:/Projects/b'] });
  const r = await createHandler({ vscode, pid: 7 })('GET', '/health');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true, pid: 7, folders: ['c:/Projects/a', 'c:/Projects/b'] });
});

test('new opens a chat tab with the prompt in its box', T, async () => {
  const { vscode, log } = fakeVscode();
  const r = await createHandler({ vscode, pid: 7 })('POST', '/new', { prompt: '/bug-resolution ABC-1 "now"' });
  assert.equal(r.status, 200);
  assert.deepEqual(log, [[OPEN, undefined, '/bug-resolution ABC-1 "now"']]);
});

test('new refuses an empty or oversized prompt', T, async () => {
  const { vscode, log } = fakeVscode();
  const h = createHandler({ vscode, pid: 7 });
  assert.equal((await h('POST', '/new', { prompt: '  ' })).status, 400);
  assert.equal((await h('POST', '/new', { prompt: 'x'.repeat(4001) })).status, 400);
  assert.equal(log.length, 0);
});

test('compose reveals the session, focuses its box, then pastes the text left on the clipboard', T, async () => {
  const { vscode, log } = fakeVscode({ tabs: 1 });
  const waits = [];
  const h = createHandler({ vscode, pid: 7, sleep: async (ms) => { waits.push(ms); } });
  const r = await h('POST', '/compose', { session: ID, text: ' Siga em frente ' });
  assert.equal(r.status, 200);
  assert.deepEqual(log, [[OPEN, ID], ['clipboard', 'Siga em frente'], [FOCUS], [PASTE]]);
  assert.deepEqual(r.body, { pasted: true, opened: false });
  assert.equal(waits.length, 2, 'a settle before the focus and one before the paste');
});

test('compose gives a tab it had to open the time to load', T, async () => {
  const fast = [], slow = [];
  await createHandler({ vscode: fakeVscode({ tabs: 1 }).vscode, pid: 7, sleep: async (ms) => { fast.push(ms); } })('POST', '/compose', { session: ID, text: 'x' });
  const { vscode } = fakeVscode({ opensTab: true });
  const r = await createHandler({ vscode, pid: 7, sleep: async (ms) => { slow.push(ms); } })('POST', '/compose', { session: ID, text: 'x' });
  assert.equal(r.body.opened, true);
  assert.ok(slow[0] > fast[0], `${slow[0]} > ${fast[0]}`);
});

test('compose refuses a bad session id and an empty or oversized text', T, async () => {
  const { vscode, log } = fakeVscode();
  const h = createHandler({ vscode, pid: 7, sleep: noWait });
  assert.equal((await h('POST', '/compose', { session: '../x', text: 'y' })).status, 400);
  assert.equal((await h('POST', '/compose', { session: ID, text: ' ' })).status, 400);
  assert.equal((await h('POST', '/compose', { session: ID, text: 'x'.repeat(4001) })).status, 400);
  assert.equal(log.length, 0);
});

test('an unknown route is a 404', T, async () => {
  assert.equal((await createHandler({ vscode: fakeVscode().vscode, pid: 7 })('GET', '/nope')).status, 404);
});

test('review 1: nothing is pasted unless the chat tab is the active one: a paste could land in a source file', T, async () => {
  const { vscode, log } = fakeVscode({ tabs: 1, reveals: false });
  const r = await createHandler({ vscode, pid: 7, sleep: noWait })('POST', '/compose', { session: ID, text: 'x' });
  assert.equal(r.status, 200);
  assert.equal(r.body.pasted, false);
  assert.match(r.body.reason, /did not come forward/);
  assert.deepEqual(log, [[OPEN, ID], ['clipboard', 'x']], 'on the clipboard, no focus, no paste');
});

test('review 1: it waits for a tab that comes forward late, and counts a tab created late as created', T, async () => {
  const waits = [];
  const { vscode, log } = fakeVscode({ opensTab: true, reveals: 3 });
  const r = await createHandler({ vscode, pid: 7, sleep: async (ms) => { waits.push(ms); } })('POST', '/compose', { session: ID, text: 'x' });
  assert.deepEqual(r.body, { pasted: true, opened: true });
  assert.equal(log.at(-1)[0], PASTE);
  assert.ok(waits.includes(2500), 'a new tab gets the time to load');
});

test('review 1: with another chat tab in view the focus command would reach both, so the text stays on the clipboard', T, async () => {
  const { vscode, log } = fakeVscode({ tabs: 1, inView: true });
  const r = await createHandler({ vscode, pid: 7, sleep: noWait })('POST', '/compose', { session: ID, text: 'x' });
  assert.equal(r.body.pasted, false);
  assert.match(r.body.reason, /another chat/);
  assert.deepEqual(log, [[OPEN, ID], ['clipboard', 'x']]);
});

test('review 1: two requests take turns, so one never pastes into the tab of the other', T, async () => {
  const { vscode, log } = fakeVscode({ tabs: 1 });
  const h = createHandler({ vscode, pid: 7, sleep: () => new Promise((r) => setTimeout(r, 1)) });
  const other = '99999999-2222-3333-4444-555555555555';
  await Promise.all([h('POST', '/compose', { session: ID, text: 'a' }), h('POST', '/compose', { session: other, text: 'b' })]);
  assert.deepEqual(log.map((x) => x[0]), [OPEN, 'clipboard', FOCUS, PASTE, OPEN, 'clipboard', FOCUS, PASTE]);
  assert.deepEqual(log[4], [OPEN, other]);
});

// Plan 041 slice 5: the cockpit takes a session, so the bridge closes its chat tab (the extension then ends its process).
const closer = (fake) => { const closed = []; fake.vscode.window.tabGroups.close = async (t) => { closed.push(t); fake.log.push(['close']); return true; }; return closed; };

test('release brings the session\'s chat tab forward and closes that tab, nothing else', T, async () => {
  const fake = fakeVscode({ tabs: 1 });
  const closed = closer(fake);
  const r = await createHandler({ vscode: fake.vscode, pid: 7, sleep: noWait })('POST', '/release', { session: ID });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { closed: true });
  assert.deepEqual(fake.log, [[OPEN, ID], ['close']]);
  assert.match(closed[0].input.viewType, /claudeVSCodePanel/, 'the chat tab');
});

test('release: its tab not in the window (the open command made one) closes nothing; a tab that never comes forward is left alone', T, async () => {
  // Review 1 #1: the window's one chat tab is then another session's, and may still be the active one.
  const opens = fakeVscode({ tabs: 1, opensTab: true, reveals: false });
  const shut = closer(opens);
  const a = await createHandler({ vscode: opens.vscode, pid: 7, sleep: noWait })('POST', '/release', { session: ID });
  assert.equal(a.status, 409);
  assert.match(a.body.error, /not open in that window/);
  assert.deepEqual(shut, [], 'the other session\'s tab is never closed');
  const never = fakeVscode({ tabs: 1, reveals: false });
  const closed = closer(never);
  const b = await createHandler({ vscode: never.vscode, pid: 7, sleep: noWait })('POST', '/release', { session: ID });
  assert.equal(b.status, 409);
  assert.match(b.body.error, /did not come forward/);
  assert.deepEqual(closed, [], 'another editor is never closed');
  assert.equal((await createHandler({ vscode: never.vscode, pid: 7 })('POST', '/release', { session: 'x' })).status, 400);
});

test('recheck: a tab the open command makes late (another session\'s tab active) is waited for: nothing is closed', T, async () => {
  const fake = fakeVscode({ tabs: 1 });
  const closed = closer(fake);
  // The window's one chat tab is B's, active right after the open command; A's tab comes only after a moment.
  let pending = false;
  const run = fake.vscode.commands.executeCommand;
  fake.vscode.commands.executeCommand = async (...a) => { await run(...a); if (a[0] === OPEN) pending = true; };
  const sleep = async () => { if (pending) { pending = false; fake.vscode.window.tabGroups.activeTabGroup.tabs.push({ input: { viewType: 'mainThreadWebview-claudeVSCodePanel' } }); } };
  const r = await createHandler({ vscode: fake.vscode, pid: 7, sleep })('POST', '/release', { session: ID });
  assert.equal(r.status, 409);
  assert.deepEqual(closed, [], 'B\'s tab is never closed');
});

test('review 1: with another chat tab in the window, the active one may be another session: nothing is closed', T, async () => {
  const fake = fakeVscode({ tabs: 2 });
  const closed = closer(fake);
  const r = await createHandler({ vscode: fake.vscode, pid: 7, sleep: noWait })('POST', '/release', { session: ID });
  assert.equal(r.status, 409);
  assert.match(r.body.error, /2 Claude tabs are open/);
  assert.deepEqual(closed, []);
  assert.deepEqual(fake.log, [], 'not even brought forward');
});
