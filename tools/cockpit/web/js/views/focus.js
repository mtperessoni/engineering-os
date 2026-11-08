// The focus mode (plan 026 slice 3): one pending item at a time, with what it needs to decide; J next, K back, S skip,
// X seen; it ends on "All clear". Answers go through the same reply as Now (ui/reply.js).
import { cut, dur, plural } from '../../../shared/format.mjs';
import { minsSince } from '../clock.js';
import { nowInbox, projName, sesName, sessionRun, subjectTitle } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { answerPanel, factList, itemSays, stateMark, topicTitle } from '../ui/orchestrate.js';
import { href, link } from '../ui/parts.js';
import { focusOrder } from '../ui/queue.js';

const go = (item, key, label, hint) => (item
  ? html`<button class="btn" data-focus-go="${item.id}" data-key="${key}" title="${hint}">${label}</button>`
  : html`<button class="btn" disabled>${label}</button>`);

/** A session's card: its state, its task and where it runs, what it asks, and how to answer it. */
function sessionCard(i) {
  const x = i.session;
  const g = i.topic;
  const task = g?.subject ? link(href.ticket(g.project, g.subject), topicTitle(g)) : '';
  const facts = [projName(x.project), task, sessionRun(x)?.text, i.since != null ? `waiting for ${dur(minsSince(i.since))}` : ''];
  return html`<article class="fcard ${i.light}" data-focus-item="${i.id}">
    <div class="fhead">${stateMark(i.light)}<div class="fhead-main"><h1 class="ftitle">${link(href.session(x.id), sesName(x))}</h1>${factList(i.light, facts)}</div></div>
    <p class="fask">${itemSays(i)}</p>
    <div class="fanswer">${answerPanel(i)}</div>
  </article>`;
}

/** A run at a gate that no open session carries: its question and decisions, and its sheet. */
function gateCard(i) {
  const r = i.run, w = r.waiting;
  const row = S.snap.subjects.find((x) => x.project === r.project && x.subject === r.subject);
  const decisions = w.ask?.items?.map((d) => `${d.n}. ${d.title}`) ?? w.items ?? [];
  const facts = [projName(r.project), w.gate ? `gate ${w.gate}` : 'a run waits at a gate', i.since != null ? `waiting for ${dur(minsSince(i.since))}` : ''];
  const act = w.sheet_file ? html`<button class="btn primary" data-file="${w.sheet_file}" data-runid="${r.id}">Open the sheet</button>`
    : html`<a class="btn primary" href="${href.run(r.id)}">Open the run</a>`;
  return html`<article class="fcard decision" data-focus-item="${i.id}">
    <div class="fhead">${stateMark('decision')}<div class="fhead-main"><h1 class="ftitle">${link(href.run(r.id), subjectTitle(row ?? r))}</h1>${factList('decision', facts)}</div></div>
    <p class="fask">${w.ask?.question ?? w.sheet_title ?? w.open?.[0] ?? w.answer_hint ?? 'Answer its sheet.'}</p>
    ${decisions.length ? html`<ol class="flist">${decisions.map((d) => html`<li>${cut(d, 200)}</li>`)}</ol>` : ''}
    <div class="fanswer">${act}</div>
  </article>`;
}

/** The screen (#/focus). The item on screen is S.focusId while it stays in the queue, else the first. */
export function viewFocus() {
  const box = nowInbox();
  const items = focusOrder(box, S.focusSkip);
  const back = html`<a class="btn ghost" href="#/" data-key="Escape" title="Back to Now (Esc)">← Now</a>`;
  if (!items.length) {
    return html`<div class="focus"><div class="ftop">${back}</div><div class="fdone"><span class="fdone-mark" aria-hidden="true">✓</span>
      <h1>All clear</h1><p>Nothing waits for you.${box.counts.working ? ` ${plural(box.counts.working, 'session')} still working.` : ''}</p></div></div>`;
  }
  const at = Math.max(0, items.findIndex((i) => i.id === S.focusId));
  const i = items[at], prev = items[at - 1], next = items[at + 1];
  const reviewing = box.review.some((r) => r.id === i.id);
  const seen = reviewing ? html`<button class="btn" data-focus-seen="${i.key}" data-focus-then="${next?.id ?? ''}" data-key="x" title="It leaves the queue until its state changes (X)">✓ Seen</button>` : '';
  return html`<div class="focus">
    <div class="ftop">${back}<span class="fsection">${reviewing ? 'To review' : 'To answer'}</span>
      <div class="fprog"><span class="fprog-track" role="progressbar" aria-valuemin="0" aria-valuemax="${items.length}" aria-valuenow="${at + 1}" aria-label="Your place in the queue"><span class="fprog-bar" style="width:${Math.round(((at + 1) / items.length) * 100)}%"></span></span><span class="fprog-n">${at + 1} of ${items.length}</span></div></div>
    ${i.kind === 'gate' ? gateCard(i) : sessionCard(i)}
    <nav class="fnav" aria-label="Move through the queue">${go(prev, 'k', '← Back', 'The previous item (K)')}
      <span class="fnav-mid"><button class="btn ghost" data-focus-skip="${i.id}" data-key="s" title="Later: it goes to the end of the queue (S)">Skip for now</button>${seen}</span>
      ${go(next, 'j', 'Next →', 'The next item (J)')}</nav>
    <p class="hint fkeys">J next · K back · S skip${reviewing ? ' · X seen' : ''} · Esc back to Now</p>
  </div>`;
}
