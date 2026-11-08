// Open sessions by topic (plan 016): a group per topic with its task's stage, a line per session with what it needs
// now. Markup only: the decisions are shared/orchestrate.mjs (light, topic, order) and shared/stages.mjs (stage), the
// words shared/vocab.mjs LIGHT_WORDS.
import { cut, dur, plural } from '../../../shared/format.mjs';
import { ANSWER, NEEDS, REVIEW, isResolved } from '../../../shared/orchestrate.mjs';
import { limitsOf } from '../../../shared/topics.mjs';
import { continueMode, decisionsOf, gateRunOf } from '../../../shared/reply.mjs';
import { LIGHT_WORDS, NEED_COUNT, REVIEW_COUNT } from '../../../shared/vocab.mjs';
import { ago, minsSince } from '../clock.js';
import { projName, sesName, sessionAsks, sessionRun, sessionSays, subjectTitle } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { empty, href, kindChip, link, openBtn, reveal } from './parts.js';
import { remember, replyBody } from './reply.js';
import { holderPill, nextLine, stageStepper } from './stage.js';

const words = (light) => LIGHT_WORDS[light] ?? ['', '•', light, ''];
/** The window of ended sessions: today, or the last recentHours under "Recent only" (shared/orchestrate.mjs). */
const endedWhen = () => (S.recent ? `in the last ${limitsOf(S.snap).recentHours} h` : 'today');
const RUNNING = new Set(['ok', 'error', 'stopped', 'recovered']);

/** What a session needs now, as a pill with its meaning on hover. */
export function lightPill(light) {
  const [c, i, label, help] = words(light);
  return html`<span class="pill olight ${c}" title="${help}"><span class="i" aria-hidden="true">${i}</span>${label}</span>`;
}

/** A row's state as a mark of fixed width (plan 026 slice 1): its icon, its word for screen readers and on hover. The
 *  word itself leads the row's facts, so rows of different states keep their titles aligned. */
export function stateMark(light) {
  const [c, i, label, help] = words(light);
  return html`<span class="ostate ${c === light ? c : `${c} ${light}`}" role="img" aria-label="${label}" title="${help}"><span aria-hidden="true">${i}</span></span>`;
}

/** The facts under a row, in a clipped list (plan 026 slice 1): a separator sits before each fact and the one that
 *  starts a line falls outside the clip, so no line opens with "·". `facts`: markup or text, empty ones dropped. */
export function factList(light, facts) {
  const [c, , label] = words(light);
  const kept = facts.filter(Boolean);
  return html`<div class="oline-meta"><div class="oline-facts"><span class="ostate-word ${c}">${label}</span>${kept.map((x) => html`<span>${x}</span>`)}</div></div>`;
}

/** One sentence for the line: what it asks or reports while it waits for you, else what it is doing, else its story. */
function lineSays(row) {
  const x = row.session;
  if (row.light === 'ended') return x.story?.headline ?? '';
  if (row.light === 'closed') return x.closed?.title ?? x.story?.headline ?? '';
  if (row.light === 'decision' && x.ask?.kind !== 'decision') { const g = gateAsk(x); if (g) return g; }
  if (NEEDS.has(row.light) || row.light === 'seen') return sessionAsks(x) || sessionSays(x);
  return sessionSays(x);
}

/** What a session's waiting run asks at its gate (plan 026 slice 1): a decision that comes from the run, not from the
 *  session's last message, says the gate's question, else its sheet. Null when no linked run waits. */
function gateAsk(x) {
  const r = gateRunOf(x, S.snap.runs); // the same run as the reply's choices (shared/reply.mjs)
  if (!r) return null;
  const w = r.waiting;
  const what = w.ask?.question ?? w.sheet_title ?? w.open?.[0] ?? w.answer_hint ?? 'answer its sheet';
  return `Its run waits at ${w.gate ?? r.next ?? 'a gate'}: ${what}`;
}

/** Seen / Unmark: a seen need leaves the count until the session's state changes (x on a focused line). */
function seenButton(row) {
  const seen = row.light === 'seen';
  const tip = seen ? 'Show it as waiting again' : 'Mark as seen: it leaves the count until its state changes';
  return html`<button class="btn ghost" data-seen-mark="${row.key}" title="${tip}">${seen ? 'Unmark' : 'Seen'}</button>`;
}

/** The one primary action of a line that waits for the owner (plan 023 slice 3): a prompt is answered in its tab, a
 *  question or decision on the session's page (its reply card). Other lights have none. */
function primaryAction(row) {
  const x = row.session;
  if (row.light === 'waiting') {
    return x.open?.session ? html`<button class="btn primary" data-open-session="${x.id}" title="The prompt is in its tab: answer it there">Answer in its tab</button>` : '';
  }
  if (!ANSWER.has(row.light)) return '';
  // Plan 023 slice 5: a session open in VS Code is answered in place: the reply opens under the line.
  if (inPlace(row)) {
    const open = shown(`reply-${x.id}`);
    return html`<button class="btn primary" data-show="reply-${x.id}" aria-expanded="${String(open)}" title="Pick or write the answer here; it is typed into its tab, you press Enter">${open ? 'Close' : 'Answer'}</button>`;
  }
  return html`<a class="btn primary" href="${href.session(x.id)}" title="Read what it asks and reply">Answer</a>`;
}

/** A line answered in place: a question or decision of a session open in VS Code (shared/reply.mjs continueMode). */
const inPlace = (row) => ANSWER.has(row.light) && row.light !== 'waiting' && continueMode(row.session).mode === 'vscode';

/** What an item of the focus mode asks, whole (plan 026 slice 3): the gate's question for a decision from its run, else
 *  the session's own words, else its result. */
export function itemSays(row) {
  const x = row.session;
  if (row.light === 'decision' && x.ask?.kind !== 'decision') { const g = gateAsk(x); if (g) return g; }
  if (REVIEW.has(row.light)) return x.ask?.summary || sessionSays(x);
  return (sessionAsks(x, Infinity) || sessionSays(x)).replace(/^Asks you: /, ''); // the card's state word already says it asks
}

/** How the focus mode answers an item (plan 026 slice 3): the reply itself where it is answered in place (its button
 *  opens VS Code), a prompt's button (it opens its tab), else the row's primary action and Open in VS Code. */
export function answerPanel(row) {
  if (inPlace(row)) {
    remember(row.session, { decisions: decisionsOf(row.session, S.snap.runs) });
    return replyBody(row.session);
  }
  if (row.light === 'waiting') return primaryAction(row);
  return html`<div class="fanswer-more">${primaryAction(row)}${openBtn(row.session)}</div>`;
}

/** The reply under a line, when open: the sheet's picks, the box, Copy and open in VS Code (ui/reply.js). */
function inPlaceReply(row) {
  if (!inPlace(row) || !shown(`reply-${row.session.id}`)) return '';
  remember(row.session, { decisions: decisionsOf(row.session, S.snap.runs) });
  return html`<div class="oline-reply">${replyBody(row.session)}</div>`;
}

/** A session's line: its light, its name, what it needs, for how long, its run, and its buttons. Focusable, so the
 *  keys j/k move between lines, Enter opens it, x marks it seen and p pins its topic (main.js). `primary`: lead with
 *  the line's one action (the inbox). */
export function sessionLine(row, { compact = false, primary = false, fold = false } = {}) {
  const x = row.session;
  // Plan 026 slice 2: a folded turn to review says its result in one line, without the "Finished…" prefix.
  const says = cut(fold ? x.ask?.summary || lineSays(row) : lineSays(row), fold ? 160 : compact ? 120 : 220);
  const run = compact ? null : sessionRun(x);
  const agents = (x.agents ?? []).filter((a) => !a.ended && !RUNNING.has(a.result)).length;
  const when = row.light === 'ended' ? ago(x.ended ?? x.last) : row.light === 'closed' ? `closed ${ago(x.closed?.ts)}` : row.since != null ? `for ${dur(minsSince(row.since))}` : '';
  // In the inbox only a turn to review is marked seen: an answer is given, never hidden (review 1 of slices 3-4).
  const markable = primary ? REVIEW.has(row.light) || row.light === 'seen' : NEEDS.has(row.light) || row.light === 'seen';
  return html`<div class="oline ${fold ? 'fold ' : ''}${row.light}" tabindex="0" data-row="${row.id}">
    ${stateMark(row.light)}
    <div class="oline-main"><div class="oline-title">${link(href.session(x.id), sesName(x))}${x.name && x.title
      ? html` <span class="count oline-term">${x.name}</span>` : ''}</div>
      ${says ? html`<div class="oline-says"${fold ? html` title="${says}"` : ''}>${says}</div>` : ''}
      ${factList(row.light, [when, run?.text, agents ? `${plural(agents, 'subagent')} running` : ''])}</div>
    <div class="oline-act">${primary ? primaryAction(row) : ''}${primary && row.light === 'waiting' ? '' : openBtn(x)}${markable ? seenButton(row) : ''}</div>
    ${primary ? inPlaceReply(row) : ''}
  </div>`;
}

/** The folded rows of a topic (plan 018): closed by their note, ended today, or both. */
function foldWord(rows) {
  const closed = rows.some((r) => r.light === 'closed'), ended = rows.some((r) => r.light === 'ended');
  return closed && ended ? ` closed or ended ${endedWhen()}` : closed ? ' closed' : ` ended ${endedWhen()}`;
}

/** The title of a topic: its subject's title, or the project's ad hoc work. */
export function topicTitle(g) {
  if (g.kind === 'adhoc') return `Ad hoc · ${projName(g.project)}`;
  const row = S.snap.subjects.find((r) => r.project === g.project && r.subject === g.subject);
  return subjectTitle(row ?? { subject: g.subject, title: g.title });
}

/** A topic: its kind, title, project, how many of its sessions need you, its task's stage and whose move it is, a pin;
 *  then its live sessions, and on request those that ended today. */
export function topicGroup(g, { compact = false } = {}) {
  const needs = g.rows.filter((r) => ANSWER.has(r.light)).length; // plan 023: what to answer; a finished turn is to review
  const title = topicTitle(g);
  const endedKey = `oended-${g.key}`;
  return html`<section class="ogroup ${g.light}${g.pinned ? ' pinned' : ''}" data-topic="${g.key}">
    <header class="ogroup-head">
      ${kindChip(g.kind ?? 'ticket')}
      <h3 class="ogroup-title">${g.subject ? link(href.ticket(g.project, g.subject), title) : title}</h3>
      ${compact ? '' : html`<span class="count">${projName(g.project)}</span>`}
      ${needs ? html`<span class="pill wait">${needs} to answer</span>` : ''}
      <span class="ogroup-stage">${stageStepper(g.stage, { mini: true })}${holderPill(g.stage)}</span>
      <button class="chip opin" data-pin="${g.key}" aria-pressed="${g.pinned}" title="${g.pinned ? 'Unpin this topic' : 'Pin this topic to the top'}">${
        g.pinned ? '★' : '☆'}</button>
      ${compact ? '' : resolveButton(g.key, isResolved(S.resolved, g.key, g.last))}
    </header>
    ${compact || !g.stage?.next || g.stage.holder === 'agent' ? '' : nextLine(g.stage)}
    ${g.rows.map((r) => sessionLine(r, { compact }))}
    ${g.ended.length ? html`<div class="ogroup-ended">${reveal(endedKey, plural(g.ended.length, 'session') + foldWord(g.ended))}${shown(endedKey)
      ? g.ended.map((r) => sessionLine(r, { compact })) : ''}</div>` : ''}
  </section>`;
}

/** Resolve / Reopen a topic (owner request, 2026-11-08): resolved, it leaves the recent views until a session works on
 *  it again. `resolved`: its mark still holds (shared/orchestrate.mjs isResolved); an outdated mark offers Resolve. */
export function resolveButton(key, resolved) {
  const tip = resolved ? 'Clear the resolved mark' : 'Mark resolved: it leaves the recent views until a session works on it again';
  return html`<button class="chip ores" data-resolve="${key}" aria-pressed="${String(resolved)}" title="${tip}">${resolved ? 'Reopen' : '✓ Resolve'}</button>`;
}

/** Every topic in order; topics with only ended sessions fold into one line at the end. */
export function topicBoard(o, { compact = false } = {}) {
  const live = o.groups.filter((g) => g.rows.length);
  const done = o.groups.filter((g) => !g.rows.length);
  return html`<div class="oboard${compact ? ' compact' : ''}">
    ${live.length ? live.map((g) => topicGroup(g, { compact })) : empty(S.recent ? 'No open session moved recently.' : 'No session is open.')}
    ${done.length ? html`<div class="oboard-done">${reveal('otoday', `${plural(done.length, 'topic')} closed or ended ${endedWhen()}`)}${shown('otoday')
      ? done.map((g) => topicGroup(g, { compact })) : ''}</div>` : ''}
  </div>`;
}

/** A run waiting at a gate that no open session carries: its task, its sheet's first decisions, and one action: open
 *  the sheet, or the run when it has none. */
function gateLine(item, { compact = false } = {}) {
  const r = item.run, w = r.waiting;
  const row = S.snap.subjects.find((x) => x.project === r.project && x.subject === r.subject);
  // Plan 023 slice 6: the gate's structured ask before the sheet's prose.
  const says = w.ask ? `${w.ask.question}${w.ask.items?.length ? ` (${plural(w.ask.items.length, 'decision')})` : ''}` : w.items?.length ? `${w.sheet_title ?? w.sheet_file ?? 'Sheet'}: ${plural(w.items.length, 'decision')}: ${w.items.slice(0, 2).map((i) => cut(i, 90)).join('  ')}${
    w.items.length > 2 ? ' …' : ''}` : w.open?.[0] ?? w.answer_hint ?? '';
  const act = w.sheet_file ? html`<button class="btn primary" data-file="${w.sheet_file}" data-runid="${r.id}">Open the sheet</button>`
    : html`<a class="btn primary" href="${href.run(r.id)}">Open the run</a>`;
  return html`<div class="oline decision" tabindex="0" data-row="${r.id}" data-gate="${r.id}">
    ${stateMark('decision')}
    <div class="oline-main"><div class="oline-title">${link(href.run(r.id), subjectTitle(row ?? r))}${compact ? '' : html` <span class="count">${projName(r.project)}</span>`}</div>
      ${says ? html`<div class="oline-says">${cut(says, compact ? 120 : 220)}</div>` : ''}
      ${factList('decision', ['a run waits at a gate', item.since != null ? `for ${dur(minsSince(item.since))}` : ''])}</div>
    <div class="oline-act">${act}</div>
  </div>`;
}

/** Now as the inbox (plan 023 slice 3): To answer, To review and Working, each from shared/inbox.mjs, so every open
 *  session sits in one section and the sections are the counts. To review can be marked seen at once. */
export function inboxBoard(box, { compact = false } = {}) {
  const line = (i) => (i.kind === 'gate' ? gateLine(i, { compact }) : sessionLine(i, { compact, primary: true }));
  const folded = (i) => sessionLine(i, { compact, primary: true, fold: true });
  const keys = box.review.map((i) => i.key).join(' ');
  const section = (id, title, hint, items, none, right = '', draw = line) => html`<section class="ibox" id="${id}">
    <div class="section-title"><h2>${title} <span class="count">${items.length}</span></h2>${compact ? '' : html`<span class="hint">${hint}</span>`}${
      right ? html`<div class="right">${right}</div>` : ''}</div>
    <div class="oboard${compact ? ' compact' : ''}">${items.length ? items.map(draw) : empty(none)}</div></section>`;
  return html`${section('answer', 'To answer', 'longest wait first', box.answer, 'Nothing waits for your answer.')}
    ${section('review', 'To review', 'finished turns: check the result, then mark seen', box.review, 'Nothing to review.',
    box.review.length ? html`<button class="btn ghost" data-seen-all="${keys}" title="Each leaves the count until its state changes">Mark all as seen</button>` : '', folded)}
    ${section('working', 'Working', 'latest activity first', box.working, S.recent ? 'No session moved recently.' : 'No session is working right now.')}
    ${fold('iseen', box.seen, 'marked seen', line)}${fold('iasleep', box.asleep, 'asleep', line)}`;
}

/** Open sessions out of the counts, folded: those marked seen (Unmark brings one back) and those asleep. */
function fold(key, items, word, line) {
  return items.length ? html`<div class="ogroup-ended">${reveal(key, `${plural(items.length, 'session')} ${word}`)}${shown(key)
    ? html`<div class="oboard">${items.map(line)}</div>` : ''}</div>` : '';
}

/** The header line (plan 023):what there is to answer and to review, by kind, from the inbox (shared/inbox.mjs), then
 *  how many sessions work, sleep or ended. box: inboxOf(); its orchestration's counts give the kinds. */
export function orchSummary(box, { counts = true } = {}) {
  const c = { ...box.orch.counts, gate: box.answer.filter((i) => i.kind === 'gate').length };
  const by = (words) => Object.keys(words).filter((l) => c[l]).map((l) => plural(c[l], ...words[l])).join(', ');
  const part = (n, label, kinds) => html`<span><b>${n}</b> ${label}${kinds ? html` <span class="muted">(${kinds})</span>` : ''}</span>`;
  // Plan 026 slice 2: under the queue's steps, only what is out of them (seen, asleep, closed, ended).
  return html`${counts ? html`${part(box.counts.answer, 'to answer', by(NEED_COUNT))}${box.counts.review ? part(box.counts.review, 'to review', by(REVIEW_COUNT)) : ''}
    <span><b>${c.busy}</b> working</span>` : ''}${c.seen ? html`<span><b>${c.seen}</b> seen</span>` : ''}${c.dormant
      ? html`<span><b>${c.dormant}</b> asleep</span>` : ''}${c.closed ? html`<span><b>${c.closed}</b> closed</span>` : ''}<span><b>${
      c.ended}</b> ended ${endedWhen()}</span>`;
}
