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

/** The next move and who makes it, most urgent first: the agent at work; a question or decision for you; a PR that
 *  needs you (red CI, changes requested, still a draft); a finished turn to check; a PR waiting on others (CI running,
 *  review), or approved for you to merge; a merged task to close; else nobody is on it. */
function moveOf(stage, pr, lights, outcome) {
  if (stage === 'closed') return { holder: null, next: null };
  if (lights.has('busy')) return { holder: 'agent', next: 'watch' };
  // A waiting outcome (plan 017) holds even when the asking session is asleep and its light says dormant.
  if (lights.has('question') || lights.has('decision') || outcome?.value === 'waiting') return { holder: 'you', next: 'answer' };
  if (pr?.ci === 'red') return { holder: 'you', next: 'fix_ci' };
  if (pr?.review === 'changes_requested') return { holder: 'you', next: 'answer_review' };
  if (pr?.state === 'draft') return { holder: 'you', next: 'ready' };
  if (lights.has('check') || lights.has('report')) return { holder: 'you', next: 'check' };
  if (pr?.ci === 'pending') return { holder: 'others', next: 'wait_ci' };
  if (pr?.review === 'approved') return { holder: 'you', next: 'merge' };
  if (stage === 'pr') return { holder: 'others', next: 'wait_review' };
  if (stage === 'merged') return { holder: 'you', next: 'close' };
  return { holder: 'nobody', next: 'pick_up' };
}

/**
 * A task's stage. Returns { stage, confidence, since, stepper: [{key, state: done|current|todo}], pr, holder, next,
 * backflows: {count, reasons} }. holder: agent | you | others | nobody, null once closed. confidence is confirmed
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
  const move = moveOf(stage, stage === 'pr' && pr && isLive(pr) ? pr : null, new Set((Array.isArray(lights) ? lights : []).filter((l) => typeof l === 'string')), outcome);
  return { stage, confidence, since, stepper, pr, ...move, backflows: backflowsOf({ outcome, milestones: ms, prs: all }) };
}
