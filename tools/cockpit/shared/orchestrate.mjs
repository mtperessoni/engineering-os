// @ts-check
// Orchestration (plan 016): every open session, and those that ended today, grouped by topic, most urgent first.
//
// Pure and isomorphic: the page imports it from /shared/, the tests from disk. It reads the page snapshot's sessions,
// subjects and runs, and the browser's own seen marks passed in; it computes, the page words and draws.
//   lightOf       what a session needs now, one of LIGHTS
//   topicOf       the group a session belongs to: its subject (a branch under its ticket), or the project's ad hoc work
//   orchestrate   the groups in order, their rows in order, and the counts for the header and the tab title
//   isResolved    whether the owner's resolve mark on a topic still holds (no activity since)
//   newlyNeeding  the rows that started needing the owner since the previous snapshot (for a notification)
// Plan 016 §Design (D1 to D7) is the rationale; this file is the single place these rules live.
import { ms } from './time.mjs';

/** Every light, most urgent first. A row or a group sorts by its position here. `waiting`: stopped on a prompt in its
 *  tab (the registry's `waiting`, plan 023). Plan 029: `problem` (its note says it failed, or a background job gave no news
 *  for processWaitMin), `pending` (its note says work is left), `process` (a background job is running), and `report` now
 *  means it never said whether it finished. */
export const LIGHTS = ['waiting', 'question', 'decision', 'problem', 'check', 'pending', 'report', 'busy', 'process', 'seen', 'dormant', 'closed', 'ended'];
/** The needs to answer: the count of the rail, Now's header and the tab title (plan 023, shared/inbox.mjs). */
export const ANSWER = new Set(['waiting', 'question', 'decision']);
/** The needs to review: a problem, a turn finished with a result, work left, or no conclusion; counted apart (owner, 2026-11-08: not "needs you"). */
export const REVIEW = new Set(['problem', 'check', 'pending', 'report']);
/** Every need: sorted by the longest wait, announced by a notification. */
export const NEEDS = new Set([...ANSWER, ...REVIEW]);
const RANK = new Map(LIGHTS.map((l, i) => [l, i]));
const DORMANT_HOURS = 12; // the model's LIMITS.dormantHours; the snapshot's `limits` overrides it
const PROCESS_WAIT_MIN = 120; // the model's LIMITS.processWaitMin; likewise

/** The key of a session's current state: a seen mark holds while this key is unchanged. */
export const seenKey = (s) => `${s?.id}@${ms(s?.status_since)}`;

/** A result for the owner to check: its task has an open PR whose CI is green or that is approved (the code host's
 *  facts, plan 015 remote.yaml); or the session opened a PR (its own count, confirmed) and the code host does not say
 *  every PR of the task is already merged or closed. Never read from message text. */
function hasResult(s, prs) {
  const list = Array.isArray(prs) ? prs.filter(Boolean) : [];
  if (list.some((p) => p.state === 'open' && (p.ci === 'green' || p.review === 'approved'))) return true;
  return s.prs > 0 && !(list.length && list.every((p) => p.state === 'merged' || p.state === 'closed'));
}

/** What a session needs now (D2). An idle session asks a question, wants a decision (its ask, or a run it is linked to
 *  waits at a gate), finished its turn with a result to check, or simply finished its turn; it is dormant past
 *  dormantHours; a need the owner marked seen is `seen`. A session its closing note closed (`s.closed`, the model's
 *  closingOf, plan 018) is `closed` unless it still asks the owner something (a pending AskUserQuestion, or a question
 *  or decision in its last message: waiting for an answer is not done) or a run gate waits or the model says it waits
 *  (`s.waits`). Plan 029: what it asks comes first; a note that says it failed is a problem and one that says work is left
 *  is pending, never closed; an open background job is a wait, then a problem. An interrupted session has no result to
 *  check. prs: its task's PRs. */
/** An open tab that never ran a turn: no session yet, so it lights nothing and moves no task (plan 029). */
export const emptyTab = (s) => Boolean(s?.live) && s.turns === 0 && s.status !== 'busy' && !s.on_prompt;

export function lightOf(s, { now = Date.now(), runs = [], prs = [], dormantHours = DORMANT_HOURS, processWaitMin = PROCESS_WAIT_MIN, seen = null } = {}) {
  if (!s?.live) return 'ended';
  if (s.status === 'busy') return 'busy';
  // Plan 023 slice 3: one rule with the model. `s.waits` (progress.mjs sessionWaits: a run in a waiting status, a slice
  // stopped partly done) is a decision to answer, like a linked run waiting at a gate.
  const linkedGate = (s.runs ?? []).some((l) => l?.link === 'confirmed' && runs.some((r) => r?.id === l.run && r.waiting)); // a probable link is a guess (plan 026)
  const waitingRun = Boolean(s.waits) || linkedGate;
  const asks = s.on_prompt || s.asking?.length || s.ask?.kind === 'question' || s.ask?.kind === 'decision';
  const marked = (need) => (seen?.has(seenKey(s)) ? 'seen' : need);
  const said = s.conclusion?.value;
  if (!asks && !linkedGate) {
    if (said === 'failed') return marked('problem');
    // Its closing note holds against the task's waits (a sibling's partial slice): only its own ask or gate reopens it.
    if (said === 'done' || (s.closed && said !== 'pending')) return 'closed';
  }
  const jobs = Array.isArray(s.background) ? s.background : [];
  if (!asks && !waitingRun && jobs.length) return jobs.some((j) => now - ms(j?.since) > processWaitMin * 60000) ? marked('problem') : 'process';
  const since = ms(s.status_since);
  if (Number.isFinite(since) && now - since > dormantHours * 3600000) return 'dormant';
  const need = s.on_prompt ? 'waiting'
    : s.ask?.kind === 'question' || (!s.ask && s.asking?.length) ? 'question'
    : s.ask?.kind === 'decision' || waitingRun ? 'decision'
      : said === 'pending' ? 'pending'
        : !s.interrupted && hasResult(s, prs) ? 'check'
          : 'report';
  return marked(need);
}

const isAdhoc = (subject, row) => !subject || row?.kind === 'adhoc' || /^adhoc-/.test(subject);

/** The topic of a session (D1): its subject, or the ticket a branch or PR subject belongs to (aliasOf, plan 013 D1);
 *  every ad hoc subject of a project is the one group `<project>/adhoc`. rows: Map `project/subject` -> Subject. */
export function topicOf(s, { rows = new Map(), aliasOf = null } = {}) {
  const project = s?.project ?? '_unregistered';
  let subject = s?.subject ?? null;
  const alias = subject && aliasOf ? aliasOf(project, subject) : null;
  if (alias) subject = alias;
  const row = subject ? rows.get(`${project}/${subject}`) : undefined;
  if (isAdhoc(subject, row)) return { key: `${project}/adhoc`, project, subject: null, kind: 'adhoc', title: null };
  return { key: `${project}/${subject}`, project, subject, kind: row?.kind ?? null, title: row?.title ?? null };
}

/** Most urgent first; among needs the longest wait first, else the latest activity first (D3). */
function byUrgency(a, b) {
  const d = RANK.get(a.light) - RANK.get(b.light);
  if (d) return d;
  if (NEEDS.has(a.light)) return (a.since ?? Infinity) - (b.since ?? Infinity);
  return (b.last || 0) - (a.last || 0);
}

const startOfDay = (now) => { const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** A topic the owner marked resolved (owner request, 2026-11-08): the mark holds while the topic's latest activity is
 *  not after it, so a topic worked on again comes back by itself. resolved: Map topic key -> epoch ms of the mark. */
export function isResolved(resolved, key, last) {
  const at = resolved?.get?.(key);
  return typeof at === 'number' && Number.isFinite(at) && at >= (last || 0);
}

/** The orchestration of a snapshot (D1 to D4): groups by urgency, each with its live rows, its
 *  ended rows since `since` (default: today's midnight), its most urgent light, its longest wait and its stage
 *  (stageOf(project, subject), called once per non ad hoc group); and the counts per light, of needs and of live rows.
 *  seen: Set of seenKey (the browser's own). By default the alias, the stage and the
 *  task's PRs are the subject rows' own `alias_of`, `stage` and `remote.prs` (plans 013 and 015).
 *  Recent only (owner request, 2026-11-08): with `recentHours`, an open session quiet for longer and a session that
 *  ended before then are left out (`since` defaults to now minus recentHours), and so is every topic `resolved` marks
 *  (isResolved); the counts are over what is shown and `hidden` says how much was left out. */
export function orchestrate(snap, opts = {}) {
  const rows = new Map((snap?.subjects ?? []).map((r) => [`${r.project}/${r.subject}`, r]));
  const rowOf = (project, subject) => rows.get(`${project}/${subject}`);
  const { now = Date.now(), recentHours = null, resolved = null } = opts;
  const recentFrom = recentHours == null ? null : now - recentHours * 3600000;
  const {
    since = recentFrom ?? startOfDay(now), seen = null,
    aliasOf = (p, s) => rowOf(p, s)?.alias_of ?? null, stageOf = (p, s) => rowOf(p, s)?.stage ?? null,
  } = opts;
  const dormantHours = opts.dormantHours ?? snap?.limits?.dormantHours ?? DORMANT_HOURS;
  const processWaitMin = opts.processWaitMin ?? snap?.limits?.processWaitMin ?? PROCESS_WAIT_MIN;
  const runs = snap?.runs ?? [];
  const hidden = { sessions: 0, topics: 0 };
  const groups = new Map();
  for (const s of snap?.sessions ?? []) {
    if (emptyTab(s)) continue;
    const topic = topicOf(s, { rows, aliasOf });
    const prs = topic.subject ? rowOf(topic.project, topic.subject)?.remote?.prs ?? [] : [];
    const light = lightOf(s, { now, runs, prs, dormantHours, processWaitMin, seen });
    const last = ms(s.live ? (s.last ?? now) : (s.ended ?? s.last));
    if (light === 'ended' && !(last >= since)) continue;
    if (recentFrom != null && s.live && !(last >= recentFrom)) { hidden.sessions += 1; continue; }
    let g = groups.get(topic.key);
    if (!g) {
      const stage = topic.subject && stageOf ? (stageOf(topic.project, topic.subject) ?? null) : null;
      g = { ...topic, stage, light: 'ended', since: null, last: 0, rows: [], ended: [] };
      groups.set(topic.key, g);
    }
    const row = { id: s.id, session: s, light, key: seenKey(s), since: s.live ? (ms(s.status_since) || null) : null, last: last || 0 };
    (light === 'ended' || light === 'closed' ? g.ended : g.rows).push(row);
    if (RANK.get(light) < RANK.get(g.light)) g.light = light;
    if (NEEDS.has(light) && row.since != null && (g.since == null || row.since < g.since)) g.since = row.since;
    if (row.last > g.last) g.last = row.last;
  }
  let list = [...groups.values()];
  if (recentFrom != null && resolved) {
    const kept = list.filter((g) => !isResolved(resolved, g.key, g.last));
    hidden.topics = list.length - kept.length;
    list = kept;
  }
  const counts = Object.fromEntries([...LIGHTS.map((l) => [l, 0]), ['needs', 0], ['answer', 0], ['review', 0], ['live', 0]]);
  for (const g of list) {
    g.rows.sort(byUrgency); g.ended.sort(byUrgency);
    for (const r of [...g.rows, ...g.ended]) {
      counts[r.light] += 1;
      if (NEEDS.has(r.light)) counts.needs += 1;
      if (ANSWER.has(r.light)) counts.answer += 1;
      if (REVIEW.has(r.light)) counts.review += 1;
      if (r.session.live) counts.live += 1;
    }
  }
  list.sort(byUrgency);
  return { groups: list, counts, hidden };
}

/** The rows that need the owner in `next` and did not in `prev`, or whose session state changed since (a new turn ended:
 *  its status_since moved). A light that moves between needs while the state is unchanged (a PR's CI went from green
 *  to pending) announces nothing. The first snapshot (`prev` null) announces nothing. */
export function newlyNeeding(prev, next) {
  if (!prev) return [];
  const needing = (o) => (o?.groups ?? []).flatMap((g) => g.rows).filter((r) => NEEDS.has(r.light));
  const before = new Set(needing(prev).map((r) => r.key));
  return needing(next).filter((r) => !before.has(r.key));
}
