// Tests for a project's connection test (plan 063 S5). Offline: a fake runner, no network, no real sync.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import { createConnectionTest, reviewCheck, syncRun, trackerCheck } from './connection-test.mjs';
import { createServer } from './serve.mjs';

const T = { timeout: 10000 };

test('trackerCheck: read, failed, skipped, unbound, and no answer', T, () => {
  assert.deepEqual(trackerCheck({ written: [{ project: 'p', tasks: 3 }], failed: [], skipped: [] }, 'p'), { ok: true, text: '3 task(s) read' });
  assert.deepEqual(trackerCheck({ written: [], failed: [{ project: 'p', reason: 'not connected: set J_TOKEN' }], skipped: [] }, 'p'), { ok: false, text: 'not connected: set J_TOKEN' });
  assert.deepEqual(trackerCheck({ written: [], failed: [], skipped: [{ project: 'p', reason: 'x: no adapter' }] }, 'p'), { ok: false, text: 'x: no adapter' });
  assert.deepEqual(trackerCheck({ written: [], failed: [{ project: 'other', reason: 'no' }], skipped: [] }, 'p'), { ok: null, text: 'no tracker is bound' });
  assert.equal(trackerCheck(null, 'p').ok, false);
  assert.deepEqual(trackerCheck({ error: 'no Vault' }, 'p'), { ok: false, text: 'no Vault' }, 'review: a sync that failed whole says why');
  assert.deepEqual(reviewCheck({ error: 'gh: not found' }, 'p'), { ok: false, text: 'gh: not found' });
});

test('reviewCheck: each repository that could not be read, else the PRs read', T, () => {
  assert.deepEqual(reviewCheck({ prs: 4, skipped: [], notes: [] }, 'p'), { ok: true, text: '4 PR(s) read' });
  const r = reviewCheck({ prs: 0, skipped: [{ project: 'p', repo: 'web', reason: 'bitbucket.org: B_TOKEN is not set' }, { project: 'p', reason: 'kept as it was: a repository could not be read' }, { project: 'q', repo: 'x', reason: 'no' }], notes: [] }, 'p');
  assert.equal(r.ok, false);
  assert.equal(r.text, 'web: bitbucket.org: B_TOKEN is not set; kept as it was: a repository could not be read');
  assert.equal(reviewCheck(null, 'p').ok, false);
});

const runner = (answers) => {
  const calls = [];
  const run = (tool, args) => { calls.push({ tool, args }); return answers[tool] instanceof Error ? Promise.reject(answers[tool]) : Promise.resolve(answers[tool]); };
  return { calls, run };
};

test('a test runs both syncs dry for that project only, at once, and one test at a time', T, async () => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const calls = [];
  const c = createConnectionTest({ run: async (tool, args) => { calls.push({ tool, args }); await gate; return tool === 'tracker' ? { written: [{ project: 'p', tasks: 2 }], failed: [], skipped: [] } : { prs: 1, skipped: [], notes: [] }; } });
  const first = c.test('p');
  assert.equal(c.running(), true);
  await assert.rejects(c.test('p'), /already running/);
  release();
  const r = await first;
  assert.deepEqual(calls.map((x) => x.tool).sort(), ['review', 'tracker']);
  for (const x of calls) assert.deepEqual(x.args, ['--project', 'p', '--dry-run', '--json']);
  assert.deepEqual(r.tracker, { ok: true, text: '2 task(s) read' });
  assert.deepEqual(r.review, { ok: true, text: '1 PR(s) read' });
  assert.equal(c.running(), false);
});

test('a sync that fails or answers nothing is a failed check with its redacted reason, never a thrown test', T, async () => {
  const f = runner({ tracker: new Error('timed out'), review: { prs: 0, skipped: [{ project: 'p', repo: 'web', reason: 'Bitbucket answered 401 for Bearer abcdefghijklmnopqrstuvwxyz0123456789' }], notes: [] } });
  const r = await createConnectionTest({ run: f.run }).test('p');
  assert.deepEqual(r.tracker, { ok: false, text: 'the tracker sync failed: timed out' });
  assert.equal(r.review.ok, false);
  assert.doesNotMatch(r.review.text, /abcdefghijklmnopqrstuvwxyz0123456789/);
});

test('syncRun reads the one JSON line a hidden sync prints, and an answer that is not one is an error', T, async () => {
  const seen = [];
  const fakeSpawn = (out, code = 0) => (file, args, opts) => {
    seen.push({ file, args, opts });
    const child = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), kill() {} });
    setImmediate(() => { child.stdout.emit('data', Buffer.from(out)); child.emit('close', code); });
    return child;
  };
  const got = await syncRun('tracker', ['--project', 'p'], { vault: 'V', spawn: fakeSpawn('noise\n{"written":[],"failed":[],"skipped":[]}\n', 1) });
  assert.deepEqual(got, { written: [], failed: [], skipped: [] });
  assert.equal(seen[0].opts.windowsHide, true);
  assert.equal(seen[0].opts.env.EOS_VAULT, 'V');
  assert.match(seen[0].args[0].replaceAll('\\', '/'), /tools\/tracker-sync\/sync\.mjs$/);
  await assert.rejects(syncRun('review', [], { spawn: fakeSpawn('not json') }), /no answer/);
  await assert.rejects(syncRun('nope', [], { spawn: fakeSpawn('{}') }), /unknown/);
});

test('POST /api/v2/projects/test takes the write gate and a registered project, and answers both checks', T, async () => {
  const snap = { generated: 'g', limits: {}, projects: [{ id: 'p', slug: 'p', registered: true }], alerts: [], kpis: {}, skipped: [], runs: [], sessions: [], subjects: [], sources: [] };
  const f = runner({ tracker: { written: [{ project: 'p', tasks: 1 }], failed: [], skipped: [] }, review: { prs: 0, skipped: [], notes: [] } });
  const app = createServer({ vault: path.join(os.tmpdir(), 'no-vault'), port: 0, everyMs: 60000, build: () => snap, connection: createConnectionTest({ run: f.run }) });
  const port = await app.start();
  const ask = (p, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: { Host: `127.0.0.1:${port}`, ...headers } }, (res) => { let b = ''; res.setEncoding('utf8'); res.on('data', (c) => { b += c; }); res.on('end', () => resolve({ status: res.statusCode, body: b })); });
    r.on('error', reject); if (body) r.write(body); r.end();
  });
  try {
    assert.equal((await ask('/api/v2/projects/test', { method: 'POST', body: '{"project":"p"}' })).status, 403);
    const { token } = JSON.parse((await ask('/api/control')).body);
    const good = { Origin: `http://127.0.0.1:${port}`, 'X-Cockpit-Token': token, 'Content-Type': 'application/json' };
    assert.equal((await ask('/api/v2/projects/test', { method: 'POST', headers: good, body: '{"project":"nope"}' })).status, 404);
    assert.equal(f.calls.length, 0, 'an unknown project runs nothing');
    const r = await ask('/api/v2/projects/test', { method: 'POST', headers: good, body: '{"project":"p"}' });
    assert.equal(r.status, 200);
    const body = JSON.parse(r.body);
    assert.deepEqual(body.tracker, { ok: true, text: '1 task(s) read' });
    assert.deepEqual(body.review, { ok: true, text: '0 PR(s) read' });
    assert.equal(body.project, 'p');
  } finally { await app.stop(); }
});
