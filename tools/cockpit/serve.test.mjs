// Smoke tests for tools/cockpit/serve.mjs (plan 010). Offline: a temporary Vault, an ephemeral loopback port.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createServer } from './serve.mjs';

const T = { timeout: 15000 };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-cockpit-serve-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
const write = (files) => { for (const [rel, text] of Object.entries(files)) { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); } };
write({
  'vault/projects/a/project.yaml': 'id: a\n',
  'vault/projects/a/tickets/ABC-1/logs/2026-11-07-aaaaaaaa.yaml': 'v: 2\nsession: "aaaaaaaa-1"\nproject: a\nsubject: ABC-1\nstarted: "2026-11-07T12:00:00.000Z"\nended: "2026-11-07T12:30:00.000Z"\ntokens: 10\ntokens_agents: 5\nchecks:\n  - {kind: test, cmd: "node --test SECRET-CMD", ts: "2026-11-07T12:10:00.000Z", exit: 1}\nflags: []\n',
  'vault/projects/a/tickets/ABC-1/runs/bug-resolution-r1/state.yaml': 'playbook: "bug-resolution"\nsubject: "ABC-1"\nproject: "a"\nstatus: done\nnext: END\nstarted: "2026-11-07T12:00:00Z"\nupdated: "2026-11-07T12:30:00Z"\n',
  'vault/projects/a/tickets/ABC-1/runs/bug-resolution-r1/plan.md': '# Go-ahead sheet\n<script>alert(1)</script>\n',
  'vault/projects/a/tickets/ABC-1/runs/bug-resolution-r1/shot.png': 'binary',
  'sessions/.keep': '',
  'projects/.keep': '',
});

const app = createServer({ vault: path.join(root, 'vault'), port: 0, everyMs: 60000, model: { sessionsDir: path.join(root, 'sessions'), projectsDir: path.join(root, 'projects') } });
const port = await app.start();
after(() => app.stop());

function get(p, { host = `127.0.0.1:${port}`, method = 'GET', firstChunk = false } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: p, method, headers: { Host: host } }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { body += c; if (firstChunk) { res.destroy(); resolve({ status: res.statusCode, headers: res.headers, body }); } });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('GET /api/playbooks names each playbook with a run and answers without a transcript', T, async () => {
  const r = await get('/api/playbooks');
  assert.equal(r.status, 200);
  const data = JSON.parse(r.body);
  const bug = data.playbooks.find((p) => p.name === 'bug-resolution');
  assert.equal(bug.runs_count, 1);
  assert.equal(bug.new, 0);
  assert.equal(data.coverage.runs, 1);
  assert.equal(bug.runs[0].disk_bytes > 0, true, 'its files, sized on disk');
  assert.doesNotMatch(r.body, /"dir"/, 'never the folder on disk');
});

test('GET /api/hours answers twenty-four hours for today and yesterday, read or not', T, async () => {
  const r = await get('/api/hours');
  assert.equal(r.status, 200);
  const data = JSON.parse(r.body);
  assert.equal(data.today.hours.length, 24);
  assert.equal(data.yesterday.hours.length, 24);
});

test('session audit and task tokens: from the transcript on request; a session without one says so', T, async () => {
  assert.equal((await get('/api/audit?id=aaaaaaaa-1')).status, 404, 'no transcript yet');
  assert.match((await get('/api/audit?id=aaaaaaaa-1')).body, /transcript/);
  const msg = (id, min, cw) => JSON.stringify({ type: 'assistant', timestamp: new Date(Date.parse('2026-11-07T12:00:00Z') + min * 60000).toISOString(), message: { id, usage: { input_tokens: 1, output_tokens: 10, cache_read_input_tokens: 0, cache_creation_input_tokens: cw }, content: [] } });
  write({ 'projects/C--work-fe/aaaaaaaa-1.jsonl': [msg('m1', 1, 100), msg('m2', 2, 50)].join('\n') });
  await new Promise((r) => setTimeout(r, 2100)); // the index looks again for a missing id after 2 s
  const a = await get('/api/audit?id=aaaaaaaa-1');
  assert.equal(a.status, 200);
  assert.equal(JSON.parse(a.body).totals.new, 2 * 11 + 150);
  assert.equal((await get('/api/audit?id=nope')).status, 404);
  const t = await get('/api/task-tokens?project=a&subject=ABC-1');
  assert.equal(t.status, 200);
  const tt = JSON.parse(t.body);
  assert.deepEqual(tt.sessions.map((s) => s.id), ['aaaaaaaa-1']);
  assert.ok(Array.isArray(tt.phases));
  assert.ok(!t.body.includes('SECRET-CMD'));
  assert.equal((await get('/api/task-tokens?project=a&subject=NOPE')).status, 404);
  // Summed over the task's transcripts: causes add up to the new tokens read.
  assert.deepEqual(tt.read, { sessions: 1, with_transcript: 1 });
  assert.equal(tt.causes.reduce((n, c) => n + c.tokens, 0), 2 * 11 + 150);
  assert.ok(Array.isArray(tt.eos));
  // Everything the ticket cost, from the snapshot (CKP-ANA-13).
  const c = await get('/api/task-cost?project=a&subject=ABC-1');
  assert.equal(c.status, 200);
  assert.equal(JSON.parse(c.body).totals.sessions, 1);
  assert.equal(JSON.parse(c.body).rework.red_checks, 1);
  assert.ok(!c.body.includes('SECRET-CMD'));
  assert.equal((await get('/api/task-cost?project=a&subject=NOPE')).status, 404);
});

test('review 1: an unreadable transcript is a 404 and a request that throws is a 500; the server keeps answering', T, async () => {
  const pd = path.join(root, 'bad-projects');
  fs.mkdirSync(path.join(pd, 'C--x', 'sid-dir.jsonl'), { recursive: true }); // a folder where a transcript should be
  const snapOf = { generated: 'g', limits: {}, projects: [], alerts: [], kpis: {}, tokensByDay: [], skipped: [], runs: [],
    sessions: [{ id: 'sid-dir', checks: [], tool_errors: {}, skills: [], context_window: 1 }],
    subjects: [{ project: 'a', subject: 'BROKEN', sessions: [], runs: [], aliases: 5 }] }; // a store value of the wrong shape
  const bad = createServer({ vault: path.join(root, 'vault'), port: 0, everyMs: 60000, model: { projectsDir: pd }, build: () => snapOf });
  const p = await bad.start();
  const ask = (pth) => new Promise((resolve) => http.get({ host: '127.0.0.1', port: p, path: pth, headers: { Host: `127.0.0.1:${p}` } }, (res) => { let b = ''; res.on('data', (c) => { b += c; }); res.on('end', () => resolve({ status: res.statusCode, body: b })); }));
  try {
    assert.equal((await ask('/api/audit?id=sid-dir')).status, 404);
    const broken = await ask('/api/task-tokens?project=a&subject=BROKEN');
    assert.equal(broken.status, 500);
    assert.match(broken.body, /error/);
    assert.equal((await ask('/api/health')).status, 200, 'still answering');
  } finally { await bad.stop(); }
});

test('engineering-os usage: over a bounded range, with its coverage', T, async () => {
  const r = await get('/api/eos?days=30');
  assert.equal(r.status, 200);
  const e = JSON.parse(r.body);
  assert.equal(e.days, 30);
  assert.ok(e.coverage && Array.isArray(e.assets) && Array.isArray(e.unused));
  assert.equal(JSON.parse((await get('/api/eos?days=500')).body).days, 90);
});

test('serves the page with a self-only content policy', T, async () => {
  const r = await get('/');
  assert.equal(r.status, 200);
  assert.match(r.body, /<html/);
  assert.match(r.headers['content-security-policy'], /default-src 'self'/);
});

test('snapshot is the light view: no check commands', T, async () => {
  const r = await get('/api/snapshot');
  const s = JSON.parse(r.body);
  assert.equal(s.sessions.length, 1);
  assert.equal(s.sessions[0].checks_red, 1);
  assert.ok(!('usage_by_day' in s.sessions[0]), 'the day and model split stays on the server: /api/analytics serves it');
  assert.ok(!r.body.includes('SECRET-CMD'));
  assert.match(s.version, /^[0-9a-f]{12}$/);
  const d = JSON.parse((await get('/api/session?id=aaaaaaaa-1')).body);
  assert.equal(d.checks.length, 1, 'details come per session');
});

test('inbox (plan 023): what waits for the owner, as plain JSON for a client; read-only like the rest', T, async () => {
  const r = await get('/api/inbox');
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /application\/json/);
  const j = JSON.parse(r.body);
  assert.deepEqual(Object.keys(j.counts).sort(), ['answer', 'review', 'working']);
  assert.ok(Array.isArray(j.answer) && Array.isArray(j.review) && Array.isArray(j.working));
  assert.match(j.version, /^[0-9a-f]{12}$/, 'the snapshot it was read from');
  assert.ok('error' in j && j.error === null, 'a stale snapshot would say so, as /api/snapshot does');
  assert.equal((await get('/api/inbox', { method: 'POST' })).status, 405);
});

test('analytics: computed on request for a bounded number of days, without check commands', T, async () => {
  const r = await get('/api/analytics?days=30');
  assert.equal(r.status, 200);
  const a = JSON.parse(r.body);
  assert.equal(a.days, 30);
  assert.ok(Array.isArray(a.sessions) && Array.isArray(a.tasks));
  assert.ok(!r.body.includes('SECRET-CMD'));
  assert.equal(JSON.parse((await get('/api/analytics?days=9999')).body).days, 90, 'capped');
  assert.equal(JSON.parse((await get('/api/analytics?days=abc')).body).days, 7, 'default');
});

test('analytics of one project (CKP-ANA-12): only a known project, and the whole range stays apart in the cache', T, async () => {
  const one = JSON.parse((await get('/api/analytics?days=30&project=a')).body);
  assert.equal(one.project, 'a');
  assert.ok(one.sessions.every((s) => s.project === 'a'));
  assert.equal(JSON.parse((await get('/api/analytics?days=30')).body).project, null, 'not served the scoped body');
  const unknown = await get('/api/analytics?days=30&project=zzz');
  assert.equal(unknown.status, 404);
  assert.equal((await get(`/api/analytics?project=${encodeURIComponent('../a')}`)).status, 404);
});

test('loopback only, read-only', T, async () => {
  assert.equal((await get('/api/snapshot', { host: 'evil.example:80' })).status, 403);
  assert.equal((await get('/api/snapshot', { method: 'POST' })).status, 405);
});

test('a run file is served as plain text only when listed and textual', T, async () => {
  const id = encodeURIComponent('a/ABC-1/bug-resolution-r1');
  const ok = await get(`/api/file?run=${id}&path=plan.md`);
  assert.equal(ok.status, 200);
  assert.match(ok.headers['content-type'], /^text\/plain/);
  assert.equal((await get(`/api/file?run=${id}&path=shot.png`)).status, 404);
  assert.equal((await get(`/api/file?run=${id}&path=../../../../projects/a/project.yaml`)).status, 404);
});

test('a symlink in a run folder is never listed nor served', T, async (t) => {
  const target = path.join(root, 'secret.txt');
  fs.writeFileSync(target, 'SECRET-OUTSIDE');
  try { fs.symlinkSync(target, path.join(root, 'vault/projects/a/tickets/ABC-1/runs/bug-resolution-r1/notes.md')); } catch { t.skip('symlinks need privileges here'); return; }
  app.rebuild();
  const id = encodeURIComponent('a/ABC-1/bug-resolution-r1');
  const r = await get(`/api/file?run=${id}&path=notes.md`);
  assert.equal(r.status, 404);
  assert.ok(!r.body.includes('SECRET-OUTSIDE'));
});

test('a failing snapshot says so: 503 with the reason before the first one, the reason in health and the snapshot after', T, async () => {
  let fail = true;
  const good = { generated: 'g', limits: {}, projects: [], subjects: [], sessions: [], runs: [], alerts: [], kpis: {}, tokensByDay: [], skipped: [] };
  const bad = createServer({ vault: path.join(root, 'vault'), port: 0, everyMs: 60000, build: () => { if (fail) throw new Error('BOOM-REASON'); return good; } });
  const p = await bad.start();
  const ask = (pth) => new Promise((resolve) => http.get({ host: '127.0.0.1', port: p, path: pth, headers: { Host: `127.0.0.1:${p}` } }, (res) => { let b = ''; res.on('data', (c) => { b += c; }); res.on('end', () => resolve({ status: res.statusCode, body: b })); }));
  try {
    const first = await ask('/api/snapshot');
    assert.equal(first.status, 503);
    assert.match(first.body, /BOOM-REASON/);
    fail = false; bad.rebuild();
    assert.equal(JSON.parse((await ask('/api/snapshot')).body).error, null);
    fail = true; bad.rebuild();
    const stale = JSON.parse((await ask('/api/snapshot')).body);
    assert.match(stale.error, /BOOM-REASON/, 'the last good snapshot, marked stale with the reason');
    assert.match((await ask('/api/health')).body, /BOOM-REASON/);
  } finally { await bad.stop(); }
});

test('a directory junction in a run folder (no privileges needed on Windows) is never walked nor served', T, async () => {
  const outside = path.join(root, 'outside');
  fs.mkdirSync(outside, { recursive: true });
  fs.writeFileSync(path.join(outside, 'leak.md'), 'SECRET-JUNCTION');
  fs.symlinkSync(outside, path.join(root, 'vault/projects/a/tickets/ABC-1/runs/bug-resolution-r1/linked'), 'junction');
  app.rebuild();
  const run = JSON.parse((await get(`/api/run?id=${encodeURIComponent('a/ABC-1/bug-resolution-r1')}`)).body);
  assert.ok(!run.files.some((f) => f.startsWith('linked')), 'not listed');
  const r = await get(`/api/file?run=${encodeURIComponent('a/ABC-1/bug-resolution-r1')}&path=linked/leak.md`);
  assert.equal(r.status, 404);
  assert.ok(!r.body.includes('SECRET-JUNCTION'));
});

test('events stream opens with the current version', T, async () => {
  const r = await get('/api/events', { firstChunk: true });
  assert.equal(r.status, 200);
  assert.match(r.body, /event: version\ndata: [0-9a-f]{12}/);
});

test('the page modules: web/ and shared/ files of a page type are served, nothing else is', T, async () => {
  const mod = await get('/shared/format.mjs');
  assert.equal(mod.status, 200);
  assert.match(mod.headers['content-type'], /^text\/javascript/);
  assert.match(mod.body, /export /);
  assert.match(mod.headers['content-security-policy'], /script-src 'self'/);
  assert.equal((await get('/web/js/html.js')).status, 200);
  assert.equal((await get('/web/js/main.js')).status, 200);
  assert.match((await get('/web/css/base.css')).headers['content-type'], /^text\/css/);
  for (const p of ['/app.js', '/app.css', '/shared/shared.test.mjs', '/web/js/html.test.mjs/', '/shared/shared.test.mjs/.', '/web/js/html.test.mjs', '/shared/nope.mjs', '/shared/', '/web/', '/web/../model.mjs', '/web/%2e%2e/model.mjs', '/web/..%2fmodel.mjs', '/web/..%5cmodel.mjs', '/model.mjs', '/serve.mjs', '/web/js/html.js%00.css']) {
    const r = await get(p);
    assert.equal(r.status, 404, p);
    assert.ok(!r.body.includes('createServer'), p);
  }
});

test('a junction or a non-page file under a page root is never served', T, async () => {
  const web = path.join(root, 'pageroot');
  const outside = path.join(root, 'outside-page');
  fs.mkdirSync(web, { recursive: true });
  fs.mkdirSync(outside, { recursive: true });
  fs.writeFileSync(path.join(outside, 'leak.js'), 'SECRET-PAGE');
  fs.writeFileSync(path.join(web, 'ok.js'), 'export const ok = 1;');
  fs.writeFileSync(path.join(web, 'notes.md'), 'SECRET-NOTES');
  fs.symlinkSync(outside, path.join(web, 'linked'), 'junction');
  const other = createServer({ vault: path.join(root, 'vault'), port: 0, everyMs: 60000, roots: { web, shared: web }, model: { sessionsDir: path.join(root, 'sessions'), projectsDir: path.join(root, 'projects') } });
  const p = await other.start();
  const ask = (pth) => new Promise((resolve) => http.get({ host: '127.0.0.1', port: p, path: pth, headers: { Host: `127.0.0.1:${p}` } }, (res) => { let b = ''; res.on('data', (c) => { b += c; }); res.on('end', () => resolve({ status: res.statusCode, body: b })); }));
  try {
    assert.equal((await ask('/web/ok.js')).status, 200);
    const leak = await ask('/web/linked/leak.js');
    assert.equal(leak.status, 404);
    assert.ok(!leak.body.includes('SECRET-PAGE'));
    assert.equal((await ask('/web/notes.md')).status, 404);
  } finally { await other.stop(); }
});

// Plan 017 slice 3: the cockpit continues an ended session. Writes are POSTs from the page only: same origin, the
// per-start token, JSON; the session must be in the snapshot (its folder is read there, never from the request).
test('continue: a POST needs the page origin, the token and a known session; GET stays the only other verb', T, async () => {
  const started = [];
  const control = { start: (s, text) => { started.push([s.id, text]); return { id: 'j1', session: s.id, state: 'running' }; }, get: (id) => (id === 'j1' ? { id, state: 'running' } : null), list: () => [], stop: (id) => id === 'j1', stopAll: () => {} };
  const other = createServer({ vault: path.join(root, 'vault'), port: 0, everyMs: 60000, control, model: { sessionsDir: path.join(root, 'sessions'), projectsDir: path.join(root, 'projects') } });
  const p2 = await other.start();
  const req = (p, { method = 'POST', body = null, headers = {} } = {}) => new Promise((resolve, reject) => {
    const hs = Object.fromEntries(Object.entries({ Host: `127.0.0.1:${p2}`, ...headers }).filter(([, v]) => v !== undefined));
    const r = http.request({ host: '127.0.0.1', port: p2, path: p, method, headers: hs }, (res) => {
      let b = ''; res.setEncoding('utf8'); res.on('data', (c) => { b += c; }); res.on('end', () => resolve({ status: res.statusCode, body: b }));
    });
    r.on('error', reject); if (body != null) r.write(body); r.end();
  });
  try {
    const { token } = JSON.parse((await req('/api/control', { method: 'GET' })).body);
    assert.match(token, /^[0-9a-f]{32}$/);
    const good = { Origin: `http://127.0.0.1:${p2}`, 'X-Cockpit-Token': token, 'Content-Type': 'application/json' };
    const body = JSON.stringify({ session: 'aaaaaaaa-1', text: 'Siga em frente' });
    assert.equal((await req('/api/continue', { body, headers: { ...good, Origin: 'https://evil.example' } })).status, 403, 'another origin');
    assert.equal((await req('/api/continue', { body, headers: { ...good, Origin: undefined } })).status, 403, 'no origin');
    assert.equal((await req('/api/continue', { body, headers: { ...good, 'X-Cockpit-Token': 'f'.repeat(32) } })).status, 403, 'wrong token');
    assert.equal((await req('/api/continue', { body, headers: { ...good, 'Content-Type': 'text/plain' } })).status, 415, 'a form post');
    assert.equal((await req('/api/continue', { body: JSON.stringify({ session: 'nope', text: 'x' }), headers: good })).status, 404);
    assert.equal((await req('/api/continue', { body: 'x'.repeat(70000), headers: good })).status, 413);
    assert.deepEqual(started, []);
    const ok = await req('/api/continue', { body, headers: good });
    assert.equal(ok.status, 202);
    assert.deepEqual(started, [['aaaaaaaa-1', 'Siga em frente']]);
    assert.equal(JSON.parse((await req('/api/continue?id=j1', { method: 'GET' })).body).state, 'running');
    assert.equal((await req('/api/continue/stop', { body: JSON.stringify({ id: 'j1' }), headers: good })).status, 200);
    assert.equal((await req('/api/snapshot', { body, headers: good })).status, 405, 'no other POST');
  } finally { await other.stop(); }
});

test('review 1: a POST rebuilds the snapshot before it trusts "live" (#3); a non-object body is a 400 (#4)', T, async () => {
  let builds = 0;
  const { buildSnapshot } = await import('./model.mjs');
  const control = { start: () => ({ id: 'j', state: 'running' }), get: () => null, list: () => [], stop: () => false, stopAll: () => {} };
  const other = createServer({ vault: path.join(root, 'vault'), port: 0, everyMs: 60000, control, build: (o) => { builds += 1; return buildSnapshot(o); }, model: { sessionsDir: path.join(root, 'sessions'), projectsDir: path.join(root, 'projects') } });
  const p2 = await other.start();
  const req = (p, method, body, headers = {}) => new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port: p2, path: p, method, headers: { Host: `127.0.0.1:${p2}`, ...headers } }, (res) => {
      let b = ''; res.setEncoding('utf8'); res.on('data', (c) => { b += c; }); res.on('end', () => resolve({ status: res.statusCode, body: b }));
    });
    r.on('error', reject); if (body != null) r.write(body); r.end();
  });
  try {
    const { token } = JSON.parse((await req('/api/control', 'GET')).body);
    const h = { Origin: `http://127.0.0.1:${p2}`, 'X-Cockpit-Token': token, 'Content-Type': 'application/json' };
    assert.equal((await req('/api/continue', 'POST', 'null', h)).status, 400);
    assert.equal((await req('/api/continue/stop', 'POST', '[1]', h)).status, 400);
    const before = builds;
    assert.equal((await req('/api/continue', 'POST', JSON.stringify({ session: 'aaaaaaaa-1', text: 'x' }), h)).status, 202);
    assert.equal(builds, before + 1);
  } finally { await other.stop(); }
});

test('message: a session\'s last message, whole, read from its transcript on request', T, async () => {
  fs.appendFileSync(path.join(root, 'projects/C--work-fe/aaaaaaaa-1.jsonl'), `\n${JSON.stringify({ type: 'assistant', timestamp: '2026-11-07T12:40:00Z', message: { content: [{ type: 'text', text: '## Ready\n\n1. Ship\n2. Wait' }] } })}\n`);
  const m = await get('/api/message?id=aaaaaaaa-1');
  assert.equal(m.status, 200);
  assert.equal(JSON.parse(m.body).text, '## Ready\n\n1. Ship\n2. Wait');
  assert.equal((await get('/api/message?id=nope')).status, 404);
});

// Plan 023 slice 4: a change in the harness's registry folder pushes a new snapshot at once, not at the next tick.
// The fake build puts the registry files' text in the snapshot, so a changed file changes the version.
const registryBuild = (o) => {
  const reg = fs.readdirSync(o.sessionsDir).sort().map((f) => fs.readFileSync(path.join(o.sessionsDir, f), 'utf8'));
  return { generated: 'g', limits: {}, projects: [], subjects: [], sessions: [], runs: [], alerts: [], kpis: {}, tokensByDay: [], skipped: [], reg };
};
// The versions an events stream announces, and a wait for one not seen before.
function versionsOf(p) {
  const seen = [];
  const waiters = new Set();
  const req = http.get({ host: '127.0.0.1', port: p, path: '/api/events', headers: { Host: `127.0.0.1:${p}` } }, (res) => {
    res.setEncoding('utf8');
    res.on('data', (c) => {
      for (const m of c.matchAll(/event: version\ndata: ([0-9a-f]*)/g)) seen.push(m[1]);
      for (const w of waiters) w();
    });
  });
  req.on('error', () => {});
  const next = (ms) => new Promise((resolve, reject) => {
    const before = seen.length;
    const done = () => { if (seen.length > before && !seen.slice(0, before).includes(seen.at(-1))) { clearTimeout(t); waiters.delete(done); resolve(seen.at(-1)); } };
    const t = setTimeout(() => { waiters.delete(done); reject(new Error(`no new version within ${ms} ms (seen ${seen.join(', ')})`)); }, ms);
    waiters.add(done);
  });
  return { seen, next, close: () => req.destroy() };
}

test('live signal: a registry file written or changed yields a new version on the events stream within 2 s', T, async () => {
  const dir = fs.mkdtempSync(path.join(root, 'live-sessions-'));
  const live = createServer({ vault: path.join(root, 'vault'), port: 0, everyMs: 60000, build: registryBuild, model: { sessionsDir: dir, projectsDir: path.join(root, 'projects') } });
  const p = await live.start();
  const ev = versionsOf(p);
  try {
    await new Promise((r) => setTimeout(r, 200)); // the stream's opening version
    assert.equal(ev.seen.length, 1);
    const reg = (status) => JSON.stringify({ pid: 4242, sessionId: 'live-1', status, updatedAt: Date.now() });
    let wait = ev.next(2000);
    fs.writeFileSync(path.join(dir, '4242.json'), reg('idle'));
    await wait;
    wait = ev.next(2000);
    fs.writeFileSync(path.join(dir, '4242.json'), reg('busy'));
    await wait;
    assert.equal(new Set(ev.seen).size, 3, 'opening, written, changed');
  } finally { ev.close(); await live.stop(); }
});

test('live signal: a missing registry folder still starts the server, on the timer only', T, async () => {
  const live = createServer({ vault: path.join(root, 'vault'), port: 0, everyMs: 60000, model: { sessionsDir: path.join(root, 'no-such-sessions'), projectsDir: path.join(root, 'projects') } });
  const p = await live.start();
  try {
    const h = await new Promise((resolve) => http.get({ host: '127.0.0.1', port: p, path: '/api/health', headers: { Host: `127.0.0.1:${p}` } }, (res) => { let b = ''; res.on('data', (c) => { b += c; }); res.on('end', () => resolve({ status: res.statusCode, body: b })); }));
    assert.equal(h.status, 200);
    assert.equal(JSON.parse(h.body).error, null);
  } finally { await live.stop(); }
});
