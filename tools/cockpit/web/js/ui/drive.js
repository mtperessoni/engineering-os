// A session the cockpit drives (plan 038 slice 1): its live steps and its controls, inside the reply card that Now, Work
// and the session page already show, and in Now's "Driven from here". One writer at a time: the cockpit's process, or
// the VS Code tab after a take over. This file keeps the jobs the server reports and the drafts, so a redraw loses
// nothing; main.js routes the card's events here.
import { plural } from '../../../shared/format.mjs';
import { REPLY } from '../../../shared/reply.mjs';
import { html } from '../html.js';
import { href, pill } from './parts.js';
import { postJson } from './reply.js';

const jobs = new Map(); // session id → its job, as the server reports it
const drafts = new Map(); // session id → the message being written
const records = new Map(); // session id → the session record its card was last drawn with
const polling = new Set();
const POLL_MS = 1500;
const SHOW_STEPS = 6;
const OVER_MS = 30 * 60 * 1000; // Now keeps a finished one this long
const BUSY = new Set(['working', 'handing']);
let orca = false; // plan 063 S7: Orca is on this machine (/api/launch), so a session can be followed there
const inOrca = new Set(); // the sessions given an Orca tab while the page is open

/** Plan 063 S7: main.js says whether Orca is on the machine, from /api/launch. */
export function setDriveOrca(on) { orca = Boolean(on); }
const STATE = {
  working: ['busy', 'working'], idle: ['waiting', 'waiting for your message'], handing: ['launched', 'handing over to VS Code'],
  vscode: ['active', 'in VS Code'], stopped: ['stopped', 'stopped'], ended: ['ended', 'finished'], failed: ['fail', 'failed'],
};

/** Other views of a driven session's panel (the Live tab's header and composer): data-drive-view names one, and every
 *  redraw of the session draws it with its function. */
export const driveViews = new Map();
/** Called with a session id whenever the page learns its job anew (the Live tab follows its state). */
export const driveListeners = new Set();
const told = (id) => { for (const f of driveListeners) f(id); };
/** [pill state, words] of a job's state. */
export const driveState = (j) => STATE[j?.state] ?? ['unknown', j?.state ?? 'unknown'];

/** The jobs the page knows (tests and loadDrive set them). */
export function setDriveJobs(list) { jobs.clear(); for (const j of list ?? []) jobs.set(j.id, j); }
export function driveJob(id) { return jobs.get(id) ?? null; }
export function driveJobs() { return [...jobs.values()].sort((a, b) => String(a.started).localeCompare(String(b.started))); }

/** Whether Now lists it: while it runs or waits, while it is in VS Code, and for a while after it is over. */
export function driveShown(j, now = Date.now()) {
  if (!['stopped', 'ended', 'failed'].includes(j.state)) return true;
  return now - (Date.parse(j.ended ?? '') || 0) < OVER_MS;
}

const money = (v) => (v == null ? '' : v < 0.005 ? '<US$0.01' : `US$${v.toFixed(2)}`);
const folderName = (p) => String(p ?? '').split(/[\\/]/).filter(Boolean).at(-1) ?? '';
const STEP = { you: (t) => `You: ${t}`, text: (t) => `It says: ${t}`, tool: (t) => `Ran ${t}`, interrupted: () => 'Interrupted by you' };

function steps(j) {
  const list = (j.steps ?? []).slice(-SHOW_STEPS);
  if (!list.length) return '';
  return html`<ol class="drive-steps">${list.map((s) => html`<li class="drive-${s.kind}">${(STEP[s.kind] ?? ((t) => t))(s.text)}</li>`)}</ol>`;
}

function box(j, label) {
  return html`<textarea class="reply-box" data-drive-draft="${j.id}" rows="2" maxlength="${REPLY.maxChars}" placeholder="${label}" aria-label="${label}">${drafts.get(j.id) ?? ''}</textarea>`;
}

/** What a driven session does now, in one line. */
export function driveNow(j) {
  const [, word] = driveState(j);
  return j.state === 'working' ? `${word}${j.tools ? ` · ${plural(j.tools, 'tool call')}${j.last_tool ? `, last ${j.last_tool}` : ''}` : ''}${j.queued ? ` · ${plural(j.queued, 'message')} queued` : ''}` : word;
}

/** The panel of a driven session. x: its session record in the snapshot, when there is one (live or not). */
export function driveBody(j, x = null) {
  if (x) records.set(j.id, x);
  const [st] = driveState(j);
  const now = driveNow(j);
  const head = html`<div class="meta">${pill(st, now)}${j.cost_usd != null ? html`<span class="sep">${money(j.cost_usd)}</span>` : ''}<span class="sep" title="${j.cwd}">${folderName(j.cwd)}</span><a class="sep" href="#/live/${encodeURIComponent(j.id)}">Follow live</a>${
    x ? '' : html`<a class="sep" href="${href.session(j.id)}">Open its page</a>`}</div>`;
  return html`<div class="drive" data-drive-card="${j.id}">${head}${steps(j)}${driveDockBody(j, x)}</div>`;
}

/** The Live tab's composer: the panel's warnings and controls alone. */
export function driveDock(j, x = null) {
  if (x) records.set(j.id, x);
  return html`<div class="drive lv-dock-in" data-drive-card="${j.id}" data-drive-view="dock">${driveDockBody(j, x)}</div>`;
}
driveViews.set('dock', driveDock);

function driveDockBody(j, x) {
  const live = Boolean(x?.live);
  const warn = [
    j.denials ? html`<p class="reply-warn">${j.denials === 1 ? '1 tool call was denied' : `${j.denials} tool calls were denied`}: a session run from here cannot ask for permission yet; take it over in VS Code to approve.</p>` : '',
    j.error ? html`<p class="reply-warn">${j.error}</p>` : '',
  ];
  let controls;
  if (j.state === 'working' || j.state === 'idle') {
    controls = html`${box(j, j.state === 'working' ? 'A message for its next turn' : 'Your message')}<div class="reply-go">
      <button class="btn primary" data-drive-send="${j.id}" title="${j.state === 'working' ? 'It reads this when the turn at work ends' : 'Starts its next turn'}">▶ Send</button>${
      j.state === 'working' ? html`<button class="chip" data-drive-interrupt="${j.id}" title="Stop this turn; the session waits for your next message">⏸ Interrupt</button>`
        : html`<button class="chip" data-drive-takeover="${j.id}" title="The cockpit lets go and the session opens in its VS Code tab, with its whole history">↗ Take over in VS Code</button>`}
      <button class="chip" data-drive-stop="${j.id}" title="Stop the claude process the cockpit started">■ Stop</button>${
      orca ? html`<button class="chip" data-drive-orca="${j.id}" title="A tab in Orca, without the focus, prints this session live in its worktree once its run made one">${inOrca.has(j.id) ? 'In Orca' : 'Follow in Orca'}</button>` : ''}<span class="muted fs-12" role="status" data-drive-status="${j.id}"></span></div>`;
  } else if (j.state === 'handing') {
    controls = html`<p class="muted m-0">Ending its turn here, then opening it in VS Code…</p>`;
  } else if (live && x.entrypoint === 'claude-vscode') {
    controls = takeControls(x); // plan 041 slice 5 (review 1 #5): open in VS Code again, the cockpit takes it back
  } else if (live) {
    controls = html`<p class="muted m-0">It is open somewhere else. To bring it back here, close it there first: one writer at a time.</p>`;
  } else {
    controls = html`${box(j, 'Your message to take it back')}<div class="reply-go"><button class="btn primary" data-drive-handback="${j.id}" title="Resume this session here, steered from the cockpit">▶ Hand back to the cockpit</button><span class="muted fs-12" role="status" data-drive-status="${j.id}"></span></div>`;
  }
  return html`${warn}${controls}`;
}

/** Plan 041 slice 5: a session open in VS Code, taken by the cockpit: its tab there closes, then it resumes here with the
 *  message (takeback.mjs). Never mid-turn. Once taken, the drive panel replaces this one (its card and view). */
export function driveTakeDock(x) {
  records.set(x.id, x);
  return html`<div class="drive lv-dock-in" data-drive-card="${x.id}" data-drive-view="dock">${takeControls(x)}</div>`;
}

/** Take control of a session open in VS Code: a box and the button, refused mid-turn (at work, or on a prompt: review 1 #2). */
function takeControls(x) {
  const wait = x.status === 'busy' ? 'It is working in VS Code: take control once its turn ends, or interrupt it there.'
    : x.on_prompt ? 'It waits on a prompt in VS Code: answer it there first, then take control.' : '';
  return html`${wait ? html`<p class="muted m-0">${wait}</p>` : box({ id: x.id }, 'Your message: the cockpit takes the session and sends it')}<div class="reply-go"><button class="btn primary" data-drive-takeback="${x.id}"${wait ? html` disabled` : ''} title="Closes its tab in VS Code, then resumes it here, steered from the cockpit">▶ Take control here</button><span class="muted fs-12" role="status" data-drive-status="${x.id}"></span></div>
    <p class="muted fs-12 m-0">Take control closes its tab in VS Code and runs it from here, in the permission mode it had there. Take over in VS Code gives it back.</p>`;
}

/** The message being written (main.js's input listener calls it). */
export function driveDraft(el) { drafts.set(el.dataset.driveDraft, el.value); }

/** Every panel of the session (Now's section and its reply card can both show it). A panel whose box has the focus waits
 *  until the owner leaves it, so typing never loses its caret to a poll (review 1 #4, #7). */
function redraw(id) {
  const j = jobs.get(id);
  if (!j) return;
  for (const el of document.querySelectorAll(`[data-drive-card="${CSS.escape(id)}"]`)) {
    if (el.contains(document.activeElement) && document.activeElement?.tagName === 'TEXTAREA') {
      // Focus moving to the panel's own button (Send, Interrupt) must not replace it before its click lands: that button's
      // action redraws the panel itself (review 1 recheck).
      if (!el.dataset.driveLater) {
        el.dataset.driveLater = '1';
        const later = (e) => { if (el.contains(e.relatedTarget)) return; el.removeEventListener('focusout', later); setTimeout(() => redraw(id), 0); };
        el.addEventListener('focusout', later);
      }
      continue;
    }
    el.outerHTML = String((driveViews.get(el.dataset.driveView) ?? driveBody)(j, records.get(id) ?? null));
  }
}
const status = (id, text) => { const el = globalThis.document?.querySelector(`[data-drive-status="${CSS.escape(id)}"]`); if (el) el.textContent = text; };

function poll(id) {
  if (polling.has(id)) return;
  polling.add(id);
  const tick = async () => {
    try {
      const r = await fetch(`/api/drive?id=${encodeURIComponent(id)}`, { cache: 'no-store' });
      if (r.status === 404) { jobs.delete(id); polling.delete(id); return; } // a restarted server no longer drives it
      if (r.ok) { const j = await r.json(); jobs.set(id, j); redraw(id); told(id); if (!BUSY.has(j.state)) { polling.delete(id); return; } }
    } catch { /* the next tick tries again */ }
    setTimeout(tick, POLL_MS);
  };
  setTimeout(tick, POLL_MS);
}
const took = (j) => { jobs.set(j.id, j); redraw(j.id); told(j.id); if (BUSY.has(j.state)) poll(j.id); };

/** The jobs the server holds (each snapshot load calls it; a failure keeps what the page had). */
export async function loadDrive() {
  try {
    const r = await fetch('/api/drive', { cache: 'no-store' });
    if (!r.ok) return;
    const v = await r.json();
    setDriveJobs(v.jobs);
    for (const j of jobs.values()) if (BUSY.has(j.state)) poll(j.id);
  } catch { /* the cards still render */ }
}

/** A new driven session (New session's Run here): the page follows it at once. */
export async function driveStart(body, { post = postJson } = {}) {
  const j = await post('/api/drive/start', body);
  took(j);
  return j;
}

/** A click on a panel's button (main.js's ACTIONS route data-drive-*). It redraws the panel, never the page. */
export async function driveAction(t, { post = postJson, go = (u) => { location.href = u; } } = {}) {
  const d = t.dataset;
  const id = d.driveSend ?? d.driveInterrupt ?? d.driveStop ?? d.driveTakeover ?? d.driveHandback ?? d.driveTakeback ?? d.driveOrca;
  if (!id) return;
  if (d.driveOrca) {
    // One Orca tab per session while the page is open: the button says so on itself; the panel is not redrawn.
    t.disabled = true;
    t.textContent = 'Opening…';
    // The panel's poll may redraw the button meanwhile: the set and the status line hold the answer.
    if (inOrca.has(id)) return;
    inOrca.add(id);
    try { await post('/api/drive/orca', { id }); t.textContent = 'In Orca'; status(id, 'Following in Orca'); } catch (e) { inOrca.delete(id); t.textContent = 'Follow in Orca'; status(id, `Orca failed: ${e.message}`); }
    t.disabled = false;
    return;
  }
  const text = String(drafts.get(id) ?? '').trim();
  if ((d.driveSend || d.driveHandback || d.driveTakeback) && !text) { status(id, 'Write a message first'); return; }
  t.disabled = true;
  try {
    if (d.driveSend) { took(await post('/api/drive/send', { id, text })); drafts.delete(id); redraw(id); }
    else if (d.driveInterrupt) took(await post('/api/drive/interrupt', { id }));
    else if (d.driveStop) { await post('/api/drive/stop', { id }); poll(id); }
    else if (d.driveHandback) { took(await post('/api/drive/handback', { session: id, text })); drafts.delete(id); redraw(id); }
    else if (d.driveTakeback) { status(id, 'Closing its tab in VS Code…'); took(await post('/api/drive/takeback', { session: id, text })); drafts.delete(id); redraw(id); }
    else {
      status(id, 'Handing over to VS Code…');
      const r = await post('/api/drive/takeover', { id });
      took(r.job);
      // No window holds its folder (or code is missing): the extension's own link still resumes it, in the last window.
      if (r.error && r.link) { go(r.link); status(id, `Opened by its link: ${r.error}`); }
    }
  } catch (e) { t.disabled = false; status(id, e.message); }
}
