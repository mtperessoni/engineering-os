// Blocks about the progress of a task: its outcome, milestone chips, progress bar and timeline.
import { cut, dur } from '../../../shared/format.mjs';
import { ms } from '../../../shared/time.mjs';
import { table } from '../../../shared/vocab.mjs';
import { clock } from '../clock.js';
import { pbName, sesName, sessionAsks, sessionState, taskRuns, taskSessions, waitsForYou } from '../derive.js';
import { html } from '../html.js';
import { href, link, pill, tipAttr } from './parts.js';

// Each stage: its icon and colour class (the series palette; red for a regression).
export const MS_LOOK = table({
  started: ['▶', 's1'], understood: ['✎', 's1'], reproduced: ['◎', 's2'], diagnosed: ['⌕', 's2'], planned: ['☰', 's4'], approved: ['✔', 's4'],
  implemented: ['⚙', 's1'], verified: ['✓', 's3'], reviewed: ['◈', 's5'], shipped: ['⇪', 's6'], closed: ['★', 's3'], regressed: ['↺', 'bad'],
});

export const TASK_OUTCOME = table({
  done: ['ok', '✓', 'Done'], delivered: ['ok', '⇪', 'Delivered'], partial: ['partial', '◐', 'Partly done'], failed: ['bad', '✕', 'Failed'],
  abandoned: ['', '✕', 'Abandoned'], open: ['busy', '▶', 'In progress'], no_result: ['', '…', 'No result recorded'],
  waiting: ['wait', '⏸', 'Waiting for your answer'],
});
export const OUTCOME_FROM = table({ run: 'its playbook run', note: 'its closing note', tracker: 'the tracker', sessions: 'what its sessions did' });
export const STORY_FROM = table({ note: 'written by the session', commit: 'its first commit', milestones: 'what it did', title: 'the session title',
  facts: 'its facts' });

/** The outcome as a pill: solid when a run, a note or the tracker confirms it, dashed when only its sessions suggest it. */
export function outcomeBadge(o) {
  if (!o) return '';
  const [c, i, l] = TASK_OUTCOME[o.value] ?? ['', '•', o.value];
  return html`<span class="pill oc ${c}${o.confidence === 'probable' ? ' prob' : ''}" ${tipAttr([`${l} (${o.confidence})`, `from ${
    OUTCOME_FROM[o.from] ?? o.from}`])}><span class="i" aria-hidden="true">${i}</span>${l}${o.confidence === 'probable' ? ' ?' : ''}</span>`;
}

/** One stage reached, as a coloured chip: dashed when inferred from a session, solid when a run recorded it. */
export function msChip(m) {
  const [i, c] = MS_LOOK[m.key] ?? ['•', ''];
  return html`<span class="mchip ${c}${m.source === 'inferred' ? ' inf' : ''}" ${tipAttr([m.text ?? m.label, `${m.source === 'recorded'
    ? 'recorded by the run' : 'inferred from the session'} · ${clock(m.ts)}`])}><span class="i" aria-hidden="true">${i}</span>${m.label}${m.count > 1
      ? html` ×${m.count}` : ''}</span>`;
}

/** One chip per stage in an entry: a repeated one carries its count, so no label repeats (plan 024 slice 3). */
export const mergeMs = (list) => [...list.reduce((m, x) => { const k = x.label ?? x.key, p = m.get(k); return m.set(k, p ? { ...p, ...x, count: (p.count ?? 1) + (x.count ?? 1) } : x); }, new Map()).values()];

/** The task's stages as a stepper (big) or a row of dots (mini): its whole path, where it is now, a regression in red. */
export function progressBar(row, { mini = false } = {}) {
  const m = row.milestones;
  if (!m?.stepper?.length) return '';
  const steps = m.stepper;
  if (mini) {
    return html`<div class="mprog" role="img" aria-label="${html`Stages: ${steps.filter((x) => x.reached).map((x) => x.label).join(', ') || 'none yet'}`}">${
      // A stage reached before the work went back stays grey: the row must not read further along than now.
      steps.map((x) => { const [, c] = MS_LOOK[x.key] ?? ['', '']; const now = x.key === m.current; return html`<span class="d ${x.reached && x.state !== 'earlier' ? c : ''}${now
        ? ' now' : ''}${now && m.regressed ? ' bad' : ''}" title="${x.label}${x.ts ? html` · ${clock(x.ts)}` : ''}"></span>`; })}<span class="l">${m.regressed
          ? 'Regressed after retest' : (steps.find((x) => x.key === m.current)?.label ?? 'Not started')}</span></div>`;
  }
  // Colour says the state (done, now, earlier, skipped, still to do); the icon says the stage. The current stage is
  // animated while an agent works on the task or waits for you, red after a regression.
  const tone = m.regressed ? 'block' : STEP_TONE[row.state?.activity?.value] ?? '';
  const curLabel = steps.find((x) => x.key === m.current)?.label ?? '';
  const stateOf = (x) => x.state ?? (x.key === m.current ? 'current' : x.reached ? 'done' : 'todo');
  const shown = new Set();
  // A reached close ends the path: green when it went well, amber partly done, red failed or abandoned, never animated.
  // A close that then waits for your answer is judged by the outcome it closed with.
  const closedWith = row.outcome?.value === 'waiting' ? row.outcome.previous ?? row.outcome : row.outcome;
  const end = closedWith?.success ? 'done final' : closedWith?.value === 'partial' ? 'now final wait' : 'now final block';
  const markup = steps.map((x) => {
    const st = stateOf(x);
    const final = st === 'current' && x.key === 'closed';
    // A final close that went badly names itself (Partly done, Failed): no legend entry, whose colour would follow the activity.
    if (!final) shown.add(st); else if (closedWith?.success) shown.add('done');
    const [i] = MS_LOOK[x.key] ?? ['•'];
    const caption = st === 'current' && !final ? STEP_CAPTION[tone] : '';
    const tip = {
      done: [x.label, `reached ${clock(x.ts)}`], current: [x.label, caption || 'the stage reached last', clock(x.ts)],
      earlier: [x.label, `reached ${clock(x.ts)}, before the work went back to “${curLabel}”`],
      skipped: [x.label, 'not recorded: the work moved past it without a record of it'], todo: [x.label, 'still to do'],
    }[st];
    const cls = final ? end : `${STEP_CLASS[st]}${st === 'current' && tone ? ` ${tone}` : ''}`;
    return html`<div class="step ${cls}" role="listitem" ${tipAttr(final ? [x.label, row.outcome?.from ? `from ${OUTCOME_FROM[row.outcome.from]
      ?? row.outcome.from}` : '', clock(x.ts)] : tip)}><div class="c" aria-hidden="true">${
      st === 'skipped' ? '' : i}</div><div class="l">${x.label}</div>${caption ? html`<span class="st">${caption}</span>` : ''}<div class="g">${
        st === 'skipped' ? 'not recorded' : x.ts ? clock(x.ts) : x.key === 'closed' ? 'not yet' : ''}</div></div>`;
  });
  const legend = LEGEND.filter(([st]) => shown.has(st)).map(([st, word]) => html`<span><i class="k ${STEP_CLASS[st]}${st === 'current' && tone
    ? ` ${tone}` : ''}"></i>${word}</span>`);
  return html`<div class="stepper mstepper" role="list">${markup}</div><div class="step-legend">${legend}</div>${m.regressed
    ? html`<p class="muted m-0 mt-8 fs-12-5">↺ The last check after the change failed: it was retested and went red again.</p>` : ''}`;
}
const STEP_CLASS = { done: 'done', current: 'now', earlier: 'earlier', skipped: 'skipped', todo: '' };
const STEP_TONE = { running: 'run', waiting: 'wait' };
const STEP_CAPTION = { run: 'working now', wait: 'waiting for you', block: 'regressed', '': 'stopped here' };
const LEGEND = [['done', 'done'], ['current', 'where it is now'], ['earlier', 'reached before the work went back'], ['skipped', 'not recorded'],
  ['todo', 'still to do']];

/** The work behind a task: one entry per session and per playbook run (the stages its ledger recorded), and the outcome
 *  when nothing else closed it. `end` is when the work stopped, which places it in the story (shared/story.mjs). */
export function timelineEntries(row) {
  const events = row.milestones?.events ?? [];
  const entries = [
    ...taskSessions(row).map((x) => ({ ts: x.started, end: x.last, session: x.id, subject: row.subject, x, ms: events.filter((e) => e.session === x.id) })),
    // A run still going counts from its last update; a finished one from its start, which is the note it led to.
    ...taskRuns(row).map((r) => ({ ts: r.started ?? r.updated, end: ['done', 'partial', 'abandoned'].includes(r.status) ? null : r.updated, r, ms: events.filter((e) => e.run === r.id) })).filter((e) => e.ms.length),
  ];
  const tail = events.filter((e) => !e.session && !e.run);
  if (tail.length) entries.push({ ts: tail.at(-1).ts ?? row.last, outcome: tail.at(-1) });
  return entries;
}

export const whenOf = (t) => new Date(ms(t)).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const dotOf = (list) => { const top = list.filter((m) => MS_LOOK[m.key]).sort((a, b) => MILESTONE_ORDER.indexOf(b.key) - MILESTONE_ORDER.indexOf(a.key))[0]; return top ? (top.key === 'regressed' || list.at(-1)?.key === 'regressed' ? 'bad' : MS_LOOK[top.key][1]) : ''; };

/** One entry of the timeline: a session's headline, what it did, the stages it reached and its last word; a run's stages.
 *  A session whose story is a note on the page (`told`, their titles) does not say it again. */
export function timelineItem(e, { told = null } = {}) {
  if (e.outcome) return html`<li class="tl-item"><span class="tl-dot ${
    MS_LOOK.closed[1]}" aria-hidden="true">★</span><div class="tl-head"><span class="tl-when">${whenOf(e.ts)}</span></div><div class="tl-h">${
      e.outcome.text ?? 'Closed'}</div></li>`;
  if (e.r) return html`<li class="tl-item"><span class="tl-dot ${dotOf(e.ms)}" aria-hidden="true">▣</span><div class="tl-head"><span class="tl-when">${whenOf(e.ts)}</span><span class="tag">playbook run</span></div><div class="tl-h">${link(href.run(e.r.id), `${pbName(e.r.playbook)} run`)} ${pill(e.r.status)}</div>${e.r.progress ? html`<div class="tl-b">${e.r.progress}</div>` : ''}<div class="tl-ms">${mergeMs(e.ms).map(msChip)}</div></li>`;
  const x = e.x;
  const st = sessionState(x);
  const waits = st === 'idle' && waitsForYou(x);
  const mark = x.live ? (st === 'busy' ? html`<span class="pill busy">working now</span>` : waits ? html`<span class="pill wait">waiting for you</span>`
    : st === 'idle' ? html`<span class="pill ok">idle</span>` : html`<span class="pill">quiet</span>`)
    : x.ran?.checks.last === 'red' ? html`<span class="pill bad">ended red</span>` : '';
  const story = x.story ?? { headline: sesName(x), body: null, from: 'title' };
  const repeats = story.from === 'note' && Boolean(told?.has(story.headline));
  const said = !x.live && x.last_text ? html`<blockquote class="tl-q"><span class="tl-ql">Its last message</span>${cut(x.last_text, 260)}</blockquote>`
    : x.live && st === 'idle' && sessionAsks(x) ? html`<blockquote class="tl-q"><span class="tl-ql">${waits ? 'It asks you' : 'Its last message'}</span>${
      sessionAsks(x, 260)}</blockquote>` : '';
  return html`<li class="tl-item${x.live ? ' live' : ''}"><span class="tl-dot ${dotOf(e.ms)}" aria-hidden="true">${x.live ? '●' : ''}</span>
    <div class="tl-head"><span class="tl-when">${whenOf(x.started)}</span><span>${dur(x.active_min)}</span>${link(href.session(x.id), sesName(x))}${mark}${
      e.subject && x.subject !== e.subject ? html`<span class="tag">${x.subject}</span>` : ''}</div>
    ${repeats ? '' : html`<div class="tl-h">${story.headline}<span class="tl-src">${STORY_FROM[story.from] ?? ''}</span></div>`}
    ${story.body && !repeats ? html`<div class="tl-b">${story.body}</div>` : ''}
    ${e.ms.length ? html`<div class="tl-ms">${mergeMs(e.ms).map(msChip)}</div>` : ''}
    ${said}</li>`;
}
export const MILESTONE_ORDER = ['started', 'understood', 'reproduced', 'diagnosed', 'planned', 'approved', 'implemented', 'verified', 'reviewed', 'shipped',
  'closed', 'regressed'];
