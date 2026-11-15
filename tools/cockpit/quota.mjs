// @ts-check
// Quota (plan 052 slice 6, D6 A): the 5-hour usage limit stops every project's sessions at once, and nothing showed it
// coming. From the session records the cockpit already reads: the rolling token burn of the last 5 hours per project, and
// the burn of the newest window that ended in a quota hit (a digest's `quota_hit`, tools/run-log), as the yardstick for
// ALR-QUOTA (alerts.mjs). Pure.
//
// Approximate, on purpose: a digest holds one token total per session (main + agents), not a time series, so each
// session's burn is spread evenly over its span (start to last activity) and a window counts the share of the span
// inside it; a session with no span counts in full at its start. Counting a whole session at its start starved the
// yardstick of long sessions and kept the alert up (plan 052 review). The limit is the account's, not the project's, so
// the yardstick is the total burn; the per-project split only shows who spends it. Evaluation sessions count too.
import { LIMITS } from './limits.mjs';
import { ms } from './shared/time.mjs';

const H = 3600000;

/** @param {{project: string, started: string|null, last: string|null, tokens_total: number, quota_hit?: number, quota_hit_at?: string|null}[]} sessions
 *  @param {number} now ms */
export function quotaOf(sessions, now) {
  const span = LIMITS.quotaWindowHours * H;
  // The newest quota hit: the moment of the usage-limit error when the digest has it; else the session's last activity
  // (it stopped there). A session continued after the reset keeps the error's time, not its newest message.
  const hitTime = (s) => (Number.isFinite(ms(s.quota_hit_at)) ? ms(s.quota_hit_at) : ms(s.last));
  const hits = sessions.filter((s) => Number(s.quota_hit) > 0 && Number.isFinite(hitTime(s)) && hitTime(s) <= now);
  const hit = hits.length ? Math.max(...hits.map(hitTime)) : null;
  let first = null; // the earliest moment counted in the current window
  const sum = (from, to, by = null) => {
    let n = 0;
    for (const s of sessions) {
      const a = ms(s.started);
      if (!Number.isFinite(a)) continue;
      const b = Math.max(a, Number.isFinite(ms(s.last)) ? ms(s.last) : a);
      const lo = Math.max(a, from), hi = Math.min(b, to);
      const inside = b === a ? (a > from && a <= to ? 1 : 0) : hi > lo ? (hi - lo) / (b - a) : 0;
      const v = Math.round((Number(s.tokens_total) || 0) * inside);
      if (!v) continue;
      n += v;
      if (by) { by[s.project] = (by[s.project] ?? 0) + v; if (first == null || a < first) first = a; } // a start, so `from` holds across rebuilds
    }
    return n;
  };
  /** @type {Record<string, number>} */
  const byProject = {};
  // Work started before the newest hit belongs to the window that hit; the window after it starts empty.
  const burn = sum(Math.max(now - span, hit ?? -Infinity), now, byProject);
  const hitBurn = hit == null ? null : sum(hit - span, hit);
  return {
    window_h: LIMITS.quotaWindowHours,
    burn,
    from: first == null ? null : new Date(first).toISOString(),
    by_project: byProject,
    hit_at: hit == null ? null : new Date(hit).toISOString(),
    hit_burn: hitBurn,
    share: hitBurn ? Math.round((100 * burn) / hitBurn) / 100 : null,
  };
}
