// @ts-check
// A ticket's type and its status tags (the head of its page): reproduced or not, development started or not, review, the
// problems found and whether they are solved, test, PR, CI, review on the host, merged. Pure: it reads what the milestones
// (progress.mjs), the runs and the stage (stages.mjs) already decided. What only a session suggests is `probable`; what
// nobody recorded says so, never a guess.
import { plural } from './format.mjs';
import { progressVerdict } from './verdict.mjs';
import { KIND, PR_WORDS } from './vocab.mjs';

const FEATURE_TYPE = /story|feature|improvement|enhancement|epic/i;
const NO_PR = new Set(['plan', 'adhoc']);
const stamp = (t) => Date.parse(t ?? '');
const byStart = (/** @type {any} */ a, /** @type {any} */ b) => (stamp(a.started) || 0) - (stamp(b.started) || 0);
const cap = (/** @type {string} */ s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Bug or Feature when a run or the tracker says it, the tracker's own word for anything else, else "not recorded". */
export function workType({ kind = 'ticket', bug = false, trackerType = null, runs = [] } = /** @type {any} */ ({})) {
  if (bug) return { key: 'bug', word: 'Bug', from: 'a Bug fix run or the tracker' };
  if (runs.some((/** @type {any} */ r) => r.playbook === 'feature-development')) return { key: 'feature', word: 'Feature', from: 'a Feature run' };
  if (trackerType) return FEATURE_TYPE.test(trackerType) ? { key: 'feature', word: 'Feature', from: `the tracker says ${trackerType}` } : { key: 'other', word: trackerType, from: 'the tracker' };
  if (kind !== 'ticket') return { key: 'other', word: KIND[kind]?.[0] ?? kind, from: 'its kind of work' };
  return { key: 'unknown', word: 'Type not recorded', from: 'no run or tracker says it' };
}

const verdictOf = (/** @type {any} */ r) => (r.status === 'abandoned' ? null : r.verdict ?? progressVerdict(r.progress));

/** How many problems reviews and test runs found and how many stand open. A review round counts Critical and High; rounds
 *  re-check the same problems, so a run counts its worst round, and the newest round says what is open. A test run counts
 *  its findings; re-tests repeat them, so only the newest run holding findings counts, and the newest run with a verdict
 *  or findings says whether they stand. */
export function problemsOf(runs = []) {
  const ordered = [...runs].sort(byStart);
  const weight = (/** @type {any} */ v) => (v.critical ?? 0) + (v.high ?? 0);
  const rounds = ordered.flatMap((r) => r.reviews ?? []).sort((a, b) => stamp(a.ts) - stamp(b.ts));
  const inRounds = ordered.reduce((n, r) => n + Math.max(0, ...(r.reviews ?? []).map(weight)), 0);
  const roundsOpen = rounds.length ? weight(rounds.at(-1)) : 0;
  const findings = (/** @type {any} */ r) => r.why?.findings?.length ?? 0;
  const inRuns = findings([...ordered].reverse().find((r) => findings(r)) ?? {});
  const speaker = [...ordered].reverse().find((r) => verdictOf(r) || findings(r));
  const verdict = speaker ? verdictOf(speaker) : null;
  const runsOpen = !speaker || /^PASS/.test(verdict ?? '') ? 0 : findings(speaker) || 1;
  const open = roundsOpen + runsOpen;
  return { found: Math.max(inRounds + inRuns, open), open, notes: verdict === 'PASS WITH NOTES' };
}

/** What the ticket asked, counted: a matrix with no ticket row counts all it has. */
function criteriaCount(/** @type {any[]} */ rows) {
  const ticket = rows.filter((r) => r.kind === 'ticket');
  const asked = ticket.length ? ticket : rows;
  return { confirmed: asked.filter((r) => r.status === 'confirmed').length, total: asked.length };
}

function testTag(/** @type {any} */ reached, /** @type {any} */ milestones, /** @type {any[]} */ ordered) {
  const run = [...ordered].reverse().find((r) => verdictOf(r));
  // The newest test is what speaks: a check gone red after the run's last word is newer than its verdict.
  const redAt = milestones?.regressed ? stamp((milestones.events ?? []).filter((/** @type {any} */ m) => m.key === 'regressed').at(-1)?.ts) : NaN;
  const redSince = milestones?.regressed && (!run || !(redAt <= stamp(run.updated)));
  if (run && !redSince) {
    const v = verdictOf(run);
    const c = run.criteria?.length ? criteriaCount(run.criteria) : null;
    const [state, word] = v === 'PASS' ? ['done', 'Test passed'] : v === 'PASS WITH NOTES' ? ['warn', 'Test passed with notes'] : v === 'BLOCKED' ? ['bad', 'Test blocked'] : ['bad', 'Test failed'];
    return { state, word: c ? `${word} · ${c.confirmed}/${c.total} criteria` : word, ts: run.updated ?? null, probable: false };
  }
  if (redSince) return { state: 'bad', word: 'Checks red after a retest', probable: false };
  return reached('verified', 'Checks green') ?? { state: 'todo', word: 'No test recorded', probable: false };
}

/**
 * The tags in the order of the work: { key, state: done|now|warn|bad|todo, word, probable, ts?, tip? }.
 * @param {{kind?: string, bug?: boolean, milestones?: any, runs?: any[], stage?: any, workState?: string|null}} input
 */
export function statusTags({ kind = 'ticket', bug = false, milestones = null, runs = [], stage = null, workState = null } = {}) {
  const events = milestones?.events ?? [];
  const ordered = [...runs].sort(byStart);
  /** A stage reached, in the given word; probable unless a run recorded it. */
  const reached = (/** @type {string} */ key, /** @type {string} */ word, { fact = false } = {}) => {
    const hits = events.filter((/** @type {any} */ m) => m.key === key);
    if (!hits.length) return null;
    return { state: 'done', word, probable: !fact && !hits.some((/** @type {any} */ m) => m.source === 'recorded'), ts: hits.at(-1).ts ?? null, tip: hits.at(-1).text ?? null };
  };
  const out = [];
  const add = (/** @type {string} */ key, /** @type {any} */ t) => out.push({ key, probable: false, ...t });
  if (bug) {
    add('reproduced', reached('reproduced', 'Reproduced') ?? { state: 'todo', word: 'No reproduction recorded' });
    add('diagnosed', reached('diagnosed', 'Cause found') ?? { state: 'todo', word: 'No cause recorded' });
  }
  const plan = reached('approved', 'Plan approved') ?? reached('planned', 'Plan made');
  if (plan) add('plan', plan);
  add('dev', reached('implemented', 'Development started', { fact: true }) ?? { state: 'todo', word: 'No development recorded' });
  const rounds = ordered.flatMap((r) => r.reviews ?? []);
  add('review', rounds.length ? { state: 'done', word: `Review done · ${plural(rounds.length, 'round')}`, ts: rounds.map((v) => v.ts).sort().at(-1) ?? null } : reached('reviewed', 'Review done') ?? { state: 'todo', word: 'No review recorded' });
  const p = problemsOf(ordered);
  if (p.found) add('problems', p.open ? { state: 'bad', word: plural(p.open, 'problem') + ' open' } : p.notes ? { state: 'warn', word: `${p.found} found · resolved with notes` } : { state: 'done', word: `${p.found} found · all resolved` });
  add('test', testTag(reached, milestones, ordered));
  const pr = stage?.pr ?? null;
  const live = pr?.state === 'open' || pr?.state === 'draft';
  if (!NO_PR.has(kind)) {
    if (pr) {
      add('pr', { state: pr.state === 'draft' || pr.state === 'closed' ? 'warn' : 'done', word: pr.state === 'closed' ? `PR #${pr.number} closed without merge` : `PR #${pr.number} ${pr.state}`, ts: pr.created ?? null });
      if (live && pr.ci && pr.ci !== 'none') add('ci', { state: pr.ci === 'green' ? 'done' : pr.ci === 'red' ? 'bad' : 'now', word: PR_WORDS[pr.ci]?.[1] ?? pr.ci });
      if (live && pr.review && pr.review !== 'none') add('host', { state: pr.review === 'approved' ? 'done' : pr.review === 'changes_requested' ? 'bad' : 'now', word: cap(PR_WORDS[pr.review]?.[1] ?? pr.review) });
    } else if (stage?.stage === 'pr') add('pr', { state: 'done', word: 'PR opened', probable: true });
    else add('pr', { state: 'todo', word: 'No PR recorded' });
  }
  if (pr?.state === 'merged' || stage?.stage === 'merged') add('end', { state: 'done', word: 'Merged', ts: pr?.merged ?? stage?.since ?? null });
  else if (!live && stage?.stage === 'closed' && workState !== 'pending') add('end', { state: 'done', word: 'Closed', ts: stage?.since ?? null });
  else add('end', { state: 'todo', word: NO_PR.has(kind) ? 'Not closed' : pr ? 'Not merged' : 'No merge recorded' });
  return out;
}

/** What happened, in time order: a stage repeated in a row folds into one with its count, when it was last reached; the
 *  newest `limit` kept and how many came before. */
export function journeyOf(events = [], limit = 7) {
  const sorted = (Array.isArray(events) ? events : []).filter((m) => Number.isFinite(stamp(m?.ts))).sort((a, b) => stamp(a.ts) - stamp(b.ts));
  /** @type {any[]} */
  const folded = [];
  for (const m of sorted) {
    const last = folded.at(-1);
    if (last?.key === m.key) folded[folded.length - 1] = { ...m, count: last.count + 1 };
    else folded.push({ ...m, count: 1 });
  }
  return { items: folded.slice(-limit), earlier: Math.max(0, folded.length - limit) };
}
