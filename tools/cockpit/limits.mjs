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
  alertLookbackHours: 24, // session alerts (red, agent, friction, no-check, unfiled) only for sessions ended this recently
  liveEveryMs: 5000, // a live transcript is re-digested at most this often
  tokenDays: 14,
  // Recent work (owner request, 2026-11-08): the page's "Recent only" filter and its Topics screen (shared/topics.mjs).
  recentHours: 24, // "Recent only" keeps open sessions active, and sessions ended, this recently
  activeHours: 2, // a topic with activity this recently, or a session at work or asking, is active now
  standbyMinSessions: 3, // a quiet topic with at least this many sessions in the window is on standby, however old
  topicWindowDays: 7, // the Topics screen looks this far back
};

// Context window per model id; the first match wins. PRD open question 1: a constant until the harness records it.
// The Claude 5 family runs with 1M: the digests of 2026-11-07 hold peaks up to 967k on claude-opus-5-5.
/** The context at which a session should hand off at its next slice end (ALR-CONTEXT, the "Large context" driver). */
export const contextLimit = (window) => Math.min(LIMITS.contextTokens, LIMITS.contextShare * window);

export const CONTEXT_WINDOW = [[/\[1m\]|claude-(?:opus|sonnet|haiku|fable)-5/, 1_000_000], [/.*/, 200_000]];
