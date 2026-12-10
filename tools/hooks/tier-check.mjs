#!/usr/bin/env node
// tier-check: the main thread's tier at a playbook's start (plan 075 C1, answered 2026-12-10). A playbook declares its main
// thread's tier (`eos-main-tier` in its SKILL.md, R-AGT-03); the launcher's model wins over the profile's, so a balanced-tier
// playbook ran on the deep tier in 19 of 22 December runs, and a line asking the model to say so was acted on 1 of 33 times.
// This hook makes it a question the owner answers, never a block:
//   SessionStart     prunes records older than a week, and records the session's model when it carries one (`model`;
//                    absent on the probed starts); a resume, clear or compaction on the same model keeps the answer given
//   PostModelSwitch  records the new model (`to_model`, else unknown) after a /model switch; the same model keeps the answer
//   UserPromptSubmit when the prompt types a balanced-tier playbook (`/bug-resolution ...`, `/eos:...`) and the session is on
//                    the deep tier, adds context telling the agent to ask the owner first: switch, a new session, or continue.
//                    When the hook cannot see the model (SessionStart often omits it, and the first prompt has no
//                    transcript yet), the context asks the agent, who reads its model in its system prompt, to ask
//                    only if it runs on the deep tier. Once per session and model; silent for a known balanced or
//                    light model, a deep-tier playbook and any other prompt.
//                    A playbook started from plain words or by the model's Skill call is not seen.
// Fails open: any error, a failed import included, prints nothing and exits 0. Registered per profile by
// tools/hooks/install-hooks.mjs.
//   echo '{"hook_event_name":"UserPromptSubmit","session_id":"s","prompt":"/bug-resolution ABC-1"}' | node tools/hooks/tier-check.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const WEEK = 7 * 24 * 3600 * 1000;

/** The folder of the per-session records (EOS_TIER_DIR for tests, else the OS temp folder). */
export const stateDir = (env = process.env) => env.EOS_TIER_DIR || path.join(os.tmpdir(), 'eos-tier');
const safe = (id) => String(id ?? '').replace(/[^\w.-]/g, '_').slice(0, 120);
const fileOf = (dir, session) => path.join(dir, `${safe(session)}.json`);

export function readState(dir, session) {
  try { return JSON.parse(fs.readFileSync(fileOf(dir, session), 'utf8')); } catch { return null; }
}
function writeState(dir, session, state) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(fileOf(dir, session), JSON.stringify(state));
}
function prune(dir, now) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    try { if (f.endsWith('.json') && now - fs.statSync(p).mtimeMs > WEEK) fs.rmSync(p, { force: true }); } catch { /* another session's file */ }
  }
}

/** The main thread's model of the transcript's last assistant message, when no record exists (a session older than the hook). */
export function transcriptModel(file) {
  let lines;
  try { lines = fs.readFileSync(file, 'utf8').split('\n'); } catch { return null; }
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].startsWith('{')) continue;
    let e;
    try { e = JSON.parse(lines[i]); } catch { continue; } // a line still being written
    if (e.type === 'assistant' && e.isSidechain !== true && e.message?.model && e.message.model !== '<synthetic>') return e.message.model;
  }
  return null;
}

/** The playbook a prompt types at its start (`/name`, or `/eos:name` from Core's plugin), or null; another plugin's is not ours. */
export function invoked(prompt) {
  const m = /^\s*\/(?:([\w-]+):)?([a-z][\w-]*)(?=\s|$)/i.exec(String(prompt ?? ''));
  if (!m || (m[1] && m[1].toLowerCase() !== 'eos')) return null;
  return m[2].toLowerCase();
}

/** The context line the agent gets, in English (R-LANG-01); the agent asks the owner in the owner's language. */
export function question(skill, model) {
  const known = model
    ? `this session runs on ${model}, the deep tier. Before any step of the skill, ask`
    : 'this hook cannot tell the session\'s model. If you run on the deep tier (an Opus, Fable or Mythos model, as your system prompt names it), before any step of the skill ask';
  return `tier-check: /${skill} declares the balanced main tier (eos-main-tier, R-AGT-03) and ${known} `
    + 'the owner one question and wait for the answer, with these options: '
    + '(1) switch now with `/model sonnet` and send the command again (recommended: the main thread is most of a run\'s cost, and the deep work already runs in deep-tier subagents); '
    + '(2) start a new session on the balanced tier (`claude --model sonnet`); '
    + '(3) continue on this model. An answer to continue holds for the rest of this session. '
    + 'When nobody can answer (a scheduled or non-interactive run), continue and name the model once in the hand-back.'
    + (model ? '' : ' On a balanced or light model, ignore this line.');
}

/** The answer already given stays while the model does not change (a resume, clear, compaction or a /model to the same);
 *  a question asked while the model was unknown (null) covers whatever model the session turns out to run on. */
const covers = (state, model) => Boolean(state && Array.isArray(state.asked) && (state.model === model || state.model == null));
const answered = (state, model) => covers(state, model) && state.asked.length > 0;
const record = (model, state, now) => ({ model, asked: covers(state, model) ? state.asked : [], at: now });

/** What the hook does for one input: { write?: state, prune?: true, output?: string }. Pure but for the reads it is given:
 *  `tierOf` is tiers.mjs's, `tiers()` the playbooks' main tiers, read only when the prompt types a playbook. */
export function decide(input, { state = null, tierOf, tiers = () => ({}), fromTranscript = () => null, now = Date.now() } = {}) {
  const event = input?.hook_event_name;
  // SessionStart carries `model` only sometimes (absent on a `claude -p --model` start, probed on 2.1.326): without it the
  // record stays as it is, and the prompt falls back to the transcript, else asks conditionally.
  if (event === 'SessionStart') return input.model ? { write: record(input.model, state, now), prune: true } : { prune: true };
  // A switch whose target is not given leaves the model unknown, never the old record (review round 2).
  if (event === 'PostModelSwitch') return { write: record(input.to_model || null, state, now) };
  if (event !== 'UserPromptSubmit') return {};
  const skill = invoked(input.prompt);
  if (!skill || tiers()[skill] !== 'balanced') return {};
  const model = state?.model ?? fromTranscript(input.transcript_path) ?? null;
  const tier = model ? tierOf(model) : null;
  if (tier === 'balanced' || tier === 'light') return {};
  if (answered(state, model)) {
    // The model a later transcript shows is kept, so the next prompt reads the record instead of the transcript.
    return state.model == null && model ? { write: { ...state, model, at: now } } : {};
  }
  // deep: the question; unknown or unrecognised (`default`, a new name): the conditional question.
  const output = JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: question(skill, tier === 'deep' ? model : null) } });
  return { write: { model, asked: [skill], at: now }, output };
}

async function main() {
  try {
    const input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
    if (!input.session_id) return 0;
    const { tierOf, mainTiers } = await import('../eval/tiers.mjs'); // inside the try: a broken import fails open
    const dir = stateDir();
    const r = decide(input, {
      state: readState(dir, input.session_id),
      tierOf,
      tiers: () => mainTiers(path.join(CORE, 'playbooks')),
      fromTranscript: transcriptModel,
    });
    if (r.write) writeState(dir, input.session_id, r.write);
    if (r.prune) prune(dir, Date.now());
    if (r.output) process.stdout.write(r.output + '\n');
  } catch { /* fail open: a tier question is never worth blocking a prompt */ }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = await main();
