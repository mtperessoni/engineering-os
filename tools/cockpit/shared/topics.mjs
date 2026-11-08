// @ts-check
// Recent work (owner request, 2026-11-08): the thresholds of "Recent only" and the key of a task's resolve mark. Pure and
// isomorphic, like orchestrate.mjs.
//   topicKeyOfRow  the topic key of a subject row (every ad hoc subject is its project's ad hoc topic)
// The thresholds are the model's LIMITS (limits.mjs); the snapshot's `limits` carries them to the page.

const DEFAULTS = { recentHours: 24 };

/** The thresholds: the caller's, else the snapshot's limits, else the defaults. */
export const limitsOf = (snap, opts = {}) => Object.fromEntries(Object.entries(DEFAULTS)
  .map(([k, d]) => [k, opts[k] ?? snap?.limits?.[k] ?? d]));

/** The topic key of a subject row, as topicOf keys a session: `<project>/adhoc` for ad hoc work. */
export const topicKeyOfRow = (r) => (r?.kind === 'adhoc' || /^adhoc-/.test(r?.subject ?? '') ? `${r?.project}/adhoc` : `${r?.project}/${r?.subject}`);

