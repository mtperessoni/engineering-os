// The focus mode (plan 026 slice 3): one pending item at a time, with what it needs to decide; J next, K back, S skip,
// X seen; it ends on "All clear". Answers go through the same reply as Now (ui/reply.js). The moves: ui/focus-flow.js.
import { dur, plural } from '../../../shared/format.mjs';
import { minsSince } from '../clock.js';
import { nowInbox, projName, sesName, sessionRun, subjectTitle } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { answerPanel, factList, itemSays, moveSays, stateMark, topicTitle } from '../ui/orchestrate.js';
import { href, link } from '../ui/parts.js';
import { focusOrder, skipKey } from '../ui/queue.js';

const go = (item, key, label, hint) => (item
  ? html`<button class="btn" data-focus-go="${item.id}" data-key="${key}" title="${hint}">${label}</button>`
  : html`<button class="btn" disabled>${label}</button>`);

/** The card's head: its state, its title (focused when the item changes, so a keyboard or a screen reader lands on it)
 *  and its facts. */
const cardHead = (light, title, facts) => html`<div class="fhead">${stateMark(light)}<div class="fhead-main"><h1 class="ftitle" tabindex="-1">${title}</h1>${factList(light, facts)}</div></div>`;
const waited = (i) => (i.since != null ? `waiting for ${dur(minsSince(i.since))}` : '');

/** A session's card: its state, its task and where it runs, what it asks, and how to answer it. */
function sessionCard(i, at) {
  const x = i.session;
  const g = i.topic;
  const task = g?.subject ? link(href.ticket(g.project, g.subject), topicTitle(g)) : '';
  return html`<article class="fcard ${i.light}" data-focus-item="${i.id}" data-focus-at="${at}">
    ${cardHead(i.light, link(href.session(x.id), sesName(x)), [projName(x.project), task, sessionRun(x)?.text, waited(i)])}
    <p class="fask">${itemSays(i)}</p>
    <div class="fanswer">${answerPanel(i)}</div>
  </article>`;
}

/** A line's own number from its sheet, and the line without it (plan 044: "1. 3 Post …" showed two numbers). A sheet
 *  writes it "3." or "3)"; a bare "2 PRs to review" is a title (D11). A structured item carries it in n, and a title that
 *  repeats it as "3." shows it once; a bare "3 files" stays the title (review 3). */
const NUMBERED = /^(\d+)[.)]\s+/;
const numbered = (line, own = null) => {
  const s = String(line ?? '');
  if (own != null) { const m = NUMBERED.exec(s); return { n: String(own), text: m && m[1] === String(own) ? s.slice(m[0].length) : s }; }
  const m = NUMBERED.exec(s);
  return m ? { n: m[1], text: s.slice(m[0].length) } : { n: null, text: s };
};

/** One decision of a gate: its title and its choices, the recommended one marked. The list item keeps the sheet's own
 *  number, so the owner answers "3" for what the sheet calls 3. */
export function decisionItem(d) {
  const { n, text } = typeof d === 'string' ? numbered(d) : numbered(d.title, d.n ?? null);
  const open = (body) => (n ? html`<li value="${n}">${body}</li>` : html`<li>${body}</li>`);
  if (typeof d === 'string') return open(text);
  return open(html`${text}${d.choices?.length ? html`<div class="fchoices">${d.choices.map((c) => html`<span>${c.letter}) ${c.text}${d.recommended === c.letter ? ' ★' : ''}</span>`)}</div>` : ''}`);
}

/** A run at a gate that no open session carries: its question and decisions, and its sheet. */
function gateCard(i, at) {
  const r = i.run, w = r.waiting;
  const row = S.snap.subjects.find((x) => x.project === r.project && x.subject === r.subject);
  const decisions = w.ask?.items ?? w.items ?? [];
  const act = w.sheet_file ? html`<button class="btn primary" data-file="${w.sheet_file}" data-runid="${r.id}">Open the sheet</button>`
    : html`<a class="btn primary" href="${href.run(r.id)}">Open the run</a>`;
  return html`<article class="fcard decision" data-focus-item="${i.id}" data-focus-at="${at}">
    ${cardHead('decision', link(href.run(r.id), subjectTitle(row ?? r)), [projName(r.project), w.gate ? `gate ${w.gate}` : 'a run waits at a gate', waited(i)])}
    <p class="fask">${w.ask?.question ?? w.sheet_title ?? w.open?.[0] ?? w.answer_hint ?? 'Answer its sheet.'}</p>
    ${decisions.length ? html`<ol class="flist">${decisions.map(decisionItem)}</ol>` : ''}
    <div class="fanswer">${act}</div>
  </article>`;
}

/** A ticket whose next move is the owner's (plan 044): what to do, and the ticket to do it from. */
function moveCard(i, at) {
  const x = i.row;
  const to = href.ticket(x.project, x.subject);
  return html`<article class="fcard decision" data-focus-item="${i.id}" data-focus-at="${at}">
    ${cardHead('decision', link(to, subjectTitle(x)), [projName(x.project), 'your move on the ticket', waited(i)])}
    <p class="fask">${moveSays(i)}</p>
    <div class="fanswer"><a class="btn primary" href="${to}">Open the ticket</a></div>
  </article>`;
}

/** The screen (#/focus). The item on screen is S.focusId while it stays in the queue. When it leaves, the screen says so
 *  and waits for a move: another session's reply box never takes its place under the operator's hand. */
export function viewFocus() {
  const box = nowInbox();
  const items = focusOrder(box, S.focusSkip);
  const back = html`<a class="btn ghost" href="${S.focusFrom}" data-key="Escape" title="Back to Now (Esc)">← Now</a>`;
  if (!items.length) {
    return html`<div class="focus"><div class="ftop">${back}</div><div class="fdone"><span class="fdone-mark" aria-hidden="true">✓</span>
      <h1 tabindex="-1">All clear</h1><p>Nothing waits for you.${box.counts.working ? ` ${plural(box.counts.working, 'session')} still working.` : ''}</p></div></div>`;
  }
  const found = items.findIndex((i) => i.id === S.focusId);
  if (S.focusId && found < 0) {
    const next = items[Math.min(S.focusAt, items.length - 1)];
    return html`<div class="focus"><div class="ftop">${back}</div><div class="fcard fgone"><h1 class="ftitle" tabindex="-1">This item left the queue</h1>
      <p class="fask">It went back to work, or it was answered. ${plural(items.length, 'item')} still ${items.length === 1 ? 'waits' : 'wait'}.</p></div>
      <nav class="fnav" aria-label="Move through the queue"><span></span>${go(next, 'j', 'Next →', 'The next item (J)')}</nav></div>`;
  }
  const at = Math.max(0, found);
  const i = items[at], prev = items[at - 1], next = items[at + 1];
  const reviewing = box.review.some((r) => r.id === i.id);
  const seen = reviewing ? html`<button class="btn" data-focus-seen="${i.key}" data-focus-then="${next?.id ?? ''}" data-key="x" title="It leaves the queue until its state changes (X)">✓ Seen</button>` : '';
  // Passed by, skipped or new: what still waits for an answer is never hidden behind a turn to review.
  const behind = reviewing ? box.answer : [];
  return html`<div class="focus">
    <div class="ftop">${back}<span class="fsection">${reviewing ? 'To review' : 'To answer'}</span>
      <div class="fprog"><span class="fprog-track" role="progressbar" aria-valuemin="0" aria-valuemax="${items.length}" aria-valuenow="${at + 1}" aria-label="Your place in the queue"><span class="fprog-bar" style="width:${Math.round(((at + 1) / items.length) * 100)}%"></span></span><span class="fprog-n">${at + 1} of ${items.length}</span></div>
      ${behind.length ? html`<button class="chip fbehind" data-focus-go="${behind[0].id}">${behind.length} still to answer</button>` : ''}</div>
    ${i.kind === 'gate' ? gateCard(i, at) : i.kind === 'move' ? moveCard(i, at) : sessionCard(i, at)}
    <nav class="fnav" aria-label="Move through the queue">${go(prev, 'k', '← Back', 'The previous item (K)')}
      <span class="fnav-mid"><button class="btn ghost" data-focus-skip="${skipKey(i)}" data-focus-then="${next?.id ?? ''}" data-key="s" title="Later: it goes to the end of the queue (S)">Skip for now</button>${seen}</span>
      ${go(next, 'j', 'Next →', 'The next item (J)')}</nav>
    <p class="hint fkeys">J next · K back · S skip${reviewing ? ' · X seen' : ''} · Esc back to Now</p>
  </div>`;
}
