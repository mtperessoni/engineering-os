// "Continue this session" (plan 017 slice 3): answer a session from the cockpit. A live VS Code session gets the
// answer in the box of its tab (plan 025: the owner presses Enter there; without the bridge, copied and opened, plan 018); an ended one is resumed by the server, and its answer
// shows here. Where an answer goes is decided in shared/reply.mjs. This file keeps its own state (drafts, jobs, the
// token), so a redraw of the page every few seconds loses nothing; main.js routes the card's events here.
import { plural } from '../../../shared/format.mjs';
import { REPLY, continueMode, quickAnswers, replyLink, sheetAnswer, sheetChoices } from '../../../shared/reply.mjs';
import { html } from '../html.js';
import { driveBody, driveJob } from './drive.js';
import { card, pill } from './parts.js';

const drafts = new Map(); // session id → the text being written
const draftTurns = new Map(); // session id → the turn its draft was written on; a later turn keeps the text and warns (plan 026 review 2)
const jobs = new Map(); // session id → its latest job, as the server reports it
// session id → { since, p: { decision number: letter } } picked on its sheet (plan 023 slice 5). A pick holds for the turn
// it was made on (status_since): a new sheet starts with none (review 1 of slice 5).
const picks = new Map();
const decisionSets = new Map(); // session id → the decisions its card shows (shared/reply.mjs decisionsOf), set by remember
// A session without status_since (not open) keys its picks by its last activity instead; none at all, no pick holds.
const turnOf = (x) => x.status_since ?? x.last ?? null;
const turnKey = (x) => String(turnOf(x) ?? '');
const pickedOf = (x) => { const v = picks.get(x.id); return v && v.since != null && v.since === turnOf(x) ? v.p : {}; };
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

/** A row of letter buttons per decision of its sheet that offers lettered choices; the pick is shown. */
function sheetRows(x, picked, decisions) {
  return decisions.map((d) => html`<div class="rpick"><span class="rpick-n" title="${d.title}">${d.n}. ${d.title}</span>${d.choices.map((c) => html`<button class="chip${
    picked[d.n] === c.letter ? ' on' : ''}" data-reply-pick="${d.n}${c.letter}" data-reply-for="${x.id}" title="${c.text}${d.recommended === c.letter ? ' (recommended)' : ''}">${
    c.letter}) ${c.text}${d.recommended === c.letter ? ' ★' : ''}</button>`)}</div>`);
}

/** Plan 038: a session the cockpit drives answers through its drive panel; once taken over into a live VS Code tab, the
 *  panel says so above the usual card, which answers it there. */
function replyInner(x, opts = {}) {
  const dj = driveJob(x.id);
  if (!dj) return replyPlain(x, opts);
  return dj.state === 'vscode' && x.live ? html`${driveBody(dj, x)}${replyPlain(x, opts)}` : driveBody(dj, x);
}

function replyPlain(x, { draft = drafts.get(x.id) ?? '', job = jobs.get(x.id) ?? null, picks: picked = pickedOf(x),
  decisions = decisionSets.get(x.id) ?? sheetChoices(x.ask) } = {}) {
  const m = continueMode(x, { running: job?.state === 'running' });
  const why = `${m.why[0].toUpperCase()}${m.why.slice(1)}`;
  // Review 1 #6: opened in VS Code while the cockpit continues it, two processes write one history.
  const clash = job?.state === 'running' && x.live && x.entrypoint === 'claude-vscode'
    ? html`<p class="reply-warn">It is also open in VS Code now: two processes are writing this session. Stop the job here, or close its VS Code tab until the job ends.</p>` : '';
  if (m.mode === 'none') return html`<p class="muted m-0">${why}.</p>${clash}${jobBody(job)}`;
  const quick = quickAnswers(x.ask).map((a) => html`<button class="chip" data-reply-quick="${a.text}" data-reply-for="${x.id}" title="${a.title}">${a.label}</button>`);
  const go = m.mode === 'here'
    ? html`<button class="chip on" data-reply-send="${x.id}" title="Resume this session in its folder with this answer; its reply shows here">▶ Continue here</button>`
    : html`<button class="btn primary" data-reply-vscode="${x.id}" title="Brings its VS Code window forward and puts the answer in the box of its tab; press Enter there">↗ Send to VS Code</button>`;
  const old = draft && draftTurns.has(x.id) && draftTurns.get(x.id) !== turnKey(x)
    ? html`<p class="reply-warn">This draft was written for an earlier question: check it still answers this one.</p>` : '';
  return html`${sheetRows(x, picked, decisions)}<div class="rchips">${quick}</div>${old}<textarea class="reply-box" data-reply-draft="${x.id}" data-reply-turn="${turnKey(x)}" rows="3" maxlength="${REPLY.maxChars}" placeholder="Your answer"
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

/** Bring a live session's VS Code tab forward (plan 018 slice 2): the server finds the window that holds its folder and
 *  opens the tab there (POST /api/open). A server older than the page (no such endpoint) gets the plain link, which goes
 *  to the last active window. A refusal (no window holds its folder) is thrown, never sent to whatever window is active.
 *  Resolves with {window} or {fallback: true}. */
export async function openVsCode(id, { post = postJson, go = (u) => { location.href = u; } } = {}) {
  try { return await post('/api/open', { session: id }); } catch (e) {
    if (!/^HTTP 40[45]$/.test(String(e?.message))) throw e;
    go(`vscode://anthropic.claude-code/open?session=${encodeURIComponent(id)}`);
    return { fallback: true };
  }
}

/** Answer a session open in VS Code. The extension drops `prompt=` when the session's tab is already open ("Your prompt
 *  was not applied", extension 2.1.319; plan 018 P2), so the answer goes to the clipboard first, then the session opens.
 *  Null when there is nothing to send. */
export async function openLive(id, text, { copy = (t) => navigator.clipboard.writeText(t), open = (i) => openVsCode(i) } = {}) {
  if (!replyLink(id, text)) return null;
  let copied = true;
  try { await copy(String(text).trim()); } catch { copied = false; }
  return { copied, ...(await open(id)) };
}

/** Answer a session open in VS Code (plan 025): the bridge puts the text in the box of its tab, and the owner presses
 *  Enter there. No bridge for it (a window started before the install, no extension): the old copy and open, with the
 *  reason. Null when there is nothing to send. */
export async function composeLive(id, text, { post = postJson, legacy = openLive } = {}) {
  if (!replyLink(id, text)) return null;
  const t = String(text).trim();
  try { return { composed: true, ...(await post('/api/compose', { session: id, text: t })) }; } catch (e) {
    return { composed: false, reason: e.message, ...(await legacy(id, t)) };
  }
}

/** What the page says after composeLive, and whether the draft can go. It never sees the box: a permission prompt in the
 *  tab can take the paste, so "check". The draft stays unless the text was pasted or copied. */
export function composeOutcome(r) {
  if (r.composed) return r.pasted
    ? { clear: true, text: 'Pasted, on the clipboard too: check its box and press Enter in VS Code' }
    : { clear: false, text: 'On the clipboard: paste it in the tab and press Enter' };
  return r.copied
    ? { clear: true, text: 'Copied: paste it in the tab and press Enter' }
    : { clear: false, text: 'Opened; copy failed, the answer stays here' };
}

/** A click on an "Open in VS Code" button (parts.js openBtn; main.js routes data-open-session here and on Enter). */
export async function openAction(t) {
  const label = '↗ Open in VS Code';
  t.disabled = true; t.textContent = 'Opening…';
  try { await openVsCode(t.dataset.openSession); t.textContent = label; } catch (e) { t.textContent = 'Not opened'; t.title = e.message; }
  t.disabled = false;
}

/** Remember the record a card was drawn from, and the decisions it shows, so a click can redraw it without the page. */
export const remember = (x, { decisions } = {}) => { sessions.set(x.id, x); if (decisions) decisionSets.set(x.id, decisions); else decisionSets.delete(x.id); };

/** The box after a pick: the picks lead, what the owner typed after them stays (review 1 of slice 5). Leading picks
 *  already in the box ("1A 2B …") are the old ones and are replaced, never doubled (review 1 of slice 6). */
export function withPicks(draft, picks) {
  const rest = String(draft ?? '').replace(/^\s*(?:\d+[A-Z](?:\s+|$))+/, '').trim();
  return [picks, rest].filter(Boolean).join(' ');
}

/** The text being written in a card's box (main.js's input listener calls it). */
export const replyDraft = (el) => { drafts.set(el.dataset.replyDraft, el.value); draftTurns.set(el.dataset.replyDraft, el.dataset.replyTurn ?? ''); };

/** A click on a card's button (main.js's ACTIONS call it for data-reply-quick, -vscode, -send and -stop). It redraws
 *  the card itself, never the page. */
export async function replyAction(t) {
    const d = t.dataset;
    // A sheet's letter (plan 023 slice 5): pick it, or unpick it on a second click; the box holds the picks as "1A 2B".
    if (d.replyPick !== undefined) {
      const [, n, letter] = /^(\d+)([A-Z])$/.exec(d.replyPick) ?? [];
      if (!n) return;
      const x = currentSession(d.replyFor);
      if (!x) return;
      const before = pickedOf(x), p = { ...before };
      if (p[n] === letter) delete p[n]; else p[n] = letter;
      picks.set(x.id, { since: turnOf(x), p });
      drafts.set(x.id, withPicks(drafts.get(x.id) ?? '', sheetAnswer(p)));
      draftTurns.set(x.id, turnKey(x));
      redrawCard(x.id); // no focus to the box: a focused field defers the page's redraws, which could swallow the next click
      return;
    }
    if (d.replyQuick !== undefined) {
      drafts.set(d.replyFor, d.replyQuick);
      draftTurns.delete(d.replyFor);
      const box = document.querySelector(`[data-reply-draft="${CSS.escape(d.replyFor)}"]`);
      if (box) { box.value = d.replyQuick; box.focus(); }
      return;
    }
    if (d.replyVscode) {
      const id = d.replyVscode;
      let r;
      t.disabled = true; t.textContent = 'Sending to VS Code…'; // a second click would paste it twice
      try { r = await composeLive(id, textOf(id)); } catch (e) { t.disabled = false; t.textContent = `Not opened: ${e.message}`; return; }
      t.disabled = false;
      if (!r) { t.textContent = 'Write an answer first'; return; }
      const out = composeOutcome(r);
      if (out.clear) { drafts.delete(id); picks.delete(id); }
      t.textContent = out.text;
      if (r.reason) t.title = r.reason;
      return;
    }
    if (d.replyStop) { t.disabled = true; try { await postJson('/api/continue/stop', { id: d.replyStop }); } catch (err) { t.textContent = err.message; } return; }
    if (d.replySend) {
      const id = d.replySend, text = textOf(id);
      if (!text) { t.textContent = 'Write an answer first'; return; }
      t.disabled = true; t.textContent = 'Starting…';
      try {
        const j = await postJson('/api/continue', { session: id, text });
        jobs.set(id, j); drafts.delete(id); picks.delete(id);
        redrawCard(id);
        poll(j.id, id);
      } catch (err) { t.disabled = false; t.textContent = `▶ Continue here (${err.message})`; }
    }
}
