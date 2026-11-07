// Page shell: loads the snapshot, follows the live stream, routes, renders, and owns every DOM event.
import { sessionAudit, taskTokens } from './api.js';
import { ago } from './clock.js';
import { subjectTitle } from './derive.js';
import { html } from './html.js';
import { S, store } from './state.js';
import { href, openInVsCode } from './ui/parts.js';
import { route } from './routes.js';
import { rail } from './views/rail.js';

const $ = (s) => document.querySelector(s);

async function load() {
  try {
    const r = await fetch('/api/snapshot', { cache: 'no-store' });
    const s = await r.json();
    if (!r.ok) { setLive(false, 'no snapshot'); $('#main').innerHTML = html`<div class="notice">The server could not read the stores yet: ${
      s.error ?? r.status}</div>`; return; }
    if (s.version !== S.version) { S.runs.clear(); S.sessions.clear(); }
    S.snap = s; S.version = s.version; S.loadedAt = Date.now();
    const ae = document.activeElement;
    if ((ae && $('#main').contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) || !$('#drawer').hidden) { S.pending = true; return; }
    render();
  } catch { setLive(false, 'snapshot failed'); }
}

function connect() {
  const es = new EventSource('/api/events');
  es.addEventListener('version', (e) => { setLive(true); if (e.data && e.data !== S.version) load(); });
  es.onopen = () => setLive(true);
  es.onerror = () => setLive(false, 'reconnecting');
}

function setLive(on, text) {
  S.connected = on;
  $('#live').className = `live ${on ? 'on' : 'off'}`;
  $('#live-text').textContent = text ?? (on ? `live · ${Math.max(0, Math.round((Date.now() - S.loadedAt) / 1000))} s` : 'offline');
}
setInterval(() => { if (S.connected) setLive(true); }, 1000);
let renderSeq = 0;

async function render() {
  if (!S.snap) return;
  S.pending = false;
  const seq = ++renderSeq;
  document.body.classList.toggle('calm', !S.details);
  $('#details').setAttribute('aria-pressed', String(S.details));
  const side = rail(location.hash || '#/');
  $('#rail').innerHTML = side.nav;
  $('#q-list').innerHTML = html`${side.options}`;
  let markup;
  try { markup = await route(location.hash); } catch (e) { markup = html`<div class="notice">This view failed to render: ${e.message}</div>`; }
  if (seq !== renderSeq) return;
  if (S.snap.error) markup = html`<div class="notice" role="status">Showing the last good snapshot (${ago(S.snap.generated)}): ${S.snap.error}</div>${markup}`;
  const y = window.scrollY;
  $('#main').innerHTML = markup;
  window.scrollTo(0, y);
  $('#tip').hidden = true;
}
window.addEventListener('hashchange',
  () => { S.pickRun = null; S.show.clear(); S.page = {}; $('#rail').classList.remove('open'); render().then(() => { window.scrollTo(0, 0); $('#main').focus({ preventScroll: true }); }); });
document.addEventListener('focusout',
  (e) => { if (S.pending && $('#main').contains(e.target)) setTimeout(() => { if (!/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '')) render(); }, 0); });

// Clicks: one entry per data-* attribute the markup carries (data-open-session → openSession), checked in this order.
// An action returns true when the page must render again.
const ACTIONS = {
  page: (t) => { const i = t.dataset.page.lastIndexOf('|'); S.page[t.dataset.page.slice(0, i)] = Number(t.dataset.page.slice(i + 1)); return true; },
  openSession: (t) => { openInVsCode(t); },
  seen: () => { store.set('cockpit.lastSeen', String(Date.now())); return true; },
  adays: (t) => { S.anaDays = Number(t.dataset.adays); S.page = {}; return true; },
  aby: (t) => { S.anaBy = t.dataset.aby; return true; },
  asort: (t) => { S.anaSort = t.dataset.asort; S.page['ana-tasks'] = 0; return true; },
  aoutcome: (t) => { S.anaOutcome = t.dataset.aoutcome; S.page['ana-tasks'] = 0; return true; },
  ekind: (t) => { S.eosKind = t.dataset.ekind; S.page['eos-assets'] = 0; return true; },
  // Read on request (a long transcript takes seconds): show "Reading…", then the answer.
  audit: (t) => { sessionAudit(t.dataset.audit).then(render); render(); },
  tasktok: (t) => { taskTokens(t.dataset.tasktok).then(render); render(); },
  sev: (t) => { S.sev = t.dataset.sev; return true; },
  range: (t) => { S.range = Number(t.dataset.range); return true; },
  run: (t) => { location.hash = href.run(t.dataset.run); },
  show: (t) => { if (S.show.has(t.dataset.show)) S.show.delete(t.dataset.show); else S.show.add(t.dataset.show); return true; },
  group: (t) => { S.group = t.dataset.group; store.set('cockpit.group', S.group); return true; },
  toggle: (t) => { S[t.dataset.toggle] = !S[t.dataset.toggle]; return true; },
  copy: (t) => { navigator.clipboard?.writeText(t.dataset.copy).then(() => { t.textContent = 'Copied'; }, () => { t.textContent = t.dataset.copy; }); },
  file: (t, e) => { e.preventDefault(); openFile(t.dataset.runid, t.dataset.file); },
};
const ACTION_SELECTOR = Object.keys(ACTIONS).map((k) => `[data-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}]`).join(',');
document.addEventListener('click', (e) => {
  const t = e.target.closest(ACTION_SELECTOR);
  if (!t || t.disabled) return;
  const name = Object.keys(ACTIONS).find((k) => t.dataset[k] !== undefined);
  if (ACTIONS[name](t, e)) render();
});
document.addEventListener('change', (e) => { if (e.target.id === 'f-project') { S.project = e.target.value; render(); } });
document.addEventListener('input', (e) => { if (e.target.id === 'f-q') S.q = e.target.value; });
document.addEventListener('keydown',
  (e) => { if (e.key === 'Enter' && e.target.id === 'f-q') { e.preventDefault(); S.q = e.target.value; e.target.blur(); render(); } if (e.key === 'Escape') closeDrawer(); });
$('#details').addEventListener('click', () => { S.details = !S.details; store.set('cockpit.details', S.details ? '1' : '0'); render(); });

async function openFile(runId, rel) {
  $('#drawer-title').textContent = rel;
  $('#drawer-body').textContent = 'Loading…';
  $('#drawer').hidden = false;
  const r = await fetch(`/api/file?run=${encodeURIComponent(runId)}&path=${encodeURIComponent(rel)}`, { cache: 'no-store' });
  $('#drawer-body').textContent = await r.text(); // plain text, never HTML (CKP-NFR-05)
}
function closeDrawer() { $('#drawer').hidden = true; if (S.pending) render(); }
$('#drawer-close').addEventListener('click', closeDrawer);
const tip = $('#tip');
const showTip = (el, x, y) => { const [first,
  ...rest] = el.dataset.tip.split('\n'); tip.replaceChildren(); const b = document.createElement('strong'); b.textContent = first; tip.append(b); if (rest.length) tip.append(document.createTextNode(`\n${rest.join('\n')}`)); tip.hidden = false; const r = tip.getBoundingClientRect(); tip.style.left = `${Math.max(8, Math.min(window.innerWidth - r.width - 8, x + 14))}px`; tip.style.top = `${Math.max(8, y - r.height - 10)}px`; };
document.addEventListener('pointermove', (e) => { const el = e.target.closest?.('[data-tip]'); if (el) showTip(el, e.clientX,
  e.clientY); else tip.hidden = true; });
document.addEventListener('focusin', (e) => { const el = e.target.closest?.('[data-tip]'); if (el) { const r = el.getBoundingClientRect(); showTip(el,
  r.left + r.width / 2, r.top); } });

$('#search').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $('#q').value.trim().toLowerCase();
  if (!q || !S.snap) return;
  const subj = S.snap.subjects.find((x) => (x.title ?? '').toLowerCase() === q || x.subject.toLowerCase() === q || `${x.project}/${x.subject}`.toLowerCase() === q);
  const ses = S.snap.sessions.find((x) => (x.name ?? '').toLowerCase() === q || x.id.startsWith(q));
  const part = S.snap.subjects.find((x) => subjectTitle(x).toLowerCase().includes(q) || x.subject.toLowerCase().includes(q));
  if (subj) location.hash = href.ticket(subj.project, subj.subject);
  else if (ses) location.hash = href.session(ses.id);
  else if (part) location.hash = href.ticket(part.project, part.subject);
  $('#q').value = '';
});
$('#menu').addEventListener('click', () => $('#rail').classList.toggle('open'));

$('#theme').addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'light' : 'dark';
  store.set('cockpit.theme', document.documentElement.dataset.theme);
});
const savedTheme = store.get('cockpit.theme', '');
if (savedTheme) document.documentElement.dataset.theme = savedTheme;
load().then(connect);
