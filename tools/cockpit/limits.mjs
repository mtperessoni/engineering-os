// @ts-check
// Thresholds of the read model (PRD §7) and the context window per model: changed by an edit here, never by a settings screen.


// Thresholds (PRD §7): changed by an edit here, never by a settings screen.
export const LIMITS = {
  waitMin: 30, // ALR-WAITING: a run or an idle session has waited this long for the owner
  staleMin: 30, // ALR-STALE: an active run with no live session, not updated for this long
  budgetWarn: 0.8, // ALR-BUDGET warning share of stop_at_min
  contextShare: 0.8, // ALR-CONTEXT: peak context over this share of the model's window…
  contextTokens: 200_000, // …or over this many tokens, whichever comes first: every turn re-reads the whole context (R-CTX-01)
  busyQuietMin: 60, // a "busy" registry entry whose transcript has not changed for this long is shown idle
  dormantHours: 12, // an idle session older than this is dormant, not "needs you"
  processWaitMin: 120, // ALR-STUCK: a background job with no notification for this long is a problem, not a wait (plan 029)
  alertLookbackHours: 24, // session alerts (red, agent, friction, no-check, unfiled) only for sessions ended this recently
  liveEveryMs: 5000, // a live transcript is re-digested at most this often
  tokenDays: 14,
  quotaWindowHours: 5, // ALR-QUOTA: the harness's usage limit is a rolling window of this many hours (plan 052)
  quotaWarn: 0.8, // ALR-QUOTA: warn when the window's burn reaches this share of the last window that hit the limit
  // Recent work (owner request, 2026-11-08): the page's "Recent only" filter (shared/topics.mjs).
  recentHours: 24, // "Recent only" keeps open sessions active, and sessions ended, this recently
  noteGraceMin: 15, // a session that stopped this soon after its own note belongs to that note's chapter (plan 030, shared/story.mjs)
};

// Context window per model id; the first match wins. PRD open question 1: a constant until the harness records it.
// The Claude 5 family runs with 1M: the digests of 2026-11-07 hold peaks up to 967k on claude-opus-5-5.
/** The context at which a session should hand off at its next slice end (ALR-CONTEXT, the "Large context" driver). */
export const contextLimit = (window) => Math.min(LIMITS.contextTokens, LIMITS.contextShare * window);

export const CONTEXT_WINDOW = [[/\[1m\]|claude-(?:opus|sonnet|haiku|fable)-5/, 1_000_000], [/.*/, 200_000]];
