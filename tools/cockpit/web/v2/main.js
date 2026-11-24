// Plan 063 S1: the v2 page's only DOM shell. It loads the snapshot, follows the live stream, keeps the tracker's lists
// fresh (/api/tracker starts a sync when a list is older than 15 minutes), renders board.js, and owns every event.
import { viewBoard } from './board.js';

const app = document.getElementById('app');
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* a private window keeps it for this page only */ } },
};
const S = { snap: null, version: null, token: null, error: null, ui: { project: decodeURIComponent(location.hash.slice(1)) || store.get('v2.project'), later: store.get('v2.later') === '1', refreshing: false, sprint: store.get('v2.sprint') } };
let refreshTimer = null;

function render() {
  if (!S.snap) { app.textContent = S.error ? `The cockpit could not be read: ${S.error}` : 'Loading…'; return; }
  const ae = document.activeElement;
  const keep = ae && app.contains(ae) && ae.matches('select') ? ae.dataset : null;
  app.innerHTML = String(viewBoard({ snap: S.snap, ui: S.ui, now: Date.now() }));
  if (keep && 'v2Project' in keep) app.querySelector('[data-v2-project]')?.focus();
}

async function load() {
  try {
    const r = await fetch('/api/snapshot', { cache: 'no-store' });
    const body = await r.json();
    if (!r.ok) throw new Error(body.error ?? `HTTP ${r.status}`);
    const before = S.snap ? JSON.stringify(S.snap.sources?.map((s) => s.synced)) : null;
    S.snap = body; S.version = body.version ?? S.version; S.error = null;
    if (S.ui.refreshing && before !== JSON.stringify(body.sources?.map((s) => s.synced))) stopRefreshing();
  } catch (e) { S.error = e.message; }
  render();
}

function connect() {
  const es = new EventSource('/api/events');
  es.addEventListener('version', (e) => { if (e.data && e.data !== S.version) { S.version = e.data; load(); } });
}

/** The lists as the files have them; a list older than 15 minutes starts its sync on the server, hidden. */
const keepFresh = () => fetch('/api/tracker', { cache: 'no-store' }).catch(() => {});

async function post(path, body, retry = true) {
  if (!S.token) S.token = (await (await fetch('/api/control', { cache: 'no-store' })).json()).token;
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Cockpit-Token': S.token ?? '' }, body: JSON.stringify(body) });
  if (r.status === 403 && retry) { S.token = null; return post(path, body, false); }
  const v = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
  if (!r.ok) throw new Error(v.error ?? `HTTP ${r.status}`);
  return v;
}

function stopRefreshing() { S.ui.refreshing = false; clearTimeout(refreshTimer); }

const ACTIONS = {
  'v2-refresh': async () => {
    S.ui.refreshing = true; render();
    // The new list arrives as a new snapshot; past two minutes the button comes back whatever happened.
    refreshTimer = setTimeout(() => { stopRefreshing(); render(); }, 120000);
    try { await post('/api/tracker/refresh', {}); } catch { stopRefreshing(); render(); }
  },
  'v2-later': () => { S.ui.later = !S.ui.later; store.set('v2.later', S.ui.later ? '1' : '0'); render(); },
};

app.addEventListener('click', (e) => {
  const seg = e.target.closest('[data-v2-sprint]');
  if (seg) { S.ui.sprint = seg.dataset.v2Sprint; store.set('v2.sprint', S.ui.sprint); render(); return; }
  const el = e.target.closest('[data-v2-refresh], [data-v2-later]');
  if (!el) return;
  const name = el.hasAttribute('data-v2-refresh') ? 'v2-refresh' : 'v2-later';
  ACTIONS[name]();
});
app.addEventListener('change', (e) => {
  if (!e.target.matches('[data-v2-project]')) return;
  S.ui.project = e.target.value; store.set('v2.project', S.ui.project);
  history.replaceState(null, '', `#${encodeURIComponent(S.ui.project)}`);
  render();
});
window.addEventListener('hashchange', () => { S.ui.project = decodeURIComponent(location.hash.slice(1)) || null; render(); });

render();
load();
connect();
keepFresh();
setInterval(keepFresh, 5 * 60000);
setInterval(render, 30000); // "synced N min ago" keeps counting
