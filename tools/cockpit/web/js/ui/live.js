// The Live tab: a session's conversation as a chat, as it is written. The server reads Claude's own transcript from the
// offset the page holds (/api/live, live.mjs) and keeps nothing; the page keeps at most LIVE_MAX items in memory, never
// in storage, and polls only the session on screen. Tool calls between two texts fold into one group, so the prose stays
// readable. A redraw of #main rebuilds the stream from the page's feed, keeping the scroll where the owner left it.
import { plural } from '../../../shared/format.mjs';
import { html } from '../html.js';
import { md } from '../markdown.js';
import { store } from '../state.js';
import { driveJob, driveShown } from './drive.js';

export const LIVE_MAX = 200;
export const LAST_KEY = 'cockpit.live.last';
const POLL_MS = 1500, QUIET_MS = 5000; // the session at work, and one that waits or is over
const FOLLOW_PX = 80; // this close to the bottom, the stream follows what comes
const NAMES = 4; // a group's summary names this many tools, then "+n more"

const feeds = new Map(); // session id → { items, next, dropped, error, missing }
const opened = new Map(); // session id → the keys of the tool groups the owner opened
const follow = new Map(); // session id → whether the stream follows the bottom
const tops = new Map(); // session id → its scroll position while it does not follow
const fresh = new Map(); // session id → new answers that came while the owner read above
const states = new Map(); // session id → the drive state the stream was last drawn with
let poller = null;

/** The feed after a read: new items appended once, at most LIVE_MAX kept; `dropped` once anything earlier is not here. */
export function feedMerge(f, r) {
  const base = !f || r.reset ? { items: [], next: 0, dropped: false } : f;
  // (a feed whose first read failed holds next null: the reply's offset replaces it)
  const seen = new Set(base.items.map((i) => i.id));
  const added = (r.items ?? []).filter((i) => !seen.has(i.id));
  let items = [...base.items, ...added];
  let dropped = base.dropped || Boolean(r.truncated);
  if (items.length > LIVE_MAX) { items = items.slice(-LIVE_MAX); dropped = true; }
  return { items, next: r.next ?? base.next, dropped, added, error: null, missing: false };
}

/** Items → what the stream shows: each run of tool calls and their results becomes one `tools` group, keyed by its first. */
export function groupItems(items) {
  const out = [];
  const calls = new Map();
  let g = null;
  for (const it of items) {
    if (it.kind !== 'tool' && it.kind !== 'result') { g = null; out.push(it); continue; }
    if (!g) { g = { kind: 'tools', key: it.id, at: it.at, calls: [] }; out.push(g); }
    if (it.kind === 'tool') {
      const c = { id: it.id, name: it.name, summary: it.summary, at: it.at, ok: null, err: '' };
      g.calls.push(c);
      calls.set(it.tool, c);
    } else {
      const c = calls.get(it.tool);
      if (c) { c.ok = it.ok; c.err = it.ok ? '' : it.text; }
    }
  }
  return out.filter((x) => x.kind !== 'tools' || x.calls.length);
}

const time = (at) => { const d = new Date(at ?? ''); return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };

function toolsSummary(g, run) {
  const counts = new Map();
  for (const c of g.calls) counts.set(c.name, (counts.get(c.name) ?? 0) + 1); // in the order of first use: never reshuffles
  const names = [...counts].slice(0, NAMES).map(([n, k]) => `${n} ×${k}`);
  const more = counts.size > NAMES ? ` · +${counts.size - NAMES} more` : '';
  const errors = g.calls.filter((c) => c.ok === false).length;
  const last = g.calls.at(-1);
  return html`<span class="lv-tools-line"><span class="${run ? 'spin' : 'lv-caret'}" aria-hidden="true">${run ? '' : '▸'}</span>${
    plural(g.calls.length, 'tool call')} · ${names.join(' · ')}${more}${errors ? html` <span class="rc bad">✕ ${plural(errors, 'error')}</span>` : ''}</span>${
    run && last ? html`<span class="lv-now mono"><b>${last.name}</b> ${last.summary}</span>` : ''}`;
}

function toolRows(g) {
  return html`<ol class="lv-tool-list">${g.calls.map((c) => html`<li class="lv-tool"><span class="lv-mark ${c.ok === false ? 'bad' : c.ok ? 'ok' : ''}" aria-label="${
    c.ok === false ? 'failed' : c.ok ? 'done' : 'running'}">${c.ok === false ? '✕' : c.ok ? '✓' : '…'}</span><span class="tag">${c.name}</span><code title="${c.summary}">${
    c.summary}</code><time>${time(c.at)}</time>${c.err ? html`<div class="lv-err">${c.err}</div>` : ''}</li>`)}</ol>`;
}

/** The stream's markup. open: the keys of the groups shown open; working: the last group, when it ends the stream, runs. */
export function streamOf(items, { open = new Set(), working = false } = {}) {
  const groups = groupItems(items);
  return html`${groups.map((g, i) => {
    if (g.kind === 'you') return html`<div class="lv-you" title="${g.at ?? ''}"><div class="lv-bubble">${g.text}</div><time>${time(g.at)}</time></div>`;
    if (g.kind === 'text') return html`<div class="lv-text md" title="${g.at ?? ''}">${md(g.text)}</div>`;
    if (g.kind === 'interrupted') return html`<div class="lv-div"><span>⏸ Interrupted by you · ${time(g.at)}</span></div>`;
    if (g.kind !== 'tools') return '';
    const run = working && i === groups.length - 1;
    const on = open.has(g.key);
    return html`<div class="lv-group"><button class="lv-tools${run ? ' run' : ''}" data-lv-group="${g.key}" aria-expanded="${on ? 'true' : 'false'}">${
      toolsSummary(g, run)}</button>${on ? toolRows(g) : ''}</div>`;
  })}`;
}

/** The sessions the tab lists: the cockpit's own (Now's rule, driveShown), then the other live ones, each in the order it
 *  started, so a state change never moves a card. keep: the session on screen, listed even once it is over. */
export function liveSessions({ jobs = [], sessions = [], now = Date.now(), keep = null } = {}) {
  const byStart = (a, b) => String(a.started ?? '').localeCompare(String(b.started ?? '')) || String(a.id).localeCompare(String(b.id));
  const mine = new Set(jobs.map((j) => j.id));
  return {
    driven: jobs.filter((j) => driveShown(j, now) || j.id === keep).sort(byStart),
    others: sessions.filter((s) => !mine.has(s.id) && (s.live || s.id === keep)).sort(byStart),
  };
}

/** Which session plain #/live opens: the last one this browser picked, else the first driven one waiting for the owner,
 *  else the newest working, else the newest other live one, else the newest driven; null for none. */
export function pickLive({ driven = [], others = [] }, last) {
  if (last && [...driven, ...others].some((x) => x.id === last)) return last;
  return driven.find((j) => j.state === 'idle')?.id ?? driven.filter((j) => j.state === 'working').at(-1)?.id
    ?? others.at(-1)?.id ?? driven.at(-1)?.id ?? null;
}

const working = (id) => driveJob(id)?.state === 'working';

/** The stream's content for the session, from the page's feed (the view draws it; each poll redraws it). */
export function liveStream(id) {
  const f = feeds.get(id);
  if (!f) return html`<div class="lv-skel" aria-hidden="true"><i></i><i></i><i></i></div><p class="muted lv-wait"><span class="spin"></span> Reading its conversation…</p>`;
  const note = [
    f.dropped ? html`<p class="notice lv-note">Older messages are not loaded here: open the session page for the whole story.</p>` : '',
    f.error ? html`<p class="notice lv-note" role="status">Lost the live feed · retrying…</p>` : '',
  ];
  if (f.missing && !f.items.length) return html`${note}<p class="muted lv-wait"><span class="spin"></span> Starting… waiting for its first words.</p>`;
  if (!f.items.length) return html`${note}<p class="empty">Nothing said yet.</p>`;
  return html`${note}${streamOf(f.items, { open: opened.get(id) ?? new Set(), working: working(id) })}`;
}

const streamEl = () => document.querySelector('#main [data-lv-stream]');
const units = (added) => added.filter((i) => i.kind === 'text' || i.kind === 'you' || i.kind === 'interrupted').length;

function paint(id, added = []) {
  const el = streamEl();
  if (!el || el.dataset.lvStream !== id) return;
  const following = follow.get(id) ?? true;
  el.innerHTML = String(liveStream(id));
  if (following) el.scrollTop = el.scrollHeight;
  else {
    el.scrollTop = tops.get(id) ?? el.scrollTop;
    if (added.length) fresh.set(id, (fresh.get(id) ?? 0) + units(added));
  }
  const jump = document.querySelector('#main [data-lv-jump]');
  if (jump) {
    const n = fresh.get(id) ?? 0;
    jump.hidden = following || !(n || added.length);
    jump.textContent = n ? `↓ ${n} new` : '↓ New activity';
  }
}

function poll(id) {
  if (poller?.id === id) return;
  // Only the session on screen keeps its feed: the page holds at most LIVE_MAX items (review 1 #3).
  for (const m of [feeds, opened, tops, fresh, follow, states]) for (const k of [...m.keys()]) if (k !== id) m.delete(k);
  stopPoll();
  const me = { id, timer: null };
  poller = me;
  const tick = async () => {
    if (poller !== me) return;
    let soon = false;
    try {
      const f = feeds.get(id);
      const r = await fetch(`/api/live?id=${encodeURIComponent(id)}${f?.next != null ? `&from=${f.next}` : ''}`, { cache: 'no-store' });
      if (poller !== me) return;
      if (r.ok) {
        const v = await r.json();
        const m = feedMerge(f, v);
        feeds.set(id, m);
        if (m.added.length || !f || f.error || f.missing || v.reset) paint(id, m.added);
        soon = Boolean(v.more);
      } else if (r.status === 404) { feeds.set(id, { ...(f ?? EMPTY), missing: true, error: null }); if (!f?.missing) paint(id); }
      else failed(id);
    } catch { failed(id); }
    if (poller === me) me.timer = setTimeout(tick, soon ? 0 : working(id) || !feeds.get(id)?.items.length ? POLL_MS : QUIET_MS);
  };
  tick();
}
// A feed not read yet has no offset (null): its first read starts near the end, not at byte 0 (review 1 #6).
const EMPTY = { items: [], next: null, dropped: false };
function failed(id) {
  const f = feeds.get(id);
  if (f?.error) return;
  feeds.set(id, { ...(f ?? EMPTY), error: true });
  paint(id);
}
function stopPoll() { if (poller) clearTimeout(poller.timer); poller = null; }

/** After each redraw of the page (main.js): the stream on screen takes its feed and its scroll, and only it is polled. */
export function liveMount() {
  const el = streamEl();
  if (!el) { stopPoll(); return; }
  const id = el.dataset.lvStream;
  if (location.hash.startsWith('#/live')) store.set(LAST_KEY, id); // a ticket's Chat tab never picks what #/live opens (plan 041)
  if (follow.get(id) ?? true) el.scrollTop = el.scrollHeight; else el.scrollTop = tops.get(id) ?? 0;
  poll(id);
}

/** A scroll of the stream: it follows again once the owner is back at the bottom. */
export function liveScrolled(el) {
  const id = el.dataset.lvStream;
  const at = el.scrollHeight - el.scrollTop - el.clientHeight < FOLLOW_PX;
  follow.set(id, at);
  tops.set(id, el.scrollTop);
  if (at) { fresh.delete(id); const j = document.querySelector('#main [data-lv-jump]'); if (j) j.hidden = true; }
}

/** A tool group opened or closed: the owner's choice stays across polls and redraws. */
export function liveToggle(t) {
  const el = streamEl();
  if (!el) return;
  const id = el.dataset.lvStream;
  const set = opened.get(id) ?? new Set();
  if (set.has(t.dataset.lvGroup)) set.delete(t.dataset.lvGroup); else set.add(t.dataset.lvGroup);
  opened.set(id, set);
  const keep = el.scrollTop;
  paint(id);
  if (!(follow.get(id) ?? true)) el.scrollTop = keep;
}

/** The "new" pill, or a message just sent: back to the bottom, following. */
export function liveJump() {
  const el = streamEl();
  if (!el) return;
  const id = el.dataset.lvStream;
  follow.set(id, true);
  fresh.delete(id);
  el.scrollTop = el.scrollHeight;
  const j = document.querySelector('#main [data-lv-jump]');
  if (j) j.hidden = true;
}

/** A state change of a driven session (drive.js): the running group's mark follows it. */
export function liveDriveChanged(id) {
  // Every poll of a working session reports it: redraw only when its state changed, so a selection or the keyboard's
  // place in the stream survives (review 1 #2).
  const st = driveJob(id)?.state;
  if (streamEl()?.dataset.lvStream !== id || states.get(id) === st) return;
  states.set(id, st);
  paint(id);
}

