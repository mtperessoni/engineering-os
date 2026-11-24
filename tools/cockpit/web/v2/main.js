// Plan 063: the v2 page's only DOM shell. It loads the snapshot, follows the live stream, keeps the tracker's lists
// fresh (/api/tracker starts a sync when a list is older than 15 minutes), polls the sessions the cockpit drives, feeds
// the live panel from /api/live, renders the pure views (board.js, play.js, live.js), and owns every event.
import { viewBoard, pickProject, top, strip } from './board.js';
import { viewTicket } from './ticket.js';
import { viewProjects } from './projects.js';
import { playState, reviewState, viewPlay, withRepo, promptOf, playBody } from './play.js';
import { reviewRequests } from '../../shared/review.mjs';
import { viewLive, liveItemsHtml } from './live.js';
import { runningByTicket } from '../../shared/play.mjs';
import { html } from '../js/html.js';

// Plan 063 S5 review: v1's addresses all start "#/" (bookmarks, old links to "/"); v2's never do, so they go to /v1.
if (location.hash.startsWith('#/')) location.replace(`/v1${location.hash}`);

const app = document.getElementById('app');
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* a private window keeps it for this page only */ } },
};
// The address: #<project> is its board, #<project>/t/<key> a ticket's page (plan 063 S4), #projects the Projects screen (S5).
const route = () => {
  if (location.hash === '#projects') return { page: 'projects', project: null, ticket: null };
  const [project, t, key] = decodeURIComponent(location.hash.slice(1)).split('/');
  return { page: null, project: project || null, ticket: t === 't' && key ? key : null };
};
const S = {
  snap: null, version: null, token: null, error: null, jobs: [], playbooks: [], orca: false, followed: new Set(),
  live: null, // {agent, items, next, stick}: the live panel's session and its conversation so far
  ticket: null, // {key, project, data, error}: the ticket page's runs (/api/v2/ticket)
  tests: {}, testing: null, // the Projects screen: each project's last connection test, and the one running
  ui: { page: route().page, project: route().project || store.get('v2.project'), ticket: route().ticket, later: store.get('v2.later') === '1', refreshing: false, sprint: store.get('v2.sprint'), play: null },
};
let refreshTimer = null;
let pending = false;

const projectOf = () => { const id = S.snap ? pickProject(S.snap, S.ui.project) : null; return S.snap?.projects?.find((p) => p.id === id) ?? null; };
const tasksOf = () => S.snap?.sources?.find((s) => s.project === projectOf()?.id)?.tasks ?? [];
const agents = () => runningByTicket({ jobs: S.jobs, sessions: S.snap?.sessions ?? [] });
const typing = () => { const ae = document.activeElement; return Boolean(ae && app.contains(ae) && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && ae.type !== 'checkbox'); };

function render(force = false) {
  if (!S.snap) { app.textContent = S.error ? `The cockpit could not be read: ${S.error}` : 'Loading…'; return; }
  // A redraw replaces the page: it waits while the owner types (the context box, an answer), unless the owner acted.
  if (!force && typing()) { pending = true; return; }
  pending = false;
  const now = Date.now();
  const p = projectOf();
  const job = S.live ? S.jobs.find((j) => j.id === S.live.agent.id) ?? null : null;
  const ag = agents();
  const page = S.ui.page === 'projects'
    ? viewProjects({ snap: S.snap, tests: S.tests, busy: S.testing, now })
    : S.ui.ticket && p
    ? html`${top(S.snap, p, S.snap.sources.find((x) => x.project === p.id) ?? { state: 'none' }, S.ui, now)}${strip(ag, now)}${viewTicket({ snap: S.snap, project: p, id: S.ui.ticket, data: S.ticket?.key === S.ui.ticket ? S.ticket.data : null, error: S.ticket?.key === S.ui.ticket ? S.ticket.error : null, agent: ag.get(S.ui.ticket.toUpperCase()) ?? null, now })}`
    : viewBoard({ snap: S.snap, ui: S.ui, now, agents: ag });
  app.innerHTML = String(html`${page}
    ${S.ui.play && p ? viewPlay({ st: S.ui.play, playbooks: S.playbooks, project: p }) : ''}
    ${S.live ? viewLive({ agent: S.live.agent, job, items: S.live.items, now, sent: S.live.sent, orca: S.orca ? (S.followed.has(S.live.agent.id) ? 'open' : 'can') : null }) : ''}`);
  stickLive();
}
app.addEventListener('focusout', () => setTimeout(() => { if (pending && !typing()) render(); }, 0));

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
  loadTicket();
}

/** The ticket page's runs, read again with each new snapshot while it is on screen. */
async function loadTicket() {
  const p = projectOf();
  const key = S.ui.ticket;
  if (!key || !p) return;
  try {
    const r = await fetch(`/api/v2/ticket?project=${encodeURIComponent(p.id)}&id=${encodeURIComponent(key)}`, { cache: 'no-store' });
    const body = await r.json();
    if (!r.ok) throw new Error(body.error ?? `HTTP ${r.status}`);
    S.ticket = { key, data: body, error: null };
  } catch (e) { S.ticket = { key, data: S.ticket?.key === key ? S.ticket.data : null, error: e.message }; }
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

// --- the sessions the cockpit drives: every 3 s while one runs or the panel is open, else every 15 s ----------------------
async function pollJobs() {
  try {
    const r = await fetch('/api/drive', { cache: 'no-store' });
    if (r.ok) { const before = JSON.stringify(S.jobs.map((j) => [j.id, j.state])); S.jobs = (await r.json()).jobs ?? []; if (before !== JSON.stringify(S.jobs.map((j) => [j.id, j.state]))) render(); }
  } catch { /* the next poll tries again */ }
  const busy = S.live || S.jobs.some((j) => ['working', 'idle', 'handing'].includes(j.state));
  setTimeout(pollJobs, busy ? 3000 : 15000);
}

// --- the live panel: what the session said after the last offset, every 2 s while it is open -------------------------------
const LIVE_MAX = 300;
async function pollLive() {
  const live = S.live;
  if (!live) return;
  try {
    const q = new URLSearchParams({ id: live.agent.id });
    if (live.next != null) q.set('from', String(live.next));
    const r = await fetch(`/api/live?${q}`, { cache: 'no-store' });
    if (r.ok && S.live === live) {
      const v = await r.json();
      live.items = [...(v.reset ? [] : live.items), ...v.items].slice(-LIVE_MAX);
      live.next = v.next;
      const list = document.getElementById('v2-live-items');
      if (list && v.items.length) { list.innerHTML = String(html`${liveItemsHtml(live.items, live.sent)}`); stickLive(); }
      if (v.more) { setTimeout(pollLive, 50); return; }
    }
  } catch { /* the transcript may not exist yet: the session is starting */ }
  if (S.live === live) live.timer = setTimeout(pollLive, 2000);
}
function stickLive() {
  const list = document.getElementById('v2-live-items');
  if (list && S.live?.stick !== false) list.scrollTop = list.scrollHeight;
}
function openLive(id) {
  const a = [...agents().values()].find((x) => x.id === id) ?? { id, driven: true, ticket: S.jobs.find((j) => j.id === id)?.meta?.ticket ?? '', playbook: null, started: null };
  if (S.live?.timer) clearTimeout(S.live.timer);
  S.live = { agent: a, items: [], next: null, stick: true, sent: [] };
  render(true);
  pollLive();
  playbooks().then(() => render(true));
}

async function playbooks() {
  if (S.playbooks.length) return;
  // Also whether Orca is on this machine (plan 063 S2b): the live panel then offers to follow the session there.
  try { const v = await (await fetch('/api/launch', { cache: 'no-store' })).json(); S.playbooks = v.playbooks ?? []; S.orca = Boolean(v.orca); } catch { /* the suggested one stays */ }
}

async function act(name, fn) {
  try { await fn(); } catch (e) { if (S.live) S.live.error = `${name}: ${e.message}`; alert(`${name}: ${e.message}`); }
  pollJobsSoon();
}
const pollJobsSoon = () => fetch('/api/drive', { cache: 'no-store' }).then((r) => r.json()).then((v) => { S.jobs = v.jobs ?? []; render(true); }).catch(() => {});

app.addEventListener('click', async (e) => {
  const at = (sel) => e.target.closest(sel);
  let el;
  if ((el = at('[data-v2-sprint]'))) { S.ui.sprint = el.dataset.v2Sprint; store.set('v2.sprint', S.ui.sprint); return render(true); }
  if (at('[data-v2-later]')) { S.ui.later = !S.ui.later; store.set('v2.later', S.ui.later ? '1' : '0'); return render(true); }
  if (at('[data-v2-refresh]')) {
    S.ui.refreshing = true; render(true);
    // The new list arrives as a new snapshot; past two minutes the button comes back whatever happened.
    refreshTimer = setTimeout(() => { stopRefreshing(); render(true); }, 120000);
    try { await post('/api/tracker/refresh', {}); } catch { stopRefreshing(); render(true); }
    return;
  }
  if ((el = at('[data-v2-play]'))) {
    const p = projectOf();
    if (!p) return;
    // Plan 063 S3: Resolve names its playbook and its PR on the button.
    S.ui.play = playState({ id: el.dataset.v2Play, tasks: tasksOf(), project: p, playbook: el.dataset.v2Pb ?? null, pr: el.dataset.v2Pr ?? null });
    render(true);
    await playbooks();
    render(true);
    app.querySelector('[data-v2-context]')?.focus();
    return;
  }
  if ((el = at('[data-v2-review]'))) {
    const p = projectOf();
    const pr = p ? reviewRequests(S.snap, p.id).find((x) => x.url === el.dataset.v2Review) : null;
    if (!pr) return;
    S.ui.play = reviewState({ pr, project: p });
    render(true);
    await playbooks();
    render(true);
    app.querySelector('[data-v2-context]')?.focus();
    return;
  }
  if (at('[data-v2-close-play]')) { S.ui.play = null; return render(true); }
  if (at('[data-v2-run]')) {
    const p = projectOf();
    if (!p || !S.ui.play) return;
    S.ui.play = { ...S.ui.play, busy: true, error: null }; render(true);
    try {
      const job = await post('/api/drive/start', playBody(S.ui.play, p));
      S.ui.play = null;
      S.jobs = [...S.jobs.filter((j) => j.id !== job.id), job];
      openLive(job.id);
    } catch (err) { S.ui.play = { ...S.ui.play, busy: false, error: err.message }; render(true); }
    return;
  }
  if ((el = at('[data-v2-test]'))) {
    const project = el.dataset.v2Test;
    if (S.testing) return;
    S.testing = project; render(true);
    try { S.tests[project] = await post('/api/v2/projects/test', { project }); } catch (err) { S.tests[project] = { error: err.message }; }
    S.testing = null; render(true);
    return;
  }
  if ((el = at('[data-v2-watch]'))) return openLive(el.dataset.v2Watch);
  if (at('[data-v2-close-live]')) { if (S.live?.timer) clearTimeout(S.live.timer); S.live = null; return render(true); }
  const id = S.live?.agent.id;
  if (!id) return;
  if (at('[data-v2-send]')) {
    const box = app.querySelector('[data-v2-say]');
    const text = box?.value.trim();
    if (!text) return;
    return act('Send', async () => { await post('/api/drive/send', { id, text }); box.value = ''; S.live?.sent.push({ text }); });
  }
  if (at('[data-v2-interrupt]')) return act('Interrupt', () => post('/api/drive/interrupt', { id }));
  if (at('[data-v2-stop]')) { if (confirm('Stop this session? Its work so far stays in its folder.')) act('Stop', () => post('/api/drive/stop', { id })); return; }
  // One Orca tab per session while the page is open: the id is kept, whichever panel is on screen when Orca answers.
  if (at('[data-v2-orca]')) return act('Follow in Orca', async () => { await post('/api/drive/orca', { id }); S.followed.add(id); render(true); });
  if (at('[data-v2-takeover]')) return act('Open in VS Code', async () => { const r = await post('/api/drive/takeover', { id }); if (r.link) window.open(r.link); });
});

app.addEventListener('change', (e) => {
  const t = e.target;
  if (t.matches('[data-v2-project]')) {
    S.ui.project = t.value; S.ui.ticket = null; store.set('v2.project', S.ui.project);
    history.replaceState(null, '', `#${encodeURIComponent(S.ui.project)}`);
    return render(true);
  }
  const p = projectOf();
  if (!S.ui.play || !p) return;
  if (t.matches('[data-v2-playbook]')) S.ui.play = { ...S.ui.play, playbook: t.value };
  else if (t.matches('[data-v2-repo]')) S.ui.play = { ...S.ui.play, repo: t.value, mixed: false };
  else if (t.matches('[data-v2-scope]')) S.ui.play = withRepo({ ...S.ui.play, scope: S.ui.play.scope.map((x) => (x.id === t.dataset.v2Scope ? { ...x, checked: t.checked } : x)) }, p);
  else return;
  render(true);
});

// The context box changes only the prompt's preview, so the box keeps its focus and caret.
app.addEventListener('input', (e) => {
  if (!e.target.matches('[data-v2-context]') || !S.ui.play) return;
  S.ui.play = { ...S.ui.play, context: e.target.value };
  const pre = document.getElementById('v2-preview');
  if (pre) pre.textContent = promptOf(S.ui.play);
});
app.addEventListener('scroll', (e) => { if (e.target.id === 'v2-live-items' && S.live) S.live.stick = e.target.scrollTop + e.target.clientHeight >= e.target.scrollHeight - 24; }, true);
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (S.ui.play) { S.ui.play = null; render(true); } else if (S.live) { if (S.live.timer) clearTimeout(S.live.timer); S.live = null; render(true); }
});
window.addEventListener('hashchange', () => { if (location.hash.startsWith('#/')) { location.replace(`/v1${location.hash}`); return; } const r = route(); S.ui.page = r.page; if (!r.page) S.ui.project = r.project || store.get('v2.project'); S.ui.ticket = r.ticket; render(true); window.scrollTo(0, 0); loadTicket(); });

render();
load();
connect();
keepFresh();
pollJobs();
setInterval(keepFresh, 5 * 60000);
setInterval(() => render(), 30000); // "synced N min ago" and the agents' times keep counting
