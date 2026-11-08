// Tests for keeping the tracker lists fresh (plan 032 slice 4). Offline: a fake child process, no network, no real sync.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import { TRACKER_MAX_AGE_MS, createTrackerRefresh, syncCommand, trackerSummary } from './tracker-refresh.mjs';
import { createServer } from './serve.mjs';

const T = { timeout: 10000 };
const NOW = Date.parse('2026-11-08T12:00:00Z');
const isoAgo = (ms) => new Date(NOW - ms).toISOString();
const fake = () => {
  const started = [];
  return { started, spawner: () => { const c = Object.assign(new EventEmitter(), { killed: 0, kill() { this.killed += 1; } }); started.push(c); return c; } };
};
const refresher = (o = {}) => {
  const f = fake();
  const clock = { t: NOW };
  return { ...f, clock, r: createTrackerRefresh({ spawner: f.spawner, now: () => clock.t, ...o }) };
};
const jira = (over = {}) => ({ project: 'p', source: 'jira', state: 'ok', synced: isoAgo(60000), error: null, tasks: [{ id: 'X-1' }], ...over });

test('a list younger than 15 minutes starts nothing; an older one, one reader', T, () => {
  const { r, started } = refresher();
  assert.equal(r.ifOld([jira()]), false);
  assert.equal(started.length, 0);
  assert.equal(r.ifOld([jira({ synced: isoAgo(TRACKER_MAX_AGE_MS + 1) })]), true);
  assert.equal(started.length, 1);
  assert.equal(r.status().running, true);
});

test('only one at a time, and no second try for 15 minutes whatever it answered, so an open page never hammers a tracker', T, () => {
  const { r, started, clock } = refresher();
  const old = [jira({ synced: null, state: 'not_connected' })];
  assert.equal(r.ifOld(old), true);
  assert.equal(r.ifOld(old), false, 'one is running');
  assert.equal(r.refresh(), false, 'the button waits for it too');
  started[0].emit('exit', 1);
  assert.deepEqual(r.status().last, { at: new Date(NOW).toISOString(), code: 1 });
  assert.equal(r.ifOld(old), false, 'just tried');
  clock.t += TRACKER_MAX_AGE_MS;
  assert.equal(r.ifOld(old), true);
});

test('the button reads at once, even a list just read', T, () => {
  const { r, started } = refresher();
  assert.equal(r.refresh(), true);
  started[0].emit('exit', 0);
  assert.equal(r.refresh(), true);
  assert.equal(started.length, 2);
});

test('plans are read live, so they never start a reader, and a project with no source neither', T, () => {
  const { r, started } = refresher();
  assert.equal(r.ifOld([{ project: 'c', source: 'plans', state: 'ok', synced: null, tasks: [] }, { project: 'z', source: null, state: 'none', synced: null, tasks: [] }]), false);
  assert.equal(started.length, 0);
});

test('a reader that hangs is stopped at its timeout; stopping the server stops it', T, async () => {
  const { r, started } = refresher({ timeoutMs: 5 });
  r.refresh();
  await new Promise((res) => setTimeout(res, 40));
  assert.equal(started[0].killed, 1);
  started[0].emit('exit', null);
  const b = refresher();
  b.r.refresh();
  b.r.stop();
  assert.equal(b.started[0].killed, 1);
  b.started[0].emit('exit', null);
});

test('a reader that cannot start is a failure the page can show, and the next try may run', T, () => {
  const { r, started } = refresher();
  r.refresh();
  started[0].emit('error', new Error('spawn failed'));
  assert.equal(r.status().running, false);
  assert.equal(r.status().last.code, -1);
});

test('the reader is the sync tool, hidden, on this server\'s Vault', T, () => {
  const c = syncCommand('C:/some/vault');
  assert.match(c.args[0].replaceAll('\\', '/'), /tools\/tracker-sync\/sync\.mjs$/);
  assert.equal(c.options.windowsHide, true);
  assert.equal(c.options.stdio, 'ignore');
  assert.equal(c.options.env.EOS_VAULT, 'C:/some/vault');
});

test('the answer counts tasks and never carries them', T, () => {
  assert.deepEqual(trackerSummary([jira(), { project: 'c', source: 'plans', tasks: [] }]), [{ project: 'p', source: 'jira', state: 'ok', synced: isoAgo(60000), error: null, tasks: 1 }]);
});

test('GET /api/tracker answers from files and starts the reader; the POST takes the write gate', T, async () => {
  const f = fake();
  const snap = { generated: 'g', limits: {}, projects: [], alerts: [], kpis: {}, tokensByDay: [], skipped: [], runs: [], sessions: [], subjects: [], sources: [jira({ synced: null, state: 'not_connected', error: 'not read yet', tasks: [] })] };
  const app = createServer({ vault: path.join(os.tmpdir(), 'no-vault'), port: 0, everyMs: 60000, build: () => snap, tracker: createTrackerRefresh({ spawner: f.spawner }) });
  const port = await app.start();
  const ask = (p, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: { Host: `127.0.0.1:${port}`, ...headers } }, (res) => { let b = ''; res.setEncoding('utf8'); res.on('data', (c) => { b += c; }); res.on('end', () => resolve({ status: res.statusCode, body: b })); });
    r.on('error', reject); if (body) r.write(body); r.end();
  });
  try {
    const got = JSON.parse((await ask('/api/tracker')).body);
    assert.equal(got.sources[0].project, 'p');
    assert.equal(got.running, true);
    assert.equal(f.started.length, 1);
    f.started[0].emit('exit', 0);
    assert.equal((await ask('/api/tracker/refresh', { method: 'POST', body: '{}' })).status, 403, 'no token, no origin');
    assert.equal(f.started.length, 1);
    const { token } = JSON.parse((await ask('/api/control')).body);
    const good = { Origin: `http://127.0.0.1:${port}`, 'X-Cockpit-Token': token, 'Content-Type': 'application/json' };
    const done = await ask('/api/tracker/refresh', { method: 'POST', headers: good, body: '{}' });
    assert.equal(done.status, 200);
    assert.equal(JSON.parse(done.body).started, true);
    assert.equal(f.started.length, 2);
  } finally {
    f.started.at(-1).emit('exit', 0);
    await app.stop();
  }
});
