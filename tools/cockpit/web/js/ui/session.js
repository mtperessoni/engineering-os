// Blocks about sessions: what one expects from the owner, what ran, its tile, a ticket's status and journal.
import { dur, plural, tok } from '../../../shared/format.mjs';
import { dayOf, ms } from '../../../shared/time.mjs';
import { ring, spark } from '../charts/bars.js';
import { ago, minsSince } from '../clock.js';
import { projName, sesName, sessionAsks, sessionRun, sessionSays, sessionState, subjectTitle, termName, waitsForYou } from '../derive.js';
import { html } from '../html.js';
import { md } from '../markdown.js';
import { S } from '../state.js';
import { empty, href, kindChip, link, openBtn, pageOf, pill, tipAttr } from './parts.js';
import { OUTCOME_FROM, TASK_OUTCOME } from './task.js';

/** The full "what it expects from you" block of a session: the questions, the numbered choices, or the report. */
/** `msg` is its whole last message ({ text, ts } from /api/message), rendered as Markdown (owner, 2026-11-07); until it
 *  arrives, the snapshot's 700 characters. Its questions stay on top; its choices are in the message itself. */
export function askBlock(s, msg = null) {
  // Plan 025: while it works, what it asked or reported before is not what it waits for now.
  const busy = s.live && s.status === 'busy';
  const a = busy ? null : s.ask;
  const text = msg?.text ?? s.last_text;
  if (!a && !text) return '';
  const head = busy ? 'It is working; its last message' : !a ? 'Its last message' : a.kind === 'question' ? '❓ It asks you' : a.kind === 'decision' ? '🗳 It wants your decision'
    : '✓ It finished and waits for your next instruction';
  const qs = (a?.questions ?? []).map((q) => html`<div class="ask-q">${q}</div>`);
  const body = text ? html`<div class="md md-msg">${md(text)}</div>` : '';
  return html`<div class="askbox ${a?.kind ?? ''}"><div class="ask-h">${head}</div>${qs}${body}<div class="muted fs-12 mt-8">Answer in ${
    termName(s)} or below. ${msg ? 'Its whole last message' : 'The start of its last message'}, read from its transcript, credentials redacted.</div></div>`;
}

/** "What ran" in a session, as chips: skills, subagents, checks, commits, push, PR, interruptions. */
export function ranChips(r) {
  if (!r) return '';
  const c = [];
  for (const k of r.skills) {
    if (k.ok) c.push(html`<span class="rc ok" title="skill">✓ ${k.name}${k.ok > 1 ? html` ×${k.ok}` : ''}</span>`);
    if (k.error) c.push(html`<span class="rc bad" title="skill failed">✕ ${k.name}${k.error > 1 ? html` ×${k.error}` : ''}</span>`);
  }
  if (r.agents.ok || r.agents.error || r.agents.other) c.push(html`<span class="rc ${r.agents.error ? 'warn' : 'ok'}">${
    plural(r.agents.ok + r.agents.error + r.agents.other, 'subagent')}${r.agents.error ? html`, ${r.agents.error} failed` : ''}</span>`);
  const n = r.checks.green + r.checks.red;
  if (n) c.push(html`<span class="rc ${r.checks.last === 'red' ? 'bad' : 'ok'}" title="tests, lint, typecheck, build">${plural(n,
    'check')}: ${r.checks.green} green, ${r.checks.red} red · last ${r.checks.last ?? '?'}</span>`);
  if (r.commits) c.push(html`<span class="rc ok">${plural(r.commits, 'commit')}</span>`);
  if (r.pushes) c.push(html`<span class="rc ok">pushed${r.pushes > 1 ? html` ×${r.pushes}` : ''}</span>`);
  if (r.prs) c.push(html`<span class="rc ok">${plural(r.prs, 'PR')} opened</span>`);
  if (r.interrupts) c.push(html`<span class="rc warn">you interrupted it${r.interrupts > 1 ? html` ×${r.interrupts}` : ''}</span>`);
  if (r.denials) c.push(html`<span class="rc warn">${plural(r.denials, 'permission')} denied</span>`);
  if (r.compactions) c.push(html`<span class="rc">context compacted${r.compactions > 1 ? html` ×${r.compactions}` : ''}</span>`);
  return c.length ? html`<div class="rchips">${c}</div>` : html`<div class="muted fs-12-5">nothing recorded: no skill, subagent, check or commit</div>`;
}

/** The ticket's status in one sentence, from the sessions that worked on it and its run: what to do next. */
export function statusCard(row, run, sessions) {
  const busy = sessions.find((x) => x.status === 'busy');
  const idle = sessions.filter((x) => sessionState(x) === 'idle' && waitsForYou(x));
  let cls = 'quiet', head, body = '', action = '';
  if (run?.waiting) {
    cls = 'wait';
    head = `⏸ Waiting for your answer: ${run.waiting.sheet_title ?? `gate ${run.waiting.gate ?? run.next}`}`;
    body = `${run.waiting.items?.length ? `${plural(run.waiting.items.length, 'decision')} to make, ` : ''}waiting for ${
      dur(minsSince(run.waiting.since ?? run.updated))}. The choices are listed below.`;
    if (run.waiting.sheet_file) action = html`<button class="btn primary" data-file="${run.waiting.sheet_file}" data-runid="${run.id}">Open the sheet</button>`;
  } else if (busy) {
    cls = 'busy';
    head = `● Working now: ${sesName(busy)}`;
    body = sessionSays(busy).replace(/^Working: /, 'It is ');
    action = openBtn(busy);
  } else if (idle.length) {
    const x = idle[0];
    cls = 'wait';
    head = `⏸ ${sesName(x)} waits for your reply`;
    body = sessionAsks(x, 260) || `Idle for ${dur(minsSince(x.status_since))}.`;
    action = html`${openBtn(x)} ${link(href.session(x.id), 'See the message')}`;
  } else {
    // Nothing runs or waits: say how it ended, and how sure that is (plan 013 D2).
    const note = row.notes.at(-1);
    const o = row.outcome;
    const [, icon, label] = TASK_OUTCOME[o?.value] ?? ['', '•', 'Nobody is working on it now'];
    cls = o?.closed ? (o.success ? 'done' : 'quiet') : 'quiet';
    head = o?.reopened ? `▶ Reopened: a session worked on it after it was marked ${TASK_OUTCOME[o.previous?.value]?.[2]?.toLowerCase() ?? 'closed'}`
      : html`${icon} ${label}${o?.closed ? ' · nothing waits for you' : ''}`;
    const why = !o ? '' : o.value === 'waiting' ? `Its closing note says ${TASK_OUTCOME[o.previous?.value]?.[2]?.toLowerCase() ?? 'done'}, but its session asked you something after it: it is done only when nothing waits for you.`
      : o.confidence === 'confirmed' ? `Confirmed by ${OUTCOME_FROM[o.from] ?? o.from}${o.status ? ` (${o.status})` : ''}.`
      : o.value === 'delivered' ? 'Probable: its sessions committed or opened a PR, but no closing note or run says it is finished.' : o.value === 'no_result'
        ? 'No commit, PR or closing note was recorded: it may be stalled or abandoned.' : '';
    body = `${why} Last activity ${ago(row.last)}.${note?.left ? ` Left: ${note.left}.` : ''}`;
  }
  return html`<section class="statusbox ${cls}"><div class="sb-main"><div class="sb-h">${head}</div><div class="sb-b">${body}</div></div>${action
    ? html`<div class="sb-a">${action}</div>` : ''}</section>`;
}

/** "What ran", per day, newest first: one block per session with its time, outcome, what it expects from you and the
 *  chips of what ran (skills, subagents, checks, commits). Works for every subject, with or without a playbook run. */
export function journal(sessions) {
  const list = sessions.slice().sort((a, b) => ms(b.started) - ms(a.started));
  if (!list.length) return empty('No session recorded on this subject.');
  const { items, pager } = pageOf('journal', list);
  let day = null;
  const markup = [];
  const hm = (t) => new Date(ms(t)).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  for (const x of items) {
    const d = dayOf(x.started);
    if (d !== day) { day = d; markup.push(html`<div class="jday">${new Date(ms(x.started)).toLocaleDateString(undefined, { weekday: 'long', month: 'long',
      day: 'numeric' })}</div>`); }
    const st = sessionState(x);
    const outcome = x.live ? pill(st) : x.ran?.checks.last === 'red' ? pill('fail', 'ended with a red check') : x.ran?.agents.error ? pill('partial',
      'a subagent failed') : pill('ok', 'finished');
    const linkTag = x.linkKind === 'confirmed' ? html`<span class="pill link-confirmed">worked on this run</span>` : x.linkKind === 'probable'
      ? html`<span class="pill link-probable">probably this run</span>` : '';
    markup.push(html`<div class="jitem"><div class="jtime">${hm(x.started)}–${x.live ? 'now' : (hm(x.ended ?? x.last))}<span>${
      dur(x.active_min)} active</span></div>
      <div class="jbody"><div class="title">${link(href.session(x.id), sesName(x))} ${outcome} ${linkTag}</div>
      <div class="meta"><span>${termName(x)}</span><span class="sep">${tok(x.tokens_new ?? x.tokens_total)} ${x.tokens_new != null ? 'new'
        : ''} tokens</span>${openBtn(x) ? html`<span class="sep">${openBtn(x)}</span>` : ''}</div>
      ${ranChips(x.ran)}
      ${x.live && st === 'idle' && sessionAsks(x) ? html`<div class="say mt-6">${sessionAsks(x, 260)}</div>` : ''}</div></div>`);
  }
  return html`<div class="journal">${markup}</div>${pager}`;
}

export function sessionTile(x) {
  const st = sessionState(x);
  const running = x.agents.filter((a) => !['ok', 'error', 'stopped', 'recovered'].includes(a.result) && !a.ended);
  const row = S.snap.subjects.find((r) => r.project === x.project && r.subject === x.subject);
  const onRun = sessionRun(x);
  const asks = st !== 'busy' ? sessionAsks(x, 220) : '';
  return html`<section class="tile ${st === 'busy' ? 'busy' : ''}">
    <div class="tile-head"><div class="who"><div class="name">${link(href.session(x.id), sesName(x))}</div><div class="what">${termName(x)} · ${
      projName(x.project)}</div><div class="what">${x.subject ? html`${kindChip(row?.kind ?? 'ticket')} ${link(href.ticket(x.project, x.subject),
        subjectTitle(row ?? x))}` : html`<span class="muted">no subject yet</span>`}</div>${onRun ? html`<div class="what">${link(href.run(onRun.run.id),
          `▸ ${onRun.text}`)}${onRun.link === 'probable' ? html` <span class="muted">(probable)</span>` : ''}</div>` : ''}</div>${ring(x.peak_context,
            x.context_window)}</div>
    <div class="doing ${st === 'idle' ? 'wait' : ''}">${st === 'busy' ? html`<span class="spin" aria-hidden="true"></span>` : st === 'idle' ? '⏸'
      : '☾'}<span>${sessionSays(x)}</span></div>
    ${asks ? html`<div class="say">${asks}</div>` : ''}
    ${openBtn(x) ? html`<div>${openBtn(x)}</div>` : ''}
    ${running.length ? html`<div class="agent-chips">${running.map((a) => html`<span class="agent-chip" ${tipAttr([a.desc ?? a.type,
      `started ${ago(a.started)}`])}><span class="spin" aria-hidden="true"></span>${a.type} · ${(a.desc ?? '').slice(0, 34)}</span>`)}</div>` : ''}
    <div class="tile-foot"><div class="stats"><span><b>${dur(x.active_min)}</b> active</span><span><b>${tok(x.tokens_new ?? x.tokens_total)}</b> ${
      x.tokens_new != null ? 'new tokens' : 'tokens'}</span><span>${plural(x.agents.length, 'subagent')}</span>${x.commits.length ? html`<span>${
        plural(x.commits.length, 'commit')}</span>` : ''}</div>${spark(x.activity?.buckets)}</div>
  </section>`;
}
