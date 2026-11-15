// @ts-check
// Quota (plan 052 slice 6, D6 A): the 5-hour usage limit stops every project's sessions at once, and nothing showed it
// coming. From the session records the cockpit already reads: the rolling token burn of the last 5 hours per project, and
// the burn of the newest window that ended in a quota hit (a digest's `quota_hit`, tools/run-log), as the yardstick for
// ALR-QUOTA (alerts.mjs). Pure.
//
// Approximate, on purpose: a digest holds one token total per session (main + agents), not a time series, so each
// session's whole burn counts at its start; a long session started before the window counts nothing in it, and one
// started inside counts in full. The limit is the account's, not the project's, so the yardstick is the total burn; the
// per-project split only shows who spends it. Evaluation sessions count too: they spend the same quota.
import { LIMITS } from './limits.mjs';
import { ms } from './shared/time.mjs';

const H = 3600000;

/** @param {{project: string, started: string|null, last: string|null, tokens_total: number, quota_hit?: number}[]} sessions
 *  @param {number} now ms */
export function quotaOf(sessions, now) {
  const span = LIMITS.quotaWindowHours * H;
  const startOf = (s) => ms(s.started);
  // The newest quota hit: the session stopped there, so its last activity marks the end of the window it exhausted.
  const hits = sessions.filter((s) => Number(s.quota_hit) > 0 && Number.isFinite(ms(s.last)) && ms(s.last) <= now);
  const hit = hits.length ? Math.max(...hits.map((s) => ms(s.last))) : null;
  let first = null; // the earliest start counted in the current window
  const sum = (from, to, by = null) => {
    let n = 0;
    for (const s of sessions) {
      const t = startOf(s);
      if (!(t > from && t <= to)) continue;
      const v = Number(s.tokens_total) || 0;
      n += v;
      if (by && v) { by[s.project] = (by[s.project] ?? 0) + v; if (first == null || t < first) first = t; }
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
