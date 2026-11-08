// The ticket's story (plan 030): the outcome notes are the chapters of one timeline, the sessions and runs behind each
// stay folded, and a strip above shows the shape of the task at a glance. The grouping is shared/story.mjs.
import { cut, plural } from '../../../shared/format.mjs';
import { storyChapters } from '../../../shared/story.mjs';
import { ms } from '../../../shared/time.mjs';
import { STATUS } from '../../../shared/vocab.mjs';
import { taskRows } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { card, pageOf, pill, reveal } from './parts.js';
import { timelineEntries, timelineItem, whenOf } from './task.js';

const STRIP_MAX = 8;
const day = (t) => new Date(ms(t)).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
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

/** One mark per chapter, oldest to newest, coloured by its result; each jumps to its chapter. Long titles have a tooltip. */
function strip(chapters, since) {
  const asc = [...chapters].reverse();
  const hidden = Math.max(0, asc.length - STRIP_MAX);
  const mark = (id, cls, icon, label, foot, tip) => html`<li class="strip-i ${cls}"><button class="strip-b" id="mark-${id}" data-jump="${id}"><span class="strip-dot" aria-hidden="true">${icon}</span><span class="strip-l">${label}</span><span class="strip-f">${foot}</span></button><wa-tooltip for="mark-${id}">${tip}</wa-tooltip></li>`;
  return html`<ol class="strip" aria-label="The story at a glance">${hidden ? html`<li class="strip-i more"><span class="strip-f">+${hidden} earlier</span></li>` : ''}${asc.slice(hidden).map((c) => {
    const [, icon, word] = STATUS[c.note.result] ?? ['', '•', c.note.result ?? ''];
    return mark(chapterId(c), c.note.result ?? '', icon, cut(c.note.title ?? word, 40), `${day(c.note.ts)} · ${word}`, c.note.title ?? word);
  })}${since.length ? mark('ch-now', 'now', '●', 'Since the last note', holds(since), `Work after the last note: ${holds(since)}`) : ''}</ol>`;
}

function chapter(c, told) {
  const n = c.note;
  const key = chapterId(c);
  const [, icon] = STATUS[n.result] ?? ['', '•'];
  return html`<li class="tl-item ch" id="${key}"><span class="tl-dot ch-dot ${n.result ?? ''}" aria-hidden="true">${icon}</span>
    <div class="tl-head"><span class="tl-when">${whenOf(n.ts)}</span>${pill(n.result)}</div>
    ${n.title ? html`<div class="tl-h">${n.title}</div>` : ''}
    ${n.did ? html`<div class="tl-b">${n.did}</div>` : ''}
    ${n.left || n.wrong ? html`<div class="ch-more">${n.left ? html`<div class="ch-left"><b>Left</b> ${n.left}</div>` : ''}${n.wrong ? html`<div class="ch-wrong"><b>Went wrong</b> ${n.wrong}</div>` : ''}</div>` : ''}
    ${n.lesson ? html`<div class="ch-lesson"><b>Lesson</b> ${n.lesson}</div>` : ''}
    ${c.entries.length ? html`<div class="ch-fold">${reveal(key, holds(c.entries))}${shown(key) ? html`<ol class="tl ch-work">${c.entries.map((e) => timelineItem(e, { told }))}</ol>` : ''}</div>` : ''}
  </li>`;
}

/** `footer` is what the page adds under the story: sessions that only mentioned it, the technical details. */
export function storyCard(row, { footer = '', hint = '', top = '' } = {}) {
  const notes = taskRows(row).flatMap((r) => r.notes ?? []);
  const entries = timelineEntries(row);
  const { chapters: plain, since } = storyChapters(notes, entries, S.snap?.limits?.noteGraceMin);
  const chapters = keyed(plain);
  const told = new Set(notes.map((n) => n.title));
  if (!chapters.length) {
    const { items, pager } = pageOf('timeline', since);
    const body = items.length ? html`<ol class="tl">${items.map((e) => timelineItem(e))}</ol>${pager}` : html`<div class="empty">No session has worked on it yet.</div>`;
    return card('The story', html`${top}${body}${footer}`, { hint, cls: 'tk-story' });
  }
  const now = since.length ? html`<li class="tl-item ch now" id="ch-now"><span class="tl-dot ch-dot now" aria-hidden="true">●</span>
    <div class="tl-h">Since the last note</div><div class="ch-fold">${reveal('ch-now', holds(since))}${shown('ch-now') ? html`<ol class="tl ch-work">${since.map((e) => timelineItem(e, { told }))}</ol>` : ''}</div></li>` : '';
  return card('The story', html`${top}${strip(chapters, since)}<ol class="tl story">${now}${chapters.map((c) => chapter(c, told))}</ol>${footer}`, { hint: hint || 'newest first; each note closes a chapter', cls: 'tk-story' });
}
