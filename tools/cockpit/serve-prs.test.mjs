// The server keeps PRs fresh while a page is open (owner, 2026-11-11). Offline: a fake build, a fake PR refresh, an
// ephemeral loopback port.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createServer } from './serve.mjs';

const T = { timeout: 10000 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const snapOf = (projects) => () => ({ generated: 'g', limits: {}, projects, subjects: [], sessions: [], runs: [], alerts: [], kpis: {}, skipped: [] });

async function serve(projects) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-cockpit-prs-'));
  const calls = { tick: 0, stop: 0 };
  const prs = { tick: () => { calls.tick++; return true; }, stop: () => { calls.stop++; } };
  const app = createServer({ vault: root, port: 0, everyMs: 40, build: snapOf(projects), prs });
  const port = await app.start();
  const open = () => {
    const req = http.get({ host: '127.0.0.1', port, path: '/api/events', headers: { Host: `127.0.0.1:${port}` } }, (res) => res.resume());
    req.on('error', () => {});
    return () => req.destroy();
  };
  return { calls, open, stop: async () => { await app.stop(); fs.rmSync(root, { recursive: true, force: true }); } };
}

test('a rebuild asks for a PR sync only while a page is connected, and the server stops it', T, async () => {
  const s = await serve([{ id: 'a' }]);
  await wait(150);
  assert.equal(s.calls.tick, 0, 'no page, no sync');
  const close = s.open();
  await wait(200);
  assert.ok(s.calls.tick > 0, 'a page is open');
  close();
  await s.stop();
  assert.equal(s.calls.stop, 1);
});

test('with no project registered there is nothing to sync', T, async () => {
  const s = await serve([]);
  const close = s.open();
  await wait(200);
  assert.equal(s.calls.tick, 0);
  close();
  await s.stop();
});
