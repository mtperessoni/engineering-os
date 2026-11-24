#!/usr/bin/env node
// tier-guard: PreToolUse hook for Agent (and its old name Task), plan 065 T1.3. Holds R-AGT-03 at dispatch time:
//   - an eos-* type runs on the tier its agents/eos-*.md sets, so a `model` or `effort` on its dispatch is refused;
//   - a general-purpose fallback that declares `tier: deep|balanced` on a line of its prompt must pass the matching model
//     (deep = opus, balanced = sonnet); one with no tier line is not a playbook dispatch and passes.
// Why: on 2026-11-24, 36 of 36 playbook dispatches passed `model: opus`, so the fix, build and e2e ran on the deep tier.
// Exit 2 with the reason on stderr blocks the call; exit 0 allows it. Fails open on unreadable input. A safety net
// (R-SAFE-01): wired into settings.json only with the owner's yes.
import fs from 'node:fs';
import path from 'node:path';
import { tierOf, promptTier } from '../eval/tiers.mjs';

const ALIAS = { deep: 'opus', balanced: 'sonnet' };
const MSG = {
  eos: (t, what) => `R-AGT-03: ${t} runs on the tier its agent file sets; drop the ${what} parameter. For deep work (diagnosis, map, plan) dispatch eos-investigator; for read-only deep work eos-reviewer; for settled work eos-executor.`,
  gp: (tier, model) => `R-AGT-03: this general-purpose dispatch declares tier: ${tier}, so pass model: ${ALIAS[tier]} (it passed ${model ?? 'none, which inherits the main thread'}).`,
};

export function verdict(input) {
  if (!['Agent', 'Task'].includes(input?.tool_name)) return { block: false };
  const i = input.tool_input ?? {};
  const type = String(i.subagent_type ?? 'general-purpose');
  if (/^eos-/.test(type)) {
    if (i.model) return { block: true, reason: MSG.eos(type, 'model') };
    if (i.effort) return { block: true, reason: MSG.eos(type, 'effort') };
    return { block: false };
  }
  if (type === 'general-purpose') {
    const tier = promptTier(i.prompt);
    if (tier && tierOf(i.model) !== tier) return { block: true, reason: MSG.gp(tier, i.model) };
  }
  return { block: false };
}

function main() {
  let input;
  try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return 0; }
  try {
    const v = verdict(input);
    if (v.block) { process.stderr.write(v.reason + '\n'); return 2; }
  } catch { /* fail open */ }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main();
