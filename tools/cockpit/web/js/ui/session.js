// Blocks about sessions: what one expects from the owner, what ran, its tile, a ticket's status and journal.
import { dur, plural, tok } from '../../../shared/format.mjs';
import { dayOf, ms } from '../../../shared/time.mjs';
import { ring, spark } from '../charts/bars.js';
import { ago, minsSince } from '../clock.js';
import { projName, sesName, sessionAsks, sessionRun, sessionSays, sessionState, subjectTitle, termName } from '../derive.js';
import { esc } from '../html.js';
import { S, shown } from '../state.js';
import { empty, href, kindChip, link, openBtn, pageOf, pill, reveal, tipAttr } from './parts.js';
import { OUTCOME_FROM, TASK_OUTCOME } from './task.js';

/** The full "what it expects from you" block of a session: the questions, the numbered choices, or the report. */
export function askBlock(s) {
  const a = s.ask;
  if (!a && !s.last_text) return '';
  const head = !a ? 'Its last message' : a.kind === 'question' ? '❓ It asks you' : a.kind === 'decision' ? '🗳 It wants your decision' : '✓ It finished and waits for your next instruction';
  const qs = (a?.questions ?? []).map((q) => `<div class="ask-q">${esc(q)}</div>`).join('');
  const opts = a?.options?.length ? `<ol class="ask-opts">${a.options.map((o) => `<li>${esc(o.replace(/^\d+[.)]\s*/, ''))}</li>`).join('')}</ol>` : '';
  const sum = a?.kind === 'report' && a.summary ? `<div class="say">${esc(a.summary)}</div>` : '';
  const full = s.last_text ? `${shown(`msg-${s.id}`) ? `<p class="say muted" style="white-space:pre-wrap;margin:10px 0 0">${esc(s.last_text)}</p>` : ''}<div style="margin-top:8px">${reveal(`msg-${s.id}`, 'the whole message')}</div>` : '';
  return `<div class="askbox ${a?.kind ?? ''}"><div class="ask-h">${esc(head)}</div>${qs}${opts}${sum}${full}<div class="muted" style="font-size:12px;margin-top:8px">Answer in ${esc(termName(s))}. Read from its transcript, credentials redacted.</div></div>`;
}

/** "What ran" in a session, as chips: skills, subagents, checks, commits, push, PR, interruptions. */
export function ranChips(r) {
  if (!r) return '';
  const c = [];
  for (const k of r.skills) {
    if (k.ok) c.push(`<span class="rc ok" title="skill">✓ ${esc(k.name)}${k.ok > 1 ? ` ×${k.ok}` : ''}</span>`);
    if (k.error) c.push(`<span class="rc bad" title="skill failed">✕ ${esc(k.name)}${k.error > 1 ? ` ×${k.error}` : ''}</span>`);
  }
  if (r.agents.ok || r.agents.error || r.agents.other) c.push(`<span class="rc ${r.agents.error ? 'warn' : 'ok'}">${esc(plural(r.agents.ok + r.agents.error + r.agents.other, 'subagent'))}${r.agents.error ? `, ${r.agents.error} failed` : ''}</span>`);
  const n = r.checks.green + r.checks.red;
  if (n) c.push(`<span class="rc ${r.checks.last === 'red' ? 'bad' : 'ok'}" title="tests, lint, typecheck, build">${esc(plural(n, 'check'))}: ${r.checks.green} green, ${r.checks.red} red · last ${esc(r.checks.last ?? '?')}</span>`);
  if (r.commits) c.push(`<span class="rc ok">${esc(plural(r.commits, 'commit'))}</span>`);
  if (r.pushes) c.push(`<span class="rc ok">pushed${r.pushes > 1 ? ` ×${r.pushes}` : ''}</span>`);
  if (r.prs) c.push(`<span class="rc ok">${esc(plural(r.prs, 'PR'))} opened</span>`);
  if (r.interrupts) c.push(`<span class="rc warn">you interrupted it${r.interrupts > 1 ? ` ×${r.interrupts}` : ''}</span>`);
  if (r.denials) c.push(`<span class="rc warn">${esc(plural(r.denials, 'permission'))} denied</span>`);
  if (r.compactions) c.push(`<span class="rc">context compacted${r.compactions > 1 ? ` ×${r.compactions}` : ''}</span>`);
  return c.length ? `<div class="rchips">${c.join('')}</div>` : '<div class="muted" style="font-size:12.5px">nothing recorded: no skill, subagent, check or commit</div>';
}

/** The ticket's status in one sentence, from the sessions that worked on it and its run: what to do next. */
export function statusCard(row, run, sessions) {
  const busy = sessions.find((x) => x.status === 'busy');
  const idle = sessions.filter((x) => sessionState(x) === 'idle');
  let cls = 'quiet', head, body = '', action = '';
  if (run?.waiting) {
    cls = 'wait';
    head = `⏸ Waiting for your answer: ${run.waiting.sheet_title ?? `gate ${run.waiting.gate ?? run.next}`}`;
    body = `${run.waiting.items?.length ? `${plural(run.waiting.items.length, 'decision')} to make, ` : ''}waiting for ${dur(minsSince(run.waiting.since ?? run.updated))}. The choices are listed below.`;
    if (run.waiting.sheet_file) action = `<button class="btn primary" data-file="${esc(run.waiting.sheet_file)}" data-runid="${esc(run.id)}">Open the sheet</button>`;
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
    action = `${openBtn(x)} ${link(href.session(x.id), 'See the message')}`;
  } else {
    // Nothing runs or waits: say how it ended, and how sure that is (plan 013 D2).
    const note = row.notes.at(-1);
    const o = row.outcome;
    const [, icon, label] = TASK_OUTCOME[o?.value] ?? ['', '•', 'Nobody is working on it now'];
    cls = o?.closed ? (o.success ? 'done' : 'quiet') : 'quiet';
    head = o?.reopened ? `▶ Reopened: a session worked on it after it was marked ${TASK_OUTCOME[o.previous?.value]?.[2]?.toLowerCase() ?? 'closed'}` : `${icon} ${label}${o?.closed ? ' · nothing waits for you' : ''}`;
    const why = !o ? '' : o.confidence === 'confirmed' ? `Confirmed by ${OUTCOME_FROM[o.from] ?? o.from}${o.status ? ` (${o.status})` : ''}.` : o.value === 'delivered' ? 'Probable: its sessions committed or opened a PR, but no closing note or run says it is finished.' : o.value === 'no_result' ? 'No commit, PR or closing note was recorded: it may be stalled or abandoned.' : '';
    body = `${why} Last activity ${ago(row.last)}.${note?.left ? ` Left: ${note.left}.` : ''}`;
  }
  return `<section class="statusbox ${cls}"><div class="sb-main"><div class="sb-h">${esc(head)}</div><div class="sb-b">${esc(body)}</div></div>${action ? `<div class="sb-a">${action}</div>` : ''}</section>`;
}

/** "What ran", per day, newest first: one block per session with its time, outcome, what it expects from you and the
 *  chips of what ran (skills, subagents, checks, commits). Works for every subject, with or without a playbook run. */
export function journal(sessions) {
  const list = sessions.slice().sort((a, b) => ms(b.started) - ms(a.started));
  if (!list.length) return empty('No session recorded on this subject.');
  const { items, pager } = pageOf('journal', list);
  let day = null;
  let html = '';
  const hm = (t) => new Date(ms(t)).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  for (const x of items) {
    const d = dayOf(x.started);
    if (d !== day) { day = d; html += `<div class="jday">${esc(new Date(ms(x.started)).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }))}</div>`; }
    const st = sessionState(x);
    const outcome = x.live ? pill(st) : x.ran?.checks.last === 'red' ? pill('fail', 'ended with a red check') : x.ran?.agents.error ? pill('partial', 'a subagent failed') : pill('ok', 'finished');
    const linkTag = x.linkKind === 'confirmed' ? '<span class="pill link-confirmed">worked on this run</span>' : x.linkKind === 'probable' ? '<span class="pill link-probable">probably this run</span>' : '';
    html += `<div class="jitem"><div class="jtime">${esc(hm(x.started))}–${x.live ? 'now' : esc(hm(x.ended ?? x.last))}<span>${esc(dur(x.active_min))} active</span></div>
      <div class="jbody"><div class="title">${link(href.session(x.id), sesName(x))} ${outcome} ${linkTag}</div>
      <div class="meta"><span>${esc(termName(x))}</span><span class="sep">${esc(tok(x.tokens_new ?? x.tokens_total))} ${x.tokens_new != null ? 'new' : ''} tokens</span>${openBtn(x) ? `<span class="sep">${openBtn(x)}</span>` : ''}</div>
      ${ranChips(x.ran)}
      ${x.live && st === 'idle' && sessionAsks(x) ? `<div class="say" style="margin-top:6px">${esc(sessionAsks(x, 260))}</div>` : ''}</div></div>`;
  }
  return `<div class="journal">${html}</div>${pager}`;
}

export function sessionTile(x) {
  const st = sessionState(x);
  const running = x.agents.filter((a) => !['ok', 'error', 'stopped', 'recovered'].includes(a.result) && !a.ended);
  const row = S.snap.subjects.find((r) => r.project === x.project && r.subject === x.subject);
  const onRun = sessionRun(x);
  const asks = st !== 'busy' ? sessionAsks(x, 220) : '';
  return `<section class="tile ${st === 'busy' ? 'busy' : ''}">
    <div class="tile-head"><div class="who"><div class="name">${link(href.session(x.id), sesName(x))}</div><div class="what">${esc(termName(x))} · ${esc(projName(x.project))}</div><div class="what">${x.subject ? `${kindChip(row?.kind ?? 'ticket')} ${link(href.ticket(x.project, x.subject), subjectTitle(row ?? x))}` : '<span class="muted">no subject yet</span>'}</div>${onRun ? `<div class="what">${link(href.run(onRun.run.id), `▸ ${onRun.text}`)}${onRun.link === 'probable' ? ' <span class="muted">(probable)</span>' : ''}</div>` : ''}</div>${ring(x.peak_context, x.context_window)}</div>
    <div class="doing ${st === 'idle' ? 'wait' : ''}">${st === 'busy' ? '<span class="spin" aria-hidden="true"></span>' : st === 'idle' ? '⏸' : '☾'}<span>${esc(sessionSays(x))}</span></div>
    ${asks ? `<div class="say">${esc(asks)}</div>` : ''}
    ${openBtn(x) ? `<div>${openBtn(x)}</div>` : ''}
    ${running.length ? `<div class="agent-chips">${running.map((a) => `<span class="agent-chip" ${tipAttr([a.desc ?? a.type, `started ${ago(a.started)}`])}><span class="spin" aria-hidden="true"></span>${esc(a.type)} · ${esc((a.desc ?? '').slice(0, 34))}</span>`).join('')}</div>` : ''}
    <div class="tile-foot"><div class="stats"><span><b>${esc(dur(x.active_min))}</b> active</span><span><b>${esc(tok(x.tokens_new ?? x.tokens_total))}</b> ${x.tokens_new != null ? 'new tokens' : 'tokens'}</span><span>${esc(plural(x.agents.length, 'subagent'))}</span>${x.commits.length ? `<span>${esc(plural(x.commits.length, 'commit'))}</span>` : ''}</div>${spark(x.activity?.buckets)}</div>
  </section>`;
}
