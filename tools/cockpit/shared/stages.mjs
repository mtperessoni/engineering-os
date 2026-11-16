// Task stages (plan 015): where a task is, who holds it, the next move, and how often it went back.
//
// Pure and isomorphic: the page imports it from /shared/, the tests from disk. It reads what other modules decide
// and adds no second copy of their rules (R-SSOT-01):
//   outcome, milestones   plan 013's taskOutcome and taskMilestones(...).events (progress.mjs)
//   lights                plan 016's lightOf for each live session that worked on the task (orchestrate.mjs)
//   prs                   the task's remote.yaml `prs` (tools/pr-sync), the code host's facts
// It returns codes; the page words them (STAGE_WORDS, NEXT_WORDS in vocab.mjs). Plan 015 §Stage contract is the rationale.

/** The four stages of the card, in order. */
export const STAGES = ['doing', 'pr', 'merged', 'closed'];

const PR_STATES = new Set(['draft', 'open', 'merged', 'closed']);
const isPr = (p) => p !== null && typeof p === 'object' && PR_STATES.has(p.state);
const isLive = (p) => p.state === 'open' || p.state === 'draft';
const byCreated = (a, b) => String(a.created ?? '').localeCompare(String(b.created ?? '')) || (Number(a.number) || 0) - (Number(b.number) || 0);

/** The PR that speaks for the task: the newest open or draft, else the newest merged, else the newest. */
export function currentPr(prs) {
  const all = (Array.isArray(prs) ? prs : []).filter(isPr).sort(byCreated);
  return all.filter(isLive).at(-1) ?? all.filter((p) => p.state === 'merged').at(-1) ?? all.at(-1) ?? null;
}

/** Each move that sent the task back: a regression after a retest, a PR closed without merge, changes requested on a
 *  PR, a task reopened after its closing outcome. remote.yaml keeps each PR's current state, not its history, so the
 *  PR count is a lower bound. */
function backflowsOf({ outcome, milestones, prs }) {
  const reasons = [];
  for (const m of milestones) if (m?.key === 'regressed') reasons.push({ kind: 'regressed', ts: m.ts ?? null });
  for (const p of prs) {
    if (p.state === 'closed') reasons.push({ kind: 'pr_closed', ts: p.closed ?? p.updated ?? null, pr: p.number });
    if (p.review === 'changes_requested') reasons.push({ kind: 'changes_requested', ts: p.updated ?? null, pr: p.number });
  }
  if (outcome?.reopened) reasons.push({ kind: 'reopened', ts: outcome.previous?.since ?? null });
  reasons.sort((a, b) => (a.ts == null) - (b.ts == null) || String(a.ts).localeCompare(String(b.ts)));
  return { count: reasons.length, reasons };
}

const FEEDBACK = new Set(['comment', 'reviewed', 'changes_requested']);
const PUSHED = new Set(['commit', 'push']);
// A bot: "x[bot]", "... Bot", a GitHub app ("app/x"), or GitHub Actions, whose gh login carries no suffix.
const isBot = (by) => /\[bot\]$|(^|[\s-])bot$|^app\/|^github-actions$/i.test(String(by ?? '').trim());
/** A PR's comments still to address (plan 041, probable): its newest event among comments, pushes and approvals is a
 *  comment or a review, by someone who is neither a bot nor an author of its commits. */
export function commentsToAddress(pr) {
  const list = (Array.isArray(pr?.events) ? pr.events : []).filter((e) => e?.at);
  const authors = new Set(list.filter((e) => PUSHED.has(e.kind)).map((e) => String(e.by ?? '').toLowerCase()).filter(Boolean));
  const last = list.filter((e) => PUSHED.has(e.kind) || e.kind === 'approved' || (FEEDBACK.has(e.kind) && !isBot(e.by) && !authors.has(String(e.by ?? '').toLowerCase())))
    .sort((a, b) => String(a.at).localeCompare(String(b.at))).at(-1);
  return Boolean(last && FEEDBACK.has(last.kind));
}

/** The next move and who makes it, most urgent first: the agent at work; a question or decision for you; a PR that
 *  needs you (red CI, changes requested, still a draft); a finished turn to check; a PR waiting on others (CI running,
 *  review), or approved for you to merge; a merged task asks nothing (plan 028 D2: its note is optional); else nobody
 *  is on it. A closed task asks only what its open PR needs from you, a red CI or requested changes (plan 028 D6), or
 *  your yes on a slice stopped partly done while its session still waits (R-DEL-02). */
function moveOf(stage, pr, lights, outcome) {
  if (stage === 'closed') {
    if (outcome?.value === 'partial' && (lights.has('waiting') || lights.has('question') || lights.has('decision'))) return { holder: 'you', next: 'answer' };
    if (pr?.ci === 'red') return { holder: 'you', next: 'fix_ci' };
    if (pr?.review === 'changes_requested') return { holder: 'you', next: 'answer_review' };
    if (commentsToAddress(pr)) return { holder: 'you', next: 'address_comments' };
    // Plan 029: a session that failed, stopped with work left or still runs a job reads the same on Work as on Now, whatever note closed the task.
    if (lights.has('problem')) return { holder: 'you', next: 'fix_problem' };
    if (lights.has('pending')) return { holder: 'you', next: 'finish' };
    if (lights.has('process')) return { holder: 'others', next: 'wait_process' };
    return { holder: null, next: null };
  }
  if (lights.has('busy')) return { holder: 'agent', next: 'watch' };
  // A waiting outcome (plan 017) holds even when the asking session is asleep and its light says dormant.
  if (lights.has('waiting') || lights.has('question') || lights.has('decision') || outcome?.value === 'waiting') return { holder: 'you', next: 'answer' };
  if (pr?.ci === 'red') return { holder: 'you', next: 'fix_ci' };
  if (pr?.review === 'changes_requested') return { holder: 'you', next: 'answer_review' };
  if (commentsToAddress(pr)) return { holder: 'you', next: 'address_comments' };
  if (pr?.state === 'draft') return { holder: 'you', next: 'ready' };
  // Plan 029: a problem; a result to check; a background job; then what its sessions said, or did not. A merged task needs no word.
  if (lights.has('problem')) return { holder: 'you', next: 'fix_problem' };
  if (lights.has('check')) return { holder: 'you', next: 'check' };
  if (lights.has('process')) return { holder: 'others', next: 'wait_process' };
  if (stage !== 'merged' && lights.has('pending')) return { holder: 'you', next: 'finish' };
  if (stage !== 'merged' && lights.has('report')) return { holder: 'you', next: 'conclude' };
  if (pr?.ci === 'pending') return { holder: 'others', next: 'wait_ci' };
  if (pr?.review === 'approved') return { holder: 'you', next: 'merge' };
  if (stage === 'pr') return { holder: 'others', next: 'wait_review' };
  if (stage === 'merged') return { holder: null, next: null };
  return { holder: 'nobody', next: 'pick_up' };
}

/**
 * A task's stage. Returns { stage, confidence, since, stepper: [{key, state: done|current|todo}], pr, holder, next,
 * backflows: {count, reasons} }. holder: agent | you | others | nobody, null once merged or closed (moveOf says when a closed task still asks). confidence is confirmed
 * when a closing outcome or the code host says so, probable otherwise. prOpened: when a session of the task opened a
 * PR (its `prs` count), the only session fact that means a PR: plan 013's `shipped` is also a plain push.
 */
export function taskStage({ outcome = null, milestones = [], prs = [], lights = [], prOpened = null } = {}) {
  const ms = (Array.isArray(milestones) ? milestones : []).filter(Boolean);
  const all = (Array.isArray(prs) ? prs : []).filter(isPr);
  const live = all.filter(isLive).sort(byCreated);
  const merged = all.filter((p) => p.state === 'merged').sort((a, b) => String(a.merged ?? '').localeCompare(String(b.merged ?? '')));
  let stage = 'doing';
  let confidence = 'probable';
  let since = ms.find((m) => m.key === 'started')?.ts ?? null;
  if (outcome?.closed && outcome.confidence === 'confirmed') { stage = 'closed'; confidence = 'confirmed'; since = outcome.since ?? null; }
  else if (live.length) { stage = 'pr'; confidence = 'confirmed'; since = live.at(-1).created ?? null; }
  else if (merged.length) { stage = 'merged'; confidence = 'confirmed'; since = merged.at(-1).merged ?? null; }
  else if (prOpened && all.length === 0) { stage = 'pr'; since = prOpened; }

  const at = STAGES.indexOf(stage);
  const stepper = STAGES.map((key, i) => ({ key, state: stage === 'closed' || i < at ? 'done' : i === at ? 'current' : 'todo' }));
  const pr = currentPr(all);
  const move = moveOf(stage, (stage === 'pr' || stage === 'closed') && pr && isLive(pr) ? pr : null, new Set((Array.isArray(lights) ? lights : []).filter((l) => typeof l === 'string')), outcome);
  return { stage, confidence, since, stepper, pr, ...move, backflows: backflowsOf({ outcome, milestones: ms, prs: all }) };
}

/** What a task is for the operator (plan 028), most urgent first; the page words them (WORK_STATE_WORDS in vocab.mjs). */
export const WORK_STATES = ['problem', 'asks', 'pr_feedback', 'review', 'process', 'working', 'pr_waiting', 'pending', 'unconcluded', 'done'];
/** Each state's section: whether it is in progress is what the filters and the header ask. */
/** When something really happened on a task (progress.mjs taskState): an open tab is not a move. The boards' and Now's
 *  "Recent only" read it (ui/tasklist.js, shared/inbox.mjs; plan 044). */
export const movedOf = (row) => row.state?.moved ?? row.last;
/**
 * When real work last happened on a task (plan 053), over what the model holds of it: a commit of a session that worked on
 * it, a milestone other than `started`, a pipeline station passed (but "Started", which only says a session opened it),
 * a run's update, a run note, a PR event, and the start of a stage after `doing` (a PR, a merge, a close). A session that
 * only opened or read the task is not work: `movedOf` counts it, this does not; nor is a close its sessions only suggest
 * (an inferred `closed`), stamped at the last end of any of them, a reader's too. ISO text, or null when nothing happened.
 */
export function workAtOf({ sessions = [], runs = [], notes = [], milestones = null, delivery = null, stage = null, prs = [] } = {}) {
  const at = [];
  for (const s of sessions) if (s && s.relation !== 'mentioned') for (const c of s.commits ?? []) at.push(c?.ts);
  for (const m of milestones?.events ?? []) if (m && m.key !== 'started' && !(m.key === 'closed' && m.source === 'inferred')) at.push(m.ts);
  for (const st of delivery?.stations ?? []) if (st && !(st.key === 'understand' && st.signal === 'Started')) at.push(st.passedAt);
  for (const r of runs) if (r) at.push(r.updated ?? r.started);
  for (const n of notes) if (n && typeof n === 'object') at.push(n.ts);
  for (const p of prs) if (p) at.push(p.created, p.updated, p.merged, p.closed);
  if (stage && stage.stage !== 'doing') at.push(stage.since);
  const times = at.map((t) => ({ t, v: typeof t === 'number' ? t : Date.parse(t ?? '') })).filter((x) => Number.isFinite(x.v));
  return times.length ? new Date(Math.max(...times.map((x) => x.v))).toISOString() : null;
}

export const SECTION_OF = { problem: 'active', asks: 'active', pr_feedback: 'active', pr_waiting: 'active', review: 'active', process: 'active', working: 'active', pending: 'open', unconcluded: 'open', done: 'done' };

/** A tracker status that says nobody started the task, in English or Portuguese: the whole status, so "Pending Review" or
 *  "Open PR", a stage of the work, is not one. */
export const NOT_STARTED = /^\s*(triage|triagem|backlog|pending|pendente|pendentes|tarefas pendentes|to ?do|a fazer|open|aberto|aberta|new|novo|nova)\s*$/iu;

/** The flow board's columns, in the order of the work (plan 032). */
export const FLOW_COLUMNS = ['pending', 'doing', 'review', 'done'];

/** Where a task is in the flow, from evidence, first match wins (plan 032 D4): an open PR; a merge; the source says done
 *  or a close with nothing left; work on it or a source that says it started; else nobody started it. One status name
 *  counts: one that says nobody started (triage, pending, backlog, to do: NOT_STARTED) keeps a card with no work in
 *  Pending, whatever category its tracker's workflow put it in (owner, 2026-11-11). probable: stage `pr` came from a
 *  session that opened one, with no record from the code host. */
export function flowColumn({ stage = null, outcome = null, category = null, status = null, worked = false } = {}) {
  if (category === 'doing' && NOT_STARTED.test(String(status ?? ''))) category = 'todo';
  const pr = stage?.pr;
  if ((pr && isLive(pr)) || stage?.stage === 'pr') return { column: 'review', probable: !pr };
  const closedClean = stage?.stage === 'closed' && !workLeft(outcome) && outcome?.value !== 'failed';
  if (pr?.state === 'merged' || stage?.stage === 'merged' || category === 'done' || closedClean) return { column: 'done', probable: false };
  return { column: worked || category === 'doing' ? 'doing' : 'pending', probable: false };
}

const YOUR_MOVES = new Set(['answer', 'ready', 'merge']);
/** What a PR asks to be addressed (plan 041): red CI, requested changes, new comments. */
const PR_FEEDBACK = new Set(['fix_ci', 'answer_review', 'address_comments']);
/** A merge later than an unfinished outcome finished the work (plan 028 D2); with no date to compare, the outcome holds. */
const mergedSince = (st, outcome) => st?.pr?.state === 'merged' && Date.parse(st.pr.merged) > Date.parse(outcome?.since);
const workLeft = (o) => o?.value === 'partial' || o?.value === 'abandoned' || (o?.value === 'done' && Boolean(o.left));
const failed = (st, outcome) => outcome?.value === 'failed' && !mergedSince(st, outcome);

/** Alerts that say how things stand, not that something is wrong: their facts already show on the task. */
const NOT_PROBLEMS = new Set(['ALR-CONTEXT', 'ALR-WAITING']);


/** What is wrong with a task, in words (plan 029): its alerts (`title`), and a failed outcome that no merge came after.
 *  blocking: critical or high, which makes it the task's state; a minor one only shows. */
export function taskProblems({ alerts = [], outcome = null, stage = null } = {}) {
  const list = (Array.isArray(alerts) ? alerts : []).filter((a) => a && !NOT_PROBLEMS.has(a.id))
    .map((a) => ({ id: a.id, severity: a.severity, text: a.title, since: a.since ?? null, blocking: a.severity === 'critical' || a.severity === 'high' }));
  if (failed(stage, outcome)) list.unshift({ id: 'failed', severity: 'high', text: `It ended failed${outcome.title ? `: ${outcome.title}` : ''}`, since: outcome.since ?? null, blocking: true });
  return list;
}

/** A task's state from its stage (taskStage), its outcome, its runs and its problems (plan 029). An agent at work: working.
 *  A problem. What its open PR asks to address (red CI, requested changes, comments): pr_feedback (plan 041). A move only the owner can make: asks; a result to check: review; a background job: process. Then the facts: a
 *  PR the code host says is open waits on CI or a reviewer (pr_waiting, plan 041) unless a session stopped there, with work left or without a word (a stage that only a session's PR count suggests
 *  waits on nobody); a run at a gate asks, unless the task is closed for good (a partly done slice is not). Then what was
 *  declared: work left is pending, unless a merge came after it; merged or closed with nothing left is done. Anything else
 *  never said: a plain push or a quiet session is unconcluded, not done. */
export function workState(st, { outcome = null, runs = [], problems = [] } = {}) {
  if (st?.holder === 'agent') return 'working';
  if (st?.next === 'fix_problem' || failed(st, outcome) || (Array.isArray(problems) && problems.some((p) => p?.blocking))) return 'problem';
  if (PR_FEEDBACK.has(st?.next)) return 'pr_feedback';
  if (YOUR_MOVES.has(st?.next)) return 'asks';
  if (st?.next === 'check') return 'review';
  if (st?.next === 'wait_process') return 'process';
  if ((st?.stage !== 'closed' || outcome?.value === 'partial') && runs.some((r) => r?.waiting)) return 'asks';
  if (st?.pr && isLive(st.pr) && st.next !== 'conclude' && st.next !== 'finish' && !workLeft(outcome)) return 'pr_waiting';
  if (st?.next === 'finish' || (workLeft(outcome) && !mergedSince(st, outcome))) return 'pending';
  if (st?.next === 'conclude') return 'unconcluded';
  if (st?.stage === 'merged' || st?.stage === 'closed' || outcome?.value === 'done') return 'done';
  return 'unconcluded';
}
