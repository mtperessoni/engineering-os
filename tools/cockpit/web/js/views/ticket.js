// A ticket (or plan, PR, branch): its type and the delivery pipeline's tags, then a tab (plan 037 slice 4). Overview: its track, what it
// did, what ran and what is left, your move and its runs. Timeline: its stations on one clock and its story. Pull request: its PR and
// that PR's history. Chat: its sessions, the key one's conversation live (plan 041).
import { plural } from '../../../shared/format.mjs';
import { foldSubtasks, tasksOf } from '../../../shared/tasks.mjs';
import { ms } from '../../../shared/time.mjs';
import { KIND, SOURCE_WORDS } from '../../../shared/vocab.mjs';
import { detail, lastMessage, ticketFlow } from '../api.js';
import { clock } from '../clock.js';
import { projName, sesName, sessionsOnTask, subjectTitle, taskRows, taskRuns, taskSessions } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { moveOf, movePanel } from '../ui/move.js';
import { overview, typeTag } from '../ui/overview.js';
import { deliveryTags, deliveryTrack, stationTimeline } from '../ui/track.js';
import { card, empty, href, link, reveal, tech } from '../ui/parts.js';
import { prStoryCard } from '../ui/prstory.js';
import { runsCard } from '../ui/runs.js';
import { chatTab } from '../ui/chat.js';
import { sessionsCard } from '../ui/sessions.js';
import { journal } from '../ui/session.js';
import { criteriaCard, lanes, notesOf } from '../ui/answers.js';
import { flowCard } from '../ui/flow.js';
import { prCard, safeUrl, ticketMenu } from '../ui/stage.js';
import { storyCard } from '../ui/story.js';
import { outcomeBadge, progressBar } from '../ui/task.js';
import { ticketTabs } from '../ui/usage.js';
import { alertList, alertRows } from '../ui/work.js';
import { linkedCard } from '../ui/linking.js';

const URGENT = new Set(['critical', 'high']);

/** What else the head says, only when there is something: its feature and the alerts. */
function factsLine(row, alerts) {
  const urgent = alerts.filter((a) => URGENT.has(a.severity)).length;
  if (!row.parent?.title && !alerts.length && row.title_from !== 'tracker') return '';
  return html`<div class="meta tk-facts">${row.parent?.title ? html`<span>feature: ${row.parent.title}</span>` : ''}${row.title_from === 'tracker' ? tech(html`<span class="${row.parent?.title ? 'sep' : ''}">title from the tracker</span>`) : ''}${alerts.length
    ? html`<button class="chip tk-alert${urgent ? ' urgent' : ''}" data-jump="tk-look">${urgent ? `${urgent} urgent` : plural(alerts.length, 'alert')}</button>` : ''}</div>`;
}

/** The alerts as a count; urgent ones on screen, the rest on request. */
function lookCard(alerts, here) {
  if (!alerts.length) return '';
  const urgent = alerts.filter((a) => URGENT.has(a.severity));
  const rest = alerts.filter((a) => !URGENT.has(a.severity));
  const body = html`${urgent.length ? alertRows(urgent, { here }) : ''}${rest.length ? html`<div class="tk-fold">${reveal('tk-look-rest', plural(rest.length, urgent.length ? 'more alert' : 'alert'))}${
    shown('tk-look-rest') ? alertList(rest, 'tk-look', { here }) : ''}</div>` : ''}`;
  return html`<div id="tk-look">${card('Needs a look', body, { flush: true, cls: 'tk-side-card' })}</div>`;
}

/** A story's subtasks (plan 048 D6): each with its status and the sessions that ran on it, filed under its own key. */
function subtasksCard(project, subject) {
  const task = tasksOf(S.snap).find((p) => p.project === project)?.tasks.find((t) => t.id === subject);
  if (!task?.subtasks?.length) return '';
  const ran = (id) => S.snap.sessions.filter((x) => x.project === project && x.subject === id).sort((a, b) => ms(b.started) - ms(a.started));
  const body = html`<div class="tk-subs"><div class="list">${task.subtasks.map((st) => {
    const url = safeUrl(st.url);
    const ss = ran(st.id);
    return html`<div class="row"><div class="main"><div class="title"><span class="tkey">${st.id}</span> ${st.title ?? ''}</div><div class="meta">${st.status ? html`<span class="tag">${st.status}</span>` : ''}${
      ss.length ? ss.map((x) => html`<a class="sep" href="${href.session(x.id)}">“${sesName(x)}”</a>`) : html`<span class="sep">no session yet</span>`}${
      url ? html`<a class="sep" href="${url}" target="_blank" rel="noopener noreferrer">Open</a>` : ''}</div></div></div>`;
  })}</div>${task.others ? html`<div class="meta tk-subs-more">${task.others} more not on your list</div>` : ''}</div>`;
  return card('Subtasks', body, { flush: true, cls: 'tk-side-card' });
}

/** A task on its project's list that nobody has worked on (plan 032): what its source says, and that. */
function unstartedPage(project, source, task) {
  const url = safeUrl(task.url);
  const word = SOURCE_WORDS[source] ?? source;
  const facts = [task.status, task.priority, task.type, task.due ? `due ${task.due}` : '', task.version, task.path].filter(Boolean);
  return html`<div class="tk-page"><div class="tk-head"><div class="crumbs">${link(href.project(project), projName(project))} / from ${word}</div>
    <div class="tk-title"><h1><span class="tkey">${task.id}</span> ${task.title ?? ''}</h1>${url ? html`<div class="tk-acts"><a class="btn ghost" href="${url}" target="_blank" rel="noopener noreferrer">Open in ${word}</a></div>` : ''}</div>
    <div class="meta tk-facts">${facts.map((x) => html`<span>${x}</span>`)}</div></div>
    ${card('The story', html`<div class="empty">Nobody has worked on it yet.</div>`, { cls: 'tk-story' })}${subtasksCard(project, task.id)}</div>`;
}

export async function viewTicket(project, subject, runId, tab = 'story', chatId = '') {
  const s = S.snap;
  const row = s.subjects.find((x) => x.project === project && x.subject === subject);
  if (!row) {
    const source = s.sources?.find((x) => x.project === project);
    // Plan 048 D4: a story the list lacks is made from its subtasks, so the folded list is asked.
    const task = source ? foldSubtasks(source.tasks).find((t) => t.id === subject) : null;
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
  const head = html`<div class="tk-head"><div class="crumbs">${link(href.project(project), projName(project))} / ${(KIND[row.kind] ?? KIND.ticket)[0].toLowerCase()}</div>
      <div class="tk-title"><h1>${typeTag(row, runs, s.sources)} ${keyIsTitle ? subjectTitle(row) : html`<span class="tkey">${row.subject}</span> ${row.title}`}</h1><div class="tk-acts">${ticketMenu(row)}</div></div>
      ${deliveryTags(row)}
      ${factsLine(row, alerts)}</div>
    <div class="tk-tabs">${ticketTabs(row.project, row.subject, tab)}</div>`;
  const page = (body) => html`<div class="tk-page">${head}${body}</div>`;
  const flow = ticketFlow(project, subject);
  if (tab === 'chat') return page(chatTab(row, sessions, sessions.filter((x) => onTask.has(x.id)), chatId));
  if (tab === 'pr') {
    // With their findings: what the PR's history counts as problems comes from each run's report.
    const fullRuns = await Promise.all(runs.map((r) => detail('run', r.id).then((v) => v ?? r, () => r)));
    const story = prStoryCard(row, { runs: fullRuns, sessions, notes: notesOf(row) });
    const pr = prCard(row);
    return page(story || pr ? html`<div class="tk-grid"><div class="tk-main">${story || card('Its history', empty('No pull request history recorded.'))}</div><aside class="tk-side" aria-label="The pull request">${pr}</aside></div>` : card('Pull request', empty('No pull request yet.')));
  }
  if (tab === 'timeline') {
    const footer = html`${mentioned.length ? html`<div class="fold">${reveal('mentioned', `${plural(mentioned.length, 'other session')} only mentioned this ticket`)}${
      shown('mentioned') ? html`<div class="list mt-8">${mentioned.map((x) => html`<a class="row" href="${
        href.session(x.id)}"><div class="main"><div class="title">“${sesName(x)}”</div><div class="meta"><span>${
          clock(x.started)}</span><span class="sep">${x.relation_why ?? 'only mentioned it'}</span></div></div></a>`)}</div>` : ''}</div>` : ''}
      <div class="fold">${reveal('ticket-tech', 'technical details of each session')}${shown('ticket-tech') ? html`<div class="mt-10">${journal(sessions)}</div>` : ''}</div>`;
    const hint = run && !run.legacy ? '' : 'no playbook run: the stages are inferred from what each session did (dashed)';
    return page(html`${card('Stations over time', stationTimeline(row, runs), { cls: 'tk-tl' })}
      ${storyCard(row, { footer, hint, top: lanes(row) })}
      ${S.details && row.milestones?.stepper?.length ? card('Progress', progressBar(row), { right: html`${outcomeBadge(row.outcome)}${row.bug
        ? html` <span class="tag">bug</span>` : ''}${row.tracker_status ? html` <span class="tag">tracker: ${row.tracker_status}</span>` : ''}` }) : ''}
      ${flowCard(flow)}`);
  }
  const move = moveOf({ row, run, runs, sessions, onTask });
  const msg = move.kind === 'ask' || move.kind === 'resume' ? await lastMessage(move.session.id, move.session.last) : null;
  const look = lookCard(alerts, { project, subject, keys: [...keys] });
  return page(html`${deliveryTrack(row)}
    ${overview(row, { sources: s.sources, flow, runs })}
    <div class="tk-grid">
      <div class="tk-main">${movePanel(move, { row, msg })}</div>
      <aside class="tk-side" aria-label="About this ticket">${sessionsCard(row, sessions, sessions.filter((x) => onTask.has(x.id)))}${subtasksCard(project, subject)}${prCard(row)}${look}${linkedCard(row)}</aside>
    </div>
    ${criteriaCard(row)}
    ${await runsCard(row, runs, sessions, pick?.id, flow)}`);
}
