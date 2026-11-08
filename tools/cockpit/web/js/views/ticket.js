// A ticket (or plan, PR, branch): its status, run, what has been done, notes, evidence and files.
import { cut, dur, plural, sentence } from '../../../shared/format.mjs';
import { ms } from '../../../shared/time.mjs';
import { KIND } from '../../../shared/vocab.mjs';
import { detail } from '../api.js';
import { ago, clock, minsSince } from '../clock.js';
import { pbName, projName, sesName, sessionAsks, sessionSays, sessionState, sessionsOnTask, subjectTitle, waitsForYou, taskRows, taskRuns, taskSessions, taskTotals,
  termName } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { card, empty, href, kindChip, link, pill, reveal, tech } from '../ui/parts.js';
import { runNo, runsCard } from '../ui/runs.js';
import { journal, statusCard } from '../ui/session.js';
import { stageCard } from '../ui/stage.js';
import { outcomeBadge, progressBar, progressTimeline } from '../ui/task.js';
import { ticketTabs } from '../ui/usage.js';
import { alertList } from '../ui/work.js';

/** What "your move" means here (plan 024): the shown run waiting at a gate, else the newest one that waits, with its question, sheet and how long; else
 *  the open sessions that finished their turn and what each said. */
function moveOf(runs, sessions, runNo, shown) {
  const r = shown?.waiting ? shown : [...runs].reverse().find((x) => x.waiting);
  if (r) {
    const w = r.waiting;
    return { gate: { question: w.ask?.question ?? w.sheet_title ?? `your answer at ${w.gate ?? r.next}`, gate: w.gate ?? r.next ?? '?', run: `${pbName(r.playbook)} run ${runNo(r)}`,
      run_id: r.id, since: w.since ? dur(minsSince(w.since)) : null, sheet_file: w.sheet_file ?? null, behind: Boolean(r.state_behind), status: r.status, above: r.id === shown?.id } };
  }
  const done = sessions.filter((x) => x.live && sessionState(x) === 'idle').slice(0, 3);
  return { sessions: done.map((x) => ({ name: sesName(x), href: href.session(x.id), ago: ago(x.status_since ?? x.last), says: cut(sentence(x.ask?.summary ?? x.last_text), 200) })) };
}

export async function viewTicket(project, subject, runId) {
  const s = S.snap;
  const row = s.subjects.find((x) => x.project === project && x.subject === subject);
  if (!row) return empty(`No subject ${subject} in ${projName(project)}.`);
  // The ticket with its branch aliases (plan 013 D1): their runs, sessions and alerts are the ticket's.
  const runs = taskRuns(row).sort((a, b) => (ms(a.started) || 0) - (ms(b.started) || 0));
  // The run the page speaks for: the one asked by its address, else the newest that waits for the owner, else the newest.
  const pick = runs.find((r) => r.id === runId) ?? [...runs].reverse().find((r) => r.waiting) ?? runs.at(-1);
  const sessions = taskSessions(row).map((x) => ({ ...x, linkKind: pick ? (x.runs.find((l) => l.run === pick.id)?.link ?? 'subject')
    : 'subject' })).sort((a, b) => ms(a.started) - ms(b.started));
  const onTask = new Set(sessionsOnTask(row).map((x) => x.id));
  const run = pick ? (await detail('run', pick.id)) ?? pick : null;
  const mentioned = s.sessions.filter((x) => (row.mentioned ?? []).includes(x.id)).sort((a, b) => ms(b.started) - ms(a.started));
  const keys = new Set(taskRows(row).map((r) => r.subject));
  const alerts = s.alerts.filter((a) => a.project === project && keys.has(a.subject) && !(row.mentioned ?? []).includes(a.session) && (S.details || a.severity !== 'low'));
  const keyIsTitle = row.kind !== 'ticket' || !row.title;
  // Review 1 of slice 7: `waiting` is set for a blocked run and one waiting for review too; without Details, the waiting
  // card says which, and the run's stepper (its caption) stays.
  const unusual = run && !run.legacy && run.waiting ? { blocked: 'blocked', 'waiting-review': 'waiting for review' }[run.status] ?? null : null;
  return html`
    <div><div class="crumbs">${link(href.project(project), projName(project))} / ${(KIND[row.kind] ?? KIND.ticket)[0].toLowerCase()}</div>
    <div class="hero"><div class="flex-1">${kindChip(row.kind)}<h1>${keyIsTitle ? subjectTitle(row)
      : html`<span class="tkey">${row.subject}</span> ${row.title}`}</h1>
      <div class="meta">${(() => { const t = taskTotals(row); return t.sessions ? html`${plural(t.sessions,
        'work session')} · <span title="The sum of its sessions' active time, from their transcripts">${dur(t.active)} of agent time</span> · ${plural(t.commits, 'commit')}` : 'no work session recorded'; })()}${row.parent?.title
          ? html` · feature: ${row.parent.title}` : ''}${row.title_from === 'tracker' ? tech(' · title from the tracker') : ''}</div></div></div></div>
    ${ticketTabs(row.project, row.subject, 'story')}
    ${statusCard(row, run, sessions.filter((x) => onTask.has(x.id)))}
    ${run?.waiting ? card('What it waits for from you', html`<div class="list"><div class="row"><div class="main"><div class="title">${
      run.waiting.ask?.question ?? run.waiting.sheet_title ?? html`Your answer at ${run.waiting.gate ?? run.next}`}</div><div class="meta"><span>gate ${
        run.waiting.gate ?? run.next}</span>${unusual ? html`<span class="sep"><b>${unusual}</b></span>` : ''}<span class="sep">waiting for ${dur(minsSince(run.waiting.since))}</span>${run.waiting.sheet_file
          ? html`<span class="sep mono">${run.waiting.sheet_file}</span>` : ''}</div></div>${run.waiting.sheet_file
            ? html`<button class="btn primary" data-file="${run.waiting.sheet_file}" data-runid="${run.id}">Open the sheet</button>` : pill(run.status)}</div>
      ${run.waiting.ask?.items?.length ? run.waiting.ask.items.map((i) => html`<div class="row"><div class="main"><div class="title">${i.n}. ${i.title}</div><div class="meta">${
        i.choices.map((c, k) => html`<span class="${k ? 'sep' : ''}">${c.letter}) ${c.text}${i.recommended === c.letter ? ' ★' : ''}</span>`)}</div></div></div>`)
        : (run.waiting.items ?? []).map((i) => html`<div class="row"><div class="main say">${i}</div></div>`)}
      ${run.waiting.answer_hint ? html`<div class="row"><div class="main"><b>How to answer:</b> ${run.waiting.answer_hint}</div></div>` : ''}
      ${(run.handoff?.open ?? []).map((o) => html`<div class="row"><div class="main muted">Open: ${o}</div></div>`)}
      ${(() => { const asking = sessions.filter((x) => x.live && sessionState(x) === 'idle' && waitsForYou(x) && x.linkKind !== 'subject'); return asking.map((x) => html`<a class="row" href="${href.session(x.id)}"><div class="main"><div class="title">Reply in ${termName(x)}</div><div class="meta">${sessionAsks(x, 300) || sessionSays(x)}</div></div>${pill('idle', 'answer there')}</a>`); })()}</div>`, { flush: true }) : ''}
    ${stageCard(row, { move: moveOf(runs, sessions, runNo, run) })}
    ${S.details && row.milestones?.stepper?.length ? card('Progress', progressBar(row), { right: html`${outcomeBadge(row.outcome)}${row.bug
      ? html` <span class="tag">bug</span>` : ''}${row.tracker_status ? html` <span class="tag">tracker: ${row.tracker_status}</span>` : ''}` }) : ''}
    ${alerts.length ? card('Needs a look', alertList(alerts), { flush: true }) : ''}
    ${await runsCard(row, runs, sessions, pick?.id)}
    ${card('What happened', html`${progressTimeline(row)}
      ${mentioned.length ? html`<div class="fold">${reveal('mentioned', `${plural(mentioned.length, 'other session')} only mentioned this ticket`)}${
        shown('mentioned') ? html`<div class="list mt-8">${mentioned.map((x) => html`<a class="row" href="${
          href.session(x.id)}"><div class="main"><div class="title">“${sesName(x)}”</div><div class="meta"><span>${
            clock(x.started)}</span><span class="sep">${x.relation_why ?? 'only mentioned it'}</span></div></div></a>`)}</div>` : ''}</div>` : ''}
      <div class="fold">${reveal('ticket-tech', 'technical details of each session')}${shown('ticket-tech') ? html`<div class="mt-10">${
        journal(sessions)}</div>` : ''}</div>`, { hint: run && !run.legacy
          ? 'newest first · solid stages were recorded by the run, dashed ones inferred from a session'
            : 'newest first · no playbook run: the stages are inferred from what each session did (dashed)' })}
    ${row.notes.length ? card('Outcome notes', html`<div class="list">${
      row.notes.slice().reverse().map((n) => html`<div class="row"><div class="main"><div class="meta"><span>${clock(n.ts)}</span></div>${n.title
        ? html`<div class="title">${n.title}</div>` : ''}${n.did ? html`<div class="say">${n.did}</div>` : ''}${n.left
          ? html`<div class="say"><b>Left:</b> ${n.left}</div>` : ''}${n.wrong ? html`<div class="say"><b>Went wrong:</b> ${n.wrong}</div>` : ''}${n.lesson
            ? html`<div class="say"><b>Lesson:</b> ${n.lesson}</div>` : ''}</div>${pill(n.result)}</div>`)}</div>`, { flush: true }) : ''}
`;
}
