#!/usr/bin/env node
// cockpit server (plan 010): a local live view of sessions, runs, tokens and alerts. Node >= 24, no deps.
//   node tools/cockpit/serve.mjs [--port 4317] [--vault <dir>]
// Binds 127.0.0.1 only and answers only requests whose Host is the loopback (CKP-PRIN-03). Rebuilds the snapshot
// every few seconds from the parse cache, and soon after a change in the harness's session registry folder, and pushes
// a version event over Server-Sent Events when it changed.
// It writes to no store. Its acts are continuing an ended session (plan 017, control.mjs) and handing the owner's text to
// a VS Code window's chat tab, which the owner sends (plan 025, bridges.mjs), and driving a session: start, message,
// interrupt, stop, take over in VS Code, hand back (plan 038, drive.mjs). Each is a POST from the page only (same origin,
// the token it got at start, JSON).
// An agent that starts it runs it hidden (R-OPS-03) and stops it by PID tree (R-OPS-01): on Windows
// `taskkill /PID <pid> /T /F`, since a kill without /T skips the shutdown that stops the jobs' claude processes.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { buildSnapshot, createCache } from './model.mjs';
import { analyticsOf } from './analytics.mjs';
import { scanTranscriptAsync, transcriptIndex } from './transcript.mjs';
import { sessionAudit, phaseTokens } from './audit.mjs';
import { eosUsageOf, catalogOf, usageOfScan } from './eos-usage.mjs';
import { compareGroups, taskCost } from './task-cost.mjs';
import { linkedSessions, playbookUsageOf, playbookWeights } from './playbooks.mjs';
import { hoursOf, recentSessions } from './hours.mjs';
import { consumersOf, consumerSessions, skillCatalog, ticketFlowOf } from './consumers.mjs';
import os from 'node:os';
import { locateVault } from '../lib/locate.mjs';
import { TEXT_FILE } from './shared/vocab.mjs';
import { createControl } from './control.mjs';
import { createDrive } from './drive.mjs';
import { createOrca } from './orca.mjs';
import { createConnectionTest } from './connection-test.mjs';
import { createOpener } from './vscode.mjs';
import { createBridges } from './bridges.mjs';
import { playbooksOf } from './sources/core.mjs';
import { createTrackerRefresh, trackerSummary } from './tracker-refresh.mjs';
import { createPrRefresh } from './pr-refresh.mjs';
import { writeLinkMark } from './link-mark.mjs';
import { writeOwnerMark } from './owner-mark.mjs';
import { launchProblem, launchPrompt } from './shared/launch.mjs';
import { PLAY_CONTEXT_MAX, playPrompt } from './shared/play.mjs';
import { prUrlKnown } from './shared/review.mjs';
import { ticketRuns } from './ticket-runs.mjs';
import { TASK_KEY } from './shared/tasks.mjs';
import { lastMessageOf } from './message.mjs';
import { readLive } from './live.mjs';
import { safeId } from './shared/reply.mjs';
import { permissionModeOf, takeback } from './takeback.mjs';
import { cronsOf } from './sources/crons.mjs';
import { inboxOf, inboxJson } from './shared/inbox.mjs';
import { limitsOf } from './shared/topics.mjs';
import { LIVE as LIVE_RUN } from './shared/running.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const WEB = path.join(import.meta.dirname, 'web');
// Plan 063 S6 (owner, 2026-11-24): v1 is the page again; v2 stays at /v2, and /v1, S5's address for v1, still answers.
const STATIC = { '/': ['index.html', 'text/html; charset=utf-8'], '/v1': ['index.html', 'text/html; charset=utf-8'], '/v2': ['v2/index.html', 'text/html; charset=utf-8'] };
// The page's files: /web/<path> and /shared/<path> mirror tools/cockpit/, so a page module's relative import of
// ../../shared/x.mjs resolves the same in the browser and in node:test.
const ROOTS = { web: WEB, shared: path.join(import.meta.dirname, 'shared') };
const PAGE_TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8' };
const FILE_MAX = 512 * 1024;
/** Plan 063 S6: the newest open run of a subject in a project, and the worktree it made (null until it made one; a
 * finished run's tree may be removed, so it gives none). */
export function runTree(snap, project, subject) {
  const up = (x) => String(x ?? '').toUpperCase();
  const run = (snap?.runs ?? []).filter((r) => r.project === project && up(r.subject) === up(subject) && LIVE_RUN.has(r.status)).sort((x, y) => (Date.parse(x.started ?? '') || 0) - (Date.parse(y.started ?? '') || 0)).at(-1) ?? null;
  return { run, tree: (run?.repos ?? []).map((x) => x?.worktree).find((w) => typeof w === 'string' && w) ?? null };
}

const DRIVE_POSTS = new Set(['/api/drive/start', '/api/drive/send', '/api/drive/interrupt', '/api/drive/stop', '/api/drive/takeover', '/api/drive/handback', '/api/drive/takeback', '/api/drive/orca']);
const CRONS_MS = 30000; // how long the scheduled jobs' answer is kept
const PLAYBOOKS_MS = 60000; // how long an answer read from many transcripts (playbooks, hours) is kept
const REGISTRY_MS = 300; // registry changes within this window share one rebuild (plan 023 slice 4)
const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
};

/** The page's snapshot: sessions without their check commands, runs without raw events, evidence or their report's
 *  detail (the line that says why stays on the row); details come per item. */
export function lite(s) {
  return {
    ...s,
    sessions: s.sessions.map(({ checks, tool_errors, skills, usage_by_day, ...x }) => ({ ...x, checks_red: checks.filter((c) => c.exit && c.exit !== 0).length, checks_total: checks.length })),
    runs: s.runs.map(({ events, files, dir, evidence, why, ...r }) => ({ ...r, files_count: files.length, evidence_count: evidence.length, why: why ? { line: why.line } : null })),
  };
}

/** An opened run for the page: all but its folder on disk and the raw ledger lines, which the page does not read. */
export const runDetail = ({ dir, events, ...r }) => r;

/** A page file asked as /web/<path> or /shared/<path>: a page type, not a test, no `..`, its real path inside its root
 *  (no link or junction leads out). Null for anything else. */
export function pageFile(roots, pathname) {
  const m = /^\/(web|shared)\/(.+)$/.exec(pathname);
  if (!m || !roots[m[1]]) return null;
  let rel;
  try { rel = decodeURIComponent(m[2]); } catch { return null; }
  if (/[\0\\]|\/$|(?:^|\/)\.\.?(?:\/|$)/.test(rel)) return null;
  // Type and test are judged on the real file too: a trailing dot, a Windows short name (HTMLTE~1.MJS) or a link must
  // not pass for something else.
  const isPage = (p) => Boolean(PAGE_TYPES[path.extname(p).toLowerCase()]) && !/\.test\.[cm]?js$/i.test(p);
  if (!isPage(rel)) return null;
  try {
    const root = fs.realpathSync.native(roots[m[1]]);
    const real = fs.realpathSync.native(path.join(root, ...rel.split('/')));
    if (!real.startsWith(root + path.sep) || !isPage(real) || !fs.statSync(real).isFile()) return null;
    return { file: real, type: PAGE_TYPES[path.extname(real).toLowerCase()] };
  } catch { return null; }
}

const BODY_MAX = 64 * 1024;

/** Why a write request is refused, or null: it must come from this page (its Origin is this server, which another
 *  site cannot forge), carry the token the page read at start (another site cannot read it: no CORS), and be JSON (a
 *  form cannot send it without a preflight that this server never answers). */
export function writeRefusal(req, token) {
  const h = req.headers;
  if (h.origin !== `http://${h.host}`) return [403, 'not from the cockpit page'];
  const got = Buffer.from(String(h['x-cockpit-token'] ?? ''));
  if (got.length !== token.length || !crypto.timingSafeEqual(got, Buffer.from(token))) return [403, 'bad token'];
  if (!/^application\/json\b/i.test(String(h['content-type'] ?? ''))) return [415, 'JSON only'];
  return null;
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    // Past the limit the rest is read and dropped, so the 413 reaches the page (destroying the request would not).
    let size = 0; const parts = [];
    req.on('data', (c) => { size += c.length; if (size <= BODY_MAX) parts.push(c); });
    req.on('end', () => { if (size > BODY_MAX) return reject(Object.assign(new Error('too large'), { code: 413 })); try { resolve(JSON.parse(Buffer.concat(parts).toString('utf8') || '{}')); } catch { reject(Object.assign(new Error('not JSON'), { code: 400 })); } });
    req.on('error', reject);
  });
}

export function createServer({ vault, core = CORE, port = 4317, everyMs = 3000, model = {}, build = buildSnapshot, roots = ROOTS, tracker = createTrackerRefresh({ vault }), prs = createPrRefresh({ vault }), control = createControl(), drive = createDrive(), opener = createOpener(), bridges = createBridges({ forward: (cwd) => opener.forward(cwd) }), orca = createOrca(), connection = createConnectionTest({ vault }), crons = () => cronsOf() } = {}) {
  const cache = createCache();
  // Scheduled jobs (plan 021): asking the scheduler is slow, so the answer is kept for CRONS_MS unless the page asks for a fresh one.
  let cronRead = { at: 0, body: null };
  const token = crypto.randomBytes(16).toString('hex');
  let snap = null, liteJson = '', version = '', built = 0, error = null, rest = null, generated = null;
  let analytics = { key: null, bodies: new Map() };
  // Transcripts read for the audit, kept until a file changes (plan 010 slices 7 and 8).
  const scans = new Map();
  const projectsDir = model.projectsDir ?? path.join(os.homedir(), '.claude', 'projects');
  // Read one file per tick (a session can have hundreds of subagent files); a file that cannot be read is null.
  const scanOf = (id) => scanTranscriptAsync(transcriptIndex(projectsDir, scans, id).get(id), scans);
  // A ticket's cost (CKP-ANA-13), kept per snapshot version: the comparison medians once, each ticket once, so a page
  // that refetches on every live update costs a lookup.
  let costs = { version: null, groups: null, map: new Map() };
  function costOf(project, subject) {
    if (costs.version !== version) costs = { version, groups: compareGroups(snap, model.now ?? Date.now()), map: new Map() };
    const key = `${project}/${subject}`;
    if (!costs.map.has(key)) costs.map.set(key, taskCost(snap, project, subject, { now: model.now ?? Date.now(), groups: costs.groups }));
    return costs.map.get(key);
  }
  // What of engineering-os the work used (slice 9): the range's transcripts are read one file per tick, so a first read
  // of several hundred MB does not stall the other requests, and each is kept until it changes. The view is computed
  // from what this pass read (a live session's file changes all the time: never read twice in one request).
  let eos = { key: null, body: '' };
  let catalog = { at: 0, value: [] };
  async function eosBody(days) {
    const key = `${version}:${days}`;
    if (eos.key === key) return eos.body;
    if (Date.now() - catalog.at > 60000) catalog = { at: Date.now(), value: catalogOf({ core, vault }) };
    const from = Date.now() - days * 86400000;
    const read = new Map();
    for (const s of snap.sessions) if (Date.parse(s.started ?? '') >= from - 86400000) read.set(s.id, await scanOf(s.id));
    eos = { key, body: JSON.stringify(eosUsageOf(snap, { days, now: model.now ?? Date.now(), core, vault, scanOf: (id) => read.get(id) ?? null, catalog: catalog.value })) };
    return eos.body;
  }
  // The playbooks view: its transcripts are read one file per tick and the answer kept for PLAYBOOKS_MS, since a live
  // session changes the version every few seconds; requests during a read share it.
  const kept = (read) => {
    let at = 0, body = null, reading = null;
    return () => {
      if (body && Date.now() - at < PLAYBOOKS_MS) return Promise.resolve(body);
      reading ??= read().then((b) => { body = b; at = Date.now(); return b; }).finally(() => { reading = null; });
      return reading;
    };
  };
  const scansOf = async (ids) => { const read = new Map(); for (const id of ids) read.set(id, await scanOf(id)); return (id) => read.get(id) ?? null; };
  const playbooksBody = kept(async () => JSON.stringify(playbookUsageOf(snap, { scanOf: await scansOf(linkedSessions(snap.runs)), weights: playbookWeights(core), now: model.now ?? Date.now() })));
  // New tokens hour by hour (plan 033), kept the same way: the sessions that moved since yesterday started.
  const hoursBody = kept(async () => { const now = model.now ?? Date.now(); return JSON.stringify(hoursOf(snap, { scanOf: await scansOf(recentSessions(snap, now).map((s) => s.id)), now })); });
  // What ran and what consumes (consumers.mjs), kept the same way: per range and project, and per ticket.
  const keptBy = (read) => { const map = new Map(); return (key) => { if (!map.has(key)) map.set(key, kept(() => read(key))); return map.get(key)(); }; };
  const namesOnDisk = () => skillCatalog({ core, cwds: snap.sessions.map((s) => s.cwd) });
  const consumersBody = keptBy(async (key) => {
    const { days, project } = JSON.parse(key);
    const now = model.now ?? Date.now();
    return JSON.stringify(consumersOf(snap, { scanOf: await scansOf(consumerSessions(snap, { days, project, now }).map((s) => s.id)), catalog: namesOnDisk(), days, project, now }));
  });
  const ticketFlowBody = keptBy(async (key) => {
    const { project, subject } = JSON.parse(key);
    const cost = costOf(project, subject);
    const rows = cost.members.map((m) => snap.subjects.find((x) => x.project === cost.project && x.subject === m)).filter(Boolean);
    const ids = new Set([...cost.sessions.map((x) => x.id), ...rows.flatMap((r) => r.linked_sessions ?? [])]);
    return JSON.stringify(ticketFlowOf({ sessions: snap.sessions.filter((s) => ids.has(s.id) && !s.eval), runs: rows.flatMap((r) => r.runs).map((id) => snap.runs.find((r) => r.id === id)).filter(Boolean), allRuns: snap.runs, scanOf: await scansOf([...ids]), catalog: namesOnDisk(), now: model.now ?? Date.now() }));
  });
  const clients = new Set();
  const publish = () => {
    const body = JSON.stringify({ ...rest, error });
    const v = crypto.createHash('sha1').update(body).digest('hex').slice(0, 12);
    if (v === version) return;
    version = v;
    liteJson = JSON.stringify({ version, generated, ...rest, error });
    for (const res of clients) res.write(`event: version\ndata: ${version}\n\n`);
  };

  function rebuild() {
    try {
      snap = build({ vault, core, cache, ...model, now: model.now ?? Date.now() });
      ({ generated, ...rest } = lite(snap));
      built = Date.now();
      error = null;
      drive.observe?.(snap.sessions); // plan 038: a session handed to VS Code is seen there before it can come back
      // Owner, 2026-11-11: a PR merged while no session started reaches Done while the page is open (pr-refresh.mjs).
      if (clients.size && snap.projects?.length) prs.tick();
    } catch (e) {
      // The page keeps the last good snapshot, marked stale with the reason; before the first one, 503 with it.
      error = `snapshot failed at ${new Date().toISOString()}: ${e.message}`;
      process.stderr.write(`cockpit: ${error}\n`);
    }
    if (rest) publish();
  }

  const send = (res, code, type, body) => { res.writeHead(code, { 'Content-Type': type, ...HEADERS }); res.end(body); };
  const json = (res, obj, code = 200) => send(res, code, 'application/json; charset=utf-8', JSON.stringify(obj));

  const handle = (req, res) => {
    const host = String(req.headers.host ?? '').replace(/:\d+$/, '').toLowerCase();
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(host)) return send(res, 403, 'text/plain', 'loopback only');
    const url = new URL(req.url, 'http://127.0.0.1');
    if (req.method === 'POST' && (['/api/continue', '/api/continue/stop', '/api/open', '/api/compose', '/api/launch', '/api/tracker/refresh', '/api/owner', '/api/link', '/api/v2/projects/test', '/api/orca/show'].includes(url.pathname) || DRIVE_POSTS.has(url.pathname))) return write(req, res, url.pathname);
    if (req.method !== 'GET') return send(res, 405, 'text/plain', 'read-only');
    if (url.pathname === '/api/control') return json(res, { token, jobs: control.list() });
    // Plan 038: the sessions the cockpit drives, all of them or one.
    if (url.pathname === '/api/drive') {
      if (!url.searchParams.has('id')) return json(res, { jobs: drive.list() });
      const j = drive.get(url.searchParams.get('id'));
      return j ? json(res, j) : json(res, { error: 'no such driven session' }, 404);
    }
    // Plan 025: what a new session can start from: Core's playbooks and the VS Code windows connected now.
    if (url.pathname === '/api/launch') return json(res, { playbooks: playbooksOf(core), windows: bridges.windows(), orca: orca.available() });
    if (url.pathname === '/api/continue') {
      const j = control.get(url.searchParams.get('id'));
      return j ? json(res, j) : json(res, { error: 'no such job' }, 404);
    }
    if (STATIC[url.pathname]) {
      const [file, type] = STATIC[url.pathname];
      try { return send(res, 200, type, fs.readFileSync(path.join(WEB, file))); } catch { return send(res, 404, 'text/plain', 'missing'); }
    }
    const page = pageFile(roots, url.pathname);
    if (page) {
      try { return send(res, 200, page.type, fs.readFileSync(page.file)); } catch { return send(res, 404, 'text/plain', 'missing'); }
    }
    if (url.pathname === '/api/snapshot') {
      if (!rest) rebuild();
      return rest ? send(res, 200, 'application/json; charset=utf-8', liteJson) : json(res, { error }, 503);
    }
    if (url.pathname === '/api/inbox') {
      // Plan 023: what waits for the owner, from the page's own snapshot, under "Recent only" like the page's default
      // (`?all=1` for everything). The browser's seen and resolve marks are its own, so a page may count fewer.
      if (!rest) rebuild();
      if (!rest) return json(res, { error }, 503);
      const recentHours = url.searchParams.has('all') ? null : limitsOf(rest).recentHours;
      return json(res, { version, generated, error, ...inboxJson(inboxOf(rest, { now: model.now ?? Date.now(), recentHours })) });
    }
    if (url.pathname === '/api/analytics') {
      // Computed per request from the full snapshot, memoised per snapshot version and range (1 to 90 days, default 7).
      if (!snap) rebuild();
      if (!snap) return json(res, { error }, 503);
      const n = Number.parseInt(url.searchParams.get('days') ?? '', 10);
      const days = Number.isFinite(n) && n > 0 ? Math.min(n, 90) : 7;
      // One project (CKP-ANA-12): only a project the snapshot knows; each range and project is kept for this version.
      const project = url.searchParams.get('project') || null;
      if (project && !snap.projects.some((p) => p.id === project) && !snap.sessions.some((s) => s.project === project)) return json(res, { error: 'no such project' }, 404);
      if (analytics.key !== version) analytics = { key: version, bodies: new Map() };
      const key = `${days}:${project ?? ''}`;
      if (!analytics.bodies.has(key)) analytics.bodies.set(key, JSON.stringify(analyticsOf(snap, { days, now: model.now ?? Date.now(), project })));
      return send(res, 200, 'application/json; charset=utf-8', analytics.bodies.get(key));
    }
    if (url.pathname === '/api/crons') {
      if (!cronRead.body || Date.now() - cronRead.at > CRONS_MS || url.searchParams.has('fresh')) {
        // A failure is kept as long as an answer, so an open page does not start a reader on every render.
        try { cronRead = { at: Date.now(), body: JSON.stringify({ jobs: crons() }), code: 200 }; } catch (e) { cronRead = { at: Date.now(), body: JSON.stringify({ error: `the scheduled jobs cannot be read: ${e.message}` }), code: 500 }; }
      }
      return send(res, cronRead.code, 'application/json; charset=utf-8', cronRead.body);
    }
    // Plan 032: the lists as the files have them, and an old one starts its reader hidden; the page never waits for a tracker.
    if (url.pathname === '/api/tracker') {
      if (!rest) rebuild();
      tracker.ifOld(rest?.sources ?? []);
      return json(res, { sources: trackerSummary(rest?.sources ?? []), ...tracker.status() });
    }
    if (url.pathname === '/api/eos') {
      if (!snap) rebuild();
      if (!snap) return json(res, { error }, 503);
      const n = Number.parseInt(url.searchParams.get('days') ?? '', 10);
      const days = Number.isFinite(n) && n > 0 ? Math.min(n, 90) : 7;
      eosBody(days).then((body) => send(res, 200, 'application/json; charset=utf-8', body), (e) => json(res, { error: e.message }, 500));
      return undefined;
    }
    if (url.pathname === '/api/playbooks') {
      // What each playbook cost and where (playbooks.mjs), from the transcripts of the sessions surely on its runs.
      if (!snap) rebuild();
      if (!snap) return json(res, { error }, 503);
      playbooksBody().then((body) => send(res, 200, 'application/json; charset=utf-8', body), (e) => json(res, { error: e.message }, 500));
      return undefined;
    }
    if (url.pathname === '/api/hours') {
      if (!snap) rebuild();
      if (!snap) return json(res, { error }, 503);
      hoursBody().then((body) => send(res, 200, 'application/json; charset=utf-8', body), (e) => json(res, { error: e.message }, 500));
      return undefined;
    }
    if (url.pathname === '/api/consumers') {
      // What consumes most, by skill or playbook and by subagent type, over a range (1 to 90 days, default 7) and a project.
      if (!snap) rebuild();
      if (!snap) return json(res, { error }, 503);
      const n = Number.parseInt(url.searchParams.get('days') ?? '', 10);
      const days = Number.isFinite(n) && n > 0 ? Math.min(n, 90) : 7;
      const project = url.searchParams.get('project') || null;
      if (project && !snap.projects.some((p) => p.id === project) && !snap.sessions.some((s) => s.project === project)) return json(res, { error: 'no such project' }, 404);
      consumersBody(JSON.stringify({ days, project })).then((body) => send(res, 200, 'application/json; charset=utf-8', body), (e) => json(res, { error: e.message }, 500));
      return undefined;
    }
    if (url.pathname === '/api/ticket-flow') {
      // One ticket in time: a lane per session, its aliases' and the sessions its runs name included, and what ran.
      if (!snap) rebuild();
      if (!snap) return json(res, { error }, 503);
      const project = url.searchParams.get('project'), subject = url.searchParams.get('subject');
      if (!costOf(project, subject)) return json(res, { error: 'no such task' }, 404);
      ticketFlowBody(JSON.stringify({ project, subject })).then((body) => send(res, 200, 'application/json; charset=utf-8', body), (e) => json(res, { error: e.message }, 500));
      return undefined;
    }
    if (url.pathname === '/api/audit') {
      // Where one session's tokens went (CKP-ANA-08), read from its transcript while it is on disk.
      const s = snap?.sessions.find((x) => x.id === url.searchParams.get('id'));
      if (!s) return json(res, { error: 'no such session' }, 404);
      return scanOf(s.id).then((t) => (t ? json(res, { session: s.id, ...sessionAudit(t, { window: s.context_window }) })
        : json(res, { error: 'its transcript is not on disk or cannot be read (Claude Code removes old transcripts); only the run log digest remains' }, 404)));
    }
    if (url.pathname === '/api/task-cost') {
      // Everything one ticket cost (CKP-ANA-13), from the snapshot: its whole life, its branch aliases included.
      if (!snap) rebuild();
      if (!snap) return json(res, { error }, 503);
      const c = costOf(url.searchParams.get('project'), url.searchParams.get('subject'));
      return c ? json(res, c) : json(res, { error: 'no such task' }, 404);
    }
    if (url.pathname === '/api/v2/ticket') {
      // Plan 063 S4: every run of one ticket, with its phases, time, tokens, cost and efficiency, and their totals.
      if (!snap) rebuild();
      if (!snap) return json(res, { error }, 503);
      const project = url.searchParams.get('project') ?? '', id = url.searchParams.get('id') ?? '';
      if (!project || !id || id.length > 120) return json(res, { error: 'a project and a ticket' }, 400);
      return json(res, ticketRuns(snap, project, id));
    }
    if (url.pathname === '/api/task-tokens') {
      // Why a task cost what it did (CKP-ANA-07, 13), from the transcripts of all its sessions (aliases included): new
      // tokens by cause and the largest tool results summed over them, what of engineering-os they used, and per
      // playbook phase from the sessions confirmed on its latest run.
      if (!snap) rebuild();
      if (!snap) return json(res, { error }, 503);
      const project = url.searchParams.get('project'), subject = url.searchParams.get('subject');
      const cost = costOf(project, subject);
      if (!cost) return json(res, { error: 'no such task' }, 404);
      const rows = cost.members.map((m) => snap.subjects.find((x) => x.project === cost.project && x.subject === m)).filter(Boolean);
      const run = rows.flatMap((r) => r.runs).map((id) => snap.runs.find((r) => r.id === id)).filter((r) => r && !r.legacy && r.timeline?.phases?.length).sort((a, b) => Date.parse(a.started ?? '') - Date.parse(b.started ?? '')).at(-1) ?? null;
      const linked = new Set(run ? run.sessions.filter((l) => l.link === 'confirmed').map((l) => l.id) : []);
      return (async () => {
        if (Date.now() - catalog.at > 60000) catalog = { at: Date.now(), value: catalogOf({ core, vault }) };
        const read = [];
        for (const s of cost.sessions) { const t = await scanOf(s.id); if (t) read.push({ s, t }); }
        const causes = new Map(), used = new Map(), top = [];
        for (const { s, t } of read) {
          // A transcript of an odd shape is skipped (counted as not read), never the whole card.
          let au, usage;
          try { au = sessionAudit(t, {}); usage = usageOfScan(t, { core, vault, catalog: catalog.value }); } catch (e) { process.stderr.write(`cockpit: task-tokens skipped ${s.id}: ${e.message}\n`); read.splice(read.findIndex((x) => x.s === s), 1, { s, t: null }); continue; }
          for (const c of au.by_cause) causes.set(c.cause, (causes.get(c.cause) ?? 0) + c.tokens);
          for (const r of au.top_results) top.push({ ...r, session: s.id });
          for (const u of usage) { const x = used.get(u.id) ?? { id: u.id, kind: u.kind, name: u.name, uses: 0, chars: 0, sessions: 0 }; x.uses += u.uses; x.chars += u.chars; x.sessions++; used.set(u.id, x); }
        }
        for (let i = read.length - 1; i >= 0; i--) if (!read[i].t) read.splice(i, 1);
        const phased = read.filter(({ s }) => linked.has(s.id)).map(({ t }) => t);
        return json(res, {
          project: cost.project, subject: cost.subject,
          sessions: cost.sessions.map((x) => ({ id: x.id, title: x.title, name: x.name, started: x.started, live: x.live, tokens_new: x.tokens_new, tokens_total: x.tokens_total, reread: x.reread, active_min: x.active_min, agents_share: x.agents_share, transcript: read.some((r) => r.s.id === x.id) })).sort((a, b) => (b.tokens_new ?? -1) - (a.tokens_new ?? -1)),
          read: { sessions: cost.sessions.length, with_transcript: read.length },
          causes: [...causes].map(([cause, tokens]) => ({ cause, tokens })).sort((a, b) => b.tokens - a.tokens),
          top_results: top.sort((a, b) => b.chars - a.chars).slice(0, 10),
          eos: [...used.values()].map((x) => ({ ...x, tokens_est: Math.round(x.chars / 4) })).sort((a, b) => b.sessions - a.sessions || b.uses - a.uses),
          run: run ? { id: run.id, playbook: run.playbook, status: run.status } : null,
          phases: run && phased.length ? phaseTokens(phased, run.timeline.phases, { closedAt: ['done', 'partial', 'abandoned'].includes(run.status) ? run.updated : null }) : [],
          phase_coverage: { linked: linked.size, scanned: phased.length },
        });
      })();
    }
    if (url.pathname === '/api/message') {
      // A session's last message, whole, from its transcript (plan 017); the snapshot keeps 700 flattened characters.
      const s = snap?.sessions.find((x) => x.id === url.searchParams.get('id'));
      const file = s ? transcriptIndex(projectsDir, scans, s.id).get(s.id) : null;
      if (!file) return json(res, { error: 'no such session, or its transcript is not on disk' }, 404);
      return lastMessageOf(file).then((m) => (m ? json(res, { session: s.id, ...m }) : json(res, { error: 'it has said nothing yet' }, 404)));
    }
    if (url.pathname === '/api/live') {
      // The Live tab (live.mjs): what a session said after the page's offset, read from Claude's own transcript; the
      // server keeps nothing per session. No offset: from near the end.
      const id = url.searchParams.get('id');
      const file = safeId(id) ? transcriptIndex(projectsDir, scans, id).get(id) : null;
      const raw = url.searchParams.get('from');
      const from = raw !== null && /^\d{1,15}$/.test(raw) ? Number(raw) : null;
      // Plan 063 S2: a session the cockpit just started writes its transcript a few seconds later: an empty feed till then.
      if (!file && safeId(id) && drive.get?.(id)) return json(res, { session: id, items: [], next: null, starting: true });
      return (file ? readLive(file, from) : Promise.resolve(null)).then((r) => (r ? json(res, { session: id, ...r }) : json(res, { error: 'no such session, or its transcript is not on disk' }, 404)));
    }
    if (url.pathname === '/api/session') {
      const s = snap?.sessions.find((x) => x.id === url.searchParams.get('id'));
      return s ? json(res, s) : json(res, { error: 'no such session' }, 404);
    }
    if (url.pathname === '/api/run') {
      const r = snap?.runs.find((x) => x.id === url.searchParams.get('id'));
      if (!r) return json(res, { error: 'no such run' }, 404);
      return json(res, runDetail(r));
    }
    if (url.pathname === '/api/file') {
      // Only a text file the snapshot listed for that run, read as text (CKP-NFR-05).
      const r = snap?.runs.find((x) => x.id === url.searchParams.get('run'));
      const rel = url.searchParams.get('path') ?? '';
      if (!r || !r.files.includes(rel) || !TEXT_FILE.test(rel)) return send(res, 404, 'text/plain', 'not a listed text file');
      const file = path.join(r.dir, ...rel.split('/'));
      try {
        // The real path must stay inside the run folder: no link, junction or `..` leads out of it.
        const root = fs.realpathSync(r.dir);
        const real = fs.realpathSync(file);
        if (!real.startsWith(root + path.sep) || fs.lstatSync(file).isSymbolicLink()) return send(res, 404, 'text/plain', 'not a listed text file');
        const st = fs.statSync(real);
        if (st.size > FILE_MAX) return send(res, 413, 'text/plain', `file is ${st.size} bytes; open it in the editor`);
        return send(res, 200, 'text/plain; charset=utf-8', fs.readFileSync(real));
      } catch { return send(res, 404, 'text/plain', 'missing'); }
    }
    if (url.pathname === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', Connection: 'keep-alive', ...HEADERS });
      res.write(`retry: 3000\nevent: version\ndata: ${version}\n\n`);
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return undefined;
    }
    if (url.pathname === '/api/health') return json(res, { version, built: new Date(built).toISOString(), clients: clients.size, error });
    return send(res, 404, 'text/plain', 'not found');
  };
  // Continue an ended session, or stop the job doing it (plan 017). The session and its folder come from the snapshot.
  async function write(req, res, pathname) {
    const no = writeRefusal(req, token);
    if (no) { req.resume(); return send(res, no[0], 'text/plain', no[1]); }
    let body;
    try { body = await readJson(req); } catch (e) { return json(res, { error: e.message }, e.code ?? 400); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json(res, { error: 'a JSON object only' }, 400);
    if (pathname === '/api/tracker/refresh') return json(res, { started: tracker.refresh(), ...tracker.status() });
    // Plan 063 S6: a run's worktree made plain in Orca (named, unread, linked to its ticket), and its driven session
    // followed there. Only a worktree the run recorded: the page never names a path.
    if (pathname === '/api/orca/show') {
      if (!snap) rebuild();
      const project = String(body.project ?? ''), subject = String(body.subject ?? '');
      const { run, tree } = runTree(snap, project, subject);
      if (!tree) return json(res, { error: 'this ticket has no worktree yet' }, 404);
      const up = (x) => String(x ?? '').toUpperCase();
      const url = (snap.sources ?? []).find((x) => x.project === project)?.tasks?.find((t) => up(t.id) === up(subject))?.url ?? null;
      const title = [subject, run?.playbook].filter(Boolean).join(' · ');
      try { await orca.show({ path: tree, title, url }); } catch (e) { return json(res, { error: e.message }, 409); }
      const job = (drive.list?.() ?? []).find((j) => ['working', 'idle'].includes(j.state) && j.meta?.project === project && up(j.meta?.ticket) === up(subject));
      if (!job) return json(res, { shown: tree, followed: false });
      try { await orca.follow({ cwd: tree, id: job.id, title, base: `http://127.0.0.1:${server.address().port}` }); return json(res, { shown: tree, followed: true }); } catch (e) { return json(res, { shown: tree, followed: false, error: e.message }); }
    }
    // Plan 063 S5: the Projects screen's test: both syncs dry for one registered project, ok or a redacted reason each.
    if (pathname === '/api/v2/projects/test') {
      if (!snap) rebuild();
      const known = (snap?.projects ?? []).find((p) => p.registered && p.id === String(body.project ?? ''));
      if (!known) return json(res, { error: 'no such project' }, 404);
      try { return json(res, await connection.test(known.id)); } catch (e) { return json(res, { error: e.message }, e.code ?? 500); }
    }
    // Plan 043: whose work a task is, as the owner marks it; the snapshot is rebuilt so the page's next load shows it.
    if (pathname === '/api/owner') { const r = writeOwnerMark({ vault, body }); if (!r.ok) return json(res, { error: r.error }, r.code); rebuild(); return json(res, r); }
    if (pathname === '/api/link') { const r = writeLinkMark({ vault, body }); if (!r.ok) return json(res, { error: r.error }, r.code); rebuild(); return json(res, r); }
    if (pathname === '/api/continue/stop') return control.stop(String(body.id ?? '')) ? json(res, { stopped: true }) : json(res, { error: 'no running job' }, 404);
    if (DRIVE_POSTS.has(pathname)) return driveWrite(res, pathname, body);
    // Plan 025: a new chat tab in a window with the prompt in its box; the playbook is checked against Core's list.
    if (pathname === '/api/launch') {
      const no = launchProblem(body, playbooksOf(core));
      if (no) return json(res, { error: no }, 400);
      try { return json(res, await bridges.start(body.window, launchPrompt(body))); } catch (e) { return json(res, { error: e.message }, 409); }
    }
    // Plan 025: the answer in the box of a live session's chat tab; the owner presses Enter there.
    if (pathname === '/api/compose') {
      rebuild();
      if (error) return json(res, { error: `the snapshot cannot be rebuilt, so whether the session is open is unknown: ${error}` }, 503);
      const s = snap?.sessions.find((x) => x.id === body.session);
      if (!s) return json(res, { error: 'no such session' }, 404);
      try { return json(res, await bridges.compose(s, body.text)); } catch (e) { return json(res, { error: e.message }, 409); }
    }
    // Plan 018: bring a live session's VS Code window forward and open its tab (vscode.mjs). Whether it is still live is
    // read now, as for /api/continue: an ended session's tab would be resumed, not revealed.
    if (pathname === '/api/open') {
      rebuild();
      if (error) return json(res, { error: `the snapshot cannot be rebuilt, so whether the session is open is unknown: ${error}` }, 503);
      const s = snap?.sessions.find((x) => x.id === body.session);
      if (!s) return json(res, { error: 'no such session' }, 404);
      try { return json(res, await opener.open(s)); } catch (e) { return json(res, { error: e.message }, 409); }
    }
    // Whether the session is live decides between resuming it and a second writer on it: read it now, not from the
    // last tick, and never from a snapshot that failed to rebuild (review 1).
    rebuild();
    if (error) return json(res, { error: `the snapshot cannot be rebuilt, so whether the session is open is unknown: ${error}` }, 503);
    const s = snap?.sessions.find((x) => x.id === body.session);
    if (!s) return json(res, { error: 'no such session' }, 404);
    if (drive.running?.(s.id)) return json(res, { error: 'the cockpit drives this session: send it a message on its panel' }, 409);
    try { return json(res, control.start(s, body.text), 202); } catch (e) { return json(res, { error: e.message }, 409); }
  }

  // Plan 038: drive a session. A new one starts in a folder that a connected VS Code window holds (where a take over
  // lands), spelt as the window spells it; a hand back reads the session from a snapshot rebuilt now, like /api/continue.
  const taking = new Set(); // plan 041 slice 5: the sessions being taken from VS Code now, one request each (takeback.mjs)
  async function driveWrite(res, pathname, body) {
    const id = String(body.id ?? '');
    const refuse = (e, code = 409) => json(res, { error: e.message }, code);
    if (pathname === '/api/drive/start') {
      const key = (p) => String(p ?? '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
      // Plan 063 S2: a v2 play (it names its ticket) may also start in a folder of its project's registered repositories.
      const play = body.ticket !== undefined || body.pr !== undefined;
      if (play && !snap) rebuild();
      const registered = play ? (snap?.projects?.find((p) => p.id === body.project)?.launch?.repos ?? []).map((r) => r.path) : [];
      const cwd = [...bridges.windows().flatMap((w) => w.folders), ...registered].find((f) => key(f) === key(body.cwd));
      if (!cwd) return json(res, { error: play ? 'pick a folder of the project\'s repositories, or one a connected VS Code window holds' : 'pick a folder that a connected VS Code window holds' }, 400);
      if ((body.playbook || play) && !playbooksOf(core).some((p) => p.name === body.playbook)) return json(res, { error: `no playbook named ${body.playbook}` }, 400);
      if (!play) { try { return json(res, drive.start({ cwd, prompt: launchPrompt(body) }), 202); } catch (e) { return refuse(e); } }
      const scope = Array.isArray(body.scope) ? body.scope.map(String) : [];
      // Plan 063 S3: a play on a PR (Resolve, Review) carries a link the snapshot lists; its ticket may then be unknown.
      const pr = body.pr === undefined || body.pr === null ? null : String(body.pr);
      if (pr !== null && !prUrlKnown(snap, pr, String(body.project ?? ''))) return json(res, { error: 'a play names a pull request the cockpit lists for its project' }, 400);
      const ticket = body.ticket === undefined || body.ticket === null ? null : String(body.ticket);
      if ((ticket === null ? pr === null : !TASK_KEY.test(ticket)) || scope.length > 50 || !scope.every((k) => TASK_KEY.test(k))) return json(res, { error: 'a play names a ticket key and its subtasks\' keys' }, 400);
      const context = String(body.context ?? '');
      if (context.length > PLAY_CONTEXT_MAX) return json(res, { error: `the extra context is longer than ${PLAY_CONTEXT_MAX} characters` }, 400);
      const meta = { project: String(body.project ?? ''), ticket, scope, playbook: String(body.playbook), ...(pr ? { pr } : {}) };
      try { return json(res, drive.start({ cwd, prompt: playPrompt({ playbook: meta.playbook, story: ticket, scope, context, pr }), meta }), 202); } catch (e) { return refuse(e); }
    }
    if (pathname === '/api/drive/send') { try { return json(res, drive.send(id, body.text)); } catch (e) { return refuse(e); } }
    if (pathname === '/api/drive/interrupt') { try { return json(res, drive.interrupt(id)); } catch (e) { return refuse(e); } }
    // Plan 063 S2b: follow a session in an Orca tab of its workspace (orca.mjs); the tab only reads, the cockpit writes.
    if (pathname === '/api/drive/orca') {
      if (!safeId(id)) return json(res, { error: 'no such session' }, 404);
      if (!snap) rebuild();
      const j = drive.get?.(id) ?? null;
      const s = snap?.sessions.find((x) => x.id === id) ?? null;
      const ticket = j?.meta?.ticket ?? s?.subject ?? null;
      // Plan 063 S6: once the run made its worktree, the tab opens there, where the work is, not where the session began.
      const cwd = (ticket ? runTree(snap, j?.meta?.project ?? s?.project, ticket).tree : null) ?? j?.cwd ?? s?.cwd;
      if (!cwd) return json(res, { error: 'no such session' }, 404);
      const title = [ticket, j?.meta?.playbook].filter(Boolean).join(' · ') || 'Cockpit session';
      try { return json(res, await orca.follow({ cwd, id, title, base: `http://127.0.0.1:${server.address().port}` })); } catch (e) { return refuse(e); }
    }
    if (pathname === '/api/drive/stop') return drive.stop(id) ? json(res, { stopped: true }) : json(res, { error: 'nothing of the cockpit runs on this session' }, 404);
    if (pathname === '/api/drive/takeover') {
      let j;
      try { j = await drive.takeover(id); } catch (e) { return refuse(e); }
      // Stopped meanwhile, or a process that could not be stopped: nothing opens in VS Code (review 1 #5).
      if (j.state !== 'vscode') return json(res, { job: j });
      // The process has let go: the extension's tab resumes the session. A failure leaves the link for the page.
      try { return json(res, { job: j, ...(await opener.resume({ id: j.id, cwd: j.cwd, live: false })) }); } catch (e) {
        return json(res, { job: j, error: e.message, link: `vscode://anthropic.claude-code/open?session=${encodeURIComponent(j.id)}` });
      }
    }
    // Plan 041 slice 5: a resumed session keeps the permission mode its transcript last recorded (allowed ones only).
    const modeOf = (sid) => (safeId(sid) ? permissionModeOf(transcriptIndex(projectsDir, scans, sid).get(sid)) : null);
    if (pathname === '/api/drive/takeback') {
      // Take a session open in VS Code: its tab closes through the bridge, then the drive resumes it (takeback.mjs).
      const sid = String(body.session ?? '');
      if (control.running?.(sid)) return json(res, { error: 'the cockpit is already continuing this session' }, 409);
      rebuild();
      if (error) return json(res, { error: `the snapshot cannot be rebuilt, so whether the session is open is unknown: ${error}` }, 503);
      const read = (x) => { rebuild(); return error ? null : snap?.sessions.find((y) => y.id === x) ?? null; };
      const r = await takeback({ id: sid, text: body.text, mode: modeOf(sid), read, check: (s, t) => drive.check(s, t), release: (s) => bridges.release(s),
        handback: (s, t, o) => drive.handback(s, t, o), taking, stepMs: 1000 });
      return r.job ? json(res, r.job, 202) : json(res, { error: r.error }, r.status);
    }
    rebuild();
    if (error) return json(res, { error: `the snapshot cannot be rebuilt, so whether the session is open is unknown: ${error}` }, 503);
    const s = snap?.sessions.find((x) => x.id === body.session);
    if (!s) return json(res, { error: 'no such session' }, 404);
    if (control.running?.(s.id)) return json(res, { error: 'the cockpit is already continuing this session' }, 409);
    try { return json(res, drive.handback(s, body.text, { mode: modeOf(s.id) }), 202); } catch (e) { return refuse(e); }
  }

  // A request that throws answers 500 with the reason; it never takes the server down.
  const fail = (res, e) => { process.stderr.write(`cockpit: ${e?.stack ?? e}\n`); if (!res.headersSent) json(res, { error: String(e?.message ?? e) }, 500); else res.end(); };
  const server = http.createServer((req, res) => {
    try {
      const out = handle(req, res);
      if (out && typeof out.then === 'function') out.catch((e) => fail(res, e));
    } catch (e) { fail(res, e); }
  });

  let timer = null;
  let ping = null;
  // Live signal (plan 023 slice 4, D2: the registry before any hook): the harness rewrites a session's
  // `<pid>.json` when its status turns idle, busy or waiting, so a change in that folder rebuilds at once instead of at
  // the next tick. Changes within REGISTRY_MS share one rebuild; the first one is never pushed back by later ones, so a
  // busy folder still rebuilds every REGISTRY_MS. A folder that cannot be watched leaves the timer alone.
  const sessionsDir = model.sessionsDir ?? path.join(os.homedir(), '.claude', 'sessions');
  let watcher = null;
  let soon = null;
  const unwatch = () => { try { watcher?.close(); } catch { /* already closed */ } watcher = null; };
  function watchRegistry() {
    try {
      watcher = fs.watch(sessionsDir, { persistent: false }, () => {
        if (!soon) soon = setTimeout(() => { soon = null; rebuild(); }, REGISTRY_MS);
      });
      watcher.on('error', unwatch); // the folder removed, or the platform gave up: the timer goes on
    } catch { watcher = null; } // missing folder or no watch on this platform: timer only
  }
  return {
    server,
    rebuild,
    start: () => new Promise((resolve) => {
      rebuild();
      timer = setInterval(rebuild, everyMs);
      watchRegistry();
      ping = setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 25000);
      server.listen(port, '127.0.0.1', () => resolve(server.address().port));
    }),
    stop: () => new Promise((resolve) => {
      clearInterval(timer); clearInterval(ping);
      unwatch(); clearTimeout(soon); soon = null;
      control.stopAll();
      drive.stopAll();
      tracker.stop();
      prs.stop();
      connection.stop();
      for (const res of clients) res.end();
      clients.clear();
      server.close(() => resolve());
    }),
  };
}

function main(argv) {
  const opt = (name, dflt) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : dflt; };
  const vault = opt('--vault') ?? locateVault({ core: CORE }).vault;
  if (!vault) { console.error('cockpit: no Vault (set EOS_VAULT, write local/vault.path, or pass --vault)'); return 2; }
  const app = createServer({ vault, port: Number(opt('--port', 4317)) });
  app.start().then((port) => console.log(`cockpit: http://127.0.0.1:${port}/  (pid ${process.pid}; writes no store; Ctrl+C to stop)`));
  const stop = () => app.stop().then(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  return undefined;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) { const c = main(process.argv.slice(2)); if (c !== undefined) process.exitCode = c; }
