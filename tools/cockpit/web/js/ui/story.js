// The ticket's story (plan 030): the outcome notes are the chapters of one timeline; what each left and got wrong and the
// sessions and runs behind it stay folded, as does the time axis of all of it. The grouping is shared/story.mjs.
import { plural } from '../../../shared/format.mjs';
import { storyChapters } from '../../../shared/story.mjs';
import { STATUS } from '../../../shared/vocab.mjs';
import { taskRows } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { card, pageOf, pill, reveal } from './parts.js';
import { timelineEntries, timelineItem, whenOf } from './task.js';

const chapterId = (c) => c.key;

/** Each chapter's id and fold key: its time, and a number for a second note at the same moment; oldest first, so a new
 *  note never changes the key of a fold already open. */
function keyed(chapters) {
  const seen = new Map();
  for (const c of [...chapters].reverse()) {
    const base = `ch-${c.note.ts}`;
    const n = seen.get(base) ?? 0;
    c.key = n ? `${base}-${n}` : base;
    seen.set(base, n + 1);
  }
  return chapters;
}

/** "3 sessions and 1 run", from what a chapter holds. */
function holds(entries) {
  const n = entries.filter((e) => e.x).length;
  const r = entries.filter((e) => e.r).length;
  return [n ? plural(n, 'session') : '', r ? plural(r, 'run') : ''].filter(Boolean).join(' and ') || plural(entries.length, 'event');
}

function chapter(c, told) {
  const n = c.note;
  const key = chapterId(c);
  const [, icon] = STATUS[n.result] ?? ['', '•'];
  return html`<li class="tl-item ch" id="${key}"><span class="tl-dot ch-dot ${n.result ?? ''}" aria-hidden="true">${icon}</span>
    <div class="tl-head"><span class="tl-when">${whenOf(n.ts)}</span>${pill(n.result)}</div>
    ${n.title ? html`<div class="tl-h">${n.title}</div>` : ''}
    ${n.did ? html`<div class="tl-b">${n.did}</div>` : ''}
    ${c.entries.length || n.left || n.wrong || n.lesson ? html`<div class="ch-fold">${n.left || n.wrong || n.lesson ? reveal(`${key}:more`, moreLabel(n)) : ''}${c.entries.length ? reveal(key, holds(c.entries)) : ''}</div>` : ''}
    ${shown(`${key}:more`) ? html`${n.left || n.wrong ? html`<div class="ch-more">${n.left ? html`<div class="ch-left"><b>Left</b> ${n.left}</div>` : ''}${n.wrong ? html`<div class="ch-wrong"><b>Went wrong</b> ${n.wrong}</div>` : ''}</div>` : ''}
    ${n.lesson ? html`<div class="ch-lesson"><b>Lesson</b> ${n.lesson}</div>` : ''}` : ''}
    ${shown(key) ? html`<ol class="tl ch-work">${c.entries.map((e) => timelineItem(e, { told }))}</ol>` : ''}
  </li>`;
}

/** What a chapter's second fold holds, in its own words. */
const moreLabel = (n) => [n.left ? 'what was left' : '', n.wrong ? 'what went wrong' : '', n.lesson ? 'the lesson' : ''].filter(Boolean).join(', ');

/** `footer` is what the page adds under the story: sessions that only mentioned it, the technical details. `top`: the time
 *  axis of all of it, one click away. */
export function storyCard(row, { footer = '', hint = '', top = '' } = {}) {
  const axis = top ? html`<div class="ch-axis">${reveal('story-axis', 'all of it on a time axis')}${shown('story-axis') ? top : ''}</div>` : '';
  const notes = taskRows(row).flatMap((r) => r.notes ?? []);
  const entries = timelineEntries(row);
  const { chapters: plain, since } = storyChapters(notes, entries, S.snap?.limits?.noteGraceMin);
  const chapters = keyed(plain);
  const told = new Set(notes.map((n) => n.title));
  if (!chapters.length) {
    const { items, pager } = pageOf('timeline', since);
    const body = items.length ? html`<ol class="tl">${items.map((e) => timelineItem(e))}</ol>${pager}` : html`<div class="empty">No session has worked on it yet.</div>`;
    return card('The story', html`${body}${axis}${footer}`, { hint, cls: 'tk-story' });
  }
  const now = since.length ? html`<li class="tl-item ch now" id="ch-now"><span class="tl-dot ch-dot now" aria-hidden="true">●</span>
    <div class="tl-h">Since the last note</div><div class="ch-fold">${reveal('ch-now', holds(since))}${shown('ch-now') ? html`<ol class="tl ch-work">${since.map((e) => timelineItem(e, { told }))}</ol>` : ''}</div></li>` : '';
  return card('The story', html`<ol class="tl story">${now}${chapters.map((c) => chapter(c, told))}</ol>${axis}${footer}`, { hint: hint || 'newest first; each note closes a chapter', cls: 'tk-story' });
}
