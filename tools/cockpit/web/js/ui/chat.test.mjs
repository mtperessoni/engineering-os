// Plan 041: the ticket's Chat tab, the Live tab's layout over the task's own sessions. Markup only, offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../state.js';
import { setDriveJobs } from './drive.js';
import { chatArgs, chatTab } from './chat.js';

const T = { timeout: 5000 };
const s = (v) => String(v);
const at = (minAgo) => new Date(Date.now() - minAgo * 60000).toISOString();
const ses = (id, more = {}) => ({ id, name: id, title: `Title ${id}`, project: 'a', subject: 'T-1', cwd: 'C:/x', live: false, status: 'ended', status_since: at(60), last: at(60), started: at(120), waits: false, runs: [], ...more });
const row = { project: 'a', subject: 'T-1' };

function setup(jobs = []) { Object.assign(S, { snap: { limits: { dormantHours: 12 }, sessions: [], runs: [], subjects: [], projects: [] }, show: new Set(), page: {} }); setDriveJobs(jobs); }

test('chatArgs: the subject may hold slashes; the session follows a tilde', T, () => {
  assert.deepEqual(chatArgs(['T-1']), { subject: 'T-1', session: '' });
  assert.deepEqual(chatArgs(['feat', 'x', '~abc']), { subject: 'feat/x', session: 'abc' });
});

test('the Chat tab lists only the task\'s sessions, opens its key one, the key one in bold', T, () => {
  setup();
  const list = [ses('old', { last: at(300) }), ses('waits', { live: true, status: 'idle', waits: true, last: at(100), open: { session: 'vscode://x' }, entrypoint: 'claude-vscode' }), ses('new', { last: at(5) })];
  const out = s(chatTab(row, list, list));
  assert.deepEqual([...out.matchAll(/data-chat-ses="([^"]+)"/g)].map((m) => m[1]), ['new', 'waits', 'old'], 'newest first');
  assert.match(out, /data-lv-stream="waits"/, 'the key one by default');
  assert.match(out, /<b class="ses-name">Title waits<\/b>/);
  assert.match(out, /href="#\/ch\/a\/T-1\/~old"/, 'another one is a click away');
  assert.match(s(chatTab(row, list, list, 'old')), /data-lv-stream="old"/, 'the one the address names');
  assert.match(s(chatTab(row, [], [])), /No session worked on this ticket yet/);
});

test('the composer follows the one-writer rule: open in VS Code fills its box there; closed resumes it here; driven is the drive panel', T, () => {
  setup();
  const vsc = ses('v', { live: true, status: 'idle', waits: true, open: { session: 'vscode://x' }, entrypoint: 'claude-vscode', ask: { kind: 'question', questions: ['Go?'], options: [], summary: 'Go?' } });
  const inVsc = s(chatTab(row, [vsc], [vsc]));
  assert.match(inVsc, /data-reply-card="v"/, 'its reply card fills the box of its VS Code tab');
  assert.match(inVsc, /data-open-session="v"/);
  assert.doesNotMatch(inVsc, /data-drive-handback/, 'never two writers');
  const busy = s(chatTab(row, [ses('b', { live: true, status: 'busy', entrypoint: 'claude-vscode' })], []));
  assert.match(busy, /read only/i);
  assert.doesNotMatch(busy, /data-reply-card|data-drive-handback/);
  const closed = s(chatTab(row, [ses('c')], []));
  assert.match(closed, /data-drive-handback="c"/, 'a closed one is resumed from here');
  assert.match(closed, /data-drive-draft="c"/);
  setup([{ id: 'd', cwd: 'C:/x', state: 'idle', steps: [], tools: 0, queued: 0, denials: 0, error: null, started: at(10) }]);
  const driven = s(chatTab(row, [ses('d', { live: true, status: 'idle', entrypoint: 'sdk-cli' })], []));
  assert.match(driven, /data-drive-send="d"/, 'the drive panel\'s composer');
  assert.match(driven, /data-drive-view="dock"/);
});
