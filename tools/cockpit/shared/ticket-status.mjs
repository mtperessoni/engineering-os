// @ts-check
// A ticket's type (the head of its page): bug, feature, the tracker's own word, or not recorded. Pure. Where it stands is its
// delivery pipeline (plan 037, delivery.mjs), which replaced the status tags that lived here.
import { KIND } from './vocab.mjs';

const FEATURE_TYPE = /story|feature|improvement|enhancement|epic/i;

/** Bug or Feature when a run or the tracker says it, the tracker's own word for anything else, else "not recorded". */
export function workType({ kind = 'ticket', bug = false, trackerType = null, runs = [] } = /** @type {any} */ ({})) {
  if (bug) return { key: 'bug', word: 'Bug', from: 'a Bug fix run or the tracker' };
  if (runs.some((/** @type {any} */ r) => r.playbook === 'feature-development')) return { key: 'feature', word: 'Feature', from: 'a Feature run' };
  if (trackerType) return FEATURE_TYPE.test(trackerType) ? { key: 'feature', word: 'Feature', from: `the tracker says ${trackerType}` } : { key: 'other', word: trackerType, from: 'the tracker' };
  if (kind !== 'ticket') return { key: 'other', word: KIND[kind]?.[0] ?? kind, from: 'its kind of work' };
  return { key: 'unknown', word: 'Type not recorded', from: 'no run or tracker says it' };
}
