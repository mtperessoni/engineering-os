// Blocks about the progress of a task: its outcome, milestone chips, progress bar and timeline.
import { cut, dur } from '../../../shared/format.mjs';
import { ms } from '../../../shared/time.mjs';
import { table } from '../../../shared/vocab.mjs';
import { clock } from '../clock.js';
import { pbName, sesName, sessionAsks, sessionState, taskRuns, taskSessions } from '../derive.js';
import { esc } from '../html.js';
import { empty, href, link, pageOf, pill, tipAttr } from './parts.js';

// Each stage: its icon and colour class (the series palette; red for a regression).
export const MS_LOOK = table({
  started: ['▶', 's1'], understood: ['✎', 's1'], reproduced: ['◎', 's2'], diagnosed: ['⌕', 's2'], planned: ['☰', 's4'], approved: ['✔', 's4'],
  implemented: ['⚙', 's1'], verified: ['✓', 's3'], reviewed: ['◈', 's5'], shipped: ['⇪', 's6'], closed: ['★', 's3'], regressed: ['↺', 'bad'],
});

export const TASK_OUTCOME = table({
  done: ['ok', '✓', 'Done'], delivered: ['ok', '⇪', 'Delivered'], partial: ['partial', '◐', 'Partly done'], failed: ['bad', '✕', 'Failed'],
  abandoned: ['', '✕', 'Abandoned'], open: ['busy', '▶', 'In progress'], no_result: ['', '…', 'No result recorded'],
});
export const OUTCOME_FROM = table({ run: 'its playbook run', note: 'its closing note', tracker: 'the tracker', sessions: 'what its sessions did' });
export const STORY_FROM = table({ note: 'written by the session', commit: 'its first commit', milestones: 'what it did', title: 'the session title', facts: 'its facts' });

/** The outcome as a pill: solid when a run, a note or the tracker confirms it, dashed when only its sessions suggest it. */
export function outcomeBadge(o) {
  if (!o) return '';
  const [c, i, l] = TASK_OUTCOME[o.value] ?? ['', '•', o.value];
  return `<span class="pill oc ${c}${o.confidence === 'probable' ? ' prob' : ''}" ${tipAttr([`${l} (${o.confidence})`, `from ${OUTCOME_FROM[o.from] ?? o.from}`])}><span class="i" aria-hidden="true">${i}</span>${esc(l)}${o.confidence === 'probable' ? ' ?' : ''}</span>`;
}

/** One stage reached, as a coloured chip: dashed when inferred from a session, solid when a run recorded it. */
export function msChip(m) {
  const [i, c] = MS_LOOK[m.key] ?? ['•', ''];
  return `<span class="mchip ${c}${m.source === 'inferred' ? ' inf' : ''}" ${tipAttr([m.text ?? m.label, `${m.source === 'recorded' ? 'recorded by the run' : 'inferred from the session'} · ${clock(m.ts)}`])}><span class="i" aria-hidden="true">${i}</span>${esc(m.label)}${m.count > 1 ? ` ×${m.count}` : ''}</span>`;
}

/** The task's stages as a stepper (big) or a row of dots (mini): reached, the furthest one, a regression in red. */
export function progressBar(row, { mini = false } = {}) {
  const m = row.milestones;
  if (!m?.stepper?.length) return '';
  const steps = m.stepper;
  if (mini) {
    return `<div class="mprog" role="img" aria-label="${esc(`Stages: ${steps.filter((x) => x.reached).map((x) => x.label).join(', ') || 'none yet'}`)}">${steps.map((x) => { const [, c] = MS_LOOK[x.key] ?? ['', '']; const now = x.key === m.current; return `<span class="d ${x.reached ? c : ''}${now ? ' now' : ''}${now && m.regressed ? ' bad' : ''}" title="${esc(x.label)}${x.ts ? ` · ${esc(clock(x.ts))}` : ''}"></span>`; }).join('')}<span class="l">${esc(m.regressed ? 'Regressed after retest' : (steps.find((x) => x.key === m.current)?.label ?? 'Not started'))}</span></div>`;
  }
  return `<div class="stepper mstepper" role="list">${steps.map((x) => {
    const [i, c] = MS_LOOK[x.key] ?? ['•', ''];
    const now = x.key === m.current;
    const cls = x.reached ? (now ? `now ${c}${m.regressed ? ' block' : ''}` : `done ${c}`) : '';
    return `<div class="step ${cls}" role="listitem"><div class="c" aria-hidden="true">${x.reached ? i : ''}</div><div class="l">${esc(x.label)}</div><div class="g">${x.ts ? esc(clock(x.ts)) : !x.reached && x.key === 'closed' ? 'not yet' : ''}</div></div>`;
  }).join('')}</div>${m.regressed ? '<p class="muted" style="margin:8px 0 0;font-size:12.5px">↺ The last check after the change failed: it was retested and went red again.</p>' : ''}`;
}

/** What happened, newest first: one entry per session (its headline, what it did, the stages it reached, its last word)
 *  and per playbook run (the stages its ledger recorded), and the outcome when nothing else closed it. */
export function progressTimeline(row) {
  const events = row.milestones?.events ?? [];
  const entries = [
    ...taskSessions(row).map((x) => ({ ts: x.started, x, ms: events.filter((e) => e.session === x.id) })),
    ...taskRuns(row).map((r) => ({ ts: r.started ?? r.updated, r, ms: events.filter((e) => e.run === r.id) })).filter((e) => e.ms.length),
  ];
  const tail = events.filter((e) => !e.session && !e.run);
  if (tail.length) entries.push({ ts: tail.at(-1).ts ?? row.last, outcome: tail.at(-1) });
  if (!entries.length) return empty('No session has worked on it yet.');
  entries.sort((a, b) => ms(b.ts) - ms(a.ts));
  const { items, pager } = pageOf('timeline', entries);
  const when = (t) => new Date(ms(t)).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const dotOf = (list) => { const top = list.filter((m) => MS_LOOK[m.key]).sort((a, b) => MILESTONE_ORDER.indexOf(b.key) - MILESTONE_ORDER.indexOf(a.key))[0]; return top ? (top.key === 'regressed' || list.at(-1)?.key === 'regressed' ? 'bad' : MS_LOOK[top.key][1]) : ''; };
  const html = items.map((e) => {
    if (e.outcome) return `<li class="tl-item"><span class="tl-dot ${MS_LOOK.closed[1]}" aria-hidden="true">★</span><div class="tl-head"><span class="tl-when">${esc(when(e.ts))}</span></div><div class="tl-h">${esc(e.outcome.text ?? 'Closed')}</div></li>`;
    if (e.r) return `<li class="tl-item"><span class="tl-dot ${dotOf(e.ms)}" aria-hidden="true">▣</span><div class="tl-head"><span class="tl-when">${esc(when(e.ts))}</span><span class="tag">playbook run</span></div><div class="tl-h">${link(href.run(e.r.id), `${pbName(e.r.playbook)} run`)} ${pill(e.r.status)}</div>${e.r.progress ? `<div class="tl-b">${esc(e.r.progress)}</div>` : ''}<div class="tl-ms">${e.ms.map(msChip).join('')}</div></li>`;
    const x = e.x;
    const st = sessionState(x);
    const mark = x.live ? (st === 'busy' ? '<span class="pill busy">working now</span>' : '<span class="pill wait">waiting for you</span>') : x.ran?.checks.last === 'red' ? '<span class="pill bad">ended red</span>' : '';
    const story = x.story ?? { headline: sesName(x), body: null, from: 'title' };
    const said = !x.live && x.last_text ? `<blockquote class="tl-q"><span class="tl-ql">Its last message</span>${esc(cut(x.last_text, 260))}</blockquote>` : x.live && st === 'idle' && sessionAsks(x) ? `<blockquote class="tl-q"><span class="tl-ql">It asks you</span>${esc(sessionAsks(x, 260))}</blockquote>` : '';
    return `<li class="tl-item${x.live ? ' live' : ''}"><span class="tl-dot ${dotOf(e.ms)}" aria-hidden="true">${x.live ? '●' : ''}</span>
      <div class="tl-head"><span class="tl-when">${esc(when(x.started))}</span><span>${esc(dur(x.active_min))}</span>${link(href.session(x.id), sesName(x))}${mark}${x.subject !== row.subject ? `<span class="tag">${esc(x.subject)}</span>` : ''}</div>
      <div class="tl-h">${esc(story.headline)}<span class="tl-src">${esc(STORY_FROM[story.from] ?? '')}</span></div>
      ${story.body ? `<div class="tl-b">${esc(story.body)}</div>` : ''}
      ${e.ms.length ? `<div class="tl-ms">${e.ms.map(msChip).join('')}</div>` : ''}
      ${said}</li>`;
  }).join('');
  return `<ol class="tl">${html}</ol>${pager}`;
}
export const MILESTONE_ORDER = ['started', 'understood', 'reproduced', 'diagnosed', 'planned', 'approved', 'implemented', 'verified', 'reviewed', 'shipped', 'closed', 'regressed'];
