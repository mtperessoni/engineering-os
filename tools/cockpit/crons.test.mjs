// Crons view data (plan 021 slice 2): the scheduled jobs read from the repositories their tasks point at. Offline:
// the task list is injected, the job folders are scratch folders.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { cronsOf, lastCronRuns } from './sources/crons.mjs';
import { CRON_OUTCOME, CRON_REASON } from './shared/vocab.mjs';
import { createServer } from './serve.mjs';

const T = { timeout: 10000 };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-cockpit-crons-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const put = (rel, v) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof v === 'string' ? v : JSON.stringify(v)); };

const dir = path.join(root, 'repo', '.claude', 'crons');
put('repo/.claude/crons/review.json', { every: '3h', from: '09:00', to: '18:00', days: 'mon-fri', check: { source: 'bitbucket-prs', repo: 'w/r', me: '{me}' }, run: { prompt: 'p' }, publishes: false });
put('repo/.claude/crons/runs/review/2026-11-09T12-00-00-000Z.json', { job: 'review', started: '2026-11-09T12:00:00.000Z', ended: '2026-11-09T12:20:00.000Z', outcome: 'ran', prs: [{ id: 2, title: 'Fix', reason: 'T3', review: true }, { id: 3, title: 'Mine', reason: 'T2', review: false }], items: [{ id: 2, session: 's-1', cost: 0.75, exit: 0, denials: ['Bash(x)'], breach: false }] });
put('repo/.claude/crons/runs/review/2026-11-09T09-00-00-000Z.json', { job: 'review', started: '2026-11-09T09:00:00.000Z', outcome: 'idle', prs: [], items: [] });
put('repo/.claude/crons/runs/review/broken.json', '{not json');
const tasks = [
  { task: '\\Claude Crons\\repo\\review', project: 'repo', job: 'review', next: '2026-11-09T18:00:00.000Z', status: 'Ready', runner: path.join(dir, 'run.mjs'), cwd: path.join(root, 'repo') },
  { task: '\\Claude Crons\\gone\\x', project: 'gone', job: 'x', next: 'N/A', status: 'Ready', runner: path.join(root, 'gone', '.claude', 'crons', 'run.mjs'), cwd: null },
];

test('each task carries its schedule, its latest run in full and a summary of the recent ones, newest first', T, () => {
  const [j, gone] = cronsOf({ tasks });
  assert.deepEqual(j.schedule, { every: '3h', from: '09:00', to: '18:00', days: 'mon-fri' });
  assert.equal(j.check, 'w/r');
  assert.equal(j.publishes, false);
  assert.equal(j.repo, path.join(root, 'repo'));
  assert.equal(j.last.outcome, 'ran');
  assert.deepEqual(j.last.prs.map((p) => p.reason), ['T3', 'T2']);
  assert.deepEqual(j.runs.map((r) => [r.outcome, r.reviewed, r.cost]), [['ran', 1, 0.75], ['idle', 0, 0]]);
  assert.equal(gone.error, 'job file missing');
  assert.deepEqual(gone.runs, []);
});

test('every triage reason and run outcome has its words', T, () => {
  for (const r of ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'over max']) assert.ok(CRON_REASON[r], r);
  for (const o of ['idle', 'ran', 'failed', 'breach', 'busy', 'skipped', 'outside window', 'error']) assert.ok(CRON_OUTCOME[o]?.length === 2, o);
});

test('the Crons page renders jobs, an empty list and an error, and store text never becomes markup', T, async () => {
  const { viewCrons } = await import('./web/js/views/crons.js');
  const EVIL = '<img src=x onerror=alert(1)>';
  const [j] = cronsOf({ tasks });
  j.last.prs[0].title = EVIL;
  j.last.items[0].error = EVIL;
  j.last.items[0].breach = 'unknown';
  const answers = [{ jobs: [j, { ...j, job: 'other', error: 'job file missing', last: null, runs: [] }] }, { jobs: [] }, { error: EVIL }];
  const out = [];
  for (const body of answers) out.push(String(await viewCrons({ read: async () => body })));
  assert.match(out[0], /repo · review/);
  assert.match(out[0], /never reviewed by you/);
  assert.match(out[0], /href="#\/s\/s-1"/);
  assert.match(out[0], /draft only, posts nothing/);
  assert.match(out[0], /draft check failed/);
  assert.doesNotMatch(out[0], /posted in draft mode/, 'an unknown check is not a breach');
  assert.match(out[0], /job file missing/);
  assert.match(out[1], /No scheduled job yet/);
  for (const o of out) assert.ok(!o.includes(EVIL), 'a store text became markup');
  assert.match(out[2], /&lt;img/);
});

test('an item with no error shows the last line of its final message, so a blocked job says why', T, async () => {
  const { viewCrons } = await import('./web/js/views/crons.js');
  const [j] = cronsOf({ tasks });
  j.last.items[0].error = null;
  j.last.items[0].final = 'Reviewed nothing.\n\nBlocked: <BITBUCKET_TOKEN> is not set.\n';
  const out = String(await viewCrons({ read: async () => ({ jobs: [j] }) }));
  assert.match(out, /Blocked: &lt;BITBUCKET_TOKEN&gt; is not set\./);
  assert.doesNotMatch(out, /Reviewed nothing/, 'only the last line');
});

test('GET /api/crons answers from the injected reader, and an error comes back as JSON', T, async () => {
  let calls = 0;
  const ok = createServer({ vault: root, port: 0, everyMs: 60000, crons: () => { calls += 1; return cronsOf({ tasks }); }, model: { sessionsDir: root, projectsDir: root } });
  let fails = 0;
  const bad = createServer({ vault: root, port: 0, everyMs: 60000, crons: () => { fails += 1; throw new Error('schtasks missing'); }, model: { sessionsDir: root, projectsDir: root } });
  const [p1, p2] = [await ok.start(), await bad.start()];
  try {
    const get = (port, p) => new Promise((resolve, reject) => {
      http.get({ host: '127.0.0.1', port, path: p, headers: { Host: `127.0.0.1:${port}` } }, (res) => {
        let body = ''; res.setEncoding('utf8'); res.on('data', (c) => { body += c; }); res.on('end', () => resolve({ status: res.statusCode, body }));
      }).on('error', reject);
    });
    const a = await get(p1, '/api/crons');
    assert.equal(a.status, 200);
    assert.equal(JSON.parse(a.body).jobs[0].job, 'review');
    await get(p1, '/api/crons');
    assert.equal(calls, 1, 'kept for a while: schtasks is slow');
    await get(p1, '/api/crons?fresh=1');
    assert.equal(calls, 2);
    const b = await get(p2, '/api/crons');
    assert.equal(b.status, 500);
    assert.match(JSON.parse(b.body).error, /schtasks missing/);
    assert.equal((await get(p2, '/api/crons')).status, 500);
    assert.equal(fails, 1, 'a failure is kept too, so an open page does not start a reader on every render');
  } finally { ok.stop(); bad.stop(); }
});

// Plan 044 D4: the newest run of each job, from the registered repositories' own folders, never from the Task Scheduler.
test('lastCronRuns: the newest run record of each job of each registered repository, once per folder', T, () => {
  const repo = path.join(root, 'repo');
  const projects = [{ id: 'p1', repos: [{ key: 'fe', paths: [repo] }, { key: 'again', paths: [repo] }] }, { id: 'p2', repos: [{ key: 'x', paths: [path.join(root, 'none')] }] }];
  const got = lastCronRuns(projects);
  assert.equal(got.length, 1, 'one job, read once although two repositories name the same folder; a folder with no crons gives nothing');
  assert.deepEqual([got[0].project, got[0].job, got[0].last.outcome], ['p1', 'review', 'ran'], 'the newest dated record wins; a broken file is skipped');
});
