// @ts-check
// A playbook run as a pipeline (#/playbook-runs, a PR's story): its result in one word, its phases as nodes. Pure; the words are
// PIPELINE_WORDS in vocab.mjs. `stale` is the ALR-STALE rule's answer, from alerts.mjs: one home for what "nobody works on
// it" means.
import { badVerdict, progressVerdict } from './verdict.mjs';

/** The results, in the order a summary lists them: what wants the owner first. */
export const RESULTS = ['waiting', 'failed', 'stalled', 'running', 'partial', 'notes', 'success', 'abandoned', 'unknown', 'legacy'];

/** @param {any} run @param {{stale?: boolean}} [opts] */
export function pipelineResult(run, { stale = false } = {}) {
  if (run?.legacy) return 'legacy';
  if (run?.status === 'abandoned') return 'abandoned';
  if (run?.status === 'blocked') return 'failed';
  if (run?.waiting || run?.status === 'waiting-human' || run?.status === 'waiting-review') return 'waiting';
  if (run?.status === 'done' || run?.status === 'partial') {
    const v = run.verdict ?? progressVerdict(run.progress);
    if (v && badVerdict(v)) return 'failed';
    if (v === 'PASS WITH NOTES') return 'notes';
    return run.status === 'partial' ? 'partial' : 'success';
  }
  if (run?.status === 'active') return stale ? 'stalled' : 'running';
  return 'unknown';
}

/** A phase whose gate last failed is failed, whatever the state file says; a gate passed again later speaks for it. */
function failedGate(/** @type {any[]} */ gates = []) {
  const last = new Map(gates.map((g) => [g.id, g.result]));
  return [...last.values()].includes('fail');
}

/** One node per phase: { key, title, state: done|current|waiting|failed|blocked|skipped|upcoming, start, end, steps }.
 *  @param {any} run */
export function phaseNodes(run) {
  if (!run || run.legacy) return [];
  const phases = run.timeline?.phases;
  if (phases?.length) return phases.map((/** @type {any} */ p) => ({ key: p.key, title: p.title, state: failedGate(p.gates) ? 'failed' : run.status === 'blocked' && p.status === 'waiting' ? 'blocked' : p.status, start: p.start ?? null, end: p.end ?? null, steps: p.steps ?? 0 }));
  return (run.timeline?.lanes ?? []).map((/** @type {any} */ l) => ({ key: l.key, title: l.title, state: 'upcoming', start: null, end: null, steps: 0 }));
}

/** [result, count] in the order of RESULTS, only those present. @param {string[]} results */
export function pipelineCounts(results) {
  return RESULTS.map((k) => /** @type {[string, number]} */ ([k, results.filter((r) => r === k).length])).filter(([, n]) => n);
}
