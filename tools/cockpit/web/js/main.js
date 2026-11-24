// Page shell: loads the snapshot, follows the live stream, routes, renders, and owns every DOM event.
import { inboxOf, newMoves } from '../../shared/inbox.mjs';
import { newlyNeeding, seenKey } from '../../shared/orchestrate.mjs';
import { LIGHT_WORDS } from '../../shared/vocab.mjs';
import { launchOptions, sessionAudit, taskTokens } from './api.js';
import { ago } from './clock.js';
import { nowInbox, sesName, sessionAsks } from './derive.js';
import { html } from './html.js';
import { jumpTarget } from './search.js';
import { S, readMarks, readSet, saveMarks, saveSet, store } from './state.js';
import { compactOn, enterFocus, focusKey, focusTarget, goTo, markSeen, skip } from './ui/focus-flow.js';
import { trackerRefresh } from './ui/flowboard.js';
import { selections, tfClear, tfMore, tfOpen, tfPick, tfSaved } from './ui/taskfilters.js';
import { ownerClear, ownerMark, ownerMine, ownerPick, ownerRole } from './ui/ownership.js';
import { linkMark } from './ui/linking.js';
import { href } from './ui/parts.js';
import { driveAction, driveDraft, driveJob, driveJobs, driveListeners, loadDrive, setDriveOrca } from './ui/drive.js';
import { agentRows, agentsBulk, bulkReach, bulkTargets, pickAgent, setAgentFilter, setAgentsNote } from './ui/agents.js';
import { plural } from '../../shared/format.mjs';
import { liveDriveChanged, liveJump, liveMount, liveScrolled, liveToggle } from './ui/live.js';
import { alertPick, launchInput, launchPick, launchRun, launchStart, launchText, startGo, startRun } from './ui/launch.js';
import { dialogClose, dialogInput, dialogPick, dialogRun, dialogState, dialogStatus, dialogText, dialogVscode, openStart, startDialog } from './ui/startdialog.js';
import { openAction, postJson, replyAction, replyDraft } from './ui/reply.js';
import { orcaShow } from './ui/runline.js';
import { moveSays } from './ui/orchestrate.js';
import { redirectOf, route } from './routes.js';
import { rail } from './views/rail.js';

let orcaAsked = false; // plan 063 S7: /api/launch is read once per page for Orca

const $ = (s) => document.querySelector(s);

async function load() {
  try {
    const r = await fetch('/api/snapshot', { cache: 'no-store' });
    const s = await r.json();
    if (!r.ok) { setLive(false, 'no snapshot'); $('#main').innerHTML = html`<div class="notice">The server could not read the stores yet: ${
      s.error ?? r.status}</div>`; return; }
    if (s.version !== S.version) { S.runs.clear(); S.sessions.clear(); }
    S.snap = s; S.version = s.version; S.loadedAt = Date.now();
    await loadDrive(); // plan 038: the sessions the cockpit drives, for Now and the cards
    // Plan 063 S7: whether Orca is on the machine, so a driven session offers Follow in Orca.
    if (!orcaAsked) { orcaAsked = true; launchOptions().then((o) => { setDriveOrca(o?.orca); if (o?.error) orcaAsked = false; }); }
    notifyNew();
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
let focusShown = null; // the focus mode's item last on screen

// A redraw replaces #main and would close an open menu under the hand (plan 030): it waits until the menu closes.
const menuOpen = () => Boolean(document.querySelector('#main wa-dropdown[open]'));
let menuClosing = false; // from its wa-hide to its wa-after-hide: a redraw then gives the keyboard back to its trigger

// An answer read behind the page landed: draw it, or leave it for later while the owner types or reads a file.
S.redraw = () => {
  const ae = document.activeElement;
  if ((ae && $('#main').contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) || !$('#drawer').hidden) { S.pending = true; return; }
  render();
};

async function render() {
  if (!S.snap) return;
  if (menuOpen() || S.dragging) { S.pending = true; return; } // a redraw would drop the card under the hand
  const closing = menuClosing;
  S.pending = false;
  const seq = ++renderSeq;
  document.body.classList.toggle('calm', !S.details);
  document.body.classList.toggle('compact', compactOn(location.hash, S.focusFrom));
  $('#details').setAttribute('aria-pressed', String(S.details));
  // Plan 023 slice 7: an old route's address becomes the new one, without a history entry.
  const moved = redirectOf(location.hash);
  if (moved) history.replaceState(null, '', moved);
  const side = rail(location.hash || '#/');
  $('#rail').innerHTML = side.nav;
  $('#q-list').innerHTML = html`${side.options}`;
  let markup;
  try { markup = await route(location.hash); } catch (e) { markup = html`<div class="notice">This view failed to render: ${e.message}</div>`; }
  if (seq !== renderSeq) return;
  if (menuOpen()) { S.pending = true; return; } // it opened while the view was being built
  if (S.snap.error) markup = html`<div class="notice" role="status">Showing the last good snapshot (${ago(S.snap.generated)}): ${S.snap.error}</div>${markup}`;
  const y = window.scrollY;
  const focused = document.activeElement?.closest?.('.oline')?.dataset.row;
  const keyed = document.activeElement?.closest?.('#main [data-key]')?.dataset.key;
  const onTitle = Boolean(document.activeElement?.matches?.('#main h1[tabindex]'));
  const was = document.activeElement;
  const showing = was?.dataset?.show; // a reveal keeps the keyboard after it opens
  const inMain = Boolean(was && $('#main').contains(was));
  const outside = Boolean(was && was !== document.body && !inMain);
  // The panel's whole message keeps its place and the keyboard across a redraw, for the same turn only (plan 030).
  const reading = new Map([...$('#main').querySelectorAll('.md-msg[data-msg-key]')].map((b) => [b.dataset.msgKey, b.scrollTop]));
  const readKey = was?.matches?.('.md-msg[data-msg-key]') ? was.dataset.msgKey : null;
  const onMenu = Boolean(was?.matches?.('.tk-more') || (closing && (!was || was === document.body || was.closest?.('wa-dropdown'))));
  $('#main').innerHTML = markup;
  menuClosing = false; // the menu that was closing is gone, and its wa-after-hide with it
  $('#main').querySelectorAll('.md-msg[data-msg-key]').forEach((b) => { if (reading.get(b.dataset.msgKey)) b.scrollTop = reading.get(b.dataset.msgKey); if (b.dataset.msgKey === readKey) b.focus({ preventScroll: true }); });
  // A slotted trigger takes focus only once the kit has rendered its slot.
  if (onMenu) Promise.resolve($('#main .tk-menu')?.updateComplete).then(() => $('#main .tk-more')?.focus({ preventScroll: true }));
  // Plan 026 slice 3: the item on screen stays while it waits: a live update never swaps it under the operator's eyes.
  // Review 1: a new item takes the keyboard to its title; a redraw of the same one keeps the focus where it was.
  const onFocus = $('#main').querySelector('[data-focus-item]');
  const screen = onFocus?.dataset.focusItem ?? ($('#main').querySelector('.fgone') ? 'gone' : $('#main').querySelector('.fdone') ? 'done' : null);
  if (onFocus) { S.focusId = screen; S.focusAt = Number(onFocus.dataset.focusAt) || 0; }
  const title = () => $('#main').querySelector('h1[tabindex]')?.focus({ preventScroll: true });
  const goes = focusTarget({ screen, shown: focusShown, onTitle, keyed, inMain, outside });
  focusShown = screen;
  const control = goes === 'keyed' && $('#main').querySelector(`[data-key="${CSS.escape(keyed)}"]`);
  if (control) control.focus({ preventScroll: true });
  else if (goes && (goes === 'title' || screen)) title();
  // The place is announced from outside the redrawn page, so a screen reader hears each change (review 2).
  const place = onFocus ? `${$('#main .fsection')?.textContent}, ${$('#main .fprog-n')?.textContent}` : '';
  if ($('#focus-live').textContent !== place) $('#focus-live').textContent = place;
  window.scrollTo(0, y);
  if (focused) document.querySelector(`.oline[data-row="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  if (showing) $('#main').querySelector(`[data-show="${CSS.escape(showing)}"]`)?.focus({ preventScroll: true });
  $('#tip').hidden = true;
  showNeeds();
  liveMount(); // the Live tab's stream takes its feed and scroll back, and only it is polled
}

// --- keeping an eye (plan 016 D6): the count in the tab title and icon, a notification when a session starts needing
// the owner, seen marks dropped once their session's state changed. -------------------------------------------------
const TITLE = document.title;
const ICON = $('link[rel="icon"]')?.href ?? '';
const badgeIcon = (n) => `data:image/svg+xml,${encodeURIComponent([
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#2a78d6"/>',
  '<circle cx="16" cy="16" r="7" fill="none" stroke="white" stroke-width="3"/><circle cx="23" cy="9" r="9" fill="#d63a2a"/>',
  `<text x="23" y="13.5" font-size="13" font-family="sans-serif" font-weight="700" fill="white" text-anchor="middle">${n > 9 ? '9+' : n}</text></svg>`,
].join(''))}`;

function showNeeds() {
  const live = new Set(S.snap.sessions.filter((x) => x.live).map(seenKey));
  const kept = [...S.seenMarks].filter((k) => live.has(k));
  if (kept.length !== S.seenMarks.size) { S.seenMarks = new Set(kept); saveSet('cockpit.seenMarks', S.seenMarks); }
  const n = nowInbox().counts.answer; // plan 023: the rail's badge and Now's header, the same number
  document.title = n ? `(${n}) ${TITLE}` : TITLE;
  const icon = $('link[rel="icon"]');
  if (icon) icon.href = n ? badgeIcon(n) : ICON;
}

/** A browser notification per session that started needing the owner since the last snapshot (seen marks ignored:
 *  they hide a need from the count, they do not change the session's state). Opt-in, this browser only. */
function notifyNew() {
  // Plan 044 slice 3: the inbox's own orchestrate(), so a ticket move is announced like a session (shared/inbox.mjs).
  const box = inboxOf(S.snap, {});
  const fresh = newlyNeeding(S.orch, box.orch);
  const moved = newMoves(S.moveBox, box);
  S.orch = box.orch; S.moveBox = box;
  if (!S.notify || globalThis.Notification?.permission !== 'granted') return;
  for (const r of fresh.slice(0, 3)) {
    const n = new Notification(`${sesName(r.session)}: ${LIGHT_WORDS[r.light]?.[2] ?? r.light}`, { body: sessionAsks(r.session, 140), tag: r.id });
    n.onclick = () => { window.focus(); location.hash = href.session(r.id); n.close(); };
  }
  for (const m of moved.slice(0, Math.max(0, 3 - fresh.length))) {
    const n = new Notification(`${m.row.subject}: your move`, { body: moveSays(m), tag: m.id });
    n.onclick = () => { window.focus(); location.hash = href.ticket(m.row.project, m.row.subject); n.close(); };
  }
}
window.addEventListener('hashchange',
  (e) => { if ((location.hash || '').startsWith('#/focus')) enterFocus(new URL(e.oldURL).hash); S.show.clear(); S.page = {}; $('#rail').classList.remove('open'); render().then(() => { window.scrollTo(0, 0); ($('#main').querySelector('h1[tabindex]') ?? $('#main')).focus({ preventScroll: true }); }); });
document.addEventListener('focusout',
  (e) => { if (S.pending && $('#main').contains(e.target)) setTimeout(() => { if (!/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '')) render(); }, 0); });

// Clicks: one entry per data-* attribute the markup carries (data-open-session → openSession), checked in this order.
// An action returns true when the page must render again.
const ACTIONS = {
  page: (t) => { const i = t.dataset.page.lastIndexOf('|'); S.page[t.dataset.page.slice(0, i)] = Number(t.dataset.page.slice(i + 1)); return true; },
  openSession: (t) => { openAction(t); },
  trackerRefresh: () => { trackerRefresh({ redraw: render }); },
  // Plan 063 S6: a run's worktree named in Orca and its session followed there; the button says what happened.
  orcaShow: (t) => { orcaShow(t, { post: postJson }); },
  // Continue a session (plan 017): the card redraws itself, never the page.
  replyPick: (t) => { replyAction(t); },
  replyQuick: (t) => { replyAction(t); },
  replyVscode: (t) => { replyAction(t); },
  replySend: (t) => { replyAction(t); },
  replyStop: (t) => { replyAction(t); },
  // Drive a session (plan 038): the panel redraws itself, never the page.
  driveSend: (t) => { driveAction(t); liveJump(); },
  driveInterrupt: (t) => { driveAction(t); },
  driveStop: (t) => { driveAction(t); },
  driveTakeover: (t) => { driveAction(t); },
  driveHandback: (t) => { driveAction(t); liveJump(); },
  driveTakeback: (t) => { driveAction(t); liveJump(); }, // plan 041 slice 5: the cockpit takes a session open in VS Code
  driveOrca: (t) => { driveAction(t); }, // plan 063 S7: a tab in Orca prints the session
  // Plan 049: the Agents tab: a filter, a pick, and one action on every picked agent driven here, after a confirm.
  agentFilter: (t) => { setAgentFilter(t.dataset.agentFilter); return true; },
  agentPick: (t) => { pickAgent(t.dataset.agentPick); return true; },
  agentsBulk: (t) => {
    const kind = t.dataset.agentsBulk;
    const rows = bulkTargets(agentRows({ jobs: driveJobs(), sessions: S.snap.sessions ?? [], alerts: S.snap.alerts ?? [] }));
    const reach = bulkReach(kind, rows); // the count the dialog states is the count the action reaches (review 1)
    if (!reach.length || !window.confirm(`${kind === 'stop' ? 'Stop' : 'Interrupt'} ${plural(reach.length, 'agent')} driven here?`)) return false;
    setAgentsNote(kind === 'stop' ? 'Stopping…' : 'Interrupting…');
    agentsBulk(kind, rows, { post: postJson })
      .then((r) => { setAgentsNote(`${r.done} done${r.failed.length ? `; not done, still picked: ${r.failed.map((x) => x.error).join('; ')}` : ''}`); })
      .then(loadDrive).then(render);
    return true;
  },
  // The Live tab: a tool group opened or closed, and the pill back to the bottom; the stream redraws itself.
  lvGroup: (t) => { liveToggle(t); },
  lvJump: () => { liveJump(); },
  launchFolder: (t) => { launchPick('folder', t.dataset.launchFolder); return true; },
  launchRun: () => { launchRun().then(render); return true; },
  // New session (plan 025): the form's state lives in ui/launch.js, so a redraw loses nothing.
  launchWindow: (t) => { launchPick('window', Number(t.dataset.launchWindow)); return true; },
  launchPlaybook: (t) => { launchPick('playbook', t.dataset.launchPlaybook); return true; },
  launchGo: () => { launchStart().then(render); return true; },
  // Plan 044: an alert's Send an agent fills New session; the owner picks the window and starts it there.
  sendAgent: (t) => { alertPick(t.dataset.sendAgent); location.hash = '#/new'; },
  // A card's play (owner, 2026-11-11): the start dialog asks the playbook and the prompt; it redraws itself, never the page.
  taskStart: (t) => { showStart(t.dataset.taskStart, t.dataset.taskCwd || null); },
  dlgPlaybook: (t) => { dialogPick('playbook', t.dataset.dlgPlaybook); drawDialog(); },
  dlgFolder: (t) => { dialogPick('folder', t.dataset.dlgFolder); drawDialog(); },
  dlgMore: () => { dialogPick('more'); drawDialog(); },
  dlgOthers: () => { dialogPick('others'); drawDialog(); },
  dlgScope: (t) => { dialogPick('scope', t.dataset.dlgScope); drawDialog(); }, // plan 063 S7: a subtask in or out of scope
  dlgRun: () => { const p = dialogRun(); drawDialog(); p.then(() => { drawDialog(); render(); }); },
  dlgVscode: () => { const p = dialogVscode(); drawDialog(); p.then(() => { drawDialog(); render(); }); },
  dlgClose: () => { dialogClose(); drawDialog(); },
  // Each project's filters (owner, 2026-11-11): its own facets and saved filters; a pick narrows its cards only.
  tfPick: (t) => { tfPick(t.dataset.tfProject, t.dataset.tfKey, t.dataset.tfValue); S.page = {}; return true; },
  tfSaved: (t) => { tfSaved(t.dataset.tfProject, t.dataset.tfName); S.page = {}; return true; },
  tfClear: (t) => { tfClear(t.dataset.tfProject); S.page = {}; return true; },
  tfOpen: (t) => { tfOpen(t.dataset.tfProject); return true; },
  tfMore: (t) => { tfMore(t.dataset.tfProject, t.dataset.tfKey); return true; },
  // Whose work (plan 043): one group for the whole board; a mark goes to the task's Vault folder and shows on the next snapshot.
  ownerPick: (t) => { ownerPick(t.dataset.ownerPick); S.page = {}; return true; },
  ownerRole: (t) => { ownerRole(t.dataset.ownerRole); S.page = {}; return true; },
  ownerMine: () => { ownerMine(); S.page = {}; return true; },
  ownerClear: () => { ownerClear(); S.page = {}; return true; },
  ownerMark: (t) => { ownerMark(t.dataset.ownerProject, t.dataset.ownerSubject, t.dataset.ownerMark).then(load, render); return true; },
  linkClear: (t) => { linkMark(t.dataset.linkProject, t.dataset.linkClear, 'clear').then(load, render); return true; },
  startGo: () => { startGo().then(render); return true; },
  startRun: () => { startRun().then(render); return true; },
  seen: () => { store.set('cockpit.lastSeen', String(Date.now())); return true; },
  // Re-read before writing: another tab (the compact panel) may have changed the same set since this one loaded it.
  seenMark: (t) => {
    S.seenMarks = readSet('cockpit.seenMarks'); toggle(S.seenMarks, t.dataset.seenMark); saveSet('cockpit.seenMarks', S.seenMarks); return true;
  },
  // Mark all as seen (plan 023 slice 3): every line To review leaves the count until its state changes.
  seenAll: (t) => {
    S.seenMarks = readSet('cockpit.seenMarks'); for (const k of t.dataset.seenAll.split(' ').filter(Boolean)) S.seenMarks.add(k);
    saveSet('cockpit.seenMarks', S.seenMarks); return true;
  },
  // Recent only and resolved topics (owner request, 2026-11-08): a resolve mark is the time it was set (topics.mjs).
  // History (tasks quiet for horizonDays) and Recent only exclude each other: turning one on turns the other off.
  recent: () => { S.recent = !S.recent; store.set('cockpit.recent', S.recent ? '1' : '0'); if (S.recent) S.older = false; S.page = {}; return true; },
  history: () => {
    S.older = !S.older;
    if (S.older && S.recent) { S.recent = false; store.set('cockpit.recent', '0'); }
    S.page = {}; return true;
  },
  resolve: (t) => {
    S.resolved = readMarks('cockpit.resolved');
    // A button shows Reopen only while its mark holds; an outdated mark is replaced by a fresh one.
    if (t.getAttribute('aria-pressed') === 'true') S.resolved.delete(t.dataset.resolve); else S.resolved.set(t.dataset.resolve, Date.now());
    saveMarks('cockpit.resolved', S.resolved); return true;
  },
  notify: () => {
    const on = S.notify && globalThis.Notification?.permission === 'granted';
    if (on || !globalThis.Notification) { S.notify = false; store.set('cockpit.notify', '0'); return true; }
    Notification.requestPermission().then((p) => { S.notify = p === 'granted'; store.set('cockpit.notify', S.notify ? '1' : '0'); render(); });
  },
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
  show: (t) => { if (S.show.has(t.dataset.show)) S.show.delete(t.dataset.show); else S.show.add(t.dataset.show); return true; },
  station: (t) => { S.station = S.station === t.dataset.station ? null : t.dataset.station; return true; },
  dl: (t) => { const [k, v] = t.dataset.dl.split(':'); if (['dlScope', 'dlType', 'dlHolder', 'dlProject'].includes(k)) S[k] = v; return true; },
  group: (t) => { S.group = t.dataset.group; store.set('cockpit.group', S.group); return true; },
  // Plan 047: Work's two views and its one Filters panel; Clear filters puts every filter back to its default.
  view: (t) => { S.view = t.dataset.view === 'sessions' ? 'sessions' : 'tickets'; store.set('cockpit.workview', S.view); S.page = {}; window.scrollTo(0, 0); return true; },
  filters: () => { S.filtersOpen = !S.filtersOpen; return true; },
  filtersClear: () => {
    Object.assign(S, { repo: 'all', adhoc: false, older: false, recent: true, group: 'status', page: {} });
    store.set('cockpit.recent', '1'); store.set('cockpit.group', 'status'); ownerClear();
    for (const p of Object.keys(selections())) tfClear(p);
    return true;
  },
  pipeResult: (t) => { S.pipeResult = t.dataset.pipeResult; S.page.pipelines = 0; return true; },
  pipeProject: (t) => { S.pipeProject = t.dataset.pipeProject; S.pipeResult = 'all'; S.page.pipelines = 0; return true; },
  toggle: (t) => { S[t.dataset.toggle] = !S[t.dataset.toggle]; return true; },
  copy: (t) => { navigator.clipboard?.writeText(t.dataset.copy).then(() => { t.textContent = 'Copied'; }, () => { t.textContent = t.dataset.copy; }); },
  file: (t, e) => { e.preventDefault(); openFile(t.dataset.runid, t.dataset.file); },
  // Plan 026 slice 3: the focus mode moves through the queue; a skip sends the item to the end; seen leads to the next.
  focusGo: (t) => { goTo(t.dataset.focusGo); window.scrollTo(0, 0); return true; },
  focusSkip: (t) => { skip(t.dataset.focusSkip, t.dataset.focusThen); window.scrollTo(0, 0); return true; },
  focusSeen: (t) => { markSeen(t.dataset.focusSeen, t.dataset.focusThen); window.scrollTo(0, 0); return true; },
  // Plan 026: a queue step scrolls to its section, without a route change, and the keys go on from its first line.
  jump: (t) => {
    const section = document.getElementById(t.dataset.jump);
    section?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    section?.querySelector('.oline')?.focus({ preventScroll: true });
  },
};
function toggle(set, key) { if (set.has(key)) set.delete(key); else set.add(key); }
const ACTION_SELECTOR = Object.keys(ACTIONS).map((k) => `[data-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}]`).join(',');
document.addEventListener('click', (e) => {
  const t = e.target.closest(ACTION_SELECTOR);
  if (!t || t.disabled) return;
  const name = Object.keys(ACTIONS).find((k) => t.dataset[k] !== undefined);
  if (ACTIONS[name](t, e)) render();
});
// The kit's menu (plan 030): a click and the keyboard both raise wa-select. `el` says the result; a failed copy shows the
// text in the drawer, to copy by hand.
function copyFromMenu(text, el) {
  navigator.clipboard?.writeText(text).then(() => {
    if (!el) return;
    el.dataset.label ??= el.textContent;
    el.textContent = 'Copied';
    setTimeout(() => { el.textContent = el.dataset.label; }, 1500);
  }, () => { $('#drawer-title').textContent = 'Copy it from here'; $('#drawer-body').textContent = text; $('#drawer').hidden = false; });
}
document.addEventListener('wa-select', (e) => {
  const text = e.detail?.item?.dataset?.menuCopy;
  if (text !== undefined) copyFromMenu(text, e.target.querySelector?.('[slot="trigger"]'));
});
// The kit's files missing: its items are plain chips (kit.css), so the commands answer here, to a click and to Enter.
const bareItem = (e) => e.target.closest?.('wa-dropdown-item:not(:defined)[data-menu-copy]');
document.addEventListener('click', (e) => { const i = bareItem(e); if (i) copyFromMenu(i.dataset.menuCopy, i); });
document.addEventListener('keydown', (e) => { const i = e.key === 'Enter' && bareItem(e); if (i) copyFromMenu(i.dataset.menuCopy, i); });
// The redraw the menu held back runs when it closes, from here or from the focus leaving it.
document.addEventListener('wa-hide', (e) => { if (e.target.matches?.('wa-dropdown')) menuClosing = true; });
document.addEventListener('wa-after-hide', (e) => {
  if (!e.target.matches?.('wa-dropdown')) return;
  if (S.pending) render();
  menuClosing = false;
});
document.addEventListener('change', (e) => { if (e.target.dataset?.linkSubject && e.target.value) { linkMark(e.target.dataset.linkProject, e.target.dataset.linkSubject, e.target.value).then(load, render); return; } if (e.target.id === 'f-project') { S.project = e.target.value; S.repo = 'all'; render(); } if (e.target.id === 'f-repo') { S.repo = e.target.value; render(); } });
document.addEventListener('input', (e) => { if (e.target.id === 'f-q') S.q = e.target.value; if (e.target.dataset?.replyDraft) replyDraft(e.target); if (e.target.dataset?.driveDraft) driveDraft(e.target); if (e.target.dataset?.dlgPrompt) { dialogInput(e.target.value); $('#sdlg-preview').textContent = dialogText(); } if (e.target.dataset?.launchField) { launchInput(e.target); const preview = $('#launch-preview'); if (preview) preview.textContent = launchText() || ' '; } });
driveListeners.add(liveDriveChanged);
// Plan 049: the Agents tab redraws when a driven agent changes state (a stop, an interrupt, a turn that ended), not on
// every poll, so a pick or the keyboard keeps its place.
const agentStates = new Map();
driveListeners.add((id) => {
  const st = driveJob(id)?.state;
  if (agentStates.get(id) === st) return;
  agentStates.set(id, st);
  if ((location.hash || '').startsWith('#/agents')) S.redraw();
});
document.addEventListener('scroll', (e) => { if (e.target?.dataset?.lvStream) liveScrolled(e.target); }, true);
// Ctrl+Enter in a drive panel's box sends it (Enter stays a new line).
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || !e.target.dataset?.driveDraft) return;
  e.preventDefault();
  e.target.closest('[data-drive-card]')?.querySelector('[data-drive-send], [data-drive-handback], [data-drive-takeback]')?.click();
});
document.addEventListener('keydown',
  (e) => { if (e.key === 'Enter' && e.target.id === 'start-text') { e.preventDefault(); startGo().then(render); render(); } if (e.key === 'Enter' && e.target.id === 'f-q') { e.preventDefault(); S.q = e.target.value; e.target.blur(); render(); } if (e.key === 'Escape') { if (!$('#drawer').hidden) e.preventDefault(); closeDrawer(); } });
// Keys on Now (plan 016): j/k move between session lines, Enter opens the focused one in VS Code (else its page),
// x marks it seen. Never while typing in a field.
const LINE_KEYS = {
  j: (line, all) => all[Math.min(all.length - 1, all.indexOf(line) + 1)]?.focus(),
  k: (line, all) => all[Math.max(0, all.indexOf(line) - 1)]?.focus(),
  Enter: (line) => {
    // A line's one primary action first (the inbox), else Open in VS Code, else its page.
    const p = line?.querySelector('.oline-act .btn.primary');
    const b = line?.querySelector('[data-open-session]');
    if (p) p.click(); else if (b) openAction(b); else if (line) location.hash = href.session(line.dataset.row);
  },
  x: (line) => line?.querySelector('[data-seen-mark]')?.click(),
};
// The focus mode's keys (plan 026 slice 3): each is a button or link of the screen, named by its data-key.
document.addEventListener('keydown', (e) => {
  const key = focusKey(e, { hash: location.hash, drawerOpen: !$('#drawer').hidden });
  const b = key && document.querySelector(`#main [data-key="${CSS.escape(key)}"]`);
  if (b && !b.disabled) { e.preventDefault(); b.click(); }
});
document.addEventListener('keydown', (e) => {
  const tag = e.target.tagName ?? '';
  if (!LINE_KEYS[e.key] || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(tag)) return;
  if (e.key === 'Enter' && /^(BUTTON|A)$/.test(tag)) return; // a focused button or link keeps its own Enter
  const all = [...document.querySelectorAll('#main .oline')];
  const line = e.target.closest?.('.oline');
  if (!all.length || (!line && e.key !== 'j')) return;
  e.preventDefault();
  if (line) LINE_KEYS[e.key](line, all); else all[0].focus();
});
$('#details').addEventListener('click', () => { S.details = !S.details; store.set('cockpit.details', S.details ? '1' : '0'); render(); });

async function openFile(runId, rel) {
  $('#drawer-title').textContent = rel;
  $('#drawer-body').textContent = 'Loading…';
  $('#drawer').hidden = false;
  const r = await fetch(`/api/file?run=${encodeURIComponent(runId)}&path=${encodeURIComponent(rel)}`, { cache: 'no-store' });
  $('#drawer-body').textContent = await r.text(); // plain text, never HTML (CKP-NFR-05)
}
function closeDrawer() { $('#drawer').hidden = true; if (S.pending) render(); }

// The start dialog (owner, 2026-11-11): a card's play, or a drag of a pending card into In progress, opens it.
const dlg = $('#start-dialog');
// A redraw gives the keyboard back to the control that had it; the status line is never rebuilt, so it is announced.
const DLG_KEYS = ['dlgPlaybook', 'dlgFolder', 'dlgMore', 'dlgOthers', 'dlgScope', 'dlgRun', 'dlgVscode', 'dlgClose', 'dlgPrompt'];
function drawDialog() {
  const ae = document.activeElement;
  const had = dlg.contains(ae) ? DLG_KEYS.find((k) => ae.dataset?.[k] !== undefined) : null;
  const value = had ? ae.dataset[had] : null;
  $('#sdlg-body').innerHTML = String(startDialog()); // the html tag escapes every value (html.js)
  $('#sdlg-status').textContent = dialogStatus();
  if (had) [...dlg.querySelectorAll(`[data-${had.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}]`)].find((el) => el.dataset[had] === value)?.focus();
  if (dialogState().open && !dlg.open) dlg.showModal(); // a start under way that the owner closed shows its result
  if (!dialogState().open && dlg.open) dlg.close();
}
async function showStart(key, cwd = null) {
  if (!key) return;
  await openStart({ key, cwd });
  drawDialog();
  $('#sdlg-prompt')?.focus();
}
dlg.addEventListener('close', () => { dialogClose(); $('#sdlg-body').innerHTML = ''; $('#sdlg-status').textContent = ''; });
document.addEventListener('dragstart', (e) => {
  const card = e.target.closest?.('[data-drag-task]');
  if (!card) return;
  e.dataTransfer.setData('text/plain', card.dataset.dragTask);
  e.dataTransfer.effectAllowed = 'move';
  S.dragging = true;
  document.body.classList.add('dragging');
});
document.addEventListener('dragend', () => {
  S.dragging = false;
  document.body.classList.remove('dragging');
  for (const z of document.querySelectorAll('.drop-on')) z.classList.remove('drop-on');
  if (S.pending) render();
});
document.addEventListener('dragover', (e) => {
  const zone = S.dragging && e.target.closest?.('[data-drop]');
  if (!zone) return;
  e.preventDefault();
  zone.classList.add('drop-on');
});
document.addEventListener('dragleave', (e) => {
  const zone = e.target.closest?.('[data-drop]');
  if (zone && !zone.contains(e.relatedTarget)) zone.classList.remove('drop-on');
});
document.addEventListener('drop', (e) => {
  const zone = e.target.closest?.('[data-drop]');
  if (!zone) return;
  e.preventDefault();
  showStart(e.dataTransfer.getData('text/plain'));
});
$('#drawer-close').addEventListener('click', closeDrawer);
const tip = $('#tip');
const showTip = (el, x, y) => { const [first,
  ...rest] = el.dataset.tip.split('\n'); tip.replaceChildren(); const b = document.createElement('strong'); b.textContent = first; tip.append(b); if (rest.length) tip.append(document.createTextNode(`\n${rest.join('\n')}`)); tip.hidden = false; const r = tip.getBoundingClientRect(); tip.style.left = `${Math.max(8, Math.min(window.innerWidth - r.width - 8, x + 14))}px`; tip.style.top = `${Math.max(8, y - r.height - 10)}px`; };
document.addEventListener('pointermove', (e) => { const el = e.target.closest?.('[data-tip]'); if (el) showTip(el, e.clientX,
  e.clientY); else tip.hidden = true; });
// Plan 044: a focused element's tooltip is also its description, so a screen reader says it; a mark already named by
// its tooltip needs no second reading, and the description leaves with the focus (review 1).
document.addEventListener('focusin', (e) => { const el = e.target.closest?.('[data-tip]'); if (el) { const r = el.getBoundingClientRect(); showTip(el,
  r.left + r.width / 2, r.top); if (!el.hasAttribute('aria-label')) el.setAttribute('aria-describedby', 'tip'); } });
document.addEventListener('focusout', (e) => { const el = e.target.closest?.('[data-tip]'); if (el?.getAttribute('aria-describedby') === 'tip') el.removeAttribute('aria-describedby'); });
// Plan 044, review 1: the skip link moves the focus to the content. As a hash it would reach the router and open Now.
document.querySelector('.skip-link')?.addEventListener('click', (e) => { e.preventDefault(); $('#main').focus(); });

$('#search').addEventListener('submit', (e) => {
  e.preventDefault();
  const box = $('#q');
  const q = box.value.trim();
  if (!q || !S.snap) return;
  const to = jumpTarget(S.snap, q);
  // Plan 044: nothing found says so, and the query stays to be corrected.
  if (!to) { box.setCustomValidity(`Nothing matches "${q}": try a ticket key, part of a title or a session name.`); box.reportValidity(); return; }
  location.hash = to;
  box.value = '';
});
$('#q').addEventListener('input', () => $('#q').setCustomValidity(''));
$('#menu').addEventListener('click', () => $('#rail').classList.toggle('open'));

$('#theme').addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'light' : 'dark';
  store.set('cockpit.theme', document.documentElement.dataset.theme);
});
const savedTheme = store.get('cockpit.theme', '');
if (savedTheme) document.documentElement.dataset.theme = savedTheme;
// Seen marks set in another tab of the cockpit (the compact panel and the full page) show here too.
window.addEventListener('storage', (e) => {
  if (e.key === 'cockpit.seenMarks') S.seenMarks = readSet('cockpit.seenMarks');
  else if (e.key === 'cockpit.resolved') S.resolved = readMarks('cockpit.resolved');
  else if (e.key === 'cockpit.recent') { S.recent = store.get('cockpit.recent', '1') === '1'; if (S.recent) S.older = false; }
  else return;
  render();
});
load().then(connect);
