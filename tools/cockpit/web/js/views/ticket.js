// A ticket (or plan, PR, branch): its head, your move, its story, and beside them the PR, the runs and what needs a look.
import { dur, plural } from '../../../shared/format.mjs';
import { ms } from '../../../shared/time.mjs';
import { KIND, SOURCE_WORDS } from '../../../shared/vocab.mjs';
import { detail, lastMessage } from '../api.js';
import { clock } from '../clock.js';
import { pbName, projName, sesName, sessionsOnTask, subjectTitle, taskRows, taskRuns, taskSessions, taskTotals } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { moveOf, movePanel } from '../ui/move.js';
import { arrange, orderSwitch, ticketOrder } from '../ui/order.js';
import { card, empty, href, link, reveal, tech } from '../ui/parts.js';
import { runMarks, runNo, runsCard } from '../ui/runs.js';
import { journal } from '../ui/session.js';
import { answers, criteriaCard, flowRail, lanes } from '../ui/answers.js';
import { prCard, safeUrl, ticketMenu } from '../ui/stage.js';
import { storyCard } from '../ui/story.js';
import { outcomeBadge, progressBar } from '../ui/task.js';
import { ticketTabs } from '../ui/usage.js';
import { alertList, alertRows } from '../ui/work.js';

const URGENT = new Set(['critical', 'high']);

/** One line of facts under the title: the PR, the work so far, what needs a look. */
function factsLine(row, alerts) {
  const t = taskTotals(row);
  const pr = row.stage?.pr;
  const url = safeUrl(pr?.url);
  const urgent = alerts.filter((a) => URGENT.has(a.severity)).length;
  return html`<div class="meta tk-facts">${pr?.number != null ? html`<span>${url ? html`<a href="${url}" target="_blank" rel="noopener noreferrer">PR #${pr.number}</a>` : html`PR #${pr.number}`}</span>` : ''}<span class="${pr?.number != null ? 'sep' : ''}">${t.sessions ? html`${plural(t.sessions,
    'work session')} · <span title="The sum of its sessions' active time, from their transcripts">${dur(t.active)} of agent time</span> · ${plural(t.commits, 'commit')}` : 'no work session recorded'}</span>${row.parent?.title
      ? html`<span class="sep">feature: ${row.parent.title}</span>` : ''}${row.title_from === 'tracker' ? tech(html`<span class="sep">title from the tracker</span>`) : ''}${alerts.length
        ? html`<button class="chip tk-alert${urgent ? ' urgent' : ''}" data-jump="tk-look">${urgent ? `${urgent} urgent` : plural(alerts.length, 'alert')}</button>` : ''}</div>`;
}

/** The alerts as a count; urgent ones on screen, the rest on request. */
function lookCard(alerts) {
  if (!alerts.length) return '';
  const urgent = alerts.filter((a) => URGENT.has(a.severity));
  const rest = alerts.filter((a) => !URGENT.has(a.severity));
  const body = html`${urgent.length ? alertRows(urgent) : ''}${rest.length ? html`<div class="tk-fold">${reveal('tk-look-rest', plural(rest.length, urgent.length ? 'more alert' : 'alert'))}${
    shown('tk-look-rest') ? alertList(rest, 'tk-look') : ''}</div>` : ''}`;
  return html`<div id="tk-look">${card('Needs a look', body, { flush: true, cls: 'tk-side-card' })}</div>`;
}

/** The runs in one line each; a click goes to its row in the full list under the story. */
function runList(runs) {
  if (!runs.length) return '';
  return card('Playbook runs', html`<ul class="tk-runs">${[...runs].sort((a, b) => (ms(b.started) || 0) - (ms(a.started) || 0)).map((r) => html`<li><button class="tk-run" data-jump="run-${r.id}"><span class="tk-run-n">${pbName(r.playbook) || r.folder} ${runNo(r)}</span><span class="tk-run-m">${runMarks(r)}</span></button></li>`)}</ul>`, { flush: true, cls: 'tk-side-card tk-side-runs' });
}

/** A task on its project's list that nobody has worked on (plan 032): what its source says, and that. */
function unstartedPage(project, source, task) {
  const url = safeUrl(task.url);
  const word = SOURCE_WORDS[source] ?? source;
  const facts = [task.status, task.priority, task.type, task.due ? `due ${task.due}` : '', task.version, task.path].filter(Boolean);
  return html`<div class="tk-page"><div class="tk-head"><div class="crumbs">${link(href.project(project), projName(project))} / from ${word}</div>
    <div class="tk-title"><h1><span class="tkey">${task.id}</span> ${task.title ?? ''}</h1>${url ? html`<div class="tk-acts"><a class="btn ghost" href="${url}" target="_blank" rel="noopener noreferrer">Open in ${word}</a></div>` : ''}</div>
    <div class="meta tk-facts">${facts.map((x) => html`<span>${x}</span>`)}</div></div>
    ${card('The story', html`<div class="empty">Nobody has worked on it yet.</div>`, { cls: 'tk-story' })}</div>`;
}

export async function viewTicket(project, subject, runId) {
  const s = S.snap;
  const row = s.subjects.find((x) => x.project === project && x.subject === subject);
  if (!row) {
    const source = s.sources?.find((x) => x.project === project);
    const task = source?.tasks.find((t) => t.id === subject);
    return task ? unstartedPage(project, source.source, task) : empty(`No subject ${subject} in ${projName(project)}.`);
  }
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
  const move = moveOf({ row, run, runs, sessions, onTask });
  const msg = move.kind === 'ask' ? await lastMessage(move.session.id, move.session.last) : null;
  const footer = html`${mentioned.length ? html`<div class="fold">${reveal('mentioned', `${plural(mentioned.length, 'other session')} only mentioned this ticket`)}${
    shown('mentioned') ? html`<div class="list mt-8">${mentioned.map((x) => html`<a class="row" href="${
      href.session(x.id)}"><div class="main"><div class="title">“${sesName(x)}”</div><div class="meta"><span>${
        clock(x.started)}</span><span class="sep">${x.relation_why ?? 'only mentioned it'}</span></div></div></a>`)}</div>` : ''}</div>` : ''}
    <div class="fold">${reveal('ticket-tech', 'technical details of each session')}${shown('ticket-tech') ? html`<div class="mt-10">${journal(sessions)}</div>` : ''}</div>`;
  const hint = run && !run.legacy ? '' : 'no playbook run: the stages are inferred from what each session did (dashed)';
  const order = ticketOrder();
  return html`
    <div class="tk-page"><div class="tk-head"><div class="crumbs">${link(href.project(project), projName(project))} / ${(KIND[row.kind] ?? KIND.ticket)[0].toLowerCase()}</div>
      <div class="tk-title"><h1>${keyIsTitle ? subjectTitle(row) : html`<span class="tkey">${row.subject}</span> ${row.title}`}</h1><div class="tk-acts">${ticketMenu(row)}</div></div>
      ${flowRail(row, s.sources)}
      ${factsLine(row, alerts)}</div>
    <div class="tk-tabs">${ticketTabs(row.project, row.subject, 'story')}${orderSwitch(order)}</div>
    ${arrange(order, { summary: answers(row, s.sources), work: html`<div class="tk-grid">
      <div class="tk-main">${movePanel(move, { row, msg })}${storyCard(row, { footer, hint, top: lanes(row) })}</div>
      <aside class="tk-side" aria-label="About this ticket">${prCard(row)}${criteriaCard(row)}${runList(runs)}${lookCard(alerts)}</aside>
    </div>` })}</div>
    ${S.details && row.milestones?.stepper?.length ? card('Progress', progressBar(row), { right: html`${outcomeBadge(row.outcome)}${row.bug
      ? html` <span class="tag">bug</span>` : ''}${row.tracker_status ? html` <span class="tag">tracker: ${row.tracker_status}</span>` : ''}` }) : ''}
    ${await runsCard(row, runs, sessions, pick?.id)}
`;
}
