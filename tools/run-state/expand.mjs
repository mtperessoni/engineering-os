// expand: the entries every ledger reader keys on, from one written line (plan 069). A leaf module (no imports), so the
// ledger, the checks, the cockpit and the KPI readers share it without an import cycle.
//   an answer with `items` is one answer per item; a step carrying `evidence` is that evidence entry, then the step.

/** The evidence kinds of run contract §4 (stored as `evidence_kind`). */
export const EVIDENCE_KINDS = ['reproduction', 'check', 'read', 'capture', 'measurement', 'review'];

/** One written ledger line as the entries readers see; any other line is itself. */
export function expandLine(o) {
  if (o?.kind === 'answer' && Array.isArray(o.items)) {
    const { items, ...rest } = o;
    return items.map((item) => ({ ...rest, item }));
  }
  if (o?.kind === 'step' && o.evidence && typeof o.evidence === 'object' && !Array.isArray(o.evidence)) {
    const { kind: given, ...ev } = o.evidence;
    const e = { ...(o.line !== undefined ? { line: o.line } : {}), ts: o.ts, kind: 'evidence', ...ev };
    if (EVIDENCE_KINDS.includes(given)) e.evidence_kind = given;
    if (o.session !== undefined && e.session === undefined) e.session = o.session;
    return [e, o];
  }
  return [o];
}

/** Whether a gate line is a gate snapshot (run contract §6): it waits on a sheet, or shows one (a gate hyper mode passes). */
export const isSnapshotGate = (e) => e?.kind === 'gate' && typeof e.id === 'string' && (e.result === 'waiting' || typeof e.sheet === 'string');
