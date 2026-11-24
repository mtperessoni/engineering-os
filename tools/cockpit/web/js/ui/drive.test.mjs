// Tests for web/js/ui/drive.js (plan 038 slice 1): a session the cockpit drives, on its card. Markup only, offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { driveBody, driveShown, setDriveJobs } from './drive.js';
import { replyBody } from './reply.js';

const T = { timeout: 5000 };
const ID = '409a0d95-6650-476b-8d16-0a54b1d9c749';
const job = (o = {}) => ({ id: ID, cwd: 'C:\\Projects\\eos', title: 'go <b>', state: 'working', steps: [{ at: '2026-11-10T10:00:00Z', kind: 'you', text: 'go <b>' }, { at: '2026-11-10T10:00:05Z', kind: 'tool', text: 'Bash' }], tools: 1, last_tool: 'Bash', cost_usd: 0.123, denials: 0, queued: 0, error: null, ...o });
const ses = (o = {}) => ({ id: ID, live: true, entrypoint: 'sdk-cli', cwd: 'C:\\Projects\\eos', ...o });

test('working: its steps, escaped; send (queued), interrupt and stop; no take over mid-turn', T, () => {
  const m = String(driveBody(job(), ses()));
  assert.match(m, /data-drive-card="409a0d95/);
  assert.match(m, /go &lt;b&gt;/);
  assert.doesNotMatch(m, /<b>/);
  assert.match(m, /Ran Bash/);
  assert.match(m, /data-drive-send="409a0d95/);
  assert.match(m, /data-drive-interrupt=/);
  assert.match(m, /data-drive-stop=/);
  assert.doesNotMatch(m, /data-drive-takeover=/);
  assert.match(m, /US\$0\.12/);
});

test('idle: waiting for a message; take over in VS Code is offered, interrupt is not', T, () => {
  const m = String(driveBody(job({ state: 'idle' }), ses()));
  assert.match(m, /waiting for your message/);
  assert.match(m, /data-drive-takeover=/);
  assert.doesNotMatch(m, /data-drive-interrupt=/);
});

test('in VS Code: taken back while its tab is open (plan 041 slice 5: the cockpit closes it); hand back once it is closed', T, () => {
  const open = String(driveBody(job({ state: 'vscode' }), ses({ live: true, entrypoint: 'claude-vscode' })));
  assert.match(open, /in VS Code/);
  assert.doesNotMatch(open, /data-drive-handback=/, 'never two writers');
  assert.match(open, /data-drive-takeback=/);
  assert.match(open, /closes its tab in VS Code/);
  const closed = String(driveBody(job({ state: 'vscode' }), ses({ live: false })));
  assert.match(closed, /data-drive-handback="409a0d95/);
});

test('stopped, ended or failed: the reason, and hand back to resume it here', T, () => {
  const m = String(driveBody(job({ state: 'failed', error: 'claude exited with 1 <x>' }), ses({ live: false })));
  assert.match(m, /claude exited with 1 &lt;x&gt;/);
  assert.match(m, /data-drive-handback=/);
  assert.doesNotMatch(m, /data-drive-stop=/);
});

test('denied tool calls are said, with where to approve them', T, () => {
  assert.match(String(driveBody(job({ state: 'idle', denials: 2 }), ses())), /2 tool calls were denied/);
});

test('the reply card of a driven session is its drive panel; any other session keeps its card', T, () => {
  setDriveJobs([job({ state: 'idle' })]);
  try {
    assert.match(String(replyBody(ses())), /data-drive-card=/);
    assert.doesNotMatch(String(replyBody(ses({ id: 'aaaaaaaa-0000-4000-8000-000000000009' }))), /data-drive-card=/);
  } finally { setDriveJobs([]); }
});

test('Now shows a driven session until it has been over for 30 minutes', T, () => {
  const now = Date.parse('2026-11-10T12:00:00Z');
  assert.equal(driveShown(job({ state: 'idle' }), now), true);
  assert.equal(driveShown(job({ state: 'ended', ended: '2026-11-10T11:40:00Z' }), now), true);
  assert.equal(driveShown(job({ state: 'stopped', ended: '2026-11-10T11:00:00Z' }), now), false);
  assert.equal(driveShown(job({ state: 'vscode', ended: '2026-11-10T08:00:00Z' }), now), true, 'in VS Code stays: it may come back');
});

// Plan 041 slice 5, review 1 #5 and #2: a session handed to VS Code is taken back from the panel; never mid-turn.
test('a driven session now open in VS Code: take control here; refused while it works or waits on a prompt', T, () => {
  const inVsc = { id: ID, live: true, status: 'idle', entrypoint: 'claude-vscode', cwd: 'C:\\Projects\\eos' };
  const m = String(driveBody(job({ state: 'vscode' }), inVsc));
  assert.match(m, /data-drive-takeback="409a0d95[^"]*"(?! disabled)/);
  assert.match(m, /data-drive-draft=/);
  assert.match(String(driveBody(job({ state: 'vscode' }), { ...inVsc, status: 'busy' })), /data-drive-takeback="[^"]+" disabled/);
  const prompt = String(driveBody(job({ state: 'vscode' }), { ...inVsc, on_prompt: true }));
  assert.match(prompt, /data-drive-takeback="[^"]+" disabled/);
  assert.match(prompt, /waits on a prompt/);
  assert.doesNotMatch(String(driveBody(job({ state: 'vscode' }), { ...inVsc, entrypoint: 'cli' })), /data-drive-takeback/, 'a terminal has no tab to close');
});

test('plan 063 S7: with Orca on the machine, a running or waiting session offers Follow in Orca; the click asks the server for a tab', T, async () => {
  const { setDriveOrca, driveAction } = await import('./drive.js');
  assert.doesNotMatch(String(driveBody(job(), ses())), /data-drive-orca=/, 'no Orca: no button');
  setDriveOrca(true);
  assert.match(String(driveBody(job(), ses())), /data-drive-orca="409a0d95/);
  assert.match(String(driveBody(job({ state: 'idle' }), ses())), /data-drive-orca=/);
  assert.doesNotMatch(String(driveBody(job({ state: 'stopped' }), ses({ live: false }))), /data-drive-orca=/, 'a stopped one has nothing to follow');
  const posted = [];
  const t = { dataset: { driveOrca: ID }, disabled: false, textContent: '' };
  await driveAction(t, { post: async (p, b) => { posted.push([p, b]); return { handle: 'term_1' }; } });
  assert.deepEqual(posted, [['/api/drive/orca', { id: ID }]]);
  assert.equal(t.textContent, 'In Orca');
  setDriveOrca(false);
});
