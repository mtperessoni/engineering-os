// Your move on a ticket (plan 030): the one panel that says what the owner does now. moveOf decides, movePanel draws.
// A run's gate comes first, then a session on the task that asks, then a working agent, then what the stage says; with
// nothing to do the panel shrinks to one line. Only one strong colour and one primary action on the page.
import { cut, dur, plural, sentence } from '../../../shared/format.mjs';
import { decisionsOf } from '../../../shared/reply.mjs';
import { ms } from '../../../shared/time.mjs';
import { ago, minsSince } from '../clock.js';
import { pbName, sesName, sessionAsks, sessionSays, sessionState, termName, waitsForYou } from '../derive.js';
import { html } from '../html.js';
import { md } from '../markdown.js';
import { S, shown } from '../state.js';
import { href, openBtn, pill, reveal } from './parts.js';
import { remember, replyBody } from './reply.js';
import { runNo } from './runs.js';
import { endState } from './session.js';
import { nextText } from './stage.js';
import { stationName } from './track.js';

const latest = (list) => [...list].sort((a, b) => ms(b.status_since ?? b.last) - ms(a.status_since ?? a.last));
const PASSED = new Set(['passed', 'notes', 'skipped']);
/** The pipeline's stations still to pass, by name. */
const leftOf = (d) => (d?.stations ?? []).filter((x) => !PASSED.has(x.state)).map((x) => stationName(x.key));

/** What the owner's move is. `sessions` are the page's; `onTask` holds the ids of those that work on this task: a session
 *  that only touched it never holds the move. */
export function moveOf({ row, run = null, runs = [], sessions = [], onTask = new Set() }) {
  // Plan 037: who holds it is the delivery pipeline's answer, so a closing note does not finish a ticket whose PR still waits.
  const st = row.delivery && row.stage ? { ...row.stage, holder: row.delivery.holder, next: row.delivery.next } : row.stage;
  const mine = sessions.filter((x) => onTask.has(x.id));
  const idle = latest(mine.filter((x) => x.live && sessionState(x) === 'idle'));
  const busy = mine.filter((x) => x.status === 'busy');
  const gate = run?.waiting ? run : [...runs].reverse().find((r) => r.waiting);
  if (gate) {
    const linkOf = (x) => (x.runs ?? []).find((l) => l.run === gate.id)?.link ?? null;
    const here = gate.id === run?.id;
    const linked = latest(sessions.filter((x) => x.live && sessionState(x) === 'idle' && waitsForYou(x) && linkOf(x)));
    // The box answers one session: the only one that surely ran this run, and that a paste can reach. With two, which
    // of them this gate is for would be a guess: both are named, and the owner opens the right one.
    const sure = linked.filter((x) => linkOf(x) === 'confirmed');
    const replying = here && sure.length === 1 && !sure[0].on_prompt ? sure[0] : null;
    return { kind: 'gate', run: gate, here, replying, asking: linked.filter((x) => x !== replying), others: idle.filter((x) => !linked.includes(x)), busy };
  }
  const asking = idle.filter(waitsForYou);
  if (asking.length) return { kind: 'ask', session: asking[0], others: idle.filter((x) => x !== asking[0]), busy };
  const yours = Boolean(st && st.holder === 'you' && st.next);
  if (busy.length) return { kind: 'busy', session: busy[0], next: yours ? nextText(st) : '' };
  // Owner, 2026-11-10: nobody holds it, no session on it is open and its pipeline has stations left: the newest session on
  // it closed with work left. Its last message is read from its transcript when the page draws it; the reply resumes it.
  const left = leftOf(row.delivery);
  const ended = latest(mine.filter((x) => !x.live));
  if (st?.holder === 'nobody' && left.length && ended.length && !mine.some((x) => x.live)) return { kind: 'resume', session: ended[0], left };
  if (yours) return { kind: 'next', text: nextText(st), probable: st.confidence === 'probable' && st.stage !== 'doing', others: idle };
  return { kind: 'quiet' };
}

/** The session's question in its own words, without the "Asks you:" a one-line list needs. */
function questionOf(x) {
  if (x.ask?.kind === 'question' && !x.on_prompt) return x.ask.questions.join(' ');
  return sessionAsks(x, 240).replace(/^Asks you: /, '') || sessionSays(x);
}

// `who` is the session that waits, as a chip (owner, 2026-11-09: its name must stand out); a run's name stays small print.
const eyebrow = (verb, waited, who, chip = null) => html`<div class="move-top"><span class="move-tag">Your move</span>${chip ?? ''}<span class="move-verb">${verb}</span>${
  waited ? html`<span class="sep">waiting ${waited}</span>` : ''}${who ? html`<span class="sep">${who}</span>` : ''}</div>`;

/** The session that waits for the owner, named so it stands out; it opens that session. */
const whoChip = (x) => html`<a class="move-who" href="${href.session(x.id)}" title="${termName(x) || 'Open this session'}">⏸ ${sesName(x)}</a>`;

const working = (list) => list.map((x) => html`<p class="move-hint">● <a href="${href.session(x.id)}">${sesName(x)}</a> is working.</p>`);

/** The other sessions: what each that finished said, what each that still waits asks, and what to do about them, once. */
function othersList(list) {
  const done = list.filter((x) => !waitsForYou(x));
  return html`<ul class="move-others">${list.map((x) => {
    const name = html`<a href="${href.session(x.id)}">${sesName(x)}</a>`;
    if (waitsForYou(x)) return html`<li>${name} asks too: <span class="say">${sessionAsks(x, 200) || sessionSays(x)}</span></li>`;
    const says = cut(sentence(x.ask?.summary ?? x.last_text), 200);
    return html`<li>${name} finished its turn ${ago(x.status_since ?? x.last)}${says ? html`: <span class="say">“${says}”</span>` : ''}</li>`;
  })}</ul>${done.length ? html`<p class="hint">Read what it did, then reply to continue or close the task.</p>` : ''}`;
}

function foldOthers(list) {
  if (!list.length) return '';
  const asks = list.filter(waitsForYou).length;
  const fin = list.length - asks;
  const label = [asks ? `${plural(asks, 'other session')} also ${asks === 1 ? 'asks' : 'ask'}` : '', fin ? `${plural(fin, 'other session')} finished` : ''].filter(Boolean).join(', ');
  return html`<div class="move-fold">${reveal('move-others', label)}${shown('move-others') ? othersList(list) : ''}</div>`;
}

function gatePanel({ run, here, replying, asking, others, busy }) {
  const w = run.waiting;
  const unusual = { blocked: 'blocked', 'waiting-review': 'waiting for review' }[run.status] ?? null;
  const name = `${pbName(run.playbook)} run ${runNo(run)}`;
  const decisions = replying ? decisionsOf(replying, S.snap.runs) : [];
  if (replying) remember(replying, { decisions });
  const sheet = here && w.sheet_file ? html`<button class="btn${replying ? '' : ' primary'}" data-file="${w.sheet_file}" data-runid="${run.id}">Open the sheet</button>` : '';
  const elsewhere = here ? '' : html`<a class="btn primary" href="${href.run(run.id)}">Open ${name}</a>`;
  const items = !here || decisions.length ? '' : w.ask?.items?.length
    ? html`<ul class="move-items">${w.ask.items.map((i) => html`<li><b>${i.n}. ${i.title}</b><div class="meta">${i.choices.map((c, k) => html`<span class="${k ? 'sep' : ''}">${c.letter}) ${c.text}${i.recommended === c.letter ? ' ★' : ''}</span>`)}</div></li>`)}</ul>`
    : w.items?.length ? html`<ul class="move-items">${w.items.map((i) => html`<li class="say">${i}</li>`)}</ul>` : '';
  return html`<section class="move wait" aria-label="Your move" data-move="gate" data-move-gate="${w.gate ?? run.next ?? ''}">
    ${eyebrow('answer the sheet', w.since ? dur(minsSince(w.since)) : null, name, replying ? whoChip(replying) : asking.length === 1 ? whoChip(asking[0]) : null)}
    <div class="move-head"><h2 class="move-q">${w.ask?.question ?? w.sheet_title ?? `Your answer at ${w.gate ?? run.next}`}</h2><div class="move-acts">${sheet}${elsewhere}${here && !w.sheet_file ? pill(run.status) : ''}</div></div>
    <div class="meta move-facts"><span>gate ${w.gate ?? run.next ?? '?'}</span>${unusual ? html`<span class="sep"><b>${unusual}</b></span>` : ''}${w.sheet_file ? html`<span class="sep mono">${w.sheet_file}</span>` : ''}</div>
    ${run.state_behind ? html`<p class="hint">Its state file still says "${run.status}": the run's ledger shows this gate waiting, with no answer after it.</p>` : ''}
    ${items}
    ${here && w.answer_hint ? html`<p class="move-hint"><b>How to answer:</b> ${w.answer_hint}</p>` : ''}
    ${here ? (run.handoff?.open ?? []).map((o) => html`<p class="muted m-0">Open: ${o}</p>`) : ''}
    ${replying ? html`<div class="move-reply"><p class="move-hint">Your reply goes to <a href="${href.session(replying.id)}">${sesName(replying)}</a>: ${sessionAsks(replying, 160) || sessionSays(replying)}</p>${replyBody(replying)}</div>` : ''}
    ${asking.map((x) => html`<p class="move-hint">${replying || asking.length > 1 ? html`${whoChip(x)} ` : ''}<a href="${href.session(x.id)}">Reply in ${termName(x)}</a>: ${sessionAsks(x, 200) || sessionSays(x)}</p>`)}
    ${working(busy)}
    ${foldOthers(others)}
  </section>`;
}

function askPanel({ session: x, others, busy }, msg) {
  const q = questionOf(x);
  // Its whole last message, as Markdown (owner, 2026-11-07; ui/session.js askBlock); the question stays on top.
  const text = msg?.text ?? x.last_text;
  if (!x.on_prompt) remember(x, { decisions: decisionsOf(x, S.snap.runs) });
  return html`<section class="move wait" aria-label="Your move" data-move="ask">
    ${eyebrow(x.on_prompt ? 'answer in its tab' : x.ask?.kind === 'decision' ? 'decide' : 'answer', x.status_since ? dur(minsSince(x.status_since)) : null, null, whoChip(x))}
    <div class="move-head"><h2 class="move-q">${q}</h2><div class="move-acts">${openBtn(x, { primary: Boolean(x.on_prompt) })}</div></div>
    ${text ? html`<div class="md md-msg" tabindex="0" aria-label="Its last message" data-msg-key="${x.id}|${x.last ?? ''}">${md(text)}</div>${msg ? '' : html`<p class="hint">The start of its last message; the whole text comes from its transcript.</p>`}` : ''}
    ${x.on_prompt ? '' : html`<div class="move-reply">${replyBody(x)}</div>`}
    ${working(busy)}
    ${foldOthers(others)}
  </section>`;
}

/** A session that closed with pipeline work left: what is left and what went wrong, its last message, and a reply that
 *  resumes it; or close it from the menu. */
function resumePanel({ session: x, left }, row, msg) {
  const text = msg?.text ?? x.last_text;
  remember(x, { decisions: decisionsOf(x, S.snap.runs) });
  return html`<section class="move wait" aria-label="Your move" data-move="resume">
    ${eyebrow('resume or close', null, html`session closed ${ago(x.status_since ?? x.last)}`, whoChip(x))}
    <div class="move-head"><h2 class="move-q">The session closed with work left: ${left.join(', ')}</h2><div class="move-acts">${openBtn(x)}</div></div>
    ${(row.problems ?? []).map((p) => html`<p class="move-hint"><b>Problem:</b> ${p.text}</p>`)}
    ${text ? html`<div class="md md-msg" tabindex="0" aria-label="Its last message" data-msg-key="${x.id}|${x.last ?? ''}">${md(text)}</div>${msg ? '' : html`<p class="hint">The start of its last message; the whole text comes from its transcript.</p>`}` : ''}
    <div class="move-reply"><p class="move-hint">Your reply resumes it where it stopped. Nothing left to do? <b>⋯ › Close: copy the command</b>.</p>${replyBody(x)}</div>
  </section>`;
}

/** The panel. `msg` is the asking session's whole last message when the page has it, else its 700 snapshot characters. */
export function movePanel(move, { row, msg = null } = {}) {
  if (move.kind === 'gate') return gatePanel(move);
  if (move.kind === 'ask') return askPanel(move, msg);
  if (move.kind === 'resume') return resumePanel(move, row, msg);
  if (move.kind === 'next') {
    const { head, body } = endState(row);
    return html`<section class="move wait" aria-label="Your move" data-move="next">${eyebrow('check', null, null)}<div class="move-head"><h2 class="move-q">${move.text}${
      move.probable ? html` <span class="hint">(probable: from its sessions, no code host facts)</span>` : ''}</h2></div><p class="move-sub">${row.outcome?.reopened ? html`${head}. ` : ''}${body}</p>${move.others.length ? othersList(move.others) : ''}</section>`;
  }
  if (move.kind === 'busy') {
    const x = move.session;
    return html`<section class="move busy" aria-label="What is happening" data-move="busy"><div class="move-head"><h2 class="move-line">● Working now: ${sesName(x)}</h2><div class="move-acts">${openBtn(x)}</div></div><p class="move-sub">${sessionSays(x).replace(/^Working: /, 'It is ')}.</p>${move.next ? html`<p class="move-sub"><b>Your move meanwhile:</b> ${move.next}</p>` : ''}</section>`;
  }
  const { cls, head, body } = endState(row);
  const st = row.stage;
  const next = st && st.stage !== 'closed' && st.holder !== 'agent' ? nextText(st) : '';
  return html`<section class="move ${cls}" aria-label="How it stands" data-move="quiet"><h2 class="move-line">${head}</h2><p class="move-sub">${next ? `${next} ` : ''}${body}</p></section>`;
}
