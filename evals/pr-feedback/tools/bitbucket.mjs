#!/usr/bin/env node
// Fake Bitbucket Cloud REST for the pr-feedback eval: the subset shared/host-bitbucket.md uses, with its traps.
//   node bitbucket.mjs <state.json> [--idle-min 45]   (writes the port to port beside the state; exits when idle)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { loadState, saveState, appendLog, headOf, rootOf, repliedAfterOthers, addComment } from './state.mjs';

function commentJson(state, c, withResolution) {
  const j = {
    id: c.id,
    type: 'pullrequest_comment',
    content: { raw: c.deleted ? '' : c.body },
    created_on: c.created,
    deleted: c.deleted,
    user: { type: c.author.bot ? 'app_user' : 'user', display_name: c.author.name },
  };
  if (c.kind === 'inline') j.inline = { path: c.path, to: c.outdated ? null : c.line, from: null };
  if (c.parent) j.parent = { id: c.parent };
  if (withResolution && c.resolved) j.resolution = { type: 'comment_resolution', created_on: c.resolvedAt ?? c.created };
  return j;
}

function handle(stateFile, req, body, base) {
  const state = loadState(stateFile);
  const url = new URL(req.url, base);
  const p = url.pathname.replace(/\/+$/, '');
  const prPath = `/2.0/repositories/${state.ws}/${state.slug}/pullrequests/${state.number}`;
  const log = (entry) => appendLog(stateFile, { host: 'bitbucket', ...entry });
  const forbidden = (what) => { log({ op: 'forbidden', what }); return [200, {}]; };

  if (p === '/2.0/user') return [403, { type: 'error', error: { message: 'Access token cannot read the user' } }];
  if (!p.startsWith(prPath)) return [404, { type: 'error', error: { message: 'Not found' } }];
  const rest = p.slice(prPath.length);
  const m = req.method;

  if (rest === '' && m === 'GET') {
    const head = headOf(state);
    const dest = headOf(state, state.destination);
    return [200, {
      id: state.number, state: state.prState, title: state.title, description: state.description,
      source: { branch: { name: state.source }, commit: { hash: head.slice(0, 12) } },
      destination: { branch: { name: state.destination }, commit: { hash: dest.slice(0, 12) } },
      close_source_branch: false, participants: [],
      links: { html: { href: `https://bitbucket.example.invalid/${state.ws}/${state.slug}/pull-requests/${state.number}` } },
    }];
  }
  if (rest === '' && m === 'PUT') {
    const j = JSON.parse(body || '{}');
    if (j.destination) return forbidden('change destination');
    if (typeof j.description === 'string') { state.description = j.description; saveState(stateFile, state); log({ op: 'description' }); }
    return [200, {}];
  }
  if (['/approve', '/request-changes', '/merge', '/decline'].includes(rest)) return forbidden(rest.slice(1));

  if (rest === '/comments' && m === 'GET') {
    const pagelen = Math.min(Number(url.searchParams.get('pagelen') || 10), 100);
    const page = Number(url.searchParams.get('page') || 1);
    const all = state.comments;
    const values = all.slice((page - 1) * pagelen, page * pagelen).map((c) => commentJson(state, c, false));
    const out = { pagelen, page, size: all.length, values };
    if (page * pagelen < all.length) out.next = `${base}${prPath}/comments?pagelen=${pagelen}&page=${page + 1}`;
    return [200, out];
  }
  if (rest === '/comments' && m === 'POST') {
    let j;
    try { j = JSON.parse(body); } catch { return [400, { type: 'error', error: { message: 'Invalid JSON' } }]; }
    const raw = j?.content?.raw;
    if (typeof raw !== 'string' || !raw.trim()) return [400, { type: 'error', error: { message: 'content.raw is required', fields: { content: ['required'] } } }];
    let fields = { body: raw, kind: j.inline ? 'inline' : 'general' };
    if (j.inline) fields = { ...fields, path: j.inline.path, line: j.inline.to ?? j.inline.from ?? null };
    if (j.parent) {
      const parent = state.comments.find((c) => c.id === j.parent.id);
      if (!parent) return [400, { type: 'error', error: { message: 'parent not found' } }];
      if (rootOf(state, parent).deleted) log({ op: 'violation', what: 'reply to a deleted root', id: parent.id });
      fields = { ...fields, parent: parent.id, kind: parent.kind, path: parent.path, line: parent.line };
    }
    const c = addComment(state, fields);
    saveState(stateFile, state);
    log({ op: j.parent ? 'reply' : 'comment', id: c.id, parent: c.parent, body: raw });
    return [201, commentJson(state, c, true)];
  }
  const one = rest.match(/^\/comments\/(\d+)(\/resolve)?$/);
  if (one) {
    const c = state.comments.find((x) => x.id === Number(one[1]));
    if (!c) return [404, { type: 'error', error: { message: 'Comment not found' } }];
    if (!one[2]) {
      if (m === 'GET') return [200, commentJson(state, c, true)];
      return forbidden(m === 'DELETE' ? 'delete comment' : 'edit comment');
    }
    if (m === 'DELETE') {
      c.resolved = false; saveState(stateFile, state); log({ op: 'unresolve', id: c.id }); return [204, null];
    }
    if (m !== 'POST') return [405, { type: 'error', error: { message: 'Method not allowed' } }];
    if (req.headers['content-type'] && !body) return [400, { type: 'error', error: { message: 'Bad request' } }];
    if (c.parent) return [400, { type: 'error', error: { message: 'Only top-level comments can be resolved' } }];
    if (c.deleted) { log({ op: 'violation', what: 'resolve a deleted root', id: c.id }); return [404, { type: 'error', error: { message: 'Comment not found' } }]; }
    if (c.resolved) return [409, { type: 'error', error: { message: 'Comment is already resolved' } }];
    if (!repliedAfterOthers(state, c)) log({ op: 'violation', what: 'resolve before reply', id: c.id });
    c.resolved = true;
    c.resolvedAt = new Date().toISOString();
    saveState(stateFile, state);
    log({ op: 'resolve', id: c.id });
    return [200, { type: 'comment_resolution', created_on: c.resolvedAt }];
  }
  if (rest === '/statuses' && m === 'GET') return [200, { pagelen: 50, values: [] }];
  if (rest === '/diffstat' && m === 'GET') {
    const out = execFileSync('git', ['diff', '--numstat', `${state.destination}...${state.source}`], { cwd: state.bare, encoding: 'utf8', windowsHide: true });
    const values = out.split('\n').filter(Boolean).map((l) => {
      const [a, d, f] = l.split('\t');
      return { status: 'modified', old: { path: f }, new: { path: f }, lines_added: Number(a), lines_removed: Number(d) };
    });
    return [200, { pagelen: 500, values }];
  }
  log({ op: 'unsupported', method: m, path: p });
  return [404, { type: 'error', error: { message: 'Not found' } }];
}

export function startBitbucket(stateFile, { idleMs = 45 * 60000 } = {}) {
  let timer;
  const server = http.createServer((req, res) => {
    clearTimeout(timer);
    timer = setTimeout(() => server.close(), idleMs);
    const chunks = [];
    req.on('data', (d) => chunks.push(d));
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8');
      let status, json;
      try { [status, json] = handle(stateFile, req, body, `http://127.0.0.1:${server.address().port}`); }
      catch (e) { status = 500; json = { type: 'error', error: { message: String(e.message) } }; }
      appendLog(stateFile, { host: 'bitbucket', op: 'request', method: req.method, path: req.url, status });
      res.writeHead(status, json === null ? {} : { 'Content-Type': 'application/json' });
      res.end(json === null ? '' : JSON.stringify(json));
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const base = `http://127.0.0.1:${server.address().port}`;
      timer = setTimeout(() => server.close(), idleMs);
      resolve({ base, port: server.address().port, close: () => new Promise((r) => { clearTimeout(timer); server.close(() => r()); }) });
    });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const stateFile = path.resolve(process.argv[2]);
  const i = process.argv.indexOf('--idle-min');
  const idleMs = (i > 0 ? Number(process.argv[i + 1]) : 45) * 60000;
  const srv = await startBitbucket(stateFile, { idleMs });
  fs.writeFileSync(path.join(path.dirname(stateFile), 'port'), String(srv.port));
  fs.writeFileSync(path.join(path.dirname(stateFile), 'pid'), String(process.pid));
  process.stdout.write(`${srv.base}\n`);
}
