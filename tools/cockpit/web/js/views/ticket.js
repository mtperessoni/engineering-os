// A ticket (or plan, PR, branch): its status, run, what has been done, notes, evidence and files.
import { dur, plural } from '../../../shared/format.mjs';
import { ms } from '../../../shared/time.mjs';
import { KIND } from '../../../shared/vocab.mjs';
import { detail } from '../api.js';
import { stageGantt, stepper } from '../charts/run.js';
import { ago, clock, minsSince } from '../clock.js';
import { pbName, projName, repoName, sesName, sessionAsks, sessionSays, sessionState, subjectTitle, taskRows, taskRuns, taskSessions, taskTotals, termName } from '../derive.js';
import { esc } from '../html.js';
import { S, shown } from '../state.js';
import { card, empty, href, kindChip, link, pageOf, pill, reveal, tech } from '../ui/parts.js';
import { journal, statusCard } from '../ui/session.js';
import { outcomeBadge, progressBar, progressTimeline } from '../ui/task.js';
import { alertList } from '../ui/work.js';

export async function viewTicket(project, subject, runId) {
  const s = S.snap;
  const row = s.subjects.find((x) => x.project === project && x.subject === subject);
  if (!row) return empty(`No subject ${subject} in ${projName(project)}.`);
  // The ticket with its branch aliases (plan 013 D1): their runs, sessions and alerts are the ticket's.
  const runs = taskRuns(row).sort((a, b) => ms(a.started) - ms(b.started));
  const pick = runs.find((r) => r.id === (runId ?? S.pickRun)) ?? runs.at(-1);
  const sessions = taskSessions(row).map((x) => ({ ...x, linkKind: pick ? (x.runs.find((l) => l.run === pick.id)?.link ?? 'subject') : 'subject' })).sort((a, b) => ms(a.started) - ms(b.started));
  const run = pick ? (await detail('run', pick.id)) ?? pick : null;
  const runNo = (r) => /-(r\d+)$/.exec(r.folder)?.[1] ?? r.run ?? '';
  const tabs = runs.length > 1 ? `<div class="seg">${runs.map((r) => `<button class="${r.id === pick.id ? 'on' : ''}" data-run="${esc(r.id)}">${esc(pbName(r.playbook) || r.folder)} ${esc(runNo(r))}</button>`).join('')}</div>` : '';
  const ev = run?.evidence ?? [];
  const evCount = (st) => ev.filter((e) => e.status === st).length;
  const marks = run?.timeline?.marks ?? [];
  const facts = run && !run.legacy ? `<div class="facts"><div class="fact"><b>${marks.filter((m) => m.kind === 'step').length}</b>steps done</div><div class="fact"><b>${marks.filter((m) => m.kind === 'gate' && m.result === 'pass').length}</b>gates passed</div><div class="fact"><b>${evCount('confirmed')}</b>confirmed facts</div><div class="fact"><b>${evCount('probable')}</b>probable</div>${evCount('refuted') ? `<div class="fact"><b>${evCount('refuted')}</b>refuted ideas</div>` : ''}<div class="fact"><b>${(run.side_effects ?? []).length}</b>commits, pushes, PRs</div><div class="fact"><b>${(run.reviews ?? []).length}</b>review rounds</div></div>` : '';
  const budget = run && !run.legacy && (run.estimate_min != null || run.stop_at_min != null) ? (() => {
    const max = Math.max(run.elapsed_min ?? 0, run.stop_at_min ?? 0, run.estimate_min ?? 0, 1) * 1.08;
    const pos = (v) => `${Math.min(100, (100 * v) / max)}%`;
    return `<div class="budget"><div class="track"><div class="fill" style="width:${pos(run.elapsed_min ?? 0)};${run.stop_at_min != null && run.elapsed_min >= run.stop_at_min ? 'background:var(--critical)' : ''}"></div>${run.estimate_min != null ? `<div class="mark" style="left:${pos(run.estimate_min)}" title="estimate"></div>` : ''}${run.stop_at_min != null ? `<div class="mark stop" style="left:${pos(run.stop_at_min)}" title="stop point"></div>` : ''}</div><div class="legend"><span><i style="background:var(--s1)"></i>spent ${esc(dur(run.elapsed_min))}</span><span><i class="line" style="background:var(--ink-2)"></i>estimate ${esc(dur(run.estimate_min))}</span><span><i class="line" style="background:var(--critical)"></i>stop point ${esc(dur(run.stop_at_min))}</span></div></div>`;
  })() : '';
  const TEXT = /\.(?:md|txt|yaml|yml|json|jsonl|log|csv|cjs|mjs|js|ts|tsx|patch|diff)$/i;
  const fileLink = (f) => (TEXT.test(f) ? `<a href="#" data-file="${esc(f)}" data-runid="${esc(run.id)}">${esc(f)}</a>` : `<span>${esc(f)}</span>`);
  const mainFiles = (run?.files ?? []).filter((f) => !/^(work|evidence|subagents)\//.test(f) && !/^(ledger\.jsonl|state\.yaml)$/.test(f));
  const otherFiles = (run?.files ?? []).filter((f) => !mainFiles.includes(f));
  const mentioned = s.sessions.filter((x) => (row.mentioned ?? []).includes(x.id)).sort((a, b) => ms(b.started) - ms(a.started));
  const keys = new Set(taskRows(row).map((r) => r.subject));
  const alerts = s.alerts.filter((a) => a.project === project && keys.has(a.subject) && !(row.mentioned ?? []).includes(a.session) && (S.details || a.severity !== 'low'));
  const keyIsTitle = row.kind !== 'ticket' || !row.title;
  const repos = run && !run.legacy && run.repos?.length ? `<div class="meta" style="margin-top:10px">${run.repos.map((r) => `<span>${esc(repoName(project, r.key))}${r.branch ? ` on <span class="mono">${esc(r.branch)}</span>` : ''}</span>`).join('<span class="sep"></span>')}</div>` : '';
  const evPage = pageOf('evidence', ev);
  return `
    <div><div class="crumbs">${link(href.project(project), projName(project))} / ${esc((KIND[row.kind] ?? KIND.ticket)[0].toLowerCase())}</div>
    <div class="hero"><div style="flex:1;min-width:0">${kindChip(row.kind)}<h1>${keyIsTitle ? esc(subjectTitle(row)) : `<span class="tkey">${esc(row.subject)}</span> ${esc(row.title)}`}</h1>
      <div class="meta">${(() => { const t = taskTotals(row); return t.sessions ? `${plural(t.sessions, 'work session')} · ${esc(dur(t.active))} of agent time · ${plural(t.commits, 'commit')}` : 'no work session recorded'; })()}${row.parent?.title ? ` · feature: ${esc(row.parent.title)}` : ''}${row.title_from === 'tracker' ? tech(' · title from the tracker') : ''}</div></div>
      <div class="actions">${tabs}</div></div></div>
    ${statusCard(row, run, sessions)}
    ${row.milestones?.stepper?.length ? card('Progress', progressBar(row), { right: `${outcomeBadge(row.outcome)}${row.bug ? ' <span class="tag">bug</span>' : ''}${row.tracker_status ? ` <span class="tag">tracker: ${esc(row.tracker_status)}</span>` : ''}` }) : ''}
    ${alerts.length ? card('Needs a look', alertList(alerts), { flush: true }) : ''}
    ${run ? card(run.legacy ? 'Old-format run' : `${pbName(run.playbook)} run ${runNo(run)}`, run.legacy ? `<div class="notice">This run was written before the run contract (state.md, no ledger), so there are no phases to show. Its files are below.</div>` : `${stepper(run)}${run.progress ? `<p class="say" style="margin:16px 0 12px">${esc(run.progress)}</p>` : ''}${budget}${repos}<div style="margin-top:14px">${facts}</div>${stageGantt(run) ? `<h3 class="sub-h">Stages over time</h3>${stageGantt(run)}` : ''}`, { hint: run.legacy ? '' : `started ${clock(run.started)} · updated ${ago(run.updated)}` }) : ''}
    ${run?.waiting ? card('What it waits for from you', `<div class="list"><div class="row"><div class="main"><div class="title">${esc(run.waiting.sheet_title ?? `Your answer at ${run.waiting.gate ?? run.next}`)}</div><div class="meta"><span>gate ${esc(run.waiting.gate ?? run.next)}</span><span class="sep">waiting for ${esc(dur(minsSince(run.waiting.since)))}</span>${run.waiting.sheet_file ? `<span class="sep mono">${esc(run.waiting.sheet_file)}</span>` : ''}</div></div>${run.waiting.sheet_file ? `<button class="btn primary" data-file="${esc(run.waiting.sheet_file)}" data-runid="${esc(run.id)}">Open the sheet</button>` : pill(run.status)}</div>
      ${(run.waiting.items ?? []).map((i) => `<div class="row"><div class="main say">${esc(i)}</div></div>`).join('')}
      ${run.waiting.answer_hint ? `<div class="row"><div class="main"><b>How to answer:</b> ${esc(run.waiting.answer_hint)}</div></div>` : ''}
      ${(run.handoff?.open ?? []).map((o) => `<div class="row"><div class="main muted">Open: ${esc(o)}</div></div>`).join('')}
      ${(() => { const asking = sessions.filter((x) => x.live && sessionState(x) === 'idle' && x.linkKind !== 'subject'); return asking.map((x) => `<a class="row" href="${esc(href.session(x.id))}"><div class="main"><div class="title">Reply in ${esc(termName(x))}</div><div class="meta">${esc(sessionAsks(x, 300) || sessionSays(x))}</div></div>${pill('idle', 'answer there')}</a>`).join(''); })()}</div>`, { flush: true }) : ''}
    ${card('What happened', `${progressTimeline(row)}
      ${mentioned.length ? `<div class="fold">${reveal('mentioned', `${plural(mentioned.length, 'other session')} only mentioned this ticket`)}${shown('mentioned') ? `<div class="list" style="margin-top:8px">${mentioned.map((x) => `<a class="row" href="${esc(href.session(x.id))}"><div class="main"><div class="title">“${esc(sesName(x))}”</div><div class="meta"><span>${esc(clock(x.started))}</span><span class="sep">${esc(x.relation_why ?? 'only mentioned it')}</span></div></div></a>`).join('')}</div>` : ''}</div>` : ''}
      <div class="fold">${reveal('ticket-tech', 'technical details of each session')}${shown('ticket-tech') ? `<div style="margin-top:10px">${journal(sessions)}</div>` : ''}</div>`, { hint: run && !run.legacy ? 'newest first · solid stages were recorded by the run, dashed ones inferred from a session' : 'newest first · no playbook run: the stages are inferred from what each session did (dashed)' })}
    ${row.notes.length ? card('Outcome notes', `<div class="list">${row.notes.slice().reverse().map((n) => `<div class="row"><div class="main"><div class="meta"><span>${esc(clock(n.ts))}</span></div>${n.title ? `<div class="title">${esc(n.title)}</div>` : ''}${n.did ? `<div class="say">${esc(n.did)}</div>` : ''}${n.left ? `<div class="say"><b>Left:</b> ${esc(n.left)}</div>` : ''}${n.wrong ? `<div class="say"><b>Went wrong:</b> ${esc(n.wrong)}</div>` : ''}${n.lesson ? `<div class="say"><b>Lesson:</b> ${esc(n.lesson)}</div>` : ''}</div>${pill(n.result)}</div>`).join('')}</div>`, { flush: true }) : ''}
    ${run && ev.length ? card('Evidence', `${shown('evidence') ? `${evPage.pager}<div class="list">${evPage.items.map((e) => `<div class="row"><div class="main"><div class="say">${esc(e.claim)}</div>${tech(`<div class="meta mono">${esc(e.id)} · ${esc(e.artifact ?? '')}</div>`)}</div><div class="side">${pill(e.status)}</div></div>`).join('')}</div>` : ''}<div style="padding:10px 16px">${reveal('evidence', `${ev.length} evidence records`)}</div>`, { flush: true, hint: `${evCount('confirmed')} confirmed · ${evCount('probable')} probable · ${evCount('refuted')} refuted` }) : ''}
    ${run?.files?.length ? card('Run files', `<div class="files">${mainFiles.map(fileLink).join('')}</div>${otherFiles.length ? `${shown('files') ? `<div class="files">${otherFiles.map(fileLink).join('')}</div>` : ''}<div style="padding:0 16px 12px">${reveal('files', `${otherFiles.length} evidence and working files`)}</div>` : ''}`, { flush: true, hint: 'opens as plain text' }) : ''}`;
}
