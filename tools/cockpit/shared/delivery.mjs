// @ts-check
// A ticket's delivery pipeline (plan 037): seven fixed stations from the first look to the merge, the same for every kind of
// work, whatever playbook ran. Each station lights one signal; a gate that failed (a review round with Critical or High open,
// a failed test, a regression after a retest, red CI, changes requested, a PR closed without merge) is a return to Build.
// The order of the milestones never makes a return: a new test run reproduces a bug before it checks the fix.
// Pure and isomorphic: model.mjs sets it on each subject row (`row.delivery`), the page draws it. It reads what other modules
// decided (milestones from progress.mjs, the stage and its holder from stages.mjs) and adds no second copy of their rules.
import { plural } from './format.mjs';
import { progressVerdict } from './verdict.mjs';
import { workType } from './ticket-status.mjs';

/** The stations, in the order of the work. */
export const STATIONS = ['understand', 'plan', 'build', 'review', 'test', 'pr', 'done'];
/** Kinds of work with no pull request station. */
const NO_PR = new Set(['plan', 'adhoc']);
const stamp = (/** @type {any} */ t) => Date.parse(t ?? '');
const byTs = (/** @type {any} */ a, /** @type {any} */ b) => (stamp(a.ts) || 0) - (stamp(b.ts) || 0);
const verdictOf = (/** @type {any} */ r) => (r.status === 'abandoned' ? null : r.verdict ?? progressVerdict(r.progress));
const weight = (/** @type {any} */ v) => (v.critical ?? 0) + (v.high ?? 0);
const latest = (/** @type {any[]} */ list) => list.reduce((t, x) => (stamp(x?.ts) > (t == null ? -Infinity : stamp(t)) ? x.ts : t), null);
const inferred = (/** @type {any[]} */ list) => list.length > 0 && list.every((m) => m.source !== 'recorded');
const live = (/** @type {any} */ pr) => pr?.state === 'open' || pr?.state === 'draft';
const CI = { green: 'CI green', red: 'CI red', pending: 'CI running' };
const REVIEW = { approved: 'approved', changes_requested: 'changes requested', review_required: 'review needed' };

/** What the ticket asked, counted: a matrix with no ticket row counts all it has. */
function criteria(/** @type {any} */ rows) {
  if (!Array.isArray(rows)) return '';
  const all = rows.filter(Boolean);
  const ticket = all.filter((r) => r.kind === 'ticket');
  const asked = ticket.length ? ticket : all;
  return asked.length ? `${asked.filter((r) => r.status === 'confirmed').length}/${asked.length} criteria` : '';
}

function severity(/** @type {any} */ v) {
  return [v.critical ? `${v.critical} Critical` : '', v.high ? `${v.high} High` : ''].filter(Boolean).join(', ');
}

/** A run's review rounds, each with a time (its own, else its run's): a list with no empty slot. */
const roundsOf = (/** @type {any} */ r) => (Array.isArray(r.reviews) ? r.reviews.filter(Boolean).map((v) => ({ ...v, ts: v.ts ?? r.updated ?? null })) : []);

/** The gates in time order: { station, ts, ok, blocked?, word, probable? }. */
function gatesOf({ runs, events, stage }) {
  /** @type {any[]} */
  const gates = [];
  for (const r of runs) {
    for (const v of roundsOf(r)) gates.push({ station: 'review', ts: v.ts ?? r.updated ?? null, ok: weight(v) === 0, word: weight(v) ? `Round ${v.round ?? '?'}: ${severity(v)}` : `Round ${v.round ?? '?'}: clean` });
    const v = verdictOf(r);
    if (!v) continue;
    const c = criteria(r.criteria);
    const word = /^PASS/.test(v) ? `${v === 'PASS' ? 'Passed' : 'Passed with notes'}${c ? ` · ${c}` : ''}` : v === 'BLOCKED' ? 'Blocked' : `Failed${c ? ` · ${c}` : ''}`;
    gates.push({ station: 'test', ts: r.updated ?? r.started ?? null, ok: /^PASS/.test(v), blocked: v === 'BLOCKED', notes: v === 'PASS WITH NOTES', word });
  }
  for (const m of events) {
    if (m.key === 'regressed') gates.push({ station: 'test', ts: m.ts, ok: false, word: 'Red after a retest' });
    // A retest the run recorded at its gate is a fact and closes a return; one a session suggests stays weak, so a
    // session's green never outweighs a failed gate. Retests folded into one milestone count from the last (`ts_end`).
    if (m.key === 'verified') gates.push({ station: 'test', ts: m.ts_end ?? m.ts, ok: true, word: 'Checks green', probable: m.source !== 'recorded', weak: m.source !== 'recorded' });
  }
  for (const b of stage?.backflows?.reasons ?? []) {
    if (b.kind === 'changes_requested') gates.push({ station: 'pr', ts: b.ts, ok: false, word: `Changes requested on #${b.pr}` });
    if (b.kind === 'pr_closed') gates.push({ station: 'pr', ts: b.ts, ok: false, word: `#${b.pr} closed without merge` });
  }
  const pr = stage?.pr;
  if (live(pr) && pr.ci === 'red') gates.push({ station: 'pr', ts: pr.updated ?? pr.created ?? null, ok: false, word: `CI red on #${pr.number}` });
  // A PR open and not failing, or merged, passes the gate: it closes the return of a PR closed before it. Silent: the PR's
  // own events say it.
  if (live(pr) && pr.ci !== 'red' && pr.review !== 'changes_requested') gates.push({ station: 'pr', ts: pr.updated ?? pr.created ?? null, ok: true, silent: true, word: `#${pr.number} open` });
  if (pr?.state === 'merged') gates.push({ station: 'pr', ts: pr.merged ?? pr.updated ?? null, ok: true, silent: true, word: `#${pr.number} merged` });
  return gates.sort(byTs);
}

/** The same event repeated in a row folds into one, with its count and when it last happened. */
function folded(/** @type {any[]} */ events) {
  /** @type {any[]} */
  const out = [];
  for (const e of events) {
    const last = out.at(-1);
    if (last && last.word === e.word && last.kind === e.kind && Boolean(last.probable) === Boolean(e.probable)) out[out.length - 1] = { ...e, count: last.count + 1 };
    else out.push({ ...e, count: 1 });
  }
  return out;
}

/** Each station that sent the work back: { from, to, count, open, why: [{ts, word}] }. A failed gate is a return; a
 *  passed one closes it. A blocked test and a weak signal (a session's retest) open none. */
function returnsOf(/** @type {any[]} */ gates) {
  /** @type {Map<string, any>} */
  const by = new Map();
  for (const g of gates) {
    if (g.blocked || g.weak) continue;
    const r = by.get(g.station) ?? { from: g.station, to: 'build', count: 0, open: false, why: [] };
    if (!g.ok) { r.count++; r.open = true; r.why.push({ ts: g.ts, word: g.word }); by.set(g.station, r); }
    else if (r.count) r.open = false;
  }
  return STATIONS.map((k) => by.get(k)).filter(Boolean);
}

/**
 * The delivery pipeline of one subject.
 * @param {{kind?: string, bug?: boolean, trackerType?: string|null, milestones?: any, runs?: any[], stage?: any, commits?: number}} input
 * @returns {{type: string, stations: any[], at: string, holder: string|null, next: string|null, pr: number|null, since: string|null, returns: any[], returned: number, open: number}}
 */
export function deliveryOf({ kind = 'ticket', bug = false, trackerType = null, milestones = null, runs: given = [], stage = null, commits = 0 } = {}) {
  const runs = Array.isArray(given) ? given.filter(Boolean) : [];
  const type = workType({ kind, bug, trackerType, runs }).key;
  const keys = STATIONS.filter((k) => k !== 'pr' || !NO_PR.has(kind));
  const events = (milestones?.events ?? []).filter((/** @type {any} */ m) => m && Number.isFinite(stamp(m.ts))).sort(byTs);
  const hits = (/** @type {string[]} */ ...names) => events.filter((/** @type {any} */ m) => names.includes(m.key));
  const ordered = [...runs].sort((a, b) => (stamp(a.started) || 0) - (stamp(b.started) || 0));
  const gates = gatesOf({ runs: ordered, events, stage });
  const returns = returnsOf(gates);
  const pr = stage?.pr ?? null;
  const merged = pr?.state === 'merged' || stage?.stage === 'merged';

  /** Each station's facts: passed, failed, probable, signal, when it last passed, its events. */
  /** @type {Record<string, any>} */
  const S = Object.fromEntries(keys.map((k) => [k, { key: k, passed: false, failed: false, probable: false, signal: '', passTs: null, events: [] }]));
  const log = (/** @type {string} */ k, /** @type {any} */ e) => S[k]?.events.push(e);

  // Understand: a bug by its reproduction and cause, a feature by its requirements or criteria, anything else by its start.
  {
    const s = S.understand;
    if (bug || type === 'bug') {
      const rep = hits('reproduced'), dia = hits('diagnosed');
      s.passed = rep.length > 0 && dia.length > 0;
      s.signal = rep.length && dia.length ? 'Reproduced · cause found' : rep.length ? 'Reproduced · no cause yet' : dia.length ? 'Cause found · not reproduced' : 'No reproduction recorded';
      s.probable = inferred([...rep, ...dia]);
      s.passTs = s.passed ? latest([...rep, ...dia]) : null;
      for (const m of [...rep, ...dia]) log('understand', { ts: m.ts, word: m.label ?? m.key, kind: 'pass', probable: m.source !== 'recorded' });
    } else if (type === 'feature') {
      const und = hits('understood');
      // A matrix in a shape this page cannot count still says the requirements were written.
      const run = ordered.find((r) => (Array.isArray(r.criteria) ? r.criteria.length : Boolean(r.criteria)));
      const c = run ? criteria(run.criteria).replace(/^\d+\//, '') : '';
      s.passed = und.length > 0 || Boolean(run);
      s.signal = s.passed ? `Requirements clear${c ? ` · ${c}` : ''}` : 'No requirements recorded';
      s.probable = !run && inferred(und);
      s.passTs = latest(und) ?? run?.started ?? null;
      for (const m of und) log('understand', { ts: m.ts, word: m.label ?? m.key, kind: 'pass', probable: m.source !== 'recorded' });
    } else {
      const start = events[0] ?? null;
      s.passed = Boolean(start || ordered.length);
      s.signal = s.passed ? 'Started' : 'Not started';
      s.passTs = start?.ts ?? ordered[0]?.started ?? null;
      if (start) log('understand', { ts: start.ts, word: 'Started', kind: 'pass', probable: start.source !== 'recorded' });
    }
  }
  // Plan: approved, or only made (probable).
  {
    const s = S.plan, ok = hits('approved'), made = hits('planned');
    s.passed = ok.length > 0 || made.length > 0;
    s.signal = ok.length ? 'Approved' : made.length ? 'Plan made · not approved' : 'No plan';
    s.probable = ok.length ? inferred(ok) : made.length > 0;
    s.passTs = latest(ok.length ? ok : made);
    for (const m of [...made, ...ok]) log('plan', { ts: m.ts, word: m.label ?? m.key, kind: 'pass', probable: m.source !== 'recorded' });
  }
  // Build: implemented, with its commits; a commit is a fact. A PR, a review round or a test verdict means code exists too.
  const built = hits('implemented');
  {
    const s = S.build;
    const later = Boolean(pr) || gates.some((g) => !g.weak);
    s.passed = built.length > 0 || commits > 0 || later;
    s.signal = commits ? plural(commits, 'commit') : s.passed ? 'Implemented' : 'No code yet';
    s.passTs = latest(built);
    for (const m of built) log('build', { ts: m.ts, word: m.label ?? m.key, kind: 'pass' });
  }
  // Review: its rounds, the newest says what is open; without rounds, a review a session suggests.
  {
    const s = S.review, rounds = gates.filter((g) => g.station === 'review');
    const all = ordered.flatMap(roundsOf).sort(byTs);
    if (all.length) {
      const last = all.at(-1);
      s.failed = weight(last) > 0;
      s.passed = !s.failed;
      s.signal = s.failed ? `${plural(weight(last), 'problem')} open · round ${all.length}` : `${plural(all.length, 'round')} · 0 open`;
      s.passTs = s.passed ? latest(rounds.filter((g) => g.ok)) : null;
    } else {
      const rev = hits('reviewed');
      s.passed = rev.length > 0;
      s.signal = s.passed ? 'Reviewed' : 'No review';
      s.probable = inferred(rev);
      s.passTs = latest(rev);
      for (const m of rev) log('review', { ts: m.ts, word: m.label ?? m.key, kind: 'pass', probable: m.source !== 'recorded' });
    }
  }
  // Test: the newest gate speaks; a run's verdict outweighs a session's retest at the same station.
  {
    const s = S.test, tests = gates.filter((g) => g.station === 'test');
    const strong = tests.filter((g) => !g.weak);
    const last = (strong.length ? strong : tests).at(-1);
    if (last) {
      s.passed = last.ok;
      s.failed = !last.ok;
      s.notes = Boolean(last.notes);
      s.signal = last.weak && NO_PR.has(kind) ? 'Checks green' : last.word;
      s.probable = Boolean(last.probable);
      s.passTs = latest(tests.filter((g) => g.ok));
    } else s.signal = NO_PR.has(kind) ? 'No checks recorded' : 'No test';
  }
  // Pull request: the code host's PR, else what a session suggests.
  if (S.pr) {
    const s = S.pr;
    if (pr?.state === 'merged') { s.passed = true; s.signal = `#${pr.number} merged`; s.passTs = pr.merged ?? null; }
    else if (pr?.state === 'closed') { s.failed = true; s.signal = `#${pr.number} closed without merge`; }
    else if (live(pr)) {
      s.failed = pr.ci === 'red' || pr.review === 'changes_requested';
      s.signal = pr.state === 'draft' ? `#${pr.number} · draft` : [`#${pr.number}`, CI[pr.ci], REVIEW[pr.review]].filter(Boolean).join(' · ');
    } else if (stage?.stage === 'pr') { s.probable = true; s.signal = 'PR opened · not synced'; }
    else if (hits('shipped').length) { s.probable = true; s.signal = 'Pushed · no PR synced'; }
    else s.signal = 'No PR';
    if (pr?.created) log('pr', { ts: pr.created, word: `#${pr.number} opened`, kind: 'info' });
    if (pr?.merged) log('pr', { ts: pr.merged, word: `#${pr.number} merged`, kind: 'pass' });
  }
  // Done: merged; work with no PR station, or a ticket that never had a PR, by its close.
  {
    const s = S.done;
    const closed = stage?.stage === 'closed' && !live(pr) && pr?.state !== 'closed';
    if (merged) { s.passed = true; s.signal = 'Merged'; s.passTs = pr?.merged ?? stage?.since ?? null; }
    else if (closed && (NO_PR.has(kind) || !pr)) { s.passed = true; s.signal = 'Closed'; s.passTs = stage?.since ?? null; }
    else s.signal = NO_PR.has(kind) ? 'Not closed' : 'Not merged';
    if (s.passed && s.passTs) log('done', { ts: s.passTs, word: s.signal, kind: 'pass' });
    // A gate that failed after it was done reopens the work (a regression after the merge); else done closes every return.
    const doneTs = stamp(s.passTs);
    if (s.passed && Number.isFinite(doneTs) && gates.some((g) => !g.ok && !g.blocked && !g.weak && stamp(g.ts) > doneTs)) { s.passed = false; s.signal = 'Reopened'; }
    else if (s.passed) for (const x of returns) x.open = false;
  }
  // Gates into their station's events: a failed one is a return to Build.
  for (const g of gates) {
    if (g.silent) continue;
    if (g.weak) { log(g.station, { ts: g.ts, word: g.word, kind: 'pass', probable: g.probable }); continue; }
    log(g.station, { ts: g.ts, word: g.ok ? g.word : g.blocked ? g.word : `${g.word} · back to Build`, kind: g.ok ? 'pass' : g.blocked ? 'fail' : 'return' });
  }

  // Where it is: Done once done; at Build while a return is open; at a station that failed without one (a blocked test);
  // else after the furthest station passed, at least at the pull request once one exists.
  const index = (/** @type {string} */ k) => keys.indexOf(k);
  const open = returns.filter((r) => r.open);
  let where;
  if (S.done.passed) where = 'done';
  else if (open.length) where = 'build';
  else {
    const stuck = keys.find((k) => S[k].failed);
    if (stuck) where = stuck;
    else {
      let far = -1;
      keys.forEach((k, i) => { if (S[k].passed && k !== 'done') far = i; });
      if (S.pr && (live(pr) || S.pr.probable)) far = Math.max(far, index('pr') - 1);
      where = keys[Math.min(far + 1, keys.length - 1)];
    }
  }
  const atIx = index(where);

  // Who holds it: the stage's answer, except that a closing note does not finish a ticket whose PR is still open.
  let holder = stage?.holder ?? null;
  let next = stage?.next ?? null;
  if (S.done.passed) { holder = null; next = null; }
  else if (stage?.stage === 'closed' && live(pr) && !holder) {
    if (pr.state === 'draft') { holder = 'you'; next = 'ready'; }
    else if (pr.review === 'approved' && pr.ci !== 'pending') { holder = 'you'; next = 'merge'; }
    else if (pr.ci === 'pending') { holder = 'others'; next = 'wait_ci'; }
    else { holder = 'others'; next = 'wait_review'; }
  } else if (!holder) { holder = 'nobody'; next = 'pick_up'; }

  // When it reached the station it is at.
  const lastReturn = open.flatMap((r) => r.why).sort(byTs).at(-1)?.ts ?? null;
  const since = where === 'done' ? S.done.passTs
    : where === 'build' && lastReturn ? lastReturn
      : where === 'pr' && pr?.created ? pr.created
        : [...keys.slice(0, atIx)].reverse().map((k) => S[k].passTs).find(Boolean) ?? events[0]?.ts ?? null;

  // A station passed before a return and not passed again since must pass again; Review only once commits came after its
  // last round (a return with no fix yet leaves its round standing).
  const returnsAt = returns.flatMap((r) => r.why.map((w) => stamp(w.ts))).filter(Number.isFinite);
  const builtAfter = (/** @type {number} */ t) => built.some((/** @type {any} */ m) => stamp(m.ts) > t);
  const mustRedo = (/** @type {string} */ k) => {
    const t = stamp(S[k].passTs);
    if (!S[k].passed || !Number.isFinite(t) || !returnsAt.some((r) => r > t)) return false;
    return k === 'review' ? builtAfter(t) : true;
  };

  const AT = { you: 'wait', agent: 'now', others: 'others', nobody: 'idle' };
  const stations = keys.map((k, i) => {
    const s = S[k];
    let state;
    if (k === where && S.done.passed && k === 'done') state = 'passed';
    else if (s.failed) state = 'failed';
    else if (i > atIx && mustRedo(k)) state = 'redo';
    else if (k === where) state = /** @type {any} */ (AT)[holder ?? 'nobody'] ?? 'idle';
    else if (s.passed) state = s.notes ? 'notes' : 'passed';
    else if (i < atIx) state = 'skipped';
    else state = 'todo';
    return { key: k, state, signal: s.signal, probable: s.probable, passedAt: s.passed ? s.passTs : null, events: folded(s.events.sort(byTs)) };
  });

  return {
    type, stations, at: where, holder, next, pr: pr?.number ?? null, since,
    returns, returned: returns.reduce((n, r) => n + r.count, 0), open: open.length,
  };
}
