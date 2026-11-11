// The queue (plan 026): the three steps at the head of Now, and the way into the focus mode. Markup only: the counts
// are the inbox's (shared/inbox.mjs), the kinds' words shared/vocab.mjs.
import { plural } from '../../../shared/format.mjs';
import { NEED_COUNT, REVIEW_COUNT } from '../../../shared/vocab.mjs';
import { html } from '../html.js';

/** The focus mode's order (plan 026 slice 3): to answer, then to review, each longest wait first as the inbox has them;
 *  what was skipped goes to the end, in the order it stands. */
export function focusOrder(box, skipped) {
  const all = [...box.answer, ...box.review];
  return [...all.filter((i) => !skipped.has(skipKey(i))), ...all.filter((i) => skipped.has(skipKey(i)))];
}

/** What a skip remembers: the item in its current state, so one that asks something new comes back to its place. */
export const skipKey = (i) => i.key ?? i.id;

/** The kinds behind a count, in words ("3 questions, 2 decisions"), from the inbox's orchestration counts. */
export function kindsOf(box, words) {
  const c = { ...box.orch.counts, gate: box.answer.filter((i) => i.kind === 'gate').length, move: box.answer.filter((i) => i.kind === 'move').length };
  return Object.keys(words).filter((l) => c[l]).map((l) => plural(c[l], ...words[l])).join(', ');
}

/** The three steps: Answer → Review → Watch, each with its count and what it holds; a step with nothing left is done.
 *  Then one button into the focus mode, or "All clear" when nothing waits. The steps jump to their section. */
export function queueSteps(box, { compact = false } = {}) {
  const { answer, review, working } = box.counts;
  const step = (n, id, count, label, hint, cls) => html`<li class="qstep ${cls}${count ? '' : ' done'}"><button class="qjump" data-jump="${id}" title="${
    hint || label}"><span class="qnum" aria-hidden="true">${count ? n : '✓'}</span><span class="qtext"><span class="qcount">${count}</span> ${label}${
    hint && !compact ? html`<span class="qhint">${hint}</span>` : ''}</span></button></li>`;
  const left = answer + review;
  return html`<div class="qbar"><ol class="qsteps" aria-label="Your queue">${step(1, 'answer', answer, 'to answer', kindsOf(box, NEED_COUNT), 'answer')}${
    step(2, 'review', review, 'to review', kindsOf(box, REVIEW_COUNT), 'review')}${step(3, 'working', working, 'working', 'watch; nothing to do', 'watch')}</ol>${
    left ? html`<a class="btn primary qstart" href="#/focus" title="One item at a time, to answer first, then to review (J next, K back, S skip)">▶ Clear the queue · ${plural(left, 'item')}</a>`
      : html`<span class="qclear">✓ All clear</span>`}</div>`;
}
