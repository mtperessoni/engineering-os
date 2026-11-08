// A ticket (or plan, PR, branch): its status, run, what has been done, notes, evidence and files.
import { cut, dur, plural } from '../../../shared/format.mjs';
import { ms } from '../../../shared/time.mjs';
import { KIND } from '../../../shared/vocab.mjs';
import { detail } from '../api.js';
import { stageGantt, stepper } from '../charts/run.js';
import { ago, clock, minsSince } from '../clock.js';
import { pbName, projName, repoName, sesName, sessionAsks, sessionSays, sessionState, subjectTitle, waitsForYou, taskRows, taskRuns, taskSessions, taskTotals,
  termName } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { card, empty, href, kindChip, link, pageOf, pill, reveal, tech } from '../ui/parts.js';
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
  return { sessions: done.map((x) => ({ name: sesName(x), href: href.session(x.id), ago: ago(x.status_since ?? x.last), says: cut(x.ask?.summary ?? x.last_text ?? '', 200) })) };
}

export async function viewTicket(project, subject, runId) {
  const s = S.snap;
  const row = s.subjects.find((x) => x.project === project && x.subject === subject);
  if (!row) return empty(`No subject ${subject} in ${projName(project)}.`);
  // The ticket with its branch aliases (plan 013 D1): their runs, sessions and alerts are the ticket's.
  const runs = taskRuns(row).sort((a, b) => ms(a.started) - ms(b.started));
  const pick = runs.find((r) => r.id === (runId ?? S.pickRun)) ?? runs.at(-1);
  const sessions = taskSessions(row).map((x) => ({ ...x, linkKind: pick ? (x.runs.find((l) => l.run === pick.id)?.link ?? 'subject')
    : 'subject' })).sort((a, b) => ms(a.started) - ms(b.started));
  const run = pick ? (await detail('run', pick.id)) ?? pick : null;
  const runNo = (r) => /-(r\d+)$/.exec(r.folder)?.[1] ?? r.run ?? '';
  const tabs = runs.length > 1 ? html`<div class="seg">${runs.map((r) => html`<button class="${r.id === pick.id ? 'on' : ''}" data-run="${r.id}">${
    pbName(r.playbook) || r.folder} ${runNo(r)}</button>`)}</div>` : '';
  const ev = run?.evidence ?? [];
  const evCount = (st) => ev.filter((e) => e.status === st).length;
  const marks = run?.timeline?.marks ?? [];
  const facts = run && !run.legacy ? html`<div class="facts"><div class="fact"><b>${
    marks.filter((m) => m.kind === 'step').length}</b>steps done</div><div class="fact"><b>${
      marks.filter((m) => m.kind === 'gate' && m.result === 'pass').length}</b>gates passed</div><div class="fact"><b>${
        evCount('confirmed')}</b>confirmed facts</div><div class="fact"><b>${evCount('probable')}</b>probable</div>${evCount('refuted')
          ? html`<div class="fact"><b>${evCount('refuted')}</b>refuted ideas</div>` : ''}<div class="fact"><b>${
            (run.side_effects ?? []).length}</b>commits, pushes, PRs</div><div class="fact"><b>${(run.reviews ?? []).length}</b>review rounds</div></div>` : '';
  const budget = run && !run.legacy && (run.estimate_min != null || run.stop_at_min != null) ? (() => {
    const max = Math.max(run.elapsed_min ?? 0, run.stop_at_min ?? 0, run.estimate_min ?? 0, 1) * 1.08;
    const pos = (v) => `${Math.min(100, (100 * v) / max)}%`;
    return html`<div class="budget"><div class="track"><div class="fill" style="width:${pos(run.elapsed_min ?? 0)};${
      run.stop_at_min != null && run.elapsed_min >= run.stop_at_min ? 'background:var(--critical)' : ''}"></div>${run.estimate_min != null
        ? html`<div class="mark" style="left:${pos(run.estimate_min)}" title="estimate"></div>` : ''}${run.stop_at_min != null
          ? html`<div class="mark stop" style="left:${pos(run.stop_at_min)}" title="stop point"></div>`
            : ''}</div><div class="legend"><span><i class="sw-s1"></i>spent ${dur(run.elapsed_min)}</span><span><i class="line sw-ink2"></i>estimate ${
              dur(run.estimate_min)}</span><span><i class="line sw-critical"></i>stop point ${dur(run.stop_at_min)}</span></div></div>`;
  })() : '';
  const TEXT = /\.(?:md|txt|yaml|yml|json|jsonl|log|csv|cjs|mjs|js|ts|tsx|patch|diff)$/i;
  const fileLink = (f) => (TEXT.test(f) ? html`<a href="#" data-file="${f}" data-runid="${run.id}">${f}</a>` : html`<span>${f}</span>`);
  const mainFiles = (run?.files ?? []).filter((f) => !/^(work|evidence|subagents)\//.test(f) && !/^(ledger\.jsonl|state\.yaml)$/.test(f));
  const otherFiles = (run?.files ?? []).filter((f) => !mainFiles.includes(f));
  const mentioned = s.sessions.filter((x) => (row.mentioned ?? []).includes(x.id)).sort((a, b) => ms(b.started) - ms(a.started));
  const keys = new Set(taskRows(row).map((r) => r.subject));
  const alerts = s.alerts.filter((a) => a.project === project && keys.has(a.subject) && !(row.mentioned ?? []).includes(a.session) && (S.details || a.severity !== 'low'));
  const keyIsTitle = row.kind !== 'ticket' || !row.title;
  const repos = run && !run.legacy && run.repos?.length ? html`<div class="meta mt-10">${run.repos.map((r) => html`<span>${repoName(project, r.key)}${r.branch
    ? html` on <span class="mono">${r.branch}</span>` : ''}</span>`).flatMap((m, i) => (i ? [html`<span class="sep"></span>`, m] : [m]))}</div>` : '';
  const evPage = pageOf('evidence', ev);
  // Review 1 of slice 7: `waiting` is set for a blocked run and one waiting for review too; without Details, the waiting
  // card says which, and the run's stepper (its caption) stays.
  const unusual = run && !run.legacy && run.waiting ? { blocked: 'blocked', 'waiting-review': 'waiting for review' }[run.status] ?? null : null;
  return html`
    <div><div class="crumbs">${link(href.project(project), projName(project))} / ${(KIND[row.kind] ?? KIND.ticket)[0].toLowerCase()}</div>
    <div class="hero"><div class="flex-1">${kindChip(row.kind)}<h1>${keyIsTitle ? subjectTitle(row)
      : html`<span class="tkey">${row.subject}</span> ${row.title}`}</h1>
      <div class="meta">${(() => { const t = taskTotals(row); return t.sessions ? html`${plural(t.sessions,
        'work session')} · ${dur(t.active)} of agent time · ${plural(t.commits, 'commit')}` : 'no work session recorded'; })()}${row.parent?.title
          ? html` · feature: ${row.parent.title}` : ''}${row.title_from === 'tracker' ? tech(' · title from the tracker') : ''}</div></div>
      <div class="actions">${tabs}</div></div></div>
    ${ticketTabs(row.project, row.subject, 'story')}
    ${statusCard(row, run, sessions)}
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
    ${run ? card(run.legacy ? 'Old-format run' : html`${pbName(run.playbook)} run ${runNo(run)}`, run.legacy
      ? html`<div class="notice">This run was written before the run contract (state.md, no ledger), so there are no phases to show. Its files are below.</div>`
      // Plan 023 slice 7: one progress view (the stage above); the run's stepper, facts and stages over time with Details.
      : html`${run.progress ? html`<p class="say progress-line">${run.progress}${run.state_behind
        ? html` <span class="hint">(from its state file, which is behind its ledger: the run is at gate ${run.waiting?.gate ?? '?'})</span>` : ''}</p>` : ''}${budget}${repos}${S.details || unusual ? html`<div class="mt-14">${stepper(run)}</div>` : ''}${S.details ? html`<div class="mt-14">${facts}</div>${
        stageGantt(run) ? html`<h3 class="sub-h">Stages over time</h3>${stageGantt(run)}` : ''}` : ''}`, { hint: run.legacy ? '' : html`started ${clock(run.started)} · updated ${ago(run.updated)}` }) : ''}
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
    ${run && ev.length ? card('Evidence', html`${shown('evidence') ? html`${evPage.pager}<div class="list">${
      evPage.items.map((e) => html`<div class="row"><div class="main"><div class="say">${e.claim}</div>${tech(html`<div class="meta mono">${e.id} · ${
        e.artifact ?? ''}</div>`)}</div><div class="side">${pill(e.status)}</div></div>`)}</div>` : ''}<div class="inset">${reveal('evidence',
          `${ev.length} evidence records`)}</div>`, { flush: true, hint: html`${evCount('confirmed')} confirmed · ${evCount('probable')} probable · ${
            evCount('refuted')} refuted` }) : ''}
    ${run?.files?.length ? card('Run files', html`<div class="files">${mainFiles.map(fileLink)}</div>${otherFiles.length ? html`${shown('files')
      ? html`<div class="files">${otherFiles.map(fileLink)}</div>` : ''}<div class="inset-foot">${reveal('files', `${
        otherFiles.length} evidence and working files`)}</div>` : ''}`, { flush: true, hint: 'opens as plain text' }) : ''}`;
}
