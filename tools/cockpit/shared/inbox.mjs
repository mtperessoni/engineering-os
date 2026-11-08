// @ts-check
// The inbox (plan 023): one definition of what waits for the owner, for the rail's badge, Now's header, the tab title
// and GET /api/inbox. Pure and isomorphic, built on orchestrate() so it can never disagree with Now.
//   Answer   a prompt in its tab, a question, a decision (shared/orchestrate.mjs ANSWER), and a run waiting at a gate
//            that no open session in the inbox already carries
//   Review   a turn finished with a result to check or a report (REVIEW)
//   Working  a session at work
// The page passes the browser's own seen and resolve marks; the API has none (CKP-PRIN-01: the server keeps no state).
import { ANSWER, REVIEW, isResolved, orchestrate } from './orchestrate.mjs';
import { ms } from './time.mjs';

/** The inbox of a page snapshot. opts: those of orchestrate() (now, seen, resolved, recentHours). Each list is
 *  longest wait first (Working: in the order they started, so activity never moves a card, plan 033), a tie by id. Items
 *  carry the session record or the run for the page. */
export function inboxOf(snap, opts = {}) {
  const orch = orchestrate(snap, opts);
  const rows = orch.groups.flatMap((g) => g.rows.map((r) => ({ kind: 'session', id: r.id, light: r.light, key: r.key, since: r.since, last: r.last, session: r.session, topic: g })));
  // A gate is carried by an open session surely linked to its run (a probable link is a guess, plan 026) whose need is already counted or marked seen.
  const carried = new Set(rows.filter((r) => ANSWER.has(r.light) || r.light === 'seen').flatMap((r) => (r.session.runs ?? []).filter((l) => l?.link === 'confirmed').map((l) => l.run)));
  // Under "Recent only" a topic the owner resolved leaves with its gate, unless the gate opened after the mark (isResolved).
  const resolvedGate = (r, since) => opts.recentHours != null && isResolved(opts.resolved, `${r.project}/${r.subject}`, since);
  const gates = (snap?.runs ?? []).filter((r) => r?.waiting && !carried.has(r.id))
    .map((r) => ({ kind: 'gate', id: r.id, light: 'gate', since: ms(r.waiting.since ?? r.updated) || null, last: 0, run: r }))
    .filter((g) => !resolvedGate(g.run, g.since));
  const byId = (a, b) => String(a.id).localeCompare(String(b.id));
  // Two without a wait compare as NaN (Infinity - Infinity), and a sort that gets NaN has no order: compare them as equal.
  const byWait = (a, b) => ((a.since ?? Infinity) === (b.since ?? Infinity) ? 0 : (a.since ?? Infinity) - (b.since ?? Infinity)) || byId(a, b);
  const byStart = (a, b) => (ms(a.session.started) || 0) - (ms(b.session.started) || 0) || byId(a, b);
  const answer = [...gates, ...rows.filter((r) => ANSWER.has(r.light))].sort(byWait);
  const review = rows.filter((r) => REVIEW.has(r.light)).sort(byWait);
  const working = rows.filter((r) => r.light === 'busy' || r.light === 'process').sort(byStart); // process: on a background job (plan 029)
  // Review 1 of slices 3-4: every open session has a place. What the owner marked seen, and what fell asleep, are
  // folded apart and not counted, so a seen mark can be undone from the inbox.
  const seen = rows.filter((r) => r.light === 'seen').sort(byWait);
  const asleep = rows.filter((r) => r.light === 'dormant').sort(byWait);
  return { answer, review, working, seen, asleep, counts: { answer: answer.length, review: review.length, working: working.length }, orch };
}

/** What the session asks or reports, in one line, from the model's fields; null when only the page can word it. */
function saysOf(s) {
  if (s.asking?.length) return s.asking[0];
  if (s.ask?.kind === 'question' || s.ask?.kind === 'decision') return s.ask.questions?.[0] ?? s.ask.summary ?? null;
  return s.ask?.summary ?? null;
}

const isoOf = (t) => (t == null || !Number.isFinite(t) ? null : new Date(t).toISOString());

/** The inbox as plain JSON for a client (the API, a mod): no session record, no run record. */
export function inboxJson(box) {
  const item = (i) => (i.kind === 'gate'
    ? { kind: 'gate', id: i.id, light: 'gate', name: null, project: i.run.project ?? null, subject: i.run.subject ?? null, title: i.run.title ?? null,
      says: i.run.waiting.sheet_title ?? i.run.waiting.gate ?? null, since: isoOf(i.since) }
    : { kind: 'session', id: i.id, light: i.light, name: i.session.name ?? i.session.title ?? null, project: i.session.project ?? null,
      subject: i.session.subject ?? null, title: i.topic.title ?? null, says: saysOf(i.session), since: isoOf(i.since) });
  return { counts: box.counts, answer: box.answer.map(item), review: box.review.map(item), working: box.working.map(item) };
}
