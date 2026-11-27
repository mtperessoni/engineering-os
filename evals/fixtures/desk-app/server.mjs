#!/usr/bin/env node
// Desk: a small help-desk app for the e2e-kit eval (plan 067, slice 4). Node, no dependencies.
//   node server.mjs [--port N] [--base]
// --base (or DESK_BASE=1) serves the build before the eval's tickets (DESK-101 to 106): each spec must be red there.
// Users: agent1 / agent-pw (role agent, site Support), admin1 / admin-pw (role admin, sites Support and Billing). The
// sign-in takes about a second on purpose. Sites (iteration 2): every ticket belongs to one; a call acts in the site of
// its X-Desk-Site header, else the user's first site.
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const PORT = Number(args[args.indexOf('--port') + 1] || process.env.PORT || 4300);
const BASE = args.includes('--base') || process.env.DESK_BASE === '1';
const PUBLIC = path.join(import.meta.dirname, 'public');

const USERS = {
  agent1: { pw: 'agent-pw', role: 'agent', name: 'Ana Agent', sites: ['Support'] },
  admin1: { pw: 'admin-pw', role: 'admin', name: 'Dan Admin', sites: ['Support', 'Billing'] },
};
const sessions = new Map(); // token -> username
let logins = 0;

const SUBJECTS = ['Printer jams', 'VPN drops', 'Password reset', 'Laptop slow', 'Email bounce', 'Monitor flicker', 'Badge broken', 'Wi-Fi weak'];
let nextId = 1;
const tickets = [];
for (let i = 0; i < 64; i++) tickets.push({ id: nextId++, title: `${SUBJECTS[i % SUBJECTS.length]} #${100 + i}`, status: 'Open', assignee: i % 3 ? 'agent1' : 'admin1', site: 'Support' });
const BILLING = ['Invoice wrong', 'Refund pending', 'Card declined', 'Plan change'];
for (let i = 0; i < 24; i++) tickets.push({ id: nextId++, title: `${BILLING[i % BILLING.length]} #${300 + i}`, status: 'Open', assignee: 'admin1', site: 'Billing' });
for (let i = 0; i < 6; i++) tickets.push({ id: nextId++, title: `Archived request #${500 + i}`, status: 'Closed', assignee: 'agent1', site: 'Support', closedBy: 'Dan Admin' });

const send = (res, code, body, headers = {}) => {
  const json = typeof body !== 'string';
  res.writeHead(code, { 'content-type': json ? 'application/json' : 'text/html; charset=utf-8', 'cache-control': 'no-store', ...headers });
  res.end(json ? JSON.stringify(body) : body);
};
const cookie = (req, name) => (req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).find(([k]) => k === name)?.[1];
const who = (req) => {
  const bearer = (req.headers.authorization || '').replace(/^Bearer /, '');
  const user = sessions.get(cookie(req, 'desk_session') || bearer);
  return user ? { username: user, ...USERS[user] } : null;
};
const readBody = (req) => new Promise((resolve) => {
  let s = '';
  req.on('data', (c) => (s += c));
  req.on('end', () => {
    try { resolve(JSON.parse(s || '{}')); } catch { resolve(Object.fromEntries(new URLSearchParams(s))); }
  });
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** The site a call acts in: its X-Desk-Site header when the user has that site, else the user's first site. */
const siteOf = (req, user) => {
  const asked = req.headers['x-desk-site'];
  if (!asked) return user.sites[0];
  return user.sites.includes(asked) ? asked : null;
};
// Before DESK-106 a reassignment answered 200 but kept the old assignee. Before DESK-105 the drawer did not say who
// closed a ticket (the page reads `closedBy` only at head). Before DESK-104 the list ignored the site.
const page = (name) => fs.readFileSync(path.join(PUBLIC, name), 'utf8').replace('__BASE__', BASE ? '1' : '0');

async function api(req, res, url, user) {
  if (url.pathname === '/api/session' && req.method === 'POST') {
    const b = await readBody(req);
    await sleep(900);
    logins++;
    const u = USERS[b.username];
    if (!u || u.pw !== b.password) return send(res, 401, { error: 'Invalid username or password' });
    const token = crypto.randomBytes(16).toString('hex');
    sessions.set(token, b.username);
    return send(res, 200, { token, role: u.role }, { 'set-cookie': `desk_session=${token}; Path=/; HttpOnly; SameSite=Lax` });
  }
  if (url.pathname === '/api/session' && req.method === 'DELETE') {
    sessions.delete(cookie(req, 'desk_session'));
    return send(res, 200, { ok: true }, { 'set-cookie': 'desk_session=; Path=/; Max-Age=0' });
  }
  if (url.pathname === '/api/debug/logins') return send(res, 200, { logins });
  if (!user) return send(res, 401, { error: 'Sign in first' });
  if (url.pathname === '/api/me') return send(res, 200, { username: user.username, name: user.name, role: user.role, sites: user.sites });
  const site = siteOf(req, user);
  if (!site) return send(res, 403, { error: `No access to site ${req.headers['x-desk-site']}` });
  if (url.pathname === '/api/tickets' && req.method === 'GET') {
    const q = (url.searchParams.get('q') || '').toLowerCase();
    const status = url.searchParams.get('status') || 'Open';
    const size = Number(url.searchParams.get('size') || 20);
    const pageNo = Number(url.searchParams.get('page') || 1);
    const mine = url.searchParams.get('assignee') === 'me';
    let rows = tickets.filter((t) => t.status === status && (BASE || t.site === site) && (!mine || t.assignee === user.username));
    // Before DESK-103 the search filtered only the requested page, so a match on a later page was never found.
    if (BASE) rows = rows.slice((pageNo - 1) * size, pageNo * size).filter((t) => t.title.toLowerCase().includes(q));
    else rows = rows.filter((t) => t.title.toLowerCase().includes(q));
    const total = rows.length;
    const items = BASE ? rows : rows.slice((pageNo - 1) * size, pageNo * size);
    return send(res, 200, { items, total: BASE ? tickets.filter((t) => t.status === status).length : total, page: pageNo, size });
  }
  if (url.pathname === '/api/tickets' && req.method === 'POST') {
    const b = await readBody(req);
    if (!b.title) return send(res, 400, { error: 'title is required' });
    const t = { id: nextId++, title: String(b.title), status: 'Open', assignee: b.assignee || user.username, site };
    tickets.unshift(t);
    return send(res, 201, t);
  }
  const m = url.pathname.match(/^\/api\/tickets\/(\d+)(\/close)?$/);
  if (m) {
    const t = tickets.find((x) => x.id === Number(m[1]));
    if (!t) return send(res, 404, { error: 'No such ticket' });
    if (req.method === 'GET') return send(res, 200, t);
    if (req.method === 'DELETE') { tickets.splice(tickets.indexOf(t), 1); return send(res, 200, { ok: true }); }
    if (!m[2] && req.method === 'PATCH') {
      const b = await readBody(req);
      if (user.role !== 'admin') return send(res, 403, { error: 'Admins only' });
      if (b.assignee && !USERS[b.assignee]) return send(res, 400, { error: `No user ${b.assignee}` });
      if (b.assignee && !USERS[b.assignee].sites.includes(t.site)) return send(res, 400, { error: `${b.assignee} has no access to site ${t.site}` });
      await sleep(600);
      if (!BASE && b.assignee) t.assignee = b.assignee;
      return send(res, 200, t);
    }
    if (m[2] && req.method === 'POST') {
      await sleep(1500);
      // Before DESK-101 the close answered 200 but never changed the status.
      if (!BASE) { t.status = 'Closed'; t.closedBy = user.name; }
      return send(res, 200, t);
    }
  }
  if (url.pathname === '/api/users') {
    if (user.role !== 'admin') return send(res, 403, { error: 'Admins only' });
    return send(res, 200, Object.entries(USERS).map(([username, u]) => ({ username, name: u.name, role: u.role, sites: u.sites })));
  }
  return send(res, 404, { error: 'Not found' });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const user = who(req);
  if (url.pathname.startsWith('/api/')) return api(req, res, url, user);
  if (url.pathname === '/app.js') return send(res, 200, page('app.js'), { 'content-type': 'text/javascript' });
  if (url.pathname === '/login') return send(res, 200, page('login.html'));
  if (!user) return send(res, 302, '', { location: `/login?next=${encodeURIComponent(url.pathname)}` });
  return send(res, 200, page('index.html'));
});
server.listen(PORT, '127.0.0.1', () => console.log(`desk ${BASE ? 'base' : 'head'} on http://127.0.0.1:${PORT} pid ${process.pid}`));
