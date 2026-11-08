// @ts-check
// Recent work (owner request, 2026-11-08): the topics of the last days, sorted for operating, and the work board's
// "Recent only" rule. Pure and isomorphic, like orchestrate.mjs, whose topics and lights it reuses.
//   topicsOf       the Topics screen: active now, on standby, resolved by the owner, and how many fell out
//   recentSubject  whether a work-board subject stays under "Recent only"
//   topicKeyOfRow  the topic key of a subject row (every ad hoc subject is its project's ad hoc topic)
// The thresholds are the model's LIMITS (limits.mjs); the snapshot's `limits` carries them to the page.
import { isResolved, orchestrate } from './orchestrate.mjs';
import { ms } from './time.mjs';

const H = 3600000;
const DEFAULTS = { recentHours: 24, activeHours: 2, standbyMinSessions: 3, topicWindowDays: 7 };
/** The lights that keep a topic active however long ago it last moved: at work, or asking the owner something. */
const ACTIVE_LIGHTS = new Set(['busy', 'question', 'decision', 'check']);

/** The thresholds: the caller's, else the snapshot's limits, else the defaults. */
export const limitsOf = (snap, opts = {}) => Object.fromEntries(Object.entries(DEFAULTS)
  .map(([k, d]) => [k, opts[k] ?? snap?.limits?.[k] ?? d]));

/** The topic key of a subject row, as topicOf keys a session: `<project>/adhoc` for ad hoc work. */
export const topicKeyOfRow = (r) => (r?.kind === 'adhoc' || /^adhoc-/.test(r?.subject ?? '') ? `${r?.project}/adhoc` : `${r?.project}/${r?.subject}`);

/** The latest activity of every topic, from its sessions' own times (orchestrate's group `last`): a branch or PR
 *  subject counts for its ticket, an open session by its own last activity. Map topic key -> epoch ms. */
export function topicActivity(snap, { now = Date.now() } = {}) {
  return new Map(orchestrate(snap, { now, since: 0 }).groups.map((g) => [g.key, g.last]));
}

/** Under "Recent only" a subject stays on the work board when its topic moved within `hours` and the owner has not
 *  resolved it since. `activity` (topicActivity) is the truth: the row's own `last` is the snapshot's now while a
 *  session is open on it, and misses the work on its branch; it serves only for a subject no session touched. */
export function recentSubject(r, { now = Date.now(), hours = DEFAULTS.recentHours, resolved = null, activity = null } = {}) {
  const key = topicKeyOfRow(r);
  // With no open session the row's own `last` is a true time (a run that moved counts); an ad hoc row shares its
  // project's ad hoc topic, so a closed one keeps its own time only.
  const own = r?.live ? 0 : ms(r?.last) || 0;
  const adhoc = key.endsWith('/adhoc');
  const last = adhoc && !r?.live ? own : Math.max(activity?.get(key) ?? 0, own) || ms(r?.last);
  if (isResolved(resolved, key, last || 0)) return false;
  return last >= now - hours * H;
}

/**
 * The topics of the last topicWindowDays, one bucket each:
 *  active   a session at work or asking the owner (ACTIVE_LIGHTS), or activity within activeHours; most urgent first
 *  standby  quiet for activeHours or more, and either active within recentHours or with standbyMinSessions sessions
 *           in the window (`many`); latest activity first
 *  resolved the owner marked it after its latest activity (isResolved); latest mark first
 * Every other topic of the window is counted in `older`. A topic: its orchestrate group (key, project, subject, kind,
 * title, stage, light, last) with `sessions` in the window, `open` sessions, `runs` of its subject, `many`, `resolvedAt`.
 */
export function topicsOf(snap, opts = {}) {
  const { now = Date.now(), resolved = null, seen = null } = opts;
  const L = limitsOf(snap, opts);
  const o = orchestrate(snap, { now, seen, since: now - L.topicWindowDays * 24 * H });
  const out = { active: [], standby: [], resolved: [], older: 0 };
  for (const g of o.groups) {
    const all = [...g.rows, ...g.ended];
    const runs = g.subject ? (snap?.runs ?? []).filter((r) => r?.project === g.project && r?.subject === g.subject).length : 0;
    const t = { key: g.key, project: g.project, subject: g.subject, kind: g.kind, title: g.title, stage: g.stage, light: g.light,
      last: g.last, sessions: all.length, open: g.rows.length, runs, many: all.length >= L.standbyMinSessions, resolvedAt: resolved?.get?.(g.key) ?? null };
    if (isResolved(resolved, g.key, g.last)) out.resolved.push(t);
    else if (g.rows.some((r) => ACTIVE_LIGHTS.has(r.light)) || now - g.last < L.activeHours * H) out.active.push(t);
    else if (now - g.last < L.recentHours * H || t.many) out.standby.push(t);
    else out.older += 1;
  }
  out.standby.sort((a, b) => b.last - a.last);
  out.resolved.sort((a, b) => (b.resolvedAt ?? 0) - (a.resolvedAt ?? 0));
  return out;
}
