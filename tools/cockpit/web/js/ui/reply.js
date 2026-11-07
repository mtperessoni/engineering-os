// "Continue this session" (plan 017 slice 3): answer a session from the cockpit. A live VS Code session gets the
// answer typed into its tab (the owner presses Enter there); an ended one is resumed by the server, and its answer
// shows here. Where an answer goes is decided in shared/reply.mjs. This file keeps its own state (drafts, jobs, the
// token), so a redraw of the page every few seconds loses nothing; main.js routes the card's events here.
import { plural } from '../../../shared/format.mjs';
import { REPLY, continueMode, quickAnswers, replyLink } from '../../../shared/reply.mjs';
import { html } from '../html.js';
import { card, pill } from './parts.js';

const drafts = new Map(); // session id → the text being written
const jobs = new Map(); // session id → its latest job, as the server reports it
const windowAt = new Map(); // session id → when the click brought its VS Code window forward
const STEP_MS = 2 * 60000;
const POLL_MS = 1500;
let token = null;
let stale = false; // the server has no /api/control: it was started before plan 017 and must be restarted

/** Forget the token, so the next card or POST reads it again (a restarted server has a new one). */
export const forgetControl = () => { token = null; };

const JOB_PILL = { running: 'launched', done: 'ok', failed: 'fail', stopped: 'stopped' };

export function jobBody(j) {
  if (!j) return '';
  const state = j.state === 'running' ? `working${j.tools ? ` · ${plural(j.tools, 'tool call')}${j.last_tool ? `, last ${j.last_tool}` : ''}` : ''}`
    : j.state === 'done' ? 'answered' : j.state;
  return html`<div class="reply-job" id="reply-job-${j.id}"><div class="meta">${pill(JOB_PILL[j.state] ?? j.state, state)}${
    j.cost_usd != null ? html`<span class="sep">${j.cost_usd < 0.005 ? '<US$0.01' : `US$${j.cost_usd.toFixed(2)}`}</span>` : ''}${j.turns ? html`<span class="sep">${plural(j.turns, 'turn')}</span>` : ''}${
      j.state === 'running' ? html`<button class="chip" data-reply-stop="${j.id}" title="Stop the claude process the cockpit started">■ Stop</button>` : ''}</div>${
        j.text ? html`<blockquote class="tl-q"><span class="tl-ql">${j.state === 'running' ? 'It says' : 'Its answer'}</span>${j.text.length > 1500
          ? `${j.text.slice(0, 1499)}…` : j.text}</blockquote>` : ''}${j.denials ? html`<p class="reply-warn">${j.denials === 1 ? '1 tool call was denied'
            : `${j.denials} tool calls were denied`}: the resumed session runs in your default permission mode; open it in VS Code to approve.</p>` : ''}${
              j.error ? html`<p class="reply-warn">${j.error}</p>` : ''}</div>`;
}

/** The card's content in one wrapper per session (data-reply-card), whatever the mode, so a click or a finished job
 *  redraws it in place. */
export function replyBody(x, opts = {}) {
  return html`<div class="reply-in" data-reply-card="${x.id}">${replyInner(x, opts)}</div>`;
}

function replyInner(x, { draft = drafts.get(x.id) ?? '', job = jobs.get(x.id) ?? null, now = Date.now() } = {}) {
  const m = continueMode(x, { running: job?.state === 'running' });
  const why = `${m.why[0].toUpperCase()}${m.why.slice(1)}`;
  // Review 1 #6: opened in VS Code while the cockpit continues it, two processes write one history.
  const clash = job?.state === 'running' && x.live && x.entrypoint === 'claude-vscode'
    ? html`<p class="reply-warn">It is also open in VS Code now: two processes are writing this session. Stop the job here, or close its VS Code tab until the job ends.</p>` : '';
  if (m.mode === 'none') return html`<p class="muted m-0">${why}.</p>${clash}${jobBody(job)}`;
  const quick = quickAnswers(x.ask).map((a) => html`<button class="chip" data-reply-quick="${a.text}" data-reply-for="${x.id}" title="${a.title}">${a.text}</button>`);
  const second = m.mode === 'vscode' && x.open?.window && now - (windowAt.get(x.id) ?? -Infinity) < STEP_MS;
  const go = m.mode === 'here'
    ? html`<button class="chip on" data-reply-send="${x.id}" title="Resume this session in its folder with this answer; its reply shows here">▶ Continue here</button>`
    : html`<button class="chip on" data-reply-vscode="${x.id}" data-reply-window="${x.open?.window ?? ''}" title="${second ? 'Copies the answer and opens the session; paste it there and press Enter'
      : x.open?.window ? 'Brings its VS Code window forward; a second click copies the answer and opens the session' : 'Copies the answer and opens the session; paste it there and press Enter'}">${
        second ? '② Copy and open the session' : '↗ Copy and open in VS Code'}</button>`;
  return html`<div class="rchips">${quick}</div><textarea class="reply-box" data-reply-draft="${x.id}" rows="3" maxlength="${REPLY.maxChars}" placeholder="Your answer"
    aria-label="Your answer to this session">${draft}</textarea><div class="reply-go">${go}<span class="muted fs-12">${why}</span></div>${jobBody(job)}`;
}

/** The card, after asking the server once for the token and the jobs it holds (a reload keeps showing a job). */
export async function replyCard(x) {
  if (!token) await loadControl();
  const body = stale ? html`<p class="reply-warn">This cockpit server is older than the page and cannot continue sessions: restart the cockpit (stop its node process by PID, then <span class="mono">node tools/cockpit/serve.mjs</span>).</p>`
    : replyBody(x);
  return card('Continue this session', body, { cls: 'reply' });
}

async function loadControl() {
  try {
    const r = await fetch('/api/control', { cache: 'no-store' });
    stale = r.status === 404;
    if (!r.ok) return;
    const v = await r.json();
    token = v.token;
    for (const j of v.jobs ?? []) if (!jobs.has(j.session) || j.started > jobs.get(j.session).started) jobs.set(j.session, j);
    for (const j of jobs.values()) if (j.state === 'running') poll(j.id, j.session);
  } catch { /* the card still renders; a send reports the failure */ }
}

const textOf = (id) => String(drafts.get(id) ?? '').trim();
const vs = (u) => (/^vscode:\/\//.test(u ?? '') ? u : '');
const swap = (j) => { const el = document.getElementById(`reply-job-${j.id}`); if (el) el.outerHTML = String(jobBody(j)); else redrawCard(j.session); };
function redrawCard(id) {
  const el = document.querySelector(`[data-reply-card="${CSS.escape(id)}"]`);
  const x = currentSession(id);
  if (el && x) el.outerHTML = String(replyBody(x));
}
const sessions = new Map(); // session id → the record the card was last drawn from
const currentSession = (id) => sessions.get(id);

/** POST to the server with the start token. A restarted server has a new token: on a 403 read it again and retry once
 *  (review 1). */
export async function postJson(path, body, retry = true) {
  if (!token) await loadControl();
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Cockpit-Token': token ?? '' }, body: JSON.stringify(body) });
  if (r.status === 403 && retry) { forgetControl(); return postJson(path, body, false); }
  const v = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
  if (!r.ok) throw new Error(v.error ?? `HTTP ${r.status}`);
  return v;
}

function poll(jobId, session) {
  const tick = async () => {
    try {
      const r = await fetch(`/api/continue?id=${encodeURIComponent(jobId)}`, { cache: 'no-store' });
      // A restarted server no longer knows the job: forget it, so the card offers the box again (review 1).
      if (r.status === 404) { if (jobs.get(session)?.id === jobId) jobs.delete(session); redrawCard(session); return; }
      if (!r.ok) { setTimeout(tick, POLL_MS * 2); return; }
      const j = await r.json();
      jobs.set(session, j);
      swap(j);
      if (j.state === 'running') setTimeout(tick, POLL_MS); else redrawCard(session);
    } catch { setTimeout(tick, POLL_MS * 2); }
  };
  setTimeout(tick, POLL_MS);
}

/** Answer a session open in VS Code. The extension drops `prompt=` when the session's tab is already open ("Your prompt
 *  was not applied", extension 2.1.319; plan 018 P2), so the answer goes to the clipboard first, then the link opens the
 *  session (and fills the box when no tab held it). Plan 018 slice 2 replaces the link with its POST /api/open.
 *  Null when there is nothing to send. */
export async function openLive(id, text, { copy = (t) => navigator.clipboard.writeText(t), go = (u) => { location.href = u; } } = {}) {
  const link = replyLink(id, text);
  if (!link) return null;
  let copied = true;
  try { await copy(String(text).trim()); } catch { copied = false; }
  go(link);
  return { copied };
}

/** Remember the record a card was drawn from, so a click can redraw it without the page. */
export const remember = (x) => { sessions.set(x.id, x); };

/** The text being written in a card's box (main.js's input listener calls it). */
export const replyDraft = (el) => { drafts.set(el.dataset.replyDraft, el.value); };

/** A click on a card's button (main.js's ACTIONS call it for data-reply-quick, -vscode, -send and -stop). It redraws
 *  the card itself, never the page. */
export async function replyAction(t) {
    const d = t.dataset;
    if (d.replyQuick !== undefined) {
      drafts.set(d.replyFor, d.replyQuick);
      const box = document.querySelector(`[data-reply-draft="${CSS.escape(d.replyFor)}"]`);
      if (box) { box.value = d.replyQuick; box.focus(); }
      return;
    }
    if (d.replyVscode) {
      const id = d.replyVscode, win = vs(d.replyWindow);
      if (win && !(Date.now() - (windowAt.get(id) ?? -Infinity) < STEP_MS)) { windowAt.set(id, Date.now()); location.href = win; t.textContent = '② Type it into the session'; return; }
      const r = await openLive(id, textOf(id));
      if (!r) { t.textContent = 'Write an answer first'; return; }
      windowAt.delete(id);
      drafts.delete(id);
      t.textContent = r.copied ? 'Copied: paste it in the tab and press Enter' : 'Opened; copy failed, type the answer there';
      return;
    }
    if (d.replyStop) { t.disabled = true; try { await postJson('/api/continue/stop', { id: d.replyStop }); } catch (err) { t.textContent = err.message; } return; }
    if (d.replySend) {
      const id = d.replySend, text = textOf(id);
      if (!text) { t.textContent = 'Write an answer first'; return; }
      t.disabled = true; t.textContent = 'Starting…';
      try {
        const j = await postJson('/api/continue', { session: id, text });
        jobs.set(id, j); drafts.delete(id);
        redrawCard(id);
        poll(j.id, id);
      } catch (err) { t.disabled = false; t.textContent = `▶ Continue here (${err.message})`; }
    }
}
