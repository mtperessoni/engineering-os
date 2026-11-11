// Task progress (plan 013): how a task advanced across all its sessions and runs, in plain words.
//
// Pure functions over the snapshot records model.mjs builds (sessions, runs, notes): no files, no network.
//   taskOutcome    what the task ended with, and how sure we are (a run, a note or the tracker confirm; sessions suggest)
//   taskActivity   whether anything is running or waiting for the owner now
//   sessionWaits   whether a live session waits for the owner: it asks, a run of it waits at a gate, or a slice stopped
//   taskState      both, plus the board column (running, waiting, stalled, finished, history)
//   *Milestones    the stages it reached (started, reproduced, approved, implemented, verified, ...), recorded from run
//                  ledgers or inferred from session facts, each with its source
//   sessionStory   one headline and one line per session, from its note, its commits or its milestones
//   alertLifecycle which alerts still need the owner, which are only quality signals, which a later event resolved
// Plan 013 §Design (D1 to D9) is the rationale; this file is the single place these rules live.
import { emptyTab } from './shared/orchestrate.mjs';
import { leftOf } from './shared/vocab.mjs';
import { slug } from '../run-log/log.mjs';
import { BOARD } from './shared/settle.mjs';

export const PROGRESS = {
  horizonDays: BOARD.horizonDays, // a quiet task with no activity for this long is history, whatever its outcome
  noResultHours: 24, // a task whose sessions ended this long ago without a commit or PR has no result
  dormantHours: 12, // a live idle session older than this no longer waits for the owner
  noteSlackMin: 10, // a note written up to this long after a session ended belongs to it
};

/** The stages of any task, in order. `label` names the stage on the stepper; `done` is the verb in a headline. */
export const MILESTONES = [
  { key: 'started', label: 'Started', done: 'started' },
  { key: 'understood', label: 'Requirements clear', done: 'clarified the requirements' },
  { key: 'reproduced', label: 'Reproduced', done: 'reproduced' },
  { key: 'diagnosed', label: 'Cause found', done: 'diagnosed' },
  { key: 'planned', label: 'Plan made', done: 'planned' },
  { key: 'approved', label: 'Plan approved', done: 'got the plan approved' },
  { key: 'implemented', label: 'Implemented', done: 'implemented' },
  { key: 'verified', label: 'Retested', done: 'retested' },
  { key: 'reviewed', label: 'Reviewed', done: 'reviewed' },
  { key: 'shipped', label: 'Shipped', done: 'shipped' },
  { key: 'closed', label: 'Done', done: 'closed' },
  { key: 'regressed', label: 'Regressed', done: 'regressed' },
];
const ORDER = new Map(MILESTONES.map((m, i) => [m.key, i]));
const BY_KEY = new Map(MILESTONES.map((m) => [m.key, m]));

/** What a passed gate means, per playbook (the gates in each playbook's SKILL.md phase headings). A gate that waits on
 *  the go-ahead (it maps to `approved`) means the plan was made. A ledger line's own `milestone` field wins (slice 4). */
export const GATE_MILESTONES = {
  'bug-resolution': { G1: 'reproduced', 'G-REPRO': 'reproduced', G2: 'approved', G4: 'verified', G5: 'shipped' },
  'feature-development': { 'G1.9': 'approved', 'G3.4': 'verified', 'G4.4': 'shipped' },
  'pr-review': { 'G3.1': 'reviewed', 'G4.1': 'shipped' },
  'pr-feedback': { 'G1.1': 'approved', 'G2.1': 'verified', 'G3.1': 'shipped' },
  'doc-audit': { 'G3.1': 'approved', 'G5.1': 'verified' },
  'ticket-tester': { 'G-PLAN': 'planned', 'G-AC': 'verified', 'G-GREEN': 'verified' },
};

/** What a skill that ended well achieved, as a stage and a plain sentence. A skill not listed is no stage, except a
 *  name with "review" in it (sessionMilestones). */
export const SKILL_MILESTONES = {
  'my-grooming': ['understood', 'Acceptance criteria written'],
  'prd-create': ['planned', 'Product requirements written'], 'trd-create': ['planned', 'Technical design written'],
  'review-pr': ['reviewed', 'Pull request reviewed'], 'code-review': ['reviewed', 'Code reviewed'],
  'security-review': ['reviewed', 'Security review done'],
  'acceptance-criteria-verify': ['verified', 'Acceptance criteria checked'], 'create-pr': ['shipped', 'PR opened'],
};

const CLOSED_RUN = new Set(['done', 'partial', 'abandoned']);
const WAITING_RUN = new Set(['waiting-human', 'blocked', 'waiting-review']);
/** A run still in use speaks for the sessions it names (plan 028): not closed, and waiting for the owner or touched within
 *  dormantHours. After a run closes or is left for days, the sessions it names have moved on. */
export const runInUse = (r, now = Date.now()) => !CLOSED_RUN.has(r?.status)
  && (WAITING_RUN.has(r?.status) || Boolean(r?.waiting) || now - ms(r?.updated ?? r?.started) <= PROGRESS.dormantHours * 3600000);
/** The members of a task that say its outcome (plan 028): the row and its branches. A PR joined by a fact is an activity. */
export const decidingMembers = (row, members) => members.filter((m) => m === row || (m.alias_how !== 'host' && m.alias_how !== 'run'));
const NOTE_VALUE = { ok: 'done', partial: 'partial', fail: 'failed', abandoned: 'abandoned' };
const CLOSED = new Set(['done', 'delivered', 'partial', 'failed', 'abandoned']);
const SUCCESS = new Set(['done', 'delivered']);
const RUN_TEXT = { done: 'Run finished', partial: 'Run partly done', abandoned: 'Run abandoned' };
const CLOSED_BY = { run: 'its playbook run', note: 'its closing note', tracker: 'the tracker' };
const OUTCOME_WORD = { done: 'Done', delivered: 'Delivered', partial: 'Partly done', failed: 'Failed', abandoned: 'Abandoned' };

const ms = (t) => (t == null ? NaN : typeof t === 'number' ? t : Date.parse(t));
const fin = (n) => Number.isFinite(n);
const worked = (sessions) => (sessions ?? []).filter((s) => s && s.relation !== 'mentioned');
const notesOf = (notes) => (Array.isArray(notes) ? notes : []).filter((n) => n && typeof n === 'object'); // a `- ~` line is null
/** A live session that is busy, or idle for less than dormantHours: one asleep for days is no activity. */
const awake = (s, now) => Boolean(s.live) && (s.status === 'busy' || !fin(ms(s.status_since)) || now - ms(s.status_since) <= PROGRESS.dormantHours * 3600000);
/** When a session last did something: now while awake; an asleep one when it went idle; an ended one when it ended. */
const lastOf = (s, now) => (awake(s, now) ? now : s.live ? ms(s.status_since ?? s.last ?? s.started) : ms(s.last ?? s.ended ?? s.started));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
/** It asks the owner something: stopped on a prompt in its tab (plan 023), a pending AskUserQuestion, or a question or
 *  decision in its last message. */
const asksOwner = (s) => Boolean(s.on_prompt || s.asking?.length || ['question', 'decision'].includes(s.ask?.kind));
const byTs = (a, b) => (fin(ms(a.ts)) ? ms(a.ts) : Infinity) - (fin(ms(b.ts)) ? ms(b.ts) : Infinity);

export { leftOf };

// --- outcome and activity ---------------------------------------------------------------------------------------------


/** What a note says for a task, or null while it cannot: unrelated sessions share an ad hoc task, so its note speaks only
 *  once every open session has said its own (plan 029). */
export const sharedOutcome = (row, sessions, outcome) => (row.kind === 'adhoc' && sessions.some((s) => s.live && !s.conclusion && !emptyTab(s)) ? null : outcome);

function outcome(value, confidence, from, since, extra = {}) {
  return { value, confidence, from, since: since ?? null, closed: CLOSED.has(value), success: SUCCESS.has(value), ...extra };
}

/** The task's outcome, strongest source first (D2): the latest run, the latest note, the tracker, else its sessions.
 *  A session that worked on the task after a closing outcome reopens it (D3): one started after it, or, after a partly
 *  done outcome (work was left), one that committed more than noteSlackMin after it (plan 017 D1; the slack keeps the
 *  commit that follows its own note). Mentioned-only sessions count for nothing. linked (plan 028): sessions a run in use
 *  names and filed elsewhere can reopen it only by working or asking now; their commits and past are their own task's. */
export function taskOutcome({ runs = [], notes = [], tracker = null, sessions = [], linked = [], now = Date.now() }) {
  const ss = worked(sessions);
  const on = worked(linked);
  const real = runs.filter((r) => r && !r.legacy).sort((a, b) => ms(a.started) - ms(b.started));
  const run = real.at(-1);
  const note = notesOf(notes).filter((n) => NOTE_VALUE[n.result]).sort((a, b) => ms(a.ts) - ms(b.ts)).at(-1);
  let base = null;
  if (run) base = CLOSED_RUN.has(run.status) ? outcome(run.status, 'confirmed', 'run', run.updated) : outcome('open', 'confirmed', 'run', run.updated);
  else if (note) base = outcome(NOTE_VALUE[note.result], 'confirmed', 'note', note.ts, { ...(leftOf(note) ? { left: leftOf(note) } : {}), ...(note.result === 'fail' && note.title ? { title: note.title } : {}) });
  else if (tracker && String(tracker.category ?? '').toLowerCase() === 'done') base = outcome('done', 'confirmed', 'tracker', tracker.ts, { status: tracker.status ?? null });
  if (base) {
    const at = ms(base.since), slack = PROGRESS.noteSlackMin * 60000;
    // Owner, 2026-11-07: done is when the work is finished and nothing is asked of the owner. A live session that,
    // after the closing outcome, ended its turn asking a question or a decision waits for an answer (even asleep).
    const asking = base.closed && fin(at) && [...ss, ...on].find((s) => s.live && s.status !== 'busy' && asksOwner(s) && ms(s.status_since ?? s.last) > at);
    if (asking) return outcome('waiting', 'confirmed', 'sessions', asking.status_since ?? asking.last ?? null, { previous: base, session: asking.id });
    // Work was left: a commit, or a session busy on it, well after the partial outcome means the task goes on.
    // The task goes on: a session back at work after the close (busy since a turn that began after it; owner,
    // 2026-11-07: "in progress", not done), or, when work was left (partial), a commit well after it.
    const back = (s) => s.live && s.status === 'busy' && ms(s.status_since ?? s.last) > at;
    const goesOn = (s) => back(s) || (base.value === 'partial' && (s.commits ?? []).some((c) => ms(c.ts) > at + slack));
    const after = fin(at) && (ss.some((s) => ms(s.started) > at || goesOn(s)) || on.some(back));
    // Reopened: what its sessions did decides again (review 1 #8), the earlier close kept as `previous`.
    return base.closed && after ? { ...bySessions(ss, now), previous: base, reopened: true } : base;
  }
  return bySessions(ss, now);
}

/** A task's outcome from its sessions alone: open while one is awake, delivered with a commit or PR, no result after
 *  noResultHours of quiet, else open. */
function bySessions(ss, now) {
  const lastAt = Math.max(-Infinity, ...ss.map((s) => lastOf(s, now)).filter(fin));
  const since = fin(lastAt) ? new Date(lastAt).toISOString() : null;
  if (ss.some((s) => awake(s, now))) return outcome('open', 'probable', 'sessions', null);
  if (ss.some((s) => (s.commits ?? []).length || s.prs)) return outcome('delivered', 'probable', 'sessions', since);
  if (fin(lastAt) && now - lastAt > PROGRESS.noResultHours * 3600000) return outcome('no_result', 'probable', 'sessions', since);
  return outcome('open', 'probable', 'sessions', null);
}

/** Whether a live session waits for the owner now (owner, 2026-11-07: "if it is defined as done, it is done"): idle,
 *  awake (not asleep past dormantHours), and it asks something or a run it is linked to waits at a gate. A session that
 *  finished its turn with a plain report waits for nothing: its tab is merely still open. A task's partly done outcome
 *  no longer makes every session on it wait (plan 029): each session's own note says, conclusionOf. */
export function sessionWaits(s, { runs = [], now = Date.now() } = {}) {
  if (!s?.live || s.status !== 'idle' || !awake(s, now)) return false;
  if (asksOwner(s)) return true;
  return (s.runs ?? []).some((l) => l?.link === 'confirmed' && runs.some((r) => r && r.id === l.run && (WAITING_RUN.has(r.status) || r.waiting))); // a guessed link lists the gate on its own (plan 026)
}

/** What is happening now: running (a busy session, or an active run with a live session), waiting for the owner (a
 *  waiting run, or a session that waits, sessionWaits), idle (a session finished its turn and asks nothing), else quiet.
 *  outcome: the task's (taskOutcome), so a partly done slice waits. */
export function taskActivity({ sessions = [], runs = [], outcome = null, now = Date.now() }) {
  const ss = worked(sessions);
  const busy = ss.find((s) => s.live && s.status === 'busy');
  if (busy) return { value: 'running', session: busy.id };
  const live = ss.some((s) => s.live);
  const active = runs.find((r) => r && r.status === 'active' && live);
  if (active) return { value: 'running', run: active.id };
  const waitingRun = runs.find((r) => r && (WAITING_RUN.has(r.status) || r.waiting));
  if (waitingRun) return { value: 'waiting', run: waitingRun.id, since: waitingRun.waiting?.since ?? waitingRun.updated ?? null };
  const waits = ss.find((s) => sessionWaits(s, { runs, outcome, now }));
  if (waits) return { value: 'waiting', session: waits.id, since: waits.status_since ?? null };
  const idle = ss.find((s) => s.live && s.status === 'idle' && awake(s, now));
  if (idle) return { value: 'idle', session: idle.id, since: idle.status_since ?? null };
  return { value: 'quiet' };
}

/** Activity, outcome, last activity and the board column (D4). An idle session that asks nothing leaves the column to
 *  the outcome: finished when closed, else stalled. Plan 028: linked, the sessions a run in use names and filed elsewhere,
 *  count for what is happening now, not for the last activity (for the outcome, see taskOutcome); decides, the runs and notes that say the
 *  outcome, leaves out those of a joined PR, an activity on the task and not its result. moved: when something really
 *  happened, where `last` says now while a session is awake. */
export function taskState({ runs = [], notes = [], decides = { runs, notes }, tracker = null, sessions = [], linked = [], now = Date.now() }) {
  const out = taskOutcome({ runs: decides.runs, notes: decides.notes, tracker, sessions, linked, now });
  const activity = taskActivity({ sessions: [...sessions, ...linked], runs, outcome: out, now });
  const others = [
    ...runs.filter(Boolean).map((r) => ms(r.updated ?? r.started)),
    ...notesOf(notes).map((n) => ms(n.ts)),
  ];
  const latest = (times) => { const t = times.filter(fin); return t.length ? Math.max(...t) : NaN; };
  const iso = (t) => (fin(t) ? new Date(t).toISOString() : null);
  const last = latest([...worked(sessions).map((s) => lastOf(s, now)), ...others]);
  const moved = latest([...worked([...sessions, ...linked]).filter((s) => !emptyTab(s)).map((s) => ms(s.last ?? s.status_since ?? s.ended ?? s.started)), ...others]);
  let column;
  if (activity.value === 'running') column = 'running';
  else if (activity.value === 'waiting' || out.value === 'waiting') column = 'waiting';
  else if (!fin(last) || now - last > PROGRESS.horizonDays * 86400000) column = 'history';
  else column = out.closed ? 'finished' : 'stalled';
  return { activity, outcome: out, last: iso(last), moved: iso(moved), column };
}

/** The ticket a branch subject belongs to: a tracker key in its name that is itself a subject (D1). A PR subject never
 *  is one: `pr-<repo>-<n>` can spell a key out of the repository name (`pr-shop-client-42`). */
export function aliasOf(subject, tickets) {
  const s = String(subject ?? '');
  if (!/^WIP-/.test(s)) return null;
  for (const m of s.toUpperCase().matchAll(/[A-Z][A-Z0-9]+-\d+/g)) if (tickets.has(m[0])) return m[0];
  return null;
}

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
/** The ticket a PR names (plan 047 D7): `<prefix>-<n>` in its branch, else its title, by one of its project's tracker
 *  prefixes, upper case; or null. The same match as tools/pr-sync `subjectFor`. */
export function prTicketKey(pr, prefixes = []) {
  for (const text of [pr?.branch, pr?.title]) {
    for (const p of prefixes) {
      const m = new RegExp(`(?:^|[^A-Za-z0-9])(${escRe(String(p))}-\\d+)(?![0-9])`, 'i').exec(String(text ?? ''));
      if (m) return m[1].toUpperCase();
    }
  }
  return null;
}

/** A PR's names as a subject (plan 028): the run log's, by the repository's name, and a playbook's, by its key. */
export function prSubjectNames(pr, repos = []) {
  const name = slug(String(pr?.repo ?? '').split('/').at(-1));
  const keys = repos.filter((r) => slug(r.name) === name).map((r) => slug(r.key));
  return [...new Set([name, ...keys])].map((n) => `pr-${n}-${pr?.number}`);
}

// --- milestones -------------------------------------------------------------------------------------------------------

const milestone = (key, ts, text, src) => ({ key, label: BY_KEY.get(key)?.label ?? key, ts: ts ?? null, text, ...src });

/** Collapse a run of the same stage from the same source into one entry with a count (three commits in a row). */
function collapse(list) {
  const out = [];
  for (const m of list) {
    const prev = out.at(-1);
    if (prev && prev.key === m.key && prev.source === m.source && !m.explicit && !prev.explicit) { prev.count = (prev.count ?? 1) + 1; prev.ts_end = m.ts; continue; }
    out.push({ ...m });
  }
  return out;
}

/** The stages a run recorded (D5): an explicit `milestone` field on any ledger line, else its playbook's gate map, a
 *  confirmed reproduction, commits, pushes and PRs, review rounds; and `closed` when the run is. */
export function runMilestones(run) {
  if (!run || run.legacy) return [];
  const src = { source: 'recorded', run: run.id };
  const gates = GATE_MILESTONES[run.playbook] ?? {};
  const out = [];
  for (const e of [...(run.events ?? [])].sort(byTs)) {
    if (typeof e.milestone === 'string' && ORDER.has(e.milestone)) {
      out.push({ ...milestone(e.milestone, e.ts, e.summary ?? `${e.kind} ${e.id ?? e.step ?? ''}`.trim(), src), explicit: true });
      continue;
    }
    if (e.kind === 'gate') {
      const k = gates[e.id];
      if (k && e.result === 'pass') out.push(milestone(k, e.ts, e.summary ?? `Gate ${e.id} passed`, src));
      else if (k === 'approved' && e.result === 'waiting') out.push(milestone('planned', e.ts, e.summary ?? `Go-ahead sheet shown (gate ${e.id})`, src));
    } else if (e.kind === 'evidence' && e.evidence_kind === 'reproduction' && e.status === 'confirmed') {
      out.push(milestone('reproduced', e.ts, e.claim ?? 'Reproduction confirmed', src));
    } else if (e.kind === 'side_effect') {
      const a = String(e.action ?? '').toLowerCase();
      if (/commit/.test(a)) out.push(milestone('implemented', e.ts, 'Committed', src));
      else if (/push|pull|\bpr\b|pr[-_]/.test(a)) out.push(milestone('shipped', e.ts, /push/.test(a) ? 'Pushed' : 'PR opened', src));
    } else if (e.kind === 'review') {
      out.push(milestone('reviewed', e.ts, `Review round ${e.round}: ${e.critical ?? 0} critical, ${e.high ?? 0} high`, src));
    }
  }
  if (CLOSED_RUN.has(run.status)) out.push(milestone('closed', run.updated, RUN_TEXT[run.status], src));
  return collapse(out);
}

/** The stages a session's facts suggest (D5, inferred): it started (reading the ticket); a check failed before its
 *  first commit (on a bug, a probable reproduction; otherwise only said in the commit line, since a feature's red test
 *  is test-first); it committed; its last check was green after the change, or red (a regression); a review skill
 *  ended well; it pushed or opened a PR. A session that only mentioned the task: none. */
export function sessionMilestones(s, subject, { bug = false } = {}) {
  if (!s || s.relation === 'mentioned') return [];
  const src = { source: 'inferred', session: s.id };
  const out = [];
  const key = String(subject ?? '').toUpperCase();
  const read = Object.keys(s.tracker ?? {}).some((k) => k.toUpperCase() === key);
  out.push(milestone('started', s.started, read ? 'Started; read the ticket from the tracker' : 'Started', src));
  const checks = (s.checks ?? []).filter((c) => typeof c.exit === 'number' && fin(ms(c.ts))).sort(byTs);
  const commits = (s.commits ?? []).filter((c) => fin(ms(c.ts))).sort(byTs);
  const first = commits[0], lastCommit = commits.at(-1);
  if (first) {
    const red = checks.find((c) => c.exit !== 0 && ms(c.ts) < ms(first.ts));
    if (red && bug) out.push(milestone('reproduced', red.ts, 'A check failed before the change (probable reproduction)', src));
    const subj = commits.find((c) => c.subject)?.subject;
    out.push(milestone('implemented', first.ts, `${plural(commits.length, 'commit')}${subj ? `: “${subj}”` : ''}${red && !bug ? ', after a failing check' : ''}`, src));
  }
  const lastCheck = checks.at(-1);
  if (lastCheck && first && ms(lastCheck.ts) > ms(first.ts)) {
    // A regression is a red check after a green retest of the change, with no commit after it (a later commit may be
    // the fix of a test-first red); a red with no green retest before it is only "red at the end", said in the facts.
    const retested = checks.some((c) => c.exit === 0 && ms(c.ts) > ms(first.ts) && ms(c.ts) < ms(lastCheck.ts));
    if (lastCheck.exit === 0 && ms(lastCheck.ts) > ms(lastCommit.ts)) out.push(milestone('verified', lastCheck.ts, 'Checks green after the change', src));
    else if (lastCheck.exit !== 0 && retested && ms(lastCheck.ts) > ms(lastCommit.ts)) out.push(milestone('regressed', lastCheck.ts, 'A check went red again after a green retest', src));
  } else if (lastCheck && !first && lastCheck.exit === 0 && checks.some((c) => c.exit !== 0)) {
    out.push(milestone('verified', lastCheck.ts, 'Checks green again after a failure', src));
  }
  const end = s.live ? null : (s.ended ?? s.last ?? null);
  const seen = new Set(out.map((m) => m.key));
  for (const k of s.skills ?? []) {
    // A project's own review skill (any name with "review") counts as a review; Core names no project's skills.
    const [m, text] = SKILL_MILESTONES[k?.name] ?? (/review/i.test(k?.name ?? '') ? ['reviewed', 'Code reviewed'] : []);
    if (m && k.result === 'ok' && !seen.has(m) && m !== 'shipped') { seen.add(m); out.push({ ...milestone(m, end ?? s.last, text, src), approx: true }); }
  }
  const prSkill = (s.skills ?? []).some((k) => k?.name === 'create-pr' && k.result === 'ok');
  if (s.prs || s.pushes || prSkill) {
    const prs = s.prs || (prSkill ? 1 : 0);
    // Timed by the session's end (no fact says when it pushed): `approx`, so it does not race a run for the current stage.
    out.push({ ...milestone('shipped', end ?? s.last, prs ? `${plural(prs, 'PR')} opened${s.pushes ? ' and pushed' : ''}` : 'Pushed', src), approx: true });
  }
  return out;
}

/** Stages off a task's usual path, shown on its stepper only once reached: a bug is not groomed, other work has
 *  nothing to reproduce or diagnose. */
const OFF_PATH = { bug: new Set(['understood']), other: new Set(['reproduced', 'diagnosed']) };

/** Every stage of a task in time order (runs and the sessions that worked on it; only the first `started`), `closed`
 *  from the outcome when no run closed it, and the stepper: the task's whole path, each stage with its `state`. The
 *  current stage is the one reached last in time, not the furthest: work that went back (a run re-diagnosing what a
 *  session already pushed) stands where it is now. Before it a stage is done, or skipped when never recorded; after it,
 *  todo, or earlier when it was reached before the work went back. `regressed` says the latest test result is red. */
export function taskMilestones({ runs = [], sessions = [], outcome: out = null, subject = null, bug = false }) {
  const fromRuns = runs.flatMap(runMilestones);
  const fromSessions = worked(sessions).flatMap((s) => sessionMilestones(s, subject, { bug }));
  let events = [...fromRuns, ...fromSessions].sort(byTs);
  const firstStart = events.findIndex((m) => m.key === 'started');
  events = events.filter((m, i) => m.key !== 'started' || i === firstStart);
  const word = out?.closed ? OUTCOME_WORD[out.value] ?? out.value : null;
  if (out?.closed && !events.some((m) => m.key === 'closed')) {
    const why = out.confidence === 'confirmed' ? `confirmed by ${CLOSED_BY[out.from] ?? out.from}` : 'probable: commits or a PR, but no closing note or run says it is finished';
    events.push(milestone('closed', out.since, `${word} · ${why}`, { source: out.confidence === 'confirmed' ? 'recorded' : 'inferred' }));
  }
  const reached = new Map();
  for (const m of events) if (!reached.has(m.key)) reached.set(m.key, m.ts);
  const off = OFF_PATH[bug ? 'bug' : 'other'];
  const path = MILESTONES.filter((m) => m.key !== 'regressed' && (reached.has(m.key) || !off.has(m.key)));
  // The current stage: a reached close; else the stage of the latest timed event, where a stage timed only by its
  // session's end (`approx`) does not race an open run; else the furthest reached (review 1 #1, #2).
  // Only the latest run speaks for the task, as in taskOutcome; a close that then waits for an answer still stands
  // (review 2 #1, #2). The current step's time comes from the same timed events (review 2 #3).
  const latestRun = runs.filter((r) => r && !r.legacy).sort((a, b) => ms(a.started) - ms(b.started)).at(-1);
  const openRun = Boolean(latestRun) && !CLOSED_RUN.has(latestRun.status);
  const timed = events.filter((m) => m.key !== 'regressed' && ORDER.has(m.key) && fin(ms(m.ts)) && !(openRun && m.approx));
  const lastAt = new Map(timed.map((m) => [m.key, m.ts]));
  const closedNow = out?.closed || (out?.value === 'waiting' && out.previous?.closed);
  const current = closedNow && reached.has('closed') ? 'closed' : timed.at(-1)?.key ?? path.filter((m) => reached.has(m.key)).at(-1)?.key ?? null;
  const at = path.findIndex((m) => m.key === current);
  const stateOf = (i, hit) => (i === at ? 'current' : i < at ? (hit ? 'done' : 'skipped') : hit ? 'earlier' : 'todo');
  const stepper = path.map((m, i) => ({
    // A reached close is named by its outcome (plan 017 D3); unreached, "Done" is the goal.
    key: m.key, label: m.key === 'closed' && reached.has(m.key) && word ? word : m.label, reached: reached.has(m.key),
    // The current stage shows when it was reached last (reached again after the work went back); the others, first.
    ts: (i === at ? lastAt.get(m.key) : null) ?? reached.get(m.key) ?? null, state: stateOf(i, reached.has(m.key)),
  }));
  const tests = events.filter((m) => m.key === 'verified' || m.key === 'regressed');
  return { events, stepper, current, regressed: tests.at(-1)?.key === 'regressed' };
}

// --- story ------------------------------------------------------------------------------------------------------------

const latest = (xs) => xs.sort((a, b) => ms(a.ts) - ms(b.ts)).at(-1) ?? null;
/** The notes stamped with a session's id (or an 8-character prefix of it). */
function ownNotes(s, notes) {
  const id = String(s?.id ?? '');
  return notesOf(notes).filter((n) => n.session && id && (String(n.session) === id || (String(n.session).length >= 8 && id.startsWith(String(n.session)))));
}

/** A session's run note: the latest that names it (`session`, the run log stamps it), else the latest without a
 *  session written while it ran or up to noteSlackMin after it ended. */
export function noteOf(s, notes) {
  const all = notesOf(notes);
  const mine = ownNotes(s, all);
  if (mine.length) return latest(mine);
  const from = ms(s?.started);
  const to = s?.live ? Infinity : ms(s?.ended ?? s?.last) + PROGRESS.noteSlackMin * 60000;
  if (!fin(from)) return null;
  return latest(all.filter((n) => !n.session && ms(n.ts) >= from && ms(n.ts) <= to));
}

const CLOSING = new Set(['ok', 'fail', 'abandoned']);

/** The note that closed a live session (plan 018 D1): its own latest note (stamped with its id), when it says the work
 *  ended (`ok`, `fail`, `abandoned`; a `partial` slice waits for the owner) and the owner has not written to it since
 *  (`owner_last`, a later message reopens it). Null otherwise, and for an ended session, which is ended, not closed. */
export function closingOf(s, notes) {
  if (!s?.live) return null;
  const n = latest(ownNotes(s, notes));
  if (!n || !CLOSING.has(n.result)) return null;
  if (ms(s.owner_last) > ms(n.ts)) return null;
  return { result: n.result, ts: n.ts, title: n.title ?? null };
}

/** Whether a session finished what it was for (plan 029, owner: only what was declared counts): its own latest note,
 *  unless the owner wrote to it since. done: `ok` with nothing left. pending: `ok` with work left, `partial` or
 *  `abandoned`. failed: `fail`. Null when it never said. */
export function conclusionOf(s, notes) {
  const n = latest(ownNotes(s, notes));
  if (!n || !['ok', 'partial', 'abandoned', 'fail'].includes(n.result) || ms(s?.owner_last) > ms(n.ts)) return null;
  const left = leftOf(n);
  const value = n.result === 'fail' ? 'failed' : n.result === 'ok' && !left ? 'done' : 'pending';
  return { value, result: n.result, left, title: n.title ?? null, ts: n.ts };
}

const capital = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const joinAnd = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/** The facts of a session in one line: commits, checks, PR. */
function factsLine(s) {
  const parts = [];
  const commits = (s.commits ?? []).length;
  if (commits) parts.push(`${plural(commits, 'commit')}${s.pushes ? ' pushed' : ''}`);
  if (s.prs) parts.push(`${plural(s.prs, 'PR')} opened`);
  const checks = (s.checks ?? []).filter((c) => typeof c.exit === 'number');
  if (checks.length) {
    const green = checks.filter((c) => c.exit === 0).length;
    parts.push(`last check ${checks.at(-1).exit === 0 ? 'green' : 'red'}, ${green} of ${checks.length} green overall`);
  }
  return parts.length ? capital(parts.join(' · ')) : null;
}

/** A session's headline and body (D6), with where the headline came from: its note, its first commit's subject, a
 *  phrase of the stages it reached, its title, or none. */
export function sessionStory(s, { note = null, milestones = [] } = {}) {
  const body = note?.did ?? factsLine(s);
  if (note?.title) return { headline: note.title, body: note.did ?? factsLine(s), from: 'note' };
  const subj = [...(s.commits ?? [])].sort(byTs).find((c) => c.subject)?.subject;
  if (subj) return { headline: subj, body, from: 'commit' };
  const keys = [...new Set(milestones.map((m) => m.key))].filter((k) => k !== 'started' && k !== 'closed' && BY_KEY.has(k))
    .sort((a, b) => ORDER.get(a) - ORDER.get(b));
  if (keys.length) return { headline: capital(joinAnd(keys.map((k) => BY_KEY.get(k).done))), body, from: 'milestones' };
  if (s.title) return { headline: s.title, body, from: 'title' };
  const skills = [...new Set((s.skills ?? []).map((k) => k?.name).filter(Boolean))];
  if (skills.length) return { headline: `Ran ${joinAnd(skills.slice(0, 3))}${skills.length > 3 ? ` and ${skills.length - 3} more` : ''}`, body, from: 'facts' };
  if (s.edits) return { headline: `${plural(s.edits, 'edit')}, nothing committed`, body, from: 'facts' };
  return { headline: 'Investigation only (no edits)', body, from: 'facts' };
}

// --- alerts -----------------------------------------------------------------------------------------------------------

const QUALITY = new Set(['ALR-FRICTION', 'ALR-NOCHECK', 'ALR-UNFILED']);
const RESOURCE = new Set(['ALR-PROCESS', 'ALR-WORKTREE']);
const SUPERSEDED_BY_GREEN = new Set(['ALR-RED', 'ALR-AGENT']);

/** Sort alerts by what they still mean (D7): quality signals leave the list; resource alerts stay while the resource
 *  exists (their check is already live); the rest are resolved when a run, a note or the tracker closed the task after
 *  them (a probable outcome's time is only the last activity), or (red check, failed agent) when a later session on the
 *  task ended its checks green. tasks: Map `project/subject` -> {sessions, outcome}. */
export function alertLifecycle(alerts, tasks) {
  const out = { alerts: [], quality: [], resolved: [] };
  for (const a of alerts ?? []) {
    if (QUALITY.has(a.id)) { out.quality.push(a); continue; }
    if (RESOURCE.has(a.id)) { out.alerts.push(a); continue; }
    const t = tasks?.get?.(`${a.project}/${a.subject}`);
    const since = ms(a.since);
    if (t && fin(since)) {
      if (t.outcome?.closed && t.outcome.confidence === 'confirmed' && ms(t.outcome.since) > since) { out.resolved.push({ ...a, resolved_by: 'the task closed' }); continue; }
      if (SUPERSEDED_BY_GREEN.has(a.id)) {
        const green = worked(t.sessions).some((s) => {
          const cs = (s.checks ?? []).filter((c) => typeof c.exit === 'number' && fin(ms(c.ts))).sort(byTs);
          const last = cs.at(-1);
          return last && last.exit === 0 && ms(last.ts) > since;
        });
        if (green) { out.resolved.push({ ...a, resolved_by: 'a later green check' }); continue; }
      }
    }
    out.alerts.push(a);
  }
  return out;
}
