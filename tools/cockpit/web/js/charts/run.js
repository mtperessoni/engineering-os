// Charts of a playbook run: the phase stepper, the mini steps, the stage timeline.
import { dur, plural } from '../../../shared/format.mjs';
import { ms } from '../../../shared/time.mjs';
import { STATUS, table } from '../../../shared/vocab.mjs';
import { clock, minsSince } from '../clock.js';
import { currentLane, pbName } from '../derive.js';
import { html } from '../html.js';
import { tipAttr } from '../ui/parts.js';

/** The phases of a run (its playbook's SKILL.md headings): done ones green, the current one animated (blue while it
 *  runs, amber while it waits, red when blocked), the rest hollow. */
export function stepper(run) {
  if (!run || run.legacy || !run.timeline?.lanes?.length) return '';
  const lanes = run.timeline.lanes;
  const cur = currentLane(run);
  const idx = Math.max(0, lanes.indexOf(cur));
  const closed = ['done', 'partial', 'abandoned'].includes(run.status);
  // The status first: `waiting` is set for a blocked run and one waiting for review too (review 1 #3).
  const [tone, caption] = run.status === 'blocked' ? ['block', 'blocked'] : run.status === 'waiting-review' ? ['wait', 'waiting for review']
    : run.waiting ? ['wait', 'waiting for you'] : ['run', 'in progress'];
  // Each gate once, by its latest result (a go-ahead that waited and then passed reads "G2 ✓").
  const gates = (key) => [...new Map(run.timeline.marks.filter((m) => m.kind === 'gate' && m.lane === key).map((m) => [m.label, m])).values()]
    .map((m) => `${m.label} ${m.result === 'pass' ? '✓' : m.result === 'fail' ? '✕ failed' : '⏸ waiting'}`).join(' · ');
  return html`<div class="stepper" role="list">${lanes.map((l, i) => {
    const now = !closed && i === idx;
    const cls = closed || i < idx ? 'done' : now ? `now ${tone}` : '';
    return html`<div class="step ${cls}" role="listitem" ${tipAttr([l.title, now ? caption : closed || i < idx ? 'done' : 'still to do', `${
      run.timeline.marks.filter((m) => m.lane === l.key && m.kind === 'step').length} step(s) recorded`, gates(l.key)])}><span class="c">${closed || i < idx
        ? '✓' : i + 1}</span><span class="l">${l.title}</span>${now ? html`<span class="st">${caption}</span>` : ''}${gates(l.key)
          ? html`<span class="g">${gates(l.key)}</span>` : ''}</div>`;
  })}</div>`;
}

export function miniSteps(run) {
  if (!run || run.legacy || !run.timeline?.lanes?.length) return '';
  const lanes = run.timeline.lanes;
  const idx = Math.max(0, lanes.indexOf(currentLane(run)));
  const closed = ['done', 'partial', 'abandoned'].includes(run.status);
  return html`<span class="steps" ${tipAttr([`${pbName(run.playbook)}: phase ${idx + 1} of ${lanes.length}`, lanes.map((l) => l.title).join(' → ')])}>${
    lanes.map((l, i) => html`<span class="${closed || i < idx ? 'done' : i === idx ? 'now' : ''}"></span>`)}<em>${closed
      ? STATUS[run.status]?.[2] ?? run.status : lanes[idx]?.title ?? ''}</em></span>`;
}

/** The stage timeline of a playbook run: one bar per phase, from its first to its last event, coloured by
 *  status; a phase still open extends to now (amber while it waits for the owner). Hover lists what ran in it. */
export const PHASE_ST = table({ done: ['done', 'done'], current: ['current', 'running'], waiting: ['waiting', 'waiting for you'], failed: ['failed',
  'gate failed'], blocked: ['failed', 'blocked'], skipped: ['skipped', 'skipped'], upcoming: ['upcoming', 'not reached'] });

export function stageGantt(run) {
  const phases = run?.timeline?.phases ?? [];
  if (!phases.length || phases.every((p) => !p.start)) return '';
  const closed = ['done', 'partial', 'abandoned'].includes(run.status);
  const starts = phases.map((p) => ms(p.start)).filter(Number.isFinite);
  const t0 = Math.min(ms(run.started) || Infinity, ...starts);
  // The work period gets the bar; a run still open shows the time since its last event as a fixed tail, so ten minutes of
  // work are not a sliver next to a night of waiting.
  const t1 = Math.max(...phases.map((p) => ms(p.end)).filter(Number.isFinite));
  const span = Math.max(60000, t1 - t0);
  const WORK = closed ? 100 : 80;
  const pos = (t) => Math.max(0, Math.min(WORK, (WORK * (ms(t) - t0)) / span));
  const marks = run.timeline.marks;
  const rows = phases.map((p) => {
    const [cls, label] = PHASE_ST[p.status] ?? ['upcoming', p.status];
    const open = p.status === 'current' || p.status === 'waiting' || p.status === 'blocked';
    const inPhase = marks.filter((m) => m.lane === p.key && (m.kind === 'step' || m.kind === 'gate'));
    const tip = [`${p.title}: ${label}`, ...inPhase.slice(0, 12).map((m) => `${m.kind === 'gate' ? '◆' : '•'} ${m.label}${m.result ? ` ${m.result}`
      : ''}${m.detail ? `: ${String(m.detail).slice(0, 70)}` : ''}`), inPhase.length > 12 ? `… ${inPhase.length - 12} more` : ''];
    const work = p.start ? Math.max(0, Math.round((ms(p.end) - ms(p.start)) / 60000)) : null;
    const bar = p.start ? html`<span class="g-bar ${cls}" style="left:${pos(p.start)}%;width:${Math.max(1.2,
      pos(p.end) - pos(p.start))}%" ${tipAttr(tip)}></span>` : '';
    const ext = p.start && open ? html`<span class="g-ext ${cls}" style="left:${pos(p.end)}%;width:${Math.max(0, 100 - pos(p.end))}%" ${
      tipAttr([`${label} since ${clock(p.end)}`, `${dur(minsSince(p.end))} so far`])}></span>` : '';
    const gates = p.gates.map((g) => `${g.id} ${g.result === 'pass' ? '✓' : g.result === 'fail' ? '✕' : '⏸'}`).join(' · ');
    const summary = p.start ? `${plural(p.steps, 'step')}${gates ? ` · ${gates}` : ''} · ${dur(work)}${open ? ` · ${label} ${
      dur(minsSince(p.end))}` : ''}` : label;
    return html`<div class="g-row ${cls}"><div class="g-l">${p.title}</div><div class="g-t">${bar}${ext}</div><div class="g-s">${summary}</div></div>`;
  });
  const fmt = (d) => (span < 20 * 3600000 ? d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : d.toLocaleString(undefined,
    { month: 'short', day: 'numeric', hour: '2-digit' }));
  const ticks = [0, 0.5, 1].map((f) => html`<span style="left:${f * WORK}%">${fmt(new Date(t0 + span * f))}</span>`);
  if (!closed) ticks.push(html`<span style="left:100%">now (${dur(Math.round((Date.now() - t1) / 60000))} later)</span>`);
  return html`<div class="gantt">${rows}<div class="g-row g-axisrow"><div class="g-l"></div><div class="g-axis">${ticks}</div><div class="g-s"></div></div></div>
    <div class="legend under"><span><i class="sw-s1"></i>done</span><span><i class="sw-s3"></i>running</span><span><i class="sw-warning"></i>waiting for you</span><span><i class="sw-critical"></i>gate failed or blocked</span><span class="muted">hover a bar for the steps and gates of that phase</span></div>`;
}
