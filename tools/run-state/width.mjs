#!/usr/bin/env node
// width: how many independent subagents a run dispatches at once (plan 085 D5, working-defaults §3). A project sets its own as
//   overrides:
//     R-AGT-01: { width: 3, reason: "<why this project runs more at once>" }
// else the default, 2, and never more than 3 (the orchestration wave's cap; a larger value is capped with a warning). Work that depends on another agent's result still waits for it. The machine's resource guard is not
// widened by it: heavy test work (a full suite, an e2e run, a local stack or build) runs one at a time on this machine
// (shared/workspace.md §3 item 2), however many agents run.
//   node width.mjs --project <project.yaml>     prints `width: <n> (<source>); heavy: 1`; exit 2 on a usage error
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '../lib/yaml-subset.mjs';

export const DEFAULT_WIDTH = 2;
export const HEAVY_WIDTH = 1;
export const MAX_WIDTH = 3;
const isMap = (v) => v && typeof v === 'object' && !Array.isArray(v);

/** { width, heavy, source } for a parsed project file; a width that is not a whole number of 1 or more is ignored and named. */
export function subagentWidth(project) {
  const o = project?.overrides?.['R-AGT-01'];
  const n = isMap(o) && o.width !== undefined && o.width !== '' ? Number(o.width) : NaN;
  // Capped at MAX_WIDTH, the orchestration wave's cap in working-defaults §3: more is named, never taken.
  if (Number.isInteger(n) && n > MAX_WIDTH) return { width: MAX_WIDTH, heavy: HEAVY_WIDTH, source: `overrides R-AGT-01 width ${n} capped at ${MAX_WIDTH}`, warning: `overrides R-AGT-01 asks for ${n} subagents at once; the cap is ${MAX_WIDTH} (working-defaults §3)` };
  if (Number.isInteger(n) && n >= 1) return { width: n, heavy: HEAVY_WIDTH, source: 'overrides R-AGT-01 width' };
  const bad = isMap(o) && 'width' in o ? `; overrides R-AGT-01 width ${JSON.stringify(o.width)} ignored: not a whole number of 1 or more` : '';
  return { width: DEFAULT_WIDTH, heavy: HEAVY_WIDTH, source: `default${bad}` };
}

/** Which of the `ready` agents start now: up to the width minus those running, and at most one heavy one while none runs.
 *  Each agent is { name, heavy }; `running` lists those still out. Returns the names to dispatch, in the given order. */
export function nextWave(ready, running, { width, heavy = HEAVY_WIDTH }) {
  let free = width - running.length;
  let heavyFree = heavy - running.filter((a) => a.heavy).length;
  const out = [];
  for (const a of ready) {
    if (free <= 0) break;
    if (a.heavy) { if (heavyFree <= 0) continue; heavyFree -= 1; }
    out.push(a.name); free -= 1;
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const i = argv.indexOf('--project');
  const file = i >= 0 ? argv[i + 1] : undefined;
  if (!file || !fs.existsSync(file)) { console.error('usage: width.mjs --project <project.yaml>'); process.exit(2); }
  const w = subagentWidth(parse(fs.readFileSync(file, 'utf8')) ?? {});
  if (w.warning) console.error(`width: warning: ${w.warning}`);
  console.log(`width: ${w.width} (${w.source}); heavy: ${w.heavy}`);
}
