#!/usr/bin/env node
// cockpit server (plan 010): a local, read-only live view of sessions, runs, tokens and alerts. Node >= 24, no deps.
//   node tools/cockpit/serve.mjs [--port 4317] [--vault <dir>]
// Binds 127.0.0.1 only and answers only requests whose Host is the loopback (CKP-PRIN-03). Rebuilds the snapshot
// every few seconds from the parse cache and pushes a version event over Server-Sent Events when it changed.
// An agent that starts it runs it hidden (R-OPS-03) and stops it by PID (R-OPS-01).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { buildSnapshot, createCache } from './model.mjs';
import { analyticsOf } from './analytics.mjs';
import { locateVault } from '../lib/locate.mjs';
import { TEXT_FILE } from './shared/vocab.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const WEB = path.join(import.meta.dirname, 'web');
const STATIC = { '/': ['index.html', 'text/html; charset=utf-8'], '/app.css': ['app.css', 'text/css; charset=utf-8'], '/app.js': ['app.js', 'text/javascript; charset=utf-8'] };
// The page's files: /web/<path> and /shared/<path> mirror tools/cockpit/, so a page module's relative import of
// ../../shared/x.mjs resolves the same in the browser and in node:test.
const ROOTS = { web: WEB, shared: path.join(import.meta.dirname, 'shared') };
const PAGE_TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8' };
const FILE_MAX = 512 * 1024;
const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
};

/** The page's snapshot: sessions without their check commands, runs without raw events; details come per item. */
export function lite(s) {
  return {
    ...s,
    sessions: s.sessions.map(({ checks, tool_errors, skills, ...x }) => ({ ...x, checks_red: checks.filter((c) => c.exit && c.exit !== 0).length, checks_total: checks.length })),
    runs: s.runs.map(({ events, files, dir, ...r }) => ({ ...r, files_count: files.length })),
  };
}

/** A page file asked as /web/<path> or /shared/<path>: a page type, not a test, no `..`, its real path inside its root
 *  (no link or junction leads out). Null for anything else. */
export function pageFile(roots, pathname) {
  const m = /^\/(web|shared)\/(.+)$/.exec(pathname);
  if (!m || !roots[m[1]]) return null;
  let rel;
  try { rel = decodeURIComponent(m[2]); } catch { return null; }
  if (/[\0\\]|(?:^|\/)\.\.?(?:\/|$)/.test(rel) || /\.test\.[cm]?js$/i.test(rel)) return null;
  const type = PAGE_TYPES[path.extname(rel).toLowerCase()];
  if (!type) return null;
  try {
    const root = fs.realpathSync(roots[m[1]]);
    const real = fs.realpathSync(path.join(root, ...rel.split('/')));
    return real.startsWith(root + path.sep) && fs.statSync(real).isFile() ? { file: real, type } : null;
  } catch { return null; }
}

export function createServer({ vault, core = CORE, port = 4317, everyMs = 3000, model = {}, build = buildSnapshot, roots = ROOTS } = {}) {
  const cache = createCache();
  let snap = null, liteJson = '', version = '', built = 0, error = null, rest = null, generated = null;
  let analytics = { key: null, body: '' };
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
    } catch (e) {
      // The page keeps the last good snapshot, marked stale with the reason; before the first one, 503 with it.
      error = `snapshot failed at ${new Date().toISOString()}: ${e.message}`;
      process.stderr.write(`cockpit: ${error}\n`);
    }
    if (rest) publish();
  }

  const send = (res, code, type, body) => { res.writeHead(code, { 'Content-Type': type, ...HEADERS }); res.end(body); };
  const json = (res, obj, code = 200) => send(res, code, 'application/json; charset=utf-8', JSON.stringify(obj));

  const server = http.createServer((req, res) => {
    const host = String(req.headers.host ?? '').replace(/:\d+$/, '').toLowerCase();
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(host)) return send(res, 403, 'text/plain', 'loopback only');
    if (req.method !== 'GET') return send(res, 405, 'text/plain', 'read-only');
    const url = new URL(req.url, 'http://127.0.0.1');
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
    if (url.pathname === '/api/analytics') {
      // Computed per request from the full snapshot, memoised per snapshot version and range (1 to 90 days, default 7).
      if (!snap) rebuild();
      if (!snap) return json(res, { error }, 503);
      const n = Number.parseInt(url.searchParams.get('days') ?? '', 10);
      const days = Number.isFinite(n) && n > 0 ? Math.min(n, 90) : 7;
      const key = `${version}:${days}`;
      if (analytics.key !== key) analytics = { key, body: JSON.stringify(analyticsOf(snap, { days, now: model.now ?? Date.now() })) };
      return send(res, 200, 'application/json; charset=utf-8', analytics.body);
    }
    if (url.pathname === '/api/session') {
      const s = snap?.sessions.find((x) => x.id === url.searchParams.get('id'));
      return s ? json(res, s) : json(res, { error: 'no such session' }, 404);
    }
    if (url.pathname === '/api/run') {
      const r = snap?.runs.find((x) => x.id === url.searchParams.get('id'));
      if (!r) return json(res, { error: 'no such run' }, 404);
      const { dir, ...rest } = r;
      return json(res, rest);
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
  });

  let timer = null;
  let ping = null;
  return {
    server,
    rebuild,
    start: () => new Promise((resolve) => {
      rebuild();
      timer = setInterval(rebuild, everyMs);
      ping = setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 25000);
      server.listen(port, '127.0.0.1', () => resolve(server.address().port));
    }),
    stop: () => new Promise((resolve) => {
      clearInterval(timer); clearInterval(ping);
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
  app.start().then((port) => console.log(`cockpit: http://127.0.0.1:${port}/  (pid ${process.pid}; read-only; Ctrl+C to stop)`));
  const stop = () => app.stop().then(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  return undefined;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) { const c = main(process.argv.slice(2)); if (c !== undefined) process.exitCode = c; }
