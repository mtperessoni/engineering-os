// @ts-check
// The inbox (plan 023): one definition of what waits for the owner, for the rail's badge, Now's header, the tab title
// and GET /api/inbox. Pure and isomorphic, built on orchestrate() so it can never disagree with Now.
//   Answer   a prompt in its tab, a question, a decision (shared/orchestrate.mjs ANSWER), a run waiting at a gate
//            that no open session in the inbox already carries, and a ticket whose delivery waits for the owner (merge,
//            mark ready, fix CI, address comments) that neither carries (plan 044)
//   Review   a turn finished with a result to check or a report (REVIEW)
//   Working  a session at work
// The page passes the browser's own seen and resolve marks; the API has none (CKP-PRIN-01: the server keeps no state).
import { ANSWER, REVIEW, isResolved, orchestrate } from './orchestrate.mjs';
import { SECTION_OF, movedOf } from './stages.mjs';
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
  // Plan 044: one rule for "needs you". A ticket whose delivery waits for the owner (shared/delivery.mjs holder, what
  // Pipeline's "Waits for you" counts) is to answer too, unless a session or a gate of the inbox already carries it.
  // A task by its ticket: a branch or PR folder (alias_of, a bare subject) counts as the ticket it belongs to (review 2).
  const aliasOf = new Map((snap?.subjects ?? []).filter((x) => x.alias_of).map((x) => [`${x.project}/${x.subject}`, `${x.project}/${x.alias_of}`]));
  const task = (project, subject) => { const k = `${project}/${subject}`; return aliasOf.get(k) ?? k; };
  const runTask = (id) => { const [p, s] = String(id ?? '').split('/'); return p && s ? task(p, s) : null; };
  const counted = rows.filter((r) => ANSWER.has(r.light) || REVIEW.has(r.light) || r.light === 'busy' || r.light === 'process' || r.light === 'seen');
  const carriedTask = new Set([
    ...counted.flatMap((r) => [task(r.session.project, r.session.subject), r.topic?.subject ? task(r.topic.project, r.topic.subject) : null,
      ...(r.session.runs ?? []).filter((l) => l?.link === 'confirmed').map((l) => runTask(l.run))]),
    ...gates.flatMap((g) => [task(g.run.project, g.run.subject), runTask(g.run.id)]),
  ].filter(Boolean));
  // Under "Recent only" a ticket that has not moved for longer leaves, by the boards' own rule (movedOf: a PR's change
  // counts, an open tab does not; review 2).
  const recent = (x) => { const t = ms(movedOf(x)); return opts.recentHours == null || !Number.isFinite(t) || (opts.now ?? Date.now()) - t <= opts.recentHours * 3600000; };
  const wanted = (snap?.subjects ?? []).filter((x) => !x.alias_of && x.delivery?.holder === 'you' && x.delivery.at !== 'done' && SECTION_OF[x.work_state] === 'active' && recent(x));
  const moveKey = (x) => `move:${x.project}/${x.subject}:${x.delivery.next ?? ''}`;
  const isCarried = (x) => carriedTask.has(`${x.project}/${x.subject}`);
  const moves = wanted.filter((x) => !isCarried(x))
    .map((x) => ({ kind: 'move', id: `move:${x.project}/${x.subject}`, key: moveKey(x), light: 'move', next: x.delivery.next ?? null,
      since: ms(x.delivery.since) || null, last: 0, row: x }))
    .filter((m) => !resolvedGate(m.row, m.since));
  // The moves a session or gate carries now: already in sight, so one released later is not news (review 3, newMoves).
  const heldMoves = wanted.filter(isCarried).map(moveKey);
  const answer = [...gates, ...moves, ...rows.filter((r) => ANSWER.has(r.light))].sort(byWait);
  const review = rows.filter((r) => REVIEW.has(r.light)).sort(byWait);
  const working = rows.filter((r) => r.light === 'busy' || r.light === 'process').sort(byStart); // process: on a background job (plan 029)
  // Review 1 of slices 3-4: every open session has a place. What the owner marked seen, and what fell asleep, are
  // folded apart and not counted, so a seen mark can be undone from the inbox.
  const seen = rows.filter((r) => r.light === 'seen').sort(byWait);
  const asleep = rows.filter((r) => r.light === 'dormant').sort(byWait);
  return { answer, review, working, seen, asleep, heldMoves, counts: { answer: answer.length, review: review.length, working: working.length }, orch };
}

/** Plan 044 slice 3: the ticket moves of `next` that `prev` did not have, by their key (a new next move on the same ticket
 *  is new), for a browser notification like a session's. A move a session carried in `prev` was in sight already, so
 *  its release is no news (review 3). The first snapshot (`prev` null) announces nothing. */
export function newMoves(prev, next) {
  if (!prev) return [];
  const before = new Set([...prev.answer.filter((i) => i.kind === 'move').map((i) => i.key), ...(prev.heldMoves ?? [])]);
  return next.answer.filter((i) => i.kind === 'move' && !before.has(i.key));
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
  const item = (i) => (i.kind === 'move'
    ? { kind: 'move', id: i.id, light: 'move', name: null, project: i.row.project ?? null, subject: i.row.subject ?? null, title: i.row.title ?? null, says: i.next, since: isoOf(i.since) }
    : i.kind === 'gate'
    ? { kind: 'gate', id: i.id, light: 'gate', name: null, project: i.run.project ?? null, subject: i.run.subject ?? null, title: i.run.title ?? null,
      says: i.run.waiting.sheet_title ?? i.run.waiting.gate ?? null, since: isoOf(i.since) }
    : { kind: 'session', id: i.id, light: i.light, name: i.session.name ?? i.session.title ?? null, project: i.session.project ?? null,
      subject: i.session.subject ?? null, title: i.topic.title ?? null, says: saysOf(i.session), since: isoOf(i.since) });
  return { counts: box.counts, answer: box.answer.map(item), review: box.review.map(item), working: box.working.map(item) };
}
