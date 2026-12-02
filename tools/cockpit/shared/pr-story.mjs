// @ts-check
// All that happened on one pull request, on one time line: what the code host says (opened, pushes, reviews, comments,
// merged; tools/pr-sync) and what our own records say (commits on its branch, playbook runs, review rounds, notes). Pure;
// times in epoch ms. An entry with no usable time is left out, never drawn at zero.
import { pipelineResult } from './pipeline.mjs';
import { PLAYBOOK, table } from './vocab.mjs';

const stamp = (/** @type {any} */ t) => { const n = Date.parse(t ?? ''); return Number.isFinite(n) ? n : null; };
const HOST = table({ approved: ['Approved', 'ok'], changes_requested: ['Changes requested', 'bad'], comment: ['Comment', ''], commit: ['Commit', ''], push: ['Pushed', ''], reviewed: ['Reviewed', ''] });
const NOTE_TONE = table({ ok: 'ok', partial: 'warn', fail: 'bad', abandoned: '' });
const RUN_TONE = table({ failed: 'bad', partial: 'warn', notes: 'warn', stalled: 'warn', success: 'ok', running: 'busy', waiting: 'wait' });
const LANES = table({ host: 0, code: 1, agents: 2 });
const day = (/** @type {number} */ t) => new Date(t).toISOString().slice(0, 10);

/** Whether a run belongs to this PR: named for it, on its branch, or, when the task has only this PR, any run of the task. */
function ofPr(/** @type {any} */ run, /** @type {any} */ pr, /** @type {boolean} */ sharedRuns) {
  const named = /^pr-.+-(\d+)$/.exec(run.subject ?? '')?.[1];
  if (named) return Number(named) === pr.number;
  if (pr.branch && (run.repos ?? []).some((/** @type {any} */ r) => r.branch === pr.branch)) return true;
  return sharedRuns;
}

function hostEvents(/** @type {any} */ pr) {
  const events = (Array.isArray(pr.events) ? pr.events : []).flatMap((/** @type {any} */ e) => {
    const t = stamp(e?.at);
    const look = HOST[e?.kind];
    if (t === null || !look) return [];
    const commit = e.kind === 'commit';
    return [{ t, lane: commit ? 'code' : 'host', kind: e.kind, tone: look[1], text: commit && e.sha ? `Commit ${String(e.sha).slice(0, 7)}` : look[0], ...(e.by ? { by: e.by } : {}), ...(e.sha ? { sha: e.sha } : {}) }];
  }).sort((/** @type {any} */ a, /** @type {any} */ b) => a.t - b.t);
  /** @type {any[]} */
  const out = [];
  for (const e of events) {
    const last = out.at(-1);
    if (e.kind === 'comment' && last?.kind === 'comment' && last.by === e.by && day(last.t) === day(e.t)) {
      const count = (last.count ?? 1) + 1;
      out[out.length - 1] = { ...last, count, text: `${count} comments` };
    } else out.push(e);
  }
  return out;
}

function commitEvents(/** @type {any} */ pr, /** @type {any[]} */ sessions) {
  const seen = new Set();
  return sessions.flatMap((s) => (s.commits ?? []).flatMap((/** @type {any} */ c) => {
    const t = stamp(c.ts);
    const key = c.sha ? String(c.sha).slice(0, 7) : `${c.ts}|${c.subject ?? ''}`;
    if (t === null || !pr.branch || c.branch !== pr.branch || seen.has(key)) return [];
    seen.add(key);
    return [{ t, lane: 'code', kind: 'commit', tone: '', text: c.subject || (c.sha ? `Commit ${c.sha}` : 'Commit'), ...(c.sha ? { sha: c.sha } : {}), session: s.id }];
  }));
}

/** Whether a note speaks of this PR: while it was open, and with other PRs on the task, only if it names it. */
function noteOfPr(/** @type {any} */ n, /** @type {number} */ t, /** @type {any} */ pr, /** @type {boolean} */ sharedRuns) {
  const opened = stamp(pr.created);
  const ended = stamp(pr.merged) ?? (pr.state === 'closed' ? stamp(pr.closed) : null);
  if (opened === null || t < opened || (ended !== null && t > ended)) return false;
  return sharedRuns || new RegExp(`(?:#|\\bPR )${pr.number}\\b`).test(`${n.title ?? ''} ${n.did ?? ''} ${n.left ?? ''}`);
}

function runEvents(/** @type {any} */ run, /** @type {Set<string>} */ staleRuns) {
  /** @type {any[]} */
  const out = [];
  const from = stamp(run.started);
  if (from !== null) {
    const no = /-(r\d+|\d{8}-[0-9a-f]{4})$/.exec(run.folder ?? '')?.[1] ?? run.run ?? '';
    out.push({ t: from, to: stamp(run.updated) ?? from, lane: 'agents', kind: 'run', tone: RUN_TONE[pipelineResult(run, { stale: staleRuns.has(run.id) })] ?? '', text: `${PLAYBOOK[run.playbook] ?? run.playbook ?? 'Run'} ${no}`.trim(), run: run.id });
  }
  for (const v of run.reviews ?? []) {
    const t = stamp(v.ts);
    if (t === null) continue;
    const bad = (v.critical ?? 0) + (v.high ?? 0) > 0;
    out.push({ t, lane: 'agents', kind: 'review', tone: bad ? 'bad' : 'ok', text: `Review round ${v.round}: ${bad ? `${v.critical ?? 0} critical, ${v.high ?? 0} high` : 'clean'}`, run: run.id });
  }
  // Its commits are in the commits above: only what else it did on the PR.
  for (const a of run.side_effects ?? []) {
    const t = stamp(a.ts);
    if (t === null || /commit/i.test(a.action ?? '')) continue;
    out.push({ t, lane: 'agents', kind: 'action', tone: '', text: `${a.action} ${a.target ?? ''}`.trim(), run: run.id });
  }
  return out;
}

/**
 * @param {{pr: any, runs?: any[], sessions?: any[], notes?: any[], sharedRuns?: boolean, staleRuns?: Set<string>}} input sharedRuns: the task has only this PR
 * @returns {{events: any[], counts: {commits: number, comments: number, reviews: number, runs: number, pushes: number}, hostHistory: boolean, now: {ci: string, review: string}}}
 */
export function prStory({ pr, runs = [], sessions = [], notes = [], sharedRuns = false, staleRuns = new Set() }) {
  const opened = stamp(pr.created);
  const edges = [
    opened === null ? null : { t: opened, lane: 'host', kind: 'opened', tone: 'busy', text: 'Opened' },
    stamp(pr.merged) === null ? null : { t: stamp(pr.merged), lane: 'host', kind: 'merged', tone: 'ok', text: 'Merged' },
    pr.state === 'closed' && stamp(pr.closed) !== null ? { t: stamp(pr.closed), lane: 'host', kind: 'closed', tone: 'warn', text: 'Closed without merge' } : null,
  ].filter(Boolean);
  const mine = runs.filter((r) => ofPr(r, pr, sharedRuns));
  const fromNotes = notes.flatMap((n) => {
    const t = stamp(n?.ts);
    if (t === null || !noteOfPr(n, t, pr, sharedRuns)) return [];
    return [{ t, lane: 'agents', kind: 'note', tone: NOTE_TONE[n.result] ?? '', text: n.title ?? n.result ?? 'Note', ...(n.session ? { session: n.session } : {}) }];
  });
  const ours = commitEvents(pr, sessions);
  // A commit our records hold tells more than the host's line for it: its subject and its session.
  const known = new Set(ours.flatMap((c) => (c.sha ? [String(c.sha).slice(0, 7)] : [])));
  const host = hostEvents(pr).filter((/** @type {any} */ e) => e.kind !== 'commit' || !e.sha || !known.has(String(e.sha).slice(0, 7)));
  const events = [...edges, ...host, ...ours, ...mine.flatMap((r) => runEvents(r, staleRuns)), ...fromNotes]
    .sort((/** @type {any} */ a, /** @type {any} */ b) => a.t - b.t || LANES[a.lane] - LANES[b.lane]);
  const raw = Array.isArray(pr.events) ? pr.events : [];
  return {
    events,
    counts: {
      commits: events.filter((/** @type {any} */ e) => e.kind === 'commit').length,
      comments: raw.filter((/** @type {any} */ e) => e?.kind === 'comment' && stamp(e.at) !== null).length,
      reviews: events.filter((/** @type {any} */ e) => e.kind === 'review').length,
      runs: mine.length,
      pushes: host.filter((/** @type {any} */ e) => e.kind === 'push').length,
    },
    hostHistory: Array.isArray(pr.events),
    now: { ci: pr.ci, review: pr.review },
  };
}
