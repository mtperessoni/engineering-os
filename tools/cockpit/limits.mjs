// @ts-check
// Thresholds of the read model (PRD §7) and the context window per model: changed by an edit here, never by a settings screen.


// Thresholds (PRD §7): changed by an edit here, never by a settings screen.
export const LIMITS = {
  waitMin: 30, // ALR-WAITING: a run or an idle session has waited this long for the owner
  staleMin: 30, // ALR-STALE: an active run with no live session, not updated for this long
  budgetWarn: 0.8, // ALR-BUDGET warning share of stop_at_min
  contextShare: 0.8, // ALR-CONTEXT: peak context over this share of the model's window
  busyQuietMin: 60, // a "busy" registry entry whose transcript has not changed for this long is shown idle
  dormantHours: 12, // an idle session older than this is dormant, not "needs you"
  alertLookbackHours: 24, // session alerts (red, agent, friction, no-check, unfiled) only for sessions ended this recently
  liveEveryMs: 5000, // a live transcript is re-digested at most this often
  tokenDays: 14,
};

// Context window per model id; the first match wins. PRD open question 1: a constant until the harness records it.
// The Claude 5 family runs with 1M: the digests of 2026-11-07 hold peaks up to 967k on claude-opus-5-5.
export const CONTEXT_WINDOW = [[/\[1m\]|claude-(?:opus|sonnet|haiku|fable)-5/, 1_000_000], [/.*/, 200_000]];
