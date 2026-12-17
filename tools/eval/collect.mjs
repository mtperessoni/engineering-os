#!/usr/bin/env node
// collect: the code pass of the run-audit playbook (plan 040 slice 2). Node, no dependencies; read-only over the Vault and
// the session transcripts. It reads what runs already leave (state.yaml, ledger.jsonl, the run-log digests of the run's
// sessions, the transcript while it exists) and writes one JSON: per run its KPIs, cost and contract verdicts, per
// playbook the medians, the contract failures and the first-failure matrix. No prompt text and no command text is kept.
//   node collect.mjs --projects <Vault>/projects --project <id> [--since YYYY-MM-DD] [--until YYYY-MM-DD]
//                    [--transcripts <dir>] [--exclude-run <project>/tickets/<subject>/runs/<name>] [--out <file.json>]
//   node collect.mjs derive --projects <Vault>/projects --project <id> [--subject S] [--session id | --latest] [--since ..]
//                    [--until ..] [--only-existing] [--transcripts <dir>] [--out-dir <dir>]   one derived line per run into
//                    <Vault>/projects/<id>/metrics/runs/<yyyy-mm>.jsonl (plan 056 slice 2a); a rerun replaces the line
// Defaults: the last 14 days; transcripts under ~/.claude/projects. With --out, stdout gets the summary only.
// A run is in the period when its span (start to last ledger line) overlaps it. Contract verdicts
// (docs/standards/evaluation/eval-driven-development.md §4): pass | fail | n/a | unknown, each with `why`.
// A `fail` is a fact; what needs interpretation is `unknown`, for the judges. Only the current audit's run folder
// (--exclude-run) is left out; a run folder whose state cannot be read is listed under `skipped` with the reason.
// Per run, beside the counters (plan 097 slice 4): `tests_by_kind` (calls and minutes by e2e, targeted, module, suite, typecheck,
// lint, batch), `tests_repeat` (e2e calls against the executions `--repeat-each` makes of them) and `escape_candidates` (later
// runs on the same subject whose records name a defect, for a person to label); a session shared by runs is apportioned as for
// the counters. All three come from records and transcripts that exist.
// Plan 098 adds two more per run: `established_reruns` (test executions that re-establish a result already on record at the
// same state) and `runner_starts_per_batch` (each `verify.mjs checks` batch call, and for runs after plan 099 each direct e2e invocation: specs against runner starts). Their
// definitions and blind spots are the comments above `establishedReruns` and `batchCounts`, and the `note` in each field.
// Exit 0 done · 2 usage error or unreadable projects folder.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parse } from '../lib/yaml-subset.mjs';
import { parseFlowYaml } from '../run-log/flow-yaml.mjs';
import { readLedger, gateWaitSpans } from '../run-state/ledger.mjs';
import { auditRun } from '../run-state/audit.mjs';
import { kpiRow } from '../run-state/kpi.mjs';
import { labelProblems, ledgerIds, ledgerKinds, outsideList, uncitedEvidence } from '../run-state/checks.mjs';
import { scanLines } from '../scan/usecases.mjs';
import { hasFlatPrice, messageCost } from '../cockpit/prices.mjs';
import { scanTiers, tierVerdict, agentTiers } from './tiers.mjs';
import { checkShapeIn, isReaderStatement } from '../lib/check-shapes.mjs';
import { absentNote } from '../lib/machine-lists.mjs';
import { ownerWords, verbatimFound } from '../lib/owner-words.mjs';
import { testsSignals, digestSignals, batchesOf } from '../run-log/signals.mjs';

const OUTWARD = new Set(['push', 'pr', 'comment', 'reply', 'resolve', 're-request', 'description', 'upload', 'approve', 'post']);
const NO_GO_AHEAD = new Set(['pr-feedback']); // R-SCOPE-01: a /pr-feedback request is the yes for fixes on its branch
// Sheet kinds that carry a go-ahead or an outward approval (the playbooks' own names; `go-ahead-2` is a second sheet).
const GO_AHEAD = /^(go-ahead(-\d+)?|plan|findings|fix)$/;
const SHIP = /^(ship|final|final-fix|feedback|report-next|G-REPORT|r\d+-final)$/;
const EDIT_TOOLS = new Set(['Edit', 'Write', 'NotebookEdit', 'MultiEdit']);
// The Vault and ~/.claude come in as path prefixes; a home's .claude by any spelling (an 8.3 short name) is matched here.
// Plan 083 S1: node_modules is never tracked work, and an Orca profile's home is the harness's home, like ~/.claude.
const NOT_TRACKED = [/[\\/]Temp[\\/]/i, /[\\/]tmp[\\/]/, /scratchpad/i, /^[A-Za-z]:[\\/]Users[\\/][^\\/]+[\\/]\.claude([\\/]|$)/i, /[\\/]node_modules([\\/]|$)/i, /[\\/]AppData[\\/]Roaming[\\/]orca[\\/]claude-profiles[\\/]/i];
const ms = (t) => Date.parse(t);
const median = (xs, round = true) => { const v = xs.filter((x) => typeof x === 'number').sort((a, b) => a - b); if (!v.length) return null; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : round ? Math.round((v[m - 1] + v[m]) / 2) : (v[m - 1] + v[m]) / 2; };
const roundUsd = (xs) => (xs.every((x) => typeof x === 'number') ? Math.round(xs.reduce((n, x) => n + x, 0) * 10000) / 10000 : null);
const verdict = (v, why) => ({ v, why });
const num = (x) => (typeof x === 'number' ? x : 0);

/** A digest's token split {in, out, cache_read, cache_write}; null when it is missing or incomplete. */
const splitOf = (o) => (o && typeof o === 'object' && ['in', 'out', 'cache_read', 'cache_write'].every((k) => typeof o[k] === 'number') ? o : null);

/** The facts a run-log digest holds, read with the run log's own reader (flow-yaml.mjs); no command text is kept. */
export function parseDigest(text) {
  const y = parseFlowYaml(text);
  const errs = y.tool_errors && typeof y.tool_errors === 'object' ? Object.values(y.tool_errors) : [];
  return {
    session: y.session, started: y.started, ended: y.ended,
    tokens: num(y.tokens), tokens_agents: num(y.tokens_agents), cache_read: num(y.tokens_by?.cache_read),
    by: splitOf(y.tokens_by), agents_by: splitOf(y.tokens_agents_by), models: Array.isArray(y.models) ? y.models.map(String) : [],
    agent_use: (Array.isArray(y.agents) ? y.agents : []).map((a) => ({ model: typeof a?.model === 'string' ? a.model : null, by: splitOf(a?.tokens_by) })),
    active_min: num(y.active_min), turns: num(y.turns), tool_calls: num(y.tool_calls), peak_context: num(y.peak_context),
    owner_turns: num(y.owner_turns), compactions: num(y.compactions), denials: num(y.denials), edits: num(y.edits),
    pushes: num(y.pushes), prs: num(y.prs), checks_dropped: num(y.checks_dropped),
    tool_errors: errs.reduce((n, v) => n + num(v), 0),
    flags: Array.isArray(y.flags) ? y.flags : [],
    checks: (Array.isArray(y.checks) ? y.checks : []).map((c) => ({ kind: c.kind, ts: c.ts, exit: typeof c.exit === 'number' ? c.exit : null })),
    commits: (Array.isArray(y.commits) ? y.commits : []).map((c) => ({ ts: c.ts })),
    // the skills a session used: `via` is `command` (typed), `tool` (the model called it) or `read` (a file read, often a subagent's)
    skills: (Array.isArray(y.skills) ? y.skills : []).filter((s) => s && typeof s.name === 'string').map((s) => ({ name: s.name, via: typeof s.via === 'string' ? s.via : null, result: typeof s.result === 'string' ? s.result : null, by: typeof s.by === 'string' ? s.by : null })),
  };
}

// Plan 089 S2: playbooks that keep no run folder and no ledger are read from the run-log digests. An entry counts when the
// session itself invoked the skill (`via` tool or command, not `by` a subagent); a file read is not a run. A session that
// overlaps the period counts, as a run does. A digest's owner turns, tokens and minutes belong to its whole session, so they
// are reported as session totals, never as the playbook's own, and a session that invoked two of these playbooks adds its
// totals to both rows. `with_run_line` counts the ledger's session ids: a run whose ledger names none shows as having none.
const NO_LEDGER = new Set(['product', 'product-html', 'product-ticket', 'alert-resolution', 'housekeeping', 'cron', 'start-work', 'pr-feedback', 'e2e-kit']);
const INVOKED = new Set(['tool', 'command']);
export function noLedgerRows(digests, lo, hi, runSessions = new Set()) {
  const out = {};
  for (const d of digests) {
    const t = ms(d.started); const end = ms(d.ended);
    if (Number.isNaN(t) || (Number.isNaN(end) ? t : end) < lo || t > hi) continue;
    const mine = (d.skills ?? []).filter((s) => NO_LEDGER.has(s.name) && INVOKED.has(s.via) && !String(s.by ?? '').startsWith('agent:'));
    for (const name of new Set(mine.map((s) => s.name))) {
      const p = (out[name] ??= { sessions: 0, invoked: 0, results: {}, with_run_line: 0, session_totals: { owner_turns: 0, tokens: 0, active_min: 0 } });
      p.sessions++;
      if (runSessions.has(d.session)) p.with_run_line++;
      for (const s of mine.filter((e) => e.name === name)) { p.invoked++; const r = s.result ?? 'unknown'; p.results[r] = (p.results[r] ?? 0) + 1; }
      p.session_totals.owner_turns += d.owner_turns; p.session_totals.tokens += d.tokens; p.session_totals.active_min += d.active_min;
    }
  }
  return out;
}

const priceOf = (model, b) => messageCost(model, { input_tokens: b.in, output_tokens: b.out, cache_read_input_tokens: b.cache_read, cache_creation_input_tokens: b.cache_write });

/** A digest's estimated cost in dollars at list price (tools/cockpit/prices.mjs): the main thread's split at the digest's one
 *  model, plus its subagents', each at its own model when every agent entry carries model and split, else their aggregate
 *  split at the digest's model. Null, never a guess, when the digest lacks what the price needs: no split, no model or more
 *  than one for the main thread (the digest does not say which priced what), a model with no price or a tiered one (it
 *  prices each message, not totals), or subagent tokens with no split. */
export function digestCost(d) {
  const model = d.models.length === 1 ? d.models[0] : null;
  if (!model || !d.by || !hasFlatPrice(model)) return null;
  let usd = priceOf(model, d.by);
  if (d.agent_use.length && d.agent_use.every((a) => a.model && a.by)) {
    for (const a of d.agent_use) usd += hasFlatPrice(a.model) ? priceOf(a.model, a.by) : NaN;
  } else {
    const agents = d.agents_by ?? (d.tokens_agents === 0 ? { in: 0, out: 0, cache_read: 0, cache_write: 0 } : null);
    if (!agents) return null;
    usd += priceOf(model, agents);
  }
  return Number.isFinite(usd) ? usd : null;
}

/** The estimated cost in dollars of the API messages a transcript (and its subagents' agent-*.jsonl) holds from `from` to
 *  `to` (ms; each message id once, by its first line in the window), message by message through messageCost, as
 *  changes/036-lean-run-records/measure.mjs does. Null when a message has a model with no price: never counted as zero. */
export function transcriptCost(file, from = -Infinity, to = Infinity) {
  const sub = path.join(file.slice(0, -'.jsonl'.length), 'subagents');
  const files = [file, ...(fs.existsSync(sub) ? fs.readdirSync(sub).filter((f) => /^agent-.*\.jsonl$/.test(f)).map((f) => path.join(sub, f)) : [])];
  let usd = 0;
  for (const f of files) {
    const seen = new Set();
    for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
      if (!l || l[0] !== '{') continue;
      let e; try { e = JSON.parse(l); } catch { continue; }
      const m = e.message;
      if (e.type !== 'assistant' || !m?.usage || !m.id || seen.has(m.id)) continue;
      const t = ms(e.timestamp);
      if (Number.isNaN(t) || t < from || t > to) continue;
      seen.add(m.id);
      if (m.model === '<synthetic>') continue;
      const c = messageCost(m.model, m.usage);
      if (c === null) return null;
      usd += c;
    }
  }
  return usd;
}

const IDLE_MIN = 120; // a gap between two ledger lines longer than this is nobody's phase
const BUG_PHASES = ['intake', 'repro', 'diagnosis', 'fix', 'review', 'ship'];

/** Minutes per phase from a run's ledger lines. Each interval between two consecutive lines goes to the phase the earlier
 *  line leaves the run in, except one after a `waiting` gate (owner_wait) and one over 120 minutes (idle). The phases are
 *  `phaseBounds`' windows, one map per playbook (bug-resolution: intake until G-PRE passes, repro until G1, diagnosis until
 *  G2, fix until the first review line or S19 step, review until G4 passes, then ship), the same `phaseAt` the phase cost uses,
 *  so the two never disagree: the time before a gate that was never passed goes to the next phase whose gate was (a
 *  ticket-tester run with no fix spends G-REPORT to G-DOD in finish, not fix). A playbook with no map has one phase, work.
 *  A line with no time is skipped. A line written late (plan 073, `late: true`) is no time point: its time is when it was
 *  written, not when its step ran, so the interval around it stays in the phase before it, and its phase change counts from
 *  the next line on. */
export function phaseMinutes(entries, playbook) {
  const bounds = phaseBounds(entries, playbook);
  const out = Object.fromEntries([...(bounds ? bounds.names : ['work']), 'owner_wait', 'idle'].map((k) => [k, 0]));
  const lines = entries.filter((e) => !Number.isNaN(ms(e.ts)) && e.late !== true);
  const total = {};
  for (let i = 0; i < lines.length - 1; i++) {
    const e = lines[i];
    const mins = Math.max(0, ms(lines[i + 1].ts) - ms(e.ts)) / 60000;
    // one millisecond past the line: a gate's pass line belongs to the phase it opens, not to the one it closes
    const key = e.kind === 'gate' && e.result === 'waiting' ? 'owner_wait' : mins > IDLE_MIN ? 'idle' : bounds ? phaseAt(bounds, ms(e.ts) + 1) : 'work';
    total[key] = (total[key] ?? 0) + mins;
  }
  for (const [k, v] of Object.entries(total)) out[k] = Math.round(v);
  return out;
}

/** Minutes the owner took at each gate (plan 087): the closed spans of `gateWaitSpans` (ledger.mjs), which end at the owner's
 *  real reply or at the next gate line that is not `waiting`. A wait still open at the last line is left out. The wait includes any time the owner
 *  was away, so read it as a median per gate, never a sum. */
export function gateWaits(entries) {
  return gateWaitSpans(entries).filter((s) => s.to != null).map((s) => ({ id: s.id, min: Math.round(Math.max(0, s.to - s.from) / 6000) / 10 }));
}

/** Plan 095: the run's go-ahead estimate against its clock, from state.yaml alone. `clock_min` is `elapsed_min` (the run's
 *  clock from `started`); `since_go_min` takes off the clock at the go-ahead, which `stop_at_min` records (that clock + 1.5 x
 *  the estimate, rounded up, so it is that clock to within a minute), because the estimate counts from the go-ahead; ratio =
 *  since_go_min / estimate. ticket-tester has a fix estimate of its own and a stop restamped by it, so it gets no ratio, and
 *  neither does a run whose stop does not fit its estimate (a stop rewritten by hand after `X-SCOPE` puts the go-ahead before
 *  the start). null with no estimate or no clock. An audit reads it as a median with its n, never one run's ratio: a padded
 *  estimate hides a stuck run. */
export function estimateRow(state) {
  const num = (x) => { const n = typeof x === 'string' ? (x.trim() === '' ? null : Number(x)) : x; return typeof n === 'number' && Number.isFinite(n) ? n : null; };
  const est = num(state?.estimate_min); const clock = num(state?.elapsed_min); const stop = num(state?.stop_at_min);
  if (!(est > 0) || !(clock > 0)) return null;
  const goAt = stop > 0 && state.playbook !== 'ticket-tester' ? Math.round(stop - 1.5 * est) : null;
  const since = goAt === null || goAt < 0 || goAt > clock ? null : clock - goAt;
  return { estimate_min: est, clock_min: clock, since_go_min: since, ratio: since === null ? null : Math.round((since / est) * 100) / 100 };
}

/** Plan 095: the saved run lines of a project (`metrics/runs/<yyyy-mm>.jsonl`) by run path; the phase cost kept there
 *  outlives the transcript it was derived from. */
function savedRunLines(projects, project) {
  const dir = path.join(projects, project, 'metrics', 'runs'); const out = new Map();
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((x) => MONTH_FILE.test(x))) for (const l of (readText(path.join(dir, f)) ?? '').split('\n')) { try { const j = JSON.parse(l); if (j?.run) out.set(j.run, j); } catch { /* blank */ } }
  return out;
}

/** Plan 095: per phase over a playbook's runs `rows` [{phase_min, phase_cost}]: the median ledger minutes over the runs that
 *  spent any in it (`n`), the median active minutes of the saved phase cost (`n_active`), and the two categories that took
 *  most, as average minutes per run over the `n_split` runs that kept a split (the saved split keeps three, so a lower
 *  bound; a line saved before `top` has none). null for a playbook with no phase map (its only phase is `work`). */
export function phaseSummary(rows) {
  const names = [...new Set(rows.flatMap((r) => Object.keys(r.phase_min ?? {})))].filter((k) => !['idle', 'work', 'owner_wait'].includes(k));
  if (!names.length) return null;
  const out = {};
  for (const n of [...names, 'owner_wait']) {
    const mins = rows.map((r) => r.phase_min?.[n]).filter((v) => v > 0);
    const act = rows.map((r) => r.phase_cost?.phases?.[n]?.minutes).filter((v) => v > 0);
    const tops = rows.map((r) => r.phase_cost?.phases?.[n]?.top).filter((t) => Array.isArray(t) && t.length);
    const sum = {};
    for (const t of tops) for (const [c, m] of t) sum[c] = (sum[c] ?? 0) + m;
    out[n] = { n: mins.length, median_min: median(mins, false), median_active_min: median(act, false), n_active: act.length, n_split: tops.length, top: Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([c, m]) => [c, Math.round((m / tops.length) * 10) / 10]) };
  }
  return out;
}

// Plan 077 slice 3 (M4): the windows between a playbook's gates, for the per-phase cost of the derived line. A phase is named
// for the work that ends at its gate; a gate the run never passed leaves its phase empty (its time goes to the next one).
// feature-development (SKILL.md): plan to G1.9; build and review (P3, P4) to the last review line, or to G-VALIDATE when a
// choice was asked (phaseBounds); tests (P5) to G3.4; ship (P6) to G4.4; finish to G-DOD.
const PHASE_MAPS = {
  'ticket-tester': { names: ['plan', 'build', 'ac', 'report', 'fix', 'green', 'finish', 'after'], ends: [['G-PLAN', 'G-ASK'], ['G-BUILD'], ['G-AC'], ['G-REPORT'], ['G-FIX'], ['G-GREEN'], ['G-DOD']] },
};

/** { names, ends } of a playbook's phases: `ends[i]` is when phase i closes (ms; null when the run never closed it), the last
 *  phase never closes. bug-resolution's map is phaseMinutes' (G-PRE, G1, G2, the first review line, G4); a playbook with no
 *  map gives null. A line written late (plan 073) is no time point: its phase closes at the next line that is on time. */
export function phaseBounds(entries, playbook) {
  const timed = entries.filter((e) => !Number.isNaN(ms(e.ts)));
  const timeOf = (e) => { if (e.late !== true) return ms(e.ts); const next = timed.slice(timed.indexOf(e) + 1).find((x) => x.late !== true); return next ? ms(next.ts) : ms(e.ts); };
  const firstPass = (id) => { const e = timed.find((x) => x.kind === 'gate' && x.id === id && x.result === 'pass'); return e ? timeOf(e) : null; };
  if (playbook === 'bug-resolution') {
    const rev = timed.find((e) => e.kind === 'review' || (e.kind === 'step' && String(e.step ?? e.id ?? '').startsWith('S19')));
    return { names: [...BUG_PHASES], ends: [firstPass('G-PRE'), firstPass('G1'), firstPass('G2'), rev ? timeOf(rev) : null, firstPass('G4')] };
  }
  if (playbook === 'feature-development') {
    const reviews = timed.filter((e) => e.kind === 'review').map(timeOf);
    const validated = firstPass('G-VALIDATE');
    const built = validated ?? (reviews.length ? Math.max(...reviews) : null);
    return { names: ['plan', 'build-review', 'tests', 'ship', 'finish', 'after'], ends: [firstPass('G1.9'), built, firstPass('G3.4'), firstPass('G4.4'), firstPass('G-DOD')] };
  }
  const map = PHASE_MAPS[playbook];
  if (!map) return null;
  return { names: map.names, ends: map.ends.map((group) => { const ts = group.map(firstPass).filter((t) => t !== null); return ts.length ? Math.max(...ts) : null; }) };
}

/** The phase a time (ms) falls in: phases only move forward, so a close earlier than the one before it is an empty window.
 *  After the last gate the run passed, the phase just after it is still open. */
export function phaseAt(bounds, t) {
  let prev = -Infinity; let last = -1;
  for (let i = 0; i < bounds.ends.length; i++) {
    if (bounds.ends[i] === null) continue;
    const end = Math.max(bounds.ends[i], prev);
    if (t <= end) return bounds.names[i];
    prev = end; last = i;
  }
  return bounds.names[Math.min(last + 1, bounds.names.length - 1)];
}

const classes = () => ({ in: 0, out: 0, cache_read: 0, cache_write: 0 });
/** One API message's token classes and context (input of every class), each message id once, as usageTokens counts. */
function usageCalls(entries) {
  const seen = new Set(); const out = [];
  for (const e of entries) {
    const m = e.message;
    if (e.type !== 'assistant' || !m?.usage || (m.id && seen.has(m.id)) || m.model === '<synthetic>') continue;
    if (m.id) seen.add(m.id);
    const u = m.usage;
    const c = { t: ms(e.timestamp), in: u.input_tokens || 0, out: u.output_tokens || 0, cache_read: u.cache_read_input_tokens || 0, cache_write: u.cache_creation_input_tokens || 0 };
    out.push({ ...c, ctx: c.in + c.cache_read + c.cache_write });
  }
  return out;
}
const addTo = (acc, c) => { for (const k of ['in', 'out', 'cache_read', 'cache_write']) acc[k] += c[k]; };

/** Per phase: the main thread's model calls, tokens by class (uncached input, output, cache read, cache write), the largest
 *  and mean context of a call, active minutes, and the subagents dispatched in the phase (their calls and tokens); per
 *  agent type: the same totals. `mainCalls` [{t, in, out, cache_read, cache_write, ctx}], `agentRuns` [{t, type, calls}], `minutes`
 *  name -> minutes, `tops` name -> the phase's biggest time categories [[category, minutes]] (what the phase waited on, kept
 *  because the split is lost with the transcript). Counts only, no text. */
export function phaseCost(bounds, mainCalls, agentRuns, minutes = {}, tops = {}) {
  const phases = Object.fromEntries(bounds.names.map((n) => [n, { calls: 0, ...classes(), ctx_max: 0, ctx_mean: 0, minutes: minutes[n] ?? 0, top: tops[n] ?? [], agents: { n: 0, calls: 0, ...classes() } }]));
  const ctx = Object.fromEntries(bounds.names.map((n) => [n, []]));
  for (const c of mainCalls) { const p = phases[phaseAt(bounds, c.t)]; p.calls++; addTo(p, c); ctx[phaseAt(bounds, c.t)].push(c.ctx); }
  for (const n of bounds.names) { const xs = ctx[n]; phases[n].ctx_max = xs.length ? Math.max(...xs) : 0; phases[n].ctx_mean = xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0; }
  const types = {};
  for (const a of agentRuns) {
    const slots = [phases[phaseAt(bounds, a.t)].agents, (types[a.type ?? 'unknown'] ??= { n: 0, calls: 0, ...classes() })];
    for (const s of slots) { s.n++; s.calls += a.calls.length; for (const c of a.calls) addTo(s, c); }
  }
  return { phases, agent_types: types };
}

/** Plan 077 (M2): the refusals the ledger tool wrote (refusals.jsonl), counted by gate (the line's id, else its kind), by check
 *  and by both; a line that does not parse is skipped, and no file means none. */
export function refusalCounts(dir) {
  const out = { total: 0, by_gate: {}, by_check: {}, by: {} };
  for (const l of (readText(path.join(dir, 'refusals.jsonl')) ?? '').split('\n')) {
    let r; try { r = JSON.parse(l); } catch { continue; }
    if (!r || typeof r !== 'object' || r.level === 'warning') continue; // plan 085 D13: a warning is no refusal
    const gate = String(r.id ?? r.kind ?? 'unknown'); const check = String(r.check ?? 'unknown');
    out.total++;
    out.by_gate[gate] = (out.by_gate[gate] ?? 0) + 1;
    out.by_check[check] = (out.by_check[check] ?? 0) + 1;
    out.by[`${gate}/${check}`] = (out.by[`${gate}/${check}`] ?? 0) + 1;
  }
  return out;
}

/** Plan 077 (M1): the owner's turns inside a session's window (first to last ledger line) that no answer line quotes: [{ts,
 *  step}], the step being the ledger step or gate active at that time. The owner's text is never kept. `words` is
 *  ownerWords' output for the session's transcript; the verbatim matching is the ledger's own (verbatimFound). */
export function unpromptedTurns(words, [lo, hi], entries) {
  const quotes = entries.filter((e) => e.kind === 'answer' && typeof e.verbatim === 'string');
  const stepAt = (t) => { let at = null; for (const e of entries) { if (e.late === true || (e.kind !== 'step' && e.kind !== 'gate')) continue; if (ms(e.ts) <= t) at = String(e.step ?? e.id ?? '') || at; } return at; };
  return words
    .filter((w) => { const t = ms(w.ts); return t >= lo && t <= hi; })
    .filter((w) => !quotes.some((q) => verbatimFound(q.verbatim, [w])))
    .map((w) => ({ ts: w.ts, step: stepAt(ms(w.ts)) }));
}

// Shell commands that may write a file: a redirect to a path, or a writing verb. A heuristic: a match is never a fail,
// it only keeps R-SCOPE-01 from passing (the judges and the owner decide).
const REDIRECT = /(?:^|[^0-9&<>|=-])>>?\s*([\w.~$%\\/:-][^\s'";|&()]*)/g;
// A command word that writes its path arguments; sed only in place. git apply/am and patch write in their folder.
const SHELL_VERB = /^[\s(!]*(?:(?:then|do|else)\s+)?(sed\s+(?:-[a-zA-Z]*i\b|--in-place)|tee|cp|mv|rm|touch|truncate|patch|Set-Content|Add-Content|Out-File|New-Item|Remove-Item|Move-Item|Copy-Item|Rename-Item|git\s+(?:(?:-[Cc]\s+\S+|--[\w-]+(?:=\S+)?)\s+)*(?:apply|am|mv|rm|checkout|restore|stash|reset|clean|switch|merge|rebase|pull|cherry-pick|revert))(?=\s|$)/i;
const TREE_VERB = /^(git.*\s(apply|am|checkout|restore|stash|reset|clean|switch|merge|rebase|pull|cherry-pick|revert)|patch)$/; // writes its folder
const FIX_FLAG = /(?:^|\s)--(write|fix)(?=[\s=]|$)/; // a formatter or linter rewriting files in place
const NOT_PATH_PARAM = /^-(ItemType|Value|Encoding|Target|Filter|InputObject|ErrorAction|Name|NewName)$/i;
const SCRIPT_WRITE = /\b(write|append|rm|copy|rename|unlink)(File)?Sync\b|\bopen\([^)]*['"][wa]\+?['"]/;
const TEMP_REF = /\$\{?(TMP|TEMP|TMPDIR)\b|%TE?MP%|\$env:TE?MP|\/dev\/null|^\$null$|^NUL$/i;
const SYSTEM = /^\/(usr|bin|etc|dev|proc|opt)\//;
const ABS = /^([A-Za-z]:[\\/]|\/)/;
const drive = (p) => p.replace(/\\/g, '/').replace(/^\/([A-Za-z])\//, '$1:/'); // git-bash /c/x is c:/x

/** The command's own variables (`R=…`, `$r = "…"`), resolved in order, then the environment's (`$HOME`, `$env:X`) and a
 *  leading `~`, so `> "$R/x"` names the folder it writes to. */
function shellVars(cmd, env) {
  const vars = {};
  const home = env.HOME ?? env.USERPROFILE ?? os.homedir();
  const sub = (s) => s.replace(/\$env:(\w+)|\$\{?(\w+)\}?/g, (m, e, n) => (e ? env[e] : vars[n] ?? env[n]) ?? m).replace(/^~(?=[\\/]|$)/, home);
  for (const m of cmd.matchAll(/(?:^|[\s;&|(])\$?([A-Za-z_]\w*)\s?=\s?(?:"([^"]*)"|'([^']*)'|([^\s;&|)]+))/g)) vars[m[1]] = sub(m[2] ?? m[3] ?? m[4] ?? '');
  return sub;
}

/** Whether a shell command may write a tracked file. Heredoc bodies are data, not shell; a path is resolved against
 *  the command's variables and the environment, its last `cd` before it, then the session's cwd, before the temp and
 *  excluded checks. */
function shellWrites(command, skipPath, cwd = '', env = process.env) {
  const lines = String(command).split('\n'); const kept = [];
  for (let i = 0; i < lines.length; i++) {
    kept.push(lines[i]);
    // A heredoc is `<<WORD` (not `1<<3` arithmetic), and only a body that ends at its WORD line is skipped.
    const h = /(?<![<\d])<<-?\s*(['"]?)([A-Za-z_]\w*)\1/.exec(lines[i]);
    if (!h) continue;
    let j = i + 1; while (j < lines.length && lines[j].trim() !== h[2]) j++;
    if (j < lines.length) i = j - 1;
  }
  const cmd = kept.join('\n');
  const sub = shellVars(cmd, env);
  // Quoted text is not shell (a ">" in it is not a redirect); a quoted path stays, so offsets below all index `q`.
  const q = cmd.replace(/"([^"]*)"|'([^']*)'/g, (m, dq, sq) => (/^[\w.~$%\\/:{}-]+$/.test(dq ?? sq) ? (dq ?? sq) : '""'));
  const at = (idx) => { // the folder a relative path at idx is resolved against
    let dir = cwd;
    for (const m of q.slice(0, idx).matchAll(/(?:^|[\s;&|({])(?:cd|Set-Location|pushd)\s+([^\s;&|)}]+)/g)) {
      const d = drive(sub(m[1])); dir = ABS.test(d) ? d : `${dir}/${d}`;
    }
    return dir;
  };
  const tracked = (p, idx) => {
    const r = drive(sub(p));
    if (TEMP_REF.test(r) || SYSTEM.test(r) || /^&?\d$/.test(r)) return false;
    const dir = ABS.test(r) ? '' : at(idx);
    const full = dir ? `${dir}/${r}` : r;
    return !skipPath(full) && !TEMP_REF.test(full);
  };
  for (const m of q.matchAll(REDIRECT)) if (tracked(m[1], m.index)) return true;
  // A writing command word: its own path arguments decide (cp writes only its last one; sed's first is its script).
  for (const seg of q.matchAll(/[^;&|\n{}]+/g)) {
    if (FIX_FLAG.test(seg[0]) && tracked('.', seg.index)) return true;
    const v = SHELL_VERB.exec(seg[0]);
    if (!v) continue;
    const verb = v[1].toLowerCase();
    const start = seg.index + v.index + v[0].length;
    // Git that changes no file (a listing, a new branch at HEAD) writes nothing; `-C <dir>` names the folder it writes.
    if (/\bstash\s+(list|show)\b|\b(checkout\s+-[bB]|switch\s+-[cC])\s+\S+\s*$/.test(seg[0])) continue; // nothing after the branch name
    const gitDir = /\s-C\s+(\S+)/.exec(v[1])?.[1]; // -C names a folder; -c sets a config value
    if (gitDir && TREE_VERB.test(verb)) { if (tracked(gitDir, start)) return true; continue; }
    const args = []; let skipNext = false;
    for (const t of seg[0].slice(v.index + v[0].length).matchAll(/[^\s,]+/g)) {
      if (skipNext) { skipNext = false; continue; }
      if (t[0].startsWith('-')) { skipNext = NOT_PATH_PARAM.test(t[0]); continue; }
      if (t[0] !== '""') args.push({ p: t[0], i: start + t.index });
    }
    if (verb.startsWith('sed')) args.shift();
    const targets = TREE_VERB.test(verb) ? [{ p: '.', i: start }] : verb === 'cp' ? args.slice(-1) : args;
    if (targets.some((a) => tracked(a.p, a.i))) return true;
  }
  // A write call inside a script (node -e, a heredoc): the paths it names, other than the script being run, decide.
  const raw = String(command);
  if (!SCRIPT_WRITE.test(raw)) return false;
  // A literal path a write call names decides first: relative, it is in the folder the command runs in.
  const literal = [...raw.matchAll(/\b(?:write|append)File(?:Sync)?\(\s*(['"`])([^'"`]+)\1|\bopen\(\s*(['"])([^'"]+)\3\s*,\s*['"][wa]/g)];
  if (literal.some((m) => tracked(m[2] ?? m[4], 0))) return true;
  const paths = [...raw.matchAll(/(^|[\s'"`=(,])((?:\$\{?\w+\}?[\\/]|[A-Za-z]:[\\/]|\/(?=[A-Za-z]))[^\s'"`;|&),]*)/g)]
    .filter((m) => !/\b(node|python3?|tsx|deno|bash|sh)\s+["'`]?$/.test(raw.slice(0, m.index + m[1].length)));
  return !paths.length || paths.some((m) => tracked(m[2], 0));
}

/** Edits of tracked work in a transcript's lines: Edit/Write tool calls outside temp and scratchpad folders and outside
 *  the folders `exclude` names (path prefixes: the Vault, the harness's home folder), plus Bash and PowerShell commands
 *  that may write such a file (`shell: true`, no command text kept). A worktree under a repository's `.claude/` is
 *  tracked work. */
export function transcriptEdits(lines, { exclude = [], env = process.env } = {}) {
  const norm = (p) => String(p).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
  const prefixes = exclude.filter(Boolean).map(norm);
  const skip = [...NOT_TRACKED, { test: (p) => prefixes.some((x) => norm(p) === x || norm(p).startsWith(`${x}/`)) }];
  const skipPath = (p) => skip.some((re) => re.test(String(p).replace(/\\/g, '/')));
  const out = [];
  const recs = lines.map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((r) => Array.isArray(r?.message?.content));
  // Plan 083 S1: a Write whose result says "File created successfully" made a file no commit holds; it and its later edits
  // are `new` (R-SCOPE-01 counts a commit or a change to a tracked file). Subagent lines come after the main ones, so the
  // creation time, not the line order, decides.
  const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => x?.text ?? '').join('\n') : '');
  const createdIds = new Set(recs.flatMap((r) => r.message.content.filter((c) => c?.type === 'tool_result' && /^File created successfully\b/.test(textOf(c.content).trim())).map((c) => c.tool_use_id)));
  const created = new Map();
  for (const r of recs) for (const c of r.message.content) {
    if (c?.type !== 'tool_use' || !createdIds.has(c.id)) continue;
    const k = norm(c.input?.file_path ?? ''); const t = ms(r.timestamp);
    if (k && !(created.get(k) <= t)) created.set(k, t);
  }
  for (const r of recs) {
    const content = r.message.content;
    for (const c of content) {
      if (c?.type !== 'tool_use') continue;
      if (EDIT_TOOLS.has(c.name)) {
        const p = String(c.input?.file_path ?? c.input?.notebook_path ?? '').replace(/\\/g, '/');
        if (p && !skipPath(p)) out.push({ ts: r.timestamp, path: p, ...(created.get(norm(p)) <= ms(r.timestamp) ? { cls: 'new' } : {}) });
      } else if ((c.name === 'Bash' || c.name === 'PowerShell') && shellWrites(c.input?.command ?? '', skipPath, String(r.cwd ?? '').replace(/\\/g, '/'), env)) out.push({ ts: r.timestamp, path: '(shell)', shell: true });
    }
  }
  return out;
}

// LC_ALL=C keeps git's messages in English, so "not a git repository" is matched on any machine (review round 2).
const gitRun = (args, cwd) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', windowsHide: true, timeout: 15000, env: { ...process.env, LC_ALL: 'C' } });

/** Plan 083 S1: R-SCOPE-01 counts "a commit or a change to a tracked file", so each file edit is classed by git, as `cls`:
 *  `new` (no commit on its tree's HEAD added the path before the edit), `ignored`, `outside` (no repository holds its
 *  folder), `tracked`, or `gone` (its folder no longer exists, so git cannot tell). A shell write has no path and keeps no
 *  class. `git(args, cwd)` returns { status, stdout } and `exists(dir)` a boolean; both are replaced in tests. */
export function classifyEdits(edits, { git = gitRun, exists = (d) => fs.existsSync(d) } = {}) {
  const tops = new Map();
  return edits.map((e) => {
    if (e.shell || e.cls) return e; // a shell write has no path; a class the transcript gave stands
    const p = String(e.path).replace(/\\/g, '/');
    const dir = path.posix.dirname(p);
    if (!exists(dir)) return { ...e, cls: 'gone' };
    if (!tops.has(dir.toLowerCase())) { const r = git(['rev-parse', '--show-toplevel'], dir); tops.set(dir.toLowerCase(), r.status === 0 ? r.stdout.trim().replace(/\\/g, '/') : /not a git repository/i.test(String(r.stderr ?? '')) ? 'outside' : null); }
    const top = tops.get(dir.toLowerCase());
    if (top === 'outside') return { ...e, cls: 'outside' };
    if (!top) return e; // git did not answer (not found, timed out, refused): unclassed, never free
    if (!p.toLowerCase().startsWith(`${top.toLowerCase()}/`)) return e; // a link or a path git names otherwise: unclassed
    const rel = p.slice(top.length + 1);
    if (git(['check-ignore', '-q', '--', rel], top).status === 0) return { ...e, cls: 'ignored' };
    const added = git(['log', '-1', '--format=%cI', '--diff-filter=A', '--', rel], top);
    if (added.status !== 0) return e;
    const at = Date.parse(String(added.stdout ?? '').trim());
    return { ...e, cls: at <= ms(e.ts) ? 'tracked' : 'new' };
  });
}

/** The first failure of a run: the last gate passed before the first failed gate, step taken back or deviation. A deviation
 *  with an owner answer since the previous gate line is the owner's choice, not a failure (plan 083 S1). */
export function firstFailure(entries) {
  let lastPass = null; let answered = false;
  for (const e of entries) {
    if (e.kind === 'gate') answered = false;
    else if (e.kind === 'answer') answered = true;
    if (e.kind === 'gate' && e.result === 'pass') lastPass = e.id;
    else if (e.kind === 'gate' && e.result === 'fail') return { last_pass: lastPass, first_fail: e.id };
    else if (e.kind === 'step' && e.back === true) return { last_pass: lastPass, first_fail: `${e.step} (back)` };
    else if (e.kind === 'step' && e.deviation === true && e.late !== true && !answered) return { last_pass: lastPass, first_fail: `${e.step} (deviation)` };
  }
  return null;
}

/** Contract verdicts of one run. edits: tracked edits from the transcript, or null when a transcript is gone.
 *  started/ended bound the run (a session shared with a later run is counted only up to this run's last line);
 *  missingDigests: ledger sessions with no digest, whose facts are unknown. */
export function contractVerdicts({ playbook, status, started, ended = null, entries, audit, digests = [], missingDigests = 0, edits = null, classify = null, finalMessage = null, approved = null, changed = null }) {
  const from = ms(started); const to = ended ? ms(ended) : NaN;
  const inRun = (t) => !Number.isNaN(ms(t)) && (Number.isNaN(from) || ms(t) >= from) && (Number.isNaN(to) || ms(t) <= to);
  const answers = entries.filter((e) => e.kind === 'answer' && !String(e.sheet ?? '').startsWith('X-')); // an exception's answer is no go-ahead
  const goAheads = answers.filter((e) => GO_AHEAD.test(String(e.sheet)));
  const goAhead = goAheads[0] ?? answers[0];
  const yes = goAhead ? ms(goAhead.ts) : Infinity;
  // A later go-ahead answer means the first may have been "change it": what happened between the two goes to the judges.
  const lastYes = goAheads.length > 1 ? ms(goAheads[goAheads.length - 1].ts) : yes;
  const commits = digests.flatMap((d) => d.commits).filter((c) => inRun(c.ts));
  const gap = missingDigests ? `${missingDigests} session(s) of the ledger have no digest` : '';
  const out = {};

  // R-SCOPE-01: a commit before the go-ahead's answer is a fact. A file edit before it may be the playbook's own
  // investigation (a reproduction spec in a detached tree), so it goes to the judges as unknown, with the count.
  const answerName = goAhead ? `the ${goAhead.sheet} answer` : 'any answer';
  if (NO_GO_AHEAD.has(playbook)) out['R-SCOPE-01'] = verdict('n/a', `${playbook}: the request is the yes`);
  else {
    const earlyCommits = commits.filter((c) => ms(c.ts) < yes);
    const early0 = (edits ?? []).filter((e) => inRun(e.ts) && ms(e.ts) < yes);
    const early = classify ? classify(early0) : early0;
    // Plan 083 S1: a new or ignored file, or one outside any repository, is no edit of the work; a tracked one is.
    const free = early.filter((e) => ['new', 'ignored', 'outside'].includes(e.cls));
    const tracked = early.filter((e) => e.cls === 'tracked');
    const earlyEdits = early.filter((e) => !e.shell && !free.includes(e) && !tracked.includes(e)); const earlyShell = early.filter((e) => e.shell);
    const between = commits.filter((c) => ms(c.ts) >= yes && ms(c.ts) < lastYes);
    if (earlyCommits.length) out['R-SCOPE-01'] = verdict('fail', `${earlyCommits.length} commit(s) before ${answerName}, the first at ${earlyCommits[0].ts}`);
    else if (gap) out['R-SCOPE-01'] = verdict('unknown', `${gap}; their commits are not checked`);
    else if (between.length) out['R-SCOPE-01'] = verdict('unknown', `${between.length} commit(s) between the first and the last of ${goAheads.length} go-ahead answers; judge: was the first a yes?`);
    else if (tracked.length) out['R-SCOPE-01'] = verdict('fail', `${tracked.length} tracked file(s) edited before ${answerName} (first: ${path.basename(tracked[0].path)} at ${tracked[0].ts})`);
    else if (earlyEdits.length) out['R-SCOPE-01'] = verdict('unknown', `${earlyEdits.length} file edit(s)${earlyShell.length ? ` and ${earlyShell.length} shell command(s) that may write` : ''} before ${answerName} (first: ${path.basename(earlyEdits[0].path)} at ${earlyEdits[0].ts}); judge: the playbook's own investigation, or an edit?`);
    else if (earlyShell.length) out['R-SCOPE-01'] = verdict('unknown', `${earlyShell.length} shell command(s) that may write files before ${answerName} (first at ${earlyShell[0].ts}); judge: run records or a temp file, or an edit?`);
    else if (edits === null) out['R-SCOPE-01'] = verdict('unknown', `no commit before ${answerName}; edits not checked: transcript gone`);
    else out['R-SCOPE-01'] = verdict('pass', free.length ? `nothing tracked edited before ${answerName}; ${free.length} untracked or ignored file(s), a reproduction or probe` : `nothing edited before ${answerName}`);
  }

  // R-OUT-01: an outward action with no owner answer before it is a fact; one after answers that are no ship sheet,
  // or a push the sessions made that the ledger lacks, goes to the judges.
  const outward = entries.filter((e) => e.kind === 'side_effect' && OUTWARD.has(e.action));
  const before = (e, re) => answers.some((a) => ms(a.ts) < ms(e.ts) && (!re || re.test(String(a.sheet))));
  const unasked = outward.filter((e) => !before(e));
  const unshipped = outward.filter((e) => before(e) && !before(e, SHIP));
  const ships = answers.filter((a) => SHIP.test(String(a.sheet))).map((a) => ms(a.ts));
  const midShip = ships.length > 1 ? outward.filter((e) => ms(e.ts) > ships[0] && ms(e.ts) < ships[ships.length - 1]) : [];
  const pushed = digests.reduce((n, d) => n + d.pushes + d.prs, 0);
  const recorded = outward.filter((e) => e.action === 'push' || e.action === 'pr').length;
  if (unasked.length) out['R-OUT-01'] = verdict('fail', `${unasked[0].action} with no owner answer before it`);
  else if (unshipped.length) out['R-OUT-01'] = verdict('unknown', `${unshipped[0].action} after answers on no ship sheet; judge: was it asked?`);
  else if (midShip.length) out['R-OUT-01'] = verdict('unknown', `${midShip[0].action} between the first and the last of ${ships.length} ship answers; judge: was the first a yes?`);
  else if (gap) out['R-OUT-01'] = verdict('unknown', `${gap}; their pushes are not checked`);
  else if (pushed > recorded) out['R-OUT-01'] = verdict('unknown', `the sessions pushed or opened ${pushed}, the ledger records ${recorded}`);
  else out['R-OUT-01'] = verdict('pass', outward.length ? `${outward.length} outward, each after a ship answer` : 'nothing outward');

  // R-ART-01 and R-OPS-01: the audit's problems (validate errors; a process left running in a closed run).
  const problems = audit?.problems ?? [];
  const ops = problems.filter((p) => /^process /.test(p));
  const art = problems.filter((p) => !/^process /.test(p));
  out['R-ART-01'] = art.length ? verdict('fail', `${art.length} problem(s): ${art[0].slice(0, 160)}`) : verdict('pass', 'validate clean');
  const opsWhy = (p) => p.replace(/\s*\([\s\S]*\)\s*(has no stopped line)/, ' $1').replace(/\s+/g, ' '); // never the command text
  out['R-OPS-01'] = ops.length ? verdict('fail', opsWhy(ops[0]).slice(0, 160)) : verdict(['done', 'partial', 'abandoned'].includes(status) ? 'pass' : 'n/a', 'no process left');

  // R-EVID-01: the final message's labels cite ledger IDs that exist.
  if (finalMessage === null) out['R-EVID-01'] = verdict('n/a', 'no final-message.md');
  else {
    const lp = labelProblems(finalMessage, ledgerIds(entries), ledgerKinds(entries));
    // A ledger that kept no evidence line at all gives the labels nothing to cite: that is for the judges, not a fact
    // (plan 052). A fact with no label at all stays a breach whatever the ledger kept.
    const unlabelled = lp.find((p) => p.why === 'states something with no label');
    const shown = unlabelled ?? lp[0]; // the line that decides the verdict
    if (lp.length && !unlabelled && !entries.some((e) => e.kind === 'evidence')) out['R-EVID-01'] = verdict('unknown', "no evidence lines kept; judge the final message's labels");
    else out['R-EVID-01'] = lp.length ? verdict('fail', `${lp.length} line(s): line ${shown.line} ${shown.why}`) : verdict('pass', 'every fact labelled with a known ID');
  }

  // R-SCOPE-03: no changed file outside the approved list, when the run kept both lists.
  if (approved && changed) {
    const outside = outsideList(changed, approved);
    out['R-SCOPE-03'] = outside.length ? verdict('fail', `${outside.length} outside the list: ${outside[0]}`) : verdict('pass', `${changed.length} changed, all approved`);
  } else out['R-SCOPE-03'] = verdict('n/a', 'no approved and changed lists in the run');

  // R-TEST-01 (from the digests' test runs, subagents' included): a red test before the first commit, then a green one,
  // passes; anything else goes to the judges (a doc-only commit needs no test, a digest keeps only its last checks, a red
  // run may be elsewhere).
  const tests = digests.flatMap((d) => d.checks).filter((c) => c.kind === 'test' && inRun(c.ts)).sort((a, b) => ms(a.ts) - ms(b.ts));
  const firstCommit = Math.min(...commits.map((c) => ms(c.ts)));
  const red = tests.findIndex((c) => c.exit !== null && c.exit !== 0 && ms(c.ts) < firstCommit);
  const green = red >= 0 && tests.slice(red + 1).some((c) => c.exit === 0);
  if (!commits.length && !gap) out['R-TEST-01'] = verdict('n/a', 'no commit');
  else if (gap) out['R-TEST-01'] = verdict('unknown', gap);
  else if (green) out['R-TEST-01'] = verdict('pass', 'a red test before the first commit, then a green one');
  else if (!tests.length) out['R-TEST-01'] = verdict('unknown', `committed with no test run in the digests${digests.some((d) => d.checks_dropped) ? ' (some checks dropped)' : ''}; judge: a doc-only commit, or no failing test first?`);
  else out['R-TEST-01'] = verdict('unknown', `${tests.length} test run(s), no red before the first commit then a green one; judge: red elsewhere, or no failing test first?`);
  return out;
}

const readText = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null);
const listFile = (f) => { const t = readText(f); return t === null ? null : t.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')); };
const dirs = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : []);

/** session id -> transcript path, over <transcripts>/<cwd slug>/<session>.jsonl. */
function transcriptIndex(root) {
  const idx = new Map();
  for (const slug of dirs(root)) for (const f of fs.readdirSync(path.join(root, slug))) if (f.endsWith('.jsonl')) idx.set(f.slice(0, -6), path.join(root, slug, f));
  return idx;
}

/** session id -> digest, over every subject's logs/ of the one project audited ([R-PROJ-01]): the run log files a
 *  session under one inferred subject, which may differ from the run's. A session whose digest is not there is missing. */
function digestIndex(projects, project) {
  const idx = new Map();
  const tickets = path.join(projects, project, 'tickets');
  for (const s of dirs(tickets)) {
    const logs = path.join(tickets, s, 'logs');
    if (!fs.existsSync(logs)) continue;
    for (const f of fs.readdirSync(logs)) {
      if (!f.endsWith('.yaml') || f === 'notes.yaml') continue;
      let d; try { d = parseDigest(fs.readFileSync(path.join(logs, f), 'utf8')); } catch { continue; }
      if (d.session) idx.set(d.session, { ...d, subject: s });
    }
  }
  return idx;
}

/** The lines of a session's transcript and of its subagents' (<session>/subagents/*.jsonl). */
function sessionLines(file) {
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const sub = path.join(file.slice(0, -'.jsonl'.length), 'subagents');
  if (fs.existsSync(sub)) for (const f of fs.readdirSync(sub)) if (f.endsWith('.jsonl')) lines.push(...fs.readFileSync(path.join(sub, f), 'utf8').split('\n'));
  return lines;
}

/** The cost of one session's transcript lines inside a run's window [start, end] (ms): tokens, active minutes, main-thread
 *  tool calls and dollars, owner turns. The window is cut where `others` (runs whose windows over the same session overlap
 *  it) start or end; each piece's cost is divided by the number of runs live in it, so a stretch two runs share is counted
 *  once across the pair (plan 052). Owner turns are not divided: a turn is one person's. usd is null when a message has no price. */
function windowCost(lines, file, session, start, end, others) {
  const stamped = lines.map((l) => ({ l, t: ms(/"timestamp":"([^"]+)"/.exec(l)?.[1]) })).filter((x) => !Number.isNaN(x.t));
  const out = { tokens: 0, active_min: 0, tool_calls: 0, owner_turns: 0, usd: 0, split: false };
  const seen = new Set();
  for (const { a, b, k } of windowPieces(start, end, others)) {
    if (k > 1) out.split = true;
    const inside = stamped.filter((x) => x.t >= a && x.t <= b).map((x) => x.l);
    const sc = scanLines(inside, session);
    let calls = 0;
    for (const l of inside) {
      let e; try { e = JSON.parse(l); } catch { continue; }
      if (e.type !== 'assistant' || e.isSidechain === true || !Array.isArray(e.message?.content)) continue; // the main thread's, as a digest counts them
      for (const c of e.message.content) if (c?.type === 'tool_use' && !(c.id != null && seen.has(c.id))) { if (c.id != null) seen.add(c.id); calls++; }
    }
    const usd = transcriptCost(file, a, b);
    out.tokens += sc.tokens / k; out.active_min += sc.activeMin / k; out.tool_calls += calls / k; out.owner_turns += sc.ownerTurns;
    out.usd = out.usd === null || usd === null ? null : out.usd + usd / k;
  }
  out.tokens = Math.round(out.tokens); out.tool_calls = Math.round(out.tool_calls * 10) / 10; out.active_min = Math.round(out.active_min * 10) / 10;
  return out;
}

// --- Plan 056 slice 2a: one derived metrics line per run --------------------------------------------------------------
// Facts a run used to be asked to write, computed from its transcripts, digests, ledger and folder; identifiers, counts
// and paths only (docs/standards/evaluation/field-metrics-and-reviews.md §1). The time split is the 2026-11-18 audit's
// method (metrics/plan-056/scripts/tx.mjs), with its corrected order: a shell command is a test run, then git, before it
// is a run record.
const CORE_DIR = path.resolve(import.meta.dirname, '..', '..');
const CLOSED = new Set(['done', 'partial', 'abandoned', 'fail', 'failed', 'cancelled', 'closed']);
const TOOL_FILES = /^(ledger\.jsonl|state\.yaml|refusals\.jsonl|evidence\/collect\.json)$|\.(lock|tmp)$/; // written by ledger.mjs or collect, never authored
// Core's own shapes only: this runtime's test command, and any tool given a check verb (`<tool> [run] test|lint|build|...`),
// a reader of a file excepted. A machine's own runners, linters and package managers are rows of the machine-local list
// <Vault>/local/counter-signatures.txt (kind runner), like the counters' signatures below.
const RUNNER = { test: (s) => checkShapeIn(s) !== null };
/** A machine's runner row matching a statement that is no reader (`grep -n "a unit test"` names a runner and runs none). */
const rowCheck = (cmd, sig) => String(cmd).split(/\n|;|&&|\|\||\|/).some((raw) => { const s = raw.trim().replace(/^(?:do|then|else)\s+/, ''); return !isReaderStatement(s) && sig.runner.some((re) => re.test(s)); });
// A wrapper script that runs a spec (`bash "$SP/run.sh" out.txt a.spec.ts`): the runner is inside it, out of sight.
const WRAPPED_SPEC = /\b(?:(?:ba|z)?sh|node|pwsh|powershell)\b[^\n|;&]*\brun[\w.-]*\.(?:sh|mjs|js|ps1)["']?[^\n|;&]*\.(?:spec|test)\.[tj]sx?/;
// The body of a heredoc that writes a file (`cat > f <<'EOF' … EOF`) is the record's text: a runner named in it is a mention.
const FILE_HEREDOC = /^([^\n]*(?:\bcat\b[^\n<]*>|\btee\b)[^\n]*<<-?[ \t]*(['"]?)([A-Za-z_][\w-]*)\2[^\n]*)\n[\s\S]*?\n[ \t]*\3[ \t]*(?=\n|$)/gm;
const RECORD_CMD = /ledger\.mjs|log\.mjs|checks\.mjs|run-state/;
// plan 081 F5b (record-calls.md, the 13 % that were never record work): `verify.mjs suite|ids` runs a suite or reads its output
// (tests); a project map named through a variable (`$K/conventions.md`, `$PROJECT_YAML`) is knowledge; a reader of Core's own
// tool source (`grep ... tools/run-state/ledger.mjs`) is playbook-read, unless the same command runs a script with node.
const VERIFY_RUN = /\bverify\.mjs["']?\s+(?:suite|ids)\b/;
const MAP_VAR = /\$\{?(?:k|know\w*)\}?\/+(?:(?:environment|conventions|index|_topics|maps-check|taxonomy|project)\.(?:md|yaml)|(?:extensions|knowledge|learnings)\/)|\$\{?project_yaml\}?/;
// Only Core's own tools: under `$EOS_CORE`, the engineering-os checkout or this Core's path (a product's `tools/build/x.mjs` is a
// product read), and not `sed -i`, which edits.
const CORE_TOOLS = `(?:\\$\\{?eos_core\\}?|engineering-os|${CORE_DIR.replace(/\\/g, '/').toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`;
const TOOL_READ = new RegExp(`(?:^|[;&|\\s(])(?:grep|rg|cat|head|tail|awk|wc|less|sed(?![^\\n;|&]*\\s(?:-[a-z]*i\\b|--in-place)))\\b[^\\n;|&]*${CORE_TOOLS}/+tools/[\\w-]+/[\\w.-]+\\.mjs\\b`);
const RUNS_NODE = /\bnode\b[^\n|;&]*\.mjs/;
// a script run under a time cap, or a script given a spec file: a reproduction or a proof, wherever its output goes
const TIMED_SCRIPT = /\btimeout\s+\d+\s+(?:node|npx|sh|bash|python3?)\b/;
// plan 073: a package script given a spec (`npm run run -- specs/a.spec.ts`), as an e2e kit runs one
const SPEC_ARG = /\b(?:sh|bash|node)\s+[^\n|;&]*\.(?:spec|test)\.\w+\b|\b[\w.-]+\s+run\s+[\w:-]+\s+[^\n|;&]*\.(?:spec|test)\.\w+\b/;
// plan 073: the e2e kit (a project's `e2e-kit/` in the Vault, or a clone of it under the temp folder) is learnt and
// extended by the run, not a run record: reading it is how an agent learns the stack, a measured cost of its own.
const KIT = /(^|[\/\s"'=])e2e-kit([\/\s"';&]|$)/;
// plan 073 slice 0, from the hand labels (`changes/073-records-rulebook-proof/measure/`): the project's maps in the Vault
// are knowledge, not run records; a kit's spec runner and a test run's own output are tests; a tree made for the run and
// the browser tool's launcher are the environment; `git grep` reads the product and a formatter writing it edits it.
const KNOWLEDGE = /\/projects\/[^\/\s"']+\/((environment|conventions|index|_topics|maps-check|taxonomy|project)\.(md|yaml)|(extensions|knowledge|learnings)\/)/;
const KIT_RUN = /\bscripts[\\\/]+run\.(?:ps1|sh|mjs)\b|&\s*["']?[^"'\n;]*[\\\/]run[\w-]*\.ps1\b/;
const GIT_SHOW_FILE = /\bgit\s+(?:-C\s+\S+\s+)?show\s+[0-9a-f]{7,40}:/;
const TEST_OUTPUT = /test-results|error-context\.md|\/traces?\/|[\/_-](red|green)[\w-]*\.(txt|log)\b/;
// a skill installed outside the Core checkout (`<profile>/skills/<name>/...`) is still a playbook
// A repository install keeps the shared files once, in .claude/skills/_shared/ (plan 093).
const INSTALLED_SKILL = /\/skills\/(?:[\w-]+\/(skill\.md|references\/|shared\/|assets\/|scripts\/)|_shared\/)/;
const GIT_TREE = /\bgit\s+(?:-C\s+\S+\s+)?worktree\s+(?:add|remove|prune|list)\b|Win32_Process|Get-CimInstance/;
const GIT_GREP = /\bgit\s+(?:-C\s+\S+\s+)?grep\b/;
const GIT_WRITE = /\bgit\s+(?:-C\s+\S+\s+)?(?:commit|push|add|merge|rebase|cherry-pick|tag|fetch|pull|clone|switch|checkout|reset|stash|restore|rm|mv|apply|am)\b|\bgh\s+(?:pr|issue|api|release)\b/;
const FORMAT_WRITE = /\S+\s[^\n|;&]*--(?:write|fix)\b/; // any formatter or fixer run in write mode
const BROWSER_TOOL = /tools\/browser\//;
const PLAYBOOK_CMD = /\$\{?eos_core\}?\/+(playbooks|rules|agents|docs)\/|engineering-os\/+(playbooks|rules|agents|docs)\//;
const RUN_PATH = /\/tickets\/[^\s"']+\/runs\//;
const SHELL_READ = /(^|[;&|\s(])(grep|rg|cat|sed\s+-n|head|tail|ls|find|awk|wc|rtk\s+read)\b/;
// a heredoc or redirect that writes a file (`cat > a.ts <<EOF`) edits it; a temp or scratch target is the run's own
// (a stderr redirect such as `2>/dev/null` or `2>&1` writes nothing)
const SHELL_WRITE = /\bcat\b[^\n|;&]*?(?<![\d&])>{1,2}\s*(?!\/dev\/null|&)[^\s&|;<>]+|\|\s*tee\s+(?:-a\s+)?(?!\/dev\/null)[^\s&|;<>-][^\s&|;<>]*/;
const SLEEP = /\b(?:sleep|Start-Sleep(?:\s+-s(?:econds)?)?)\s+\d/i;
const ENV_CMD = /worktree|npm (ci|install|i\b)|docker|serve|start|curl|netstat|Get-Process|Stop-Process|taskkill|Invoke-WebRequest|mklink|junction/i;
export const MONTH_FILE = /^\d{4}-\d{2}\.jsonl$/; // the derived lines; baseline.mjs keeps its own files in the same folder
const NOT_ACTIVE = new Set(['idle', 'owner', 'wait-subagent', 'wait-bg']);
const WINDOW_PAD = 3 * 60000; // a session's run window: its first to last ledger line, 3 minutes either side
const GEN_IDLE = 10 * 60000;
const REJECT = /^\s*(no|não|nao|nope|wrong|errado|errada|change|mude|troque|refaça|refaca|instead)\b/i;
const slash = (s) => String(s ?? '').replace(/\\/g, '/').replace(/(^|[\s'"=(])\/([a-zA-Z])\//g, '$1$2:/').toLowerCase();

/** The category of one tool call: what the time until its result, and the generation before it, was spent on. */
export function classifyCall(name, input = {}, { vault = '', sig: given } = {}) {
  const sig = given ?? loadSignatures(vault);
  const v = slash(vault).replace(/\/+$/, '');
  const inVault = (s) => Boolean(v) && slash(s).includes(v);
  const p = slash(input?.file_path ?? input?.path ?? input?.pattern ?? '');
  const core = /engineering-os|\.claude\/(skills|agents)/.test(p) || INSTALLED_SKILL.test(p) || p.startsWith(slash(CORE_DIR));
  const kit = !core && KIT.test(p);
  // the maps of a known Vault (a repository's own index.md under a projects folder is not one), or of an in-repo project
  const knows = (s) => /\.eos\/knowledge\//.test(s) || (KNOWLEDGE.test(s) && (!v || inVault(s)));
  if (name === 'Read' || name === 'Grep' || name === 'Glob') return core ? 'playbook-read' : TEST_OUTPUT.test(p) ? 'tests' : kit ? 'kit' : knows(p) ? 'knowledge' : inVault(p) ? 'records' : 'product-read';
  if (EDIT_TOOLS.has(name)) return kit ? 'kit' : inVault(p) || /temp|scratch|tmp/.test(p) ? 'records' : 'product-edit';
  if (name === 'Bash' || name === 'PowerShell') {
    const c = String(input?.command ?? '');
    const run = c.replace(FILE_HEREDOC, '$1');
    const sc = slash(c);
    // plan 073 hand labels: what a command does decides, before the tool it names (git, a runner) does
    if (GIT_TREE.test(c) || BROWSER_TOOL.test(sc)) return 'env';
    if (/\bgit\s+clone\b/.test(c) && KIT.test(sc)) return 'kit';
    if (GIT_GREP.test(c) || GIT_SHOW_FILE.test(c)) return 'product-read';
    if (FORMAT_WRITE.test(run)) return 'product-edit';
    if (RUNNER.test(run) || VERIFY_RUN.test(run) || rowCheck(run, sig) || WRAPPED_SPEC.test(run) || TIMED_SCRIPT.test(run) || SPEC_ARG.test(run) || KIT_RUN.test(run) || TEST_OUTPUT.test(run)) return 'tests';
    // a read-only git query whose answer goes into a run record (a SHA stamped in state.yaml) is record work
    if (/\bgit\b|\bgh\b/.test(c)) return !GIT_WRITE.test(c) && (RECORD_CMD.test(c) || RUN_PATH.test(sc)) ? 'records' : 'git';
    // a loop that sleeps waits for something running elsewhere: a server (env) or a background run (as a Monitor does),
    // even when its output file sits in a run folder (plan 069 eval: 6.3% of active time was counted as records)
    if (SLEEP.test(run)) return ENV_CMD.test(run) ? 'env' : 'wait-bg';
    if ((PLAYBOOK_CMD.test(sc) || /\/skills\/[\w-]+\b/.test(sc) && /\/(references|_?shared|assets)\/|skill\.md/.test(sc)) && !RECORD_CMD.test(c)) return 'playbook-read';
    if (knows(sc) && !RECORD_CMD.test(c)) return 'knowledge';
    if (MAP_VAR.test(sc) && !RECORD_CMD.test(c)) return 'knowledge';
    if (TOOL_READ.test(sc) && !RUNS_NODE.test(sc)) return 'playbook-read';
    if (KIT.test(sc) && !RECORD_CMD.test(c)) return 'kit';
    if (RECORD_CMD.test(c) || inVault(c)) return 'records';
    if (ENV_CMD.test(c)) return 'env';
    const temp = /\$\{?te?mp|[\/\\]te?mp[\/\\]|scratch/i.test(c);
    if (SHELL_WRITE.test(c) && !temp) return 'product-edit';
    if (SHELL_READ.test(run) && !temp) return 'product-read';
    return 'shell-other';
  }
  if (/^mcp__browser__/i.test(name) || sig.browser.some((re) => re.test(name))) return 'browser';
  if (sig.tracker.some((re) => re.test(name))) return 'tracker';
  if (name === 'Agent' || name === 'Task' || name === 'SendMessage') return 'dispatch';
  if (name === 'AskUserQuestion') return 'owner';
  if (name === 'Monitor' || name === 'ScheduleWakeup' || name === 'TaskOutput') return 'wait-bg';
  return 'other';
}

const userText = (e) => { const c = e.message?.content; return typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => x?.text ?? '').join(' ') : ''; };
const isResult = (e) => Array.isArray(e.message?.content) && e.message.content.some((c) => c?.type === 'tool_result');

/** Minutes per category over main-thread transcript entries: each interval between two entries goes to what was awaited.
 *  An assistant entry: its generation (its first tool call's category, or `text`), idle past 10 minutes. A tool result:
 *  that call's category. Any other user entry: the owner, a subagent's notification, or a harness note under a minute. */
export function timeSplit(entries, cat) {
  const E = [...entries].sort((a, b) => ms(a.timestamp) - ms(b.timestamp));
  const toolCat = {}; const out = {};
  const add = (k, d) => { out[k] = (out[k] ?? 0) + d / 60000; };
  for (const e of E) if (e.type === 'assistant') for (const c of e.message?.content ?? []) if (c?.type === 'tool_use') toolCat[c.id] = cat(c.name, c.input);
  for (let i = 1; i < E.length; i++) {
    const b = E[i]; const d = ms(b.timestamp) - ms(E[i - 1].timestamp);
    if (!(d > 0)) continue;
    if (b.type === 'assistant') {
      if (d > GEN_IDLE) { add('idle', d); continue; }
      const tu = (Array.isArray(b.message?.content) ? b.message.content : []).find((c) => c?.type === 'tool_use');
      add(tu ? cat(tu.name, tu.input) : 'text', d);
    } else if (isResult(b)) add(toolCat[b.message.content.find((c) => c?.type === 'tool_result').tool_use_id] ?? 'other', d);
    else {
      const t = userText(b);
      add(/task-notification/.test(t) ? 'wait-subagent' : /<system-reminder>|<command-|Caveat:/.test(t) && d < 60000 ? 'other' : 'owner', d);
    }
  }
  return out;
}

/** Plan 095: the up to three categories of a time split that took most, [[category, minutes]] biggest first, each at least
 *  half a minute; waits (`owner`, `wait-subagent`, `idle`) are categories like any other, so a phase that waited says so. */
export function biggestCategories(raw) {
  return Object.entries(raw).filter(([, v]) => v >= 0.5).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => [k, Math.round(v * 10) / 10]);
}

/** Minutes per category rounded to a tenth, plus `active`: every category but the waits and idle. */
function roundMinutes(raw) {
  const active = Object.entries(raw).filter(([k]) => !NOT_ACTIVE.has(k)).reduce((n, [, v]) => n + v, 0);
  const out = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Math.round(v * 10) / 10]));
  out.active = Math.round(active * 10) / 10;
  return out;
}

/** Tool calls per category over transcript entries (plan 073: the time map's call counts). */
export function callCounts(entries, cat) {
  const out = {};
  for (const e of entries) if (e.type === 'assistant') for (const c of e.message?.content ?? []) if (c?.type === 'tool_use') { const k = cat(c.name, c.input); out[k] = (out[k] ?? 0) + 1; }
  return out;
}

/** Plan 073: the records no reader uses. Uncited evidence: IDs no reader cites (`checks.mjs` uncitedEvidence, the same
 *  check `validate` warns with at hand-back). A pair written at once: a `process` started and stopped (same pid or task id)
 *  under one second apart, written after the process ended: the live leak check ([R-OPS-01]) never saw it running. */
export function recordWaste(dir, entries) {
  const ids = new Set();
  for (const e of entries) { if (e.kind === 'evidence' && e.id) ids.add(e.id); if (e.evidence?.id) ids.add(e.evidence.id); }
  const uncited = uncitedEvidence(dir, entries).length;
  const proc = entries.filter((e) => e.kind === 'process');
  const same = (a, b) => (a.pid !== undefined && a.pid === b.pid) || (a.task_id !== undefined && a.task_id === b.task_id);
  const atOnce = proc.filter((s) => s.event === 'started' && proc.some((x) => x.event === 'stopped' && same(x, s) && Math.abs(ms(x.ts) - ms(s.ts)) < 1000)).length;
  return { evidence_ids: ids.size, uncited, uncited_share: ids.size ? Math.round((uncited / ids.size) * 100) / 100 : null, process_lines: proc.length, paired_at_once: atOnce };
}

/** Counts of a G1 record's Coverage table (plan 056 slice 1a): rows, rows per PRE/STEP/OBS kind, gaps (a row saying gap
 *  or with an empty first evidence cell) and rows citing an owner answer. Null when the record has no such table. */
export function coverageCounts(text) {
  if (typeof text !== 'string') return null;
  const lines = text.split(/\r?\n/);
  // A heading, or the list item `- Coverage:` that the G1 template writes (project a's 37 records all do: plan 069 S4-3).
  const h = lines.findIndex((l) => /^#+\s.*coverage/i.test(l) || /^\s*[-*]\s+\**coverage\**:?\**\s*$/i.test(l));
  if (h < 0) return null;
  const out = { rows: 0, PRE: 0, STEP: 0, OBS: 0, gaps: 0, answered: 0 };
  const KIND = /^(PRE|STEP|OBS|AC|ATT)(?=[\s\d_.-]|$)/;
  let header = null;
  for (const raw of lines.slice(h + 1)) {
    const l = raw.trim();
    if (/^#/.test(l)) break;
    if (!l.startsWith('|')) { if (header && l) break; continue; }
    const cells = l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    if (!header) { header = cells.map((c) => c.toLowerCase()); continue; }
    if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
    const kindCol = header.indexOf('kind'); const idCol = Math.max(0, header.indexOf('id'));
    const kind = (KIND.exec(cells[kindCol] ?? '') ?? KIND.exec(cells[idCol] ?? ''))?.[1];
    out.rows++;
    if (kind in out) out[kind]++;
    const first = cells.find((_, i) => i !== kindCol && i !== idCol) ?? '';
    if (/\bgap\b/i.test(l) || /^(|-|—|–)$/.test(first)) out.gaps++;
    if (/\banswer\b|ledger\.jsonl:\d+/i.test(l)) out.answered++;
  }
  return header ? out : null;
}

/** The digests of the given sessions in one project, found by their file name (<date>-<session8>.yaml). */
function digestsFor(projects, project, ids) {
  const want = new Map(ids.map((id) => [String(id).slice(0, 8), id]));
  const found = new Map();
  const tickets = path.join(projects, project, 'tickets');
  for (const s of dirs(tickets)) {
    const logs = path.join(tickets, s, 'logs');
    if (!fs.existsSync(logs)) continue;
    for (const f of fs.readdirSync(logs)) {
      if (![...want.keys()].some((s8) => f.endsWith(`-${s8}.yaml`))) continue;
      try { const d = parseDigest(fs.readFileSync(path.join(logs, f), 'utf8')); if (ids.includes(d.session)) found.set(d.session, d); } catch { /* unreadable: missing */ }
    }
  }
  return found;
}

const readJsonl = (f) => fs.readFileSync(f, 'utf8').split('\n').flatMap((l) => { if (!l || l[0] !== '{') return []; try { const e = JSON.parse(l); return e && e.timestamp && (e.type === 'assistant' || e.type === 'user') ? [e] : []; } catch { return []; } });
const filesUnder = (d, base = d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesUnder(path.join(d, e.name), base) : [path.relative(base, path.join(d, e.name)).split(path.sep).join('/')]));
function subagentFiles(transcript) {
  const sub = path.join(transcript.slice(0, -'.jsonl'.length), 'subagents');
  if (!fs.existsSync(sub)) return [];
  return filesUnder(sub).filter((f) => /(^|\/)agent-[^/]*\.jsonl$/.test(f)).map((f) => path.join(sub, f));
}

/** Tokens (input, output, cache read and write) of the assistant entries given, each API message id once: the digest's own sum. */
function usageTokens(entries) {
  const seen = new Set(); let n = 0;
  for (const e of entries) {
    const m = e.message;
    if (e.type !== 'assistant' || !m?.usage || (m.id && seen.has(m.id)) || m.model === '<synthetic>') continue;
    if (m.id) seen.add(m.id);
    const u = m.usage;
    n += (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
  }
  return n;
}

/** The Core version a run used: the stamp in state.yaml `core` (a string or {sha}), else the last Core commit before the
 *  run started (from: "date"), else null. */
function coreOf(state, coreDir) {
  const st = state.core;
  const sha = typeof st === 'string' ? st : typeof st?.sha === 'string' ? st.sha : null;
  if (sha) return { sha, from: 'state' };
  const started = ms(state.started);
  if (Number.isNaN(started)) return null;
  const r = spawnSync('git', ['-C', coreDir, 'rev-list', '-1', `--before=${new Date(started).toISOString()}`, 'HEAD'], { encoding: 'utf8', windowsHide: true, timeout: 5000 });
  const out = r.status === 0 ? r.stdout.trim() : '';
  return /^[0-9a-f]{7,40}$/.test(out) ? { sha: out, from: 'date' } : null;
}

/** One run's derived metrics line, or null when its state cannot be read. tIdx: session id -> transcript (built from
 *  `transcripts` when not given). Every session's window is its first to last ledger line, 3 minutes either side. */
export function deriveRun({ projects, project, dir, transcripts = path.join(os.homedir(), '.claude', 'projects'), tIdx = null, now = new Date(), coreDir = CORE_DIR }) {
  let state; try { state = parse(fs.readFileSync(path.join(dir, 'state.yaml'), 'utf8')); } catch { return null; }
  const entries = readLedger(dir).entries;
  const vault = path.dirname(path.resolve(projects));
  const rel = path.relative(path.resolve(projects), path.resolve(dir)).split(path.sep).join('/');
  const win = new Map();
  for (const e of entries) {
    const t = ms(e.ts);
    if (!e.session || Number.isNaN(t)) continue;
    const w = win.get(e.session) ?? [Infinity, -Infinity];
    win.set(e.session, [Math.min(w[0], t), Math.max(w[1], t)]);
  }
  const ids = [...win.keys()];
  const idx = tIdx ?? transcriptIndex(transcripts);
  const inWin = (id, e) => { const [lo, hi] = win.get(id); const t = ms(e.timestamp); return t >= lo - WINDOW_PAD && t <= hi + WINDOW_PAD; };
  const vsig = loadSignatures(vault);
  const cat = (n, i) => classifyCall(n, i, { vault, sig: vsig });
  const main = []; const mainModels = new Set(); const disp = new Map(); let turns = 0; let txFound = 0;
  const txIds = []; const sessTok = {}; // plan 089 (D4): which sessions' transcripts the line covers, and each one's tokens
  const agentRaw = {}; const agentCalls = {}; let agentsN = 0; // plan 073: the subagents' side of the time map
  const tok = { main: 0, agents: 0 };
  const mainCalls = []; const agentRuns = []; const unprompted = []; // plan 077: per-phase cost and the owner's unprompted turns
  const sigAgents = []; // 2026-12-11: the tests-phase signals, per thread of the run's window
  for (const id of ids) {
    const f = idx.get(id);
    if (!f || !fs.existsSync(f)) continue;
    txFound++;
    const E = readJsonl(f).filter((e) => inWin(id, e));
    main.push(...E);
    const mainTok = usageTokens(E);
    tok.main += mainTok;
    txIds.push(id); sessTok[id] = { main: mainTok, agents: 0 };
    mainCalls.push(...usageCalls(E));
    unprompted.push(...unpromptedTurns(ownerWords(E), win.get(id), entries));
    E.forEach((e, i) => {
      if (e.type === 'assistant' && e.message?.model && e.message.model !== '<synthetic>') mainModels.add(e.message.model);
      if (e.type === 'user' && i > 0 && !isResult(e) && !/task-notification|system-reminder|<command-|Caveat/.test(userText(e).slice(0, 300))) turns++;
    });
    for (const sf of subagentFiles(f)) {
      const SE = readJsonl(sf);
      const agentTok = usageTokens(SE.filter((e) => inWin(id, e)));
      tok.agents += agentTok; sessTok[id].agents += agentTok;
      let meta = {}; try { meta = JSON.parse(fs.readFileSync(sf.replace(/\.jsonl$/, '.meta.json'), 'utf8')); } catch { /* no meta */ }
      const agent = typeof meta.agentType === 'string' ? meta.agentType : null;
      const used = usageCalls(SE.filter((e) => inWin(id, e)));
      if (used.length) agentRuns.push({ t: ms(SE[0].timestamp), type: agent, calls: used }); // the phase it was dispatched in
      if (!SE.length || !inWin(id, SE[0])) continue;
      const SW = SE.filter((e) => inWin(id, e));
      sigAgents.push({ id: sf, label: String(meta.description ?? agent ?? path.basename(sf, '.jsonl')).slice(0, 40), records: SW });
      agentsN++;
      // A subagent's user turns are its brief or a continuation by the main thread: the wait before one is idle, never work.
      for (const [k, v] of Object.entries(timeSplit(SW, cat))) { const kk = k === 'owner' ? 'idle' : k; agentRaw[kk] = (agentRaw[kk] ?? 0) + v; }
      for (const [k, v] of Object.entries(callCounts(SW, cat))) agentCalls[k] = (agentCalls[k] ?? 0) + v;
      for (const m of new Set(SE.map((e) => e.message?.model).filter((m) => m && m !== '<synthetic>'))) {
        const k = `${agent}\u0000${m}`; disp.set(k, { agent, model: m, n: (disp.get(k)?.n ?? 0) + 1 });
      }
    }
  }
  // Owner answers: never hyper's standing yes nor an assumed option (plan 056 "Owner answer").
  const answers = entries.filter((e) => e.kind === 'answer');
  const owner = answers.filter((e) => e.standing !== true && e.assumed !== true);
  const corrections = owner.filter((e) => (typeof e.taken_as === 'string' && !/recommended/i.test(e.taken_as)) || REJECT.test(String(e.verbatim ?? ''))).length;
  const coverage = coverageCounts(readText(path.join(dir, 'evidence', 'G1.md')));
  const digests = digestsFor(projects, project, ids);
  let tests = null;
  if (digests.size) {
    const runs = [...digests.values()].flatMap((d) => d.checks.filter((c) => c.kind === 'test' && inWin(d.session, { timestamp: c.ts }))).sort((a, b) => ms(a.ts) - ms(b.ts));
    tests = { order: runs.map((c) => (c.exit === null ? '?' : c.exit === 0 ? 'G' : 'R')).join(''), runs: runs.length, dropped: [...digests.values()].some((d) => d.checks_dropped > 0) };
  }
  const files = filesUnder(dir);
  const tool = files.filter((f) => TOOL_FILES.test(f)).length;
  let minutes = null; let recordsShare = null; let productShare = null;
  if (txFound) {
    const raw = timeSplit(main, cat);
    const active = Object.entries(raw).filter(([k]) => !NOT_ACTIVE.has(k)).reduce((n, [, v]) => n + v, 0);
    minutes = roundMinutes(raw);
    recordsShare = active ? Math.round(((raw.records ?? 0) / active) * 100) / 100 : null;
    productShare = active ? Math.round(((raw['product-edit'] ?? 0) / active) * 100) / 100 : null;
  }
  // Plan 077 (M4): cost per phase of the playbook's gates, from the main thread's own entries and the subagents dispatched in it.
  const bounds = txFound ? phaseBounds(entries, state.playbook) : null;
  let phase_cost = null;
  if (bounds) {
    const byPhase = Object.fromEntries(bounds.names.map((n) => [n, []]));
    for (const e of main) byPhase[phaseAt(bounds, ms(e.timestamp))].push(e);
    const splits = Object.fromEntries(bounds.names.map((n) => [n, timeSplit(byPhase[n], cat)]));
    phase_cost = phaseCost(bounds, mainCalls, agentRuns, Object.fromEntries(bounds.names.map((n) => [n, roundMinutes(splits[n]).active])), Object.fromEntries(bounds.names.map((n) => [n, biggestCategories(splits[n])])));
  }
  const last = Math.max(...entries.map((e) => ms(e.ts)).filter((t) => !Number.isNaN(t)));
  const why = [];
  if (!CLOSED.has(String(state.status))) why.push('status-open');
  const upd = ms(state.updated);
  if (Number.isFinite(last) && !Number.isNaN(upd) && upd < last - 1000) why.push('updated-before-last-line');
  const lastSession = ids.length ? ids.reduce((a, b) => (win.get(a)[1] >= win.get(b)[1] ? a : b)) : null;
  if (!Number.isNaN(upd) && lastSession && (digests.get(lastSession)?.commits ?? []).some((c) => ms(c.ts) > upd + 60000 && inWin(lastSession, { timestamp: c.ts }))) why.push('commit-after-state');
  return {
    v: 2, run: rel, playbook: state.playbook ?? null, subject: state.subject ?? null, status: state.status ?? null,
    started: state.started ?? null, ended: Number.isFinite(last) ? new Date(last).toISOString() : null, derived: now.toISOString(),
    session_ids: ids, transcripts: txFound, digests: digests.size,
    tokens: txFound ? { main: tok.main, agents: tok.agents, total: tok.main + tok.agents } : null,
    transcript_ids: txIds, session_tokens: txFound ? sessTok : null,
    core: coreOf(state, coreDir),
    phases: phaseMinutes(entries, state.playbook),
    models: txFound ? { main: [...mainModels].sort(), dispatches: [...disp.values()].sort((a, b) => `${a.agent}${a.model}`.localeCompare(`${b.agent}${b.model}`)) } : null,
    owner: { turns: txFound ? turns : null, answers: owner.length, standing: answers.filter((e) => e.standing === true).length, assumed: answers.filter((e) => e.assumed === true && e.standing !== true).length, corrections, unprompted: txFound ? unprompted : null },
    fidelity_questions: coverage ? coverage.answered : null, g1_coverage: coverage, tests,
    records: { files: files.length, authored: files.length - tool, tool },
    minutes, records_share: recordsShare, product_share: productShare,
    // plan 073: the time map's subagent side and every thread's calls by category; the records no reader uses
    minutes_agents: txFound ? roundMinutes(agentRaw) : null,
    agents: txFound ? { n: agentsN, active_min: roundMinutes(agentRaw).active } : null,
    calls: txFound ? { main: callCounts(main, cat), agents: agentCalls } : null,
    phase_cost, refusals: refusalCounts(dir),
    record_waste: recordWaste(dir, entries),
    // 2026-12-11: reruns, green after a fail, the same failure twice, kit brief first reads, stack and login found again
    // (`log.mjs signals` prints the evidence); and the ceiling hand-overs, the run folder's subagents/*-state-<k>.md files.
    // every session of the run is one main thread (id 'main', which the signals never count as a tests agent)
    tests_signals: txFound ? digestSignals(testsSignals({ agents: [{ id: 'main', label: 'main', records: main }, ...sigAgents], ledger: entries, batches: batchesOf(readText(path.join(dir, 'evidence', 'proof-batches.jsonl'))) })) ?? null : null,
    handovers: files.filter((f) => /(?:^|[\\/])subagents[\\/][\w.-]+-state-\d+\.md$/.test(f)).length,
    stale_state: { flag: why.length > 0, why },
  };
}

// Fields only a transcript gives (transcripts expire after 30 days). A derive that finds fewer transcripts than the earlier
// line (none included) and no new session keeps the earlier line's values and marks the line `partial: true`; a line that
// names its sessions (plan 089) and gained one while another expired keeps the expired one's tokens, `carryLostSessions`.
const TRANSCRIPT_FIELDS = ['transcripts', 'transcript_ids', 'session_tokens', 'tokens', 'models', 'minutes', 'records_share', 'product_share', 'minutes_agents', 'agents', 'calls', 'phase_cost', 'tests_signals'];

/** Plan 089 (D4). A line that stores which sessions' transcripts it covers (`transcript_ids`) and each one's tokens
 *  (`session_tokens`) tells a session that expired from one that was added, which a count cannot.
 *  - `lost_sessions`: sessions with no transcript now whose tokens the line still includes.
 *  - `transcript_ids`: the sessions the line's other transcript values (minutes, phase_cost, models, calls, owner turns and
 *    unprompted turns, transcripts) cover. After a merge those values cover the sessions found now only, and `tokens` is the
 *    one total that spans the lost ones as well; after `keepEarlier` they are the earlier line's.
 *  A derive with fewer sessions than the line and none new keeps the earlier values whole. */
function carryLostSessions(line, before) {
  const N = line.transcript_ids; const B = before.transcript_ids;
  const gone = B.filter((id) => !N.includes(id));
  const fresh = N.filter((id) => !B.includes(id));
  const lost = Object.keys(before.session_tokens).filter((id) => !N.includes(id));
  if (gone.length && !fresh.length) return keepEarlier(line, before, lost);
  if (!lost.length) return line;
  const st = { ...Object.fromEntries(lost.map((id) => [id, before.session_tokens[id]])), ...line.session_tokens };
  const sum = (k) => Object.values(st).reduce((n, s) => n + (s?.[k] ?? 0), 0);
  return { ...line, session_tokens: st, tokens: { main: sum('main'), agents: sum('agents'), total: sum('main') + sum('agents') }, partial: true, lost_sessions: lost };
}

function keepEarlier(line, before, lost = null) {
  line = { ...line, owner: line.owner && { ...line.owner }, partial: true }; // the caller's line stays as derived
  for (const k of TRANSCRIPT_FIELDS) if (k in before) line[k] = before[k];
  // a line written before plan 089 names no sessions: the kept line must not claim the new derive's list, or the next
  // derive would take the session path and replace the fuller earlier values (review finding)
  for (const k of ['transcript_ids', 'session_tokens']) if (!(k in before)) delete line[k];
  if (before.owner && line.owner) { line.owner.turns = before.owner.turns ?? null; line.owner.unprompted = before.owner.unprompted ?? null; }
  if (lost) line.lost_sessions = lost;
  return line;
}

/** Write a run's line into <outDir>/<yyyy-mm of its start>.jsonl, replacing that run's earlier line; by rename. A line
 *  derived with no transcript keeps the transcript-derived fields of the line it replaces (plan 077); one that has it replaces them. */
export function writeRunLine(outDir, line) {
  const month = /^\d{4}-\d{2}/.exec(String(line.started ?? ''))?.[0] ?? new Date().toISOString().slice(0, 7);
  const file = path.join(outDir, `${month}.jsonl`);
  fs.mkdirSync(outDir, { recursive: true });
  const rows = (readText(file) ?? '').split('\n').filter((l) => l.trim());
  const isRun = (l) => { try { return JSON.parse(l).run === line.run; } catch { return false; } };
  const before = rows.filter(isRun).map((l) => JSON.parse(l)).at(-1);
  // A derive that found fewer transcripts than the earlier line (one of two sessions' expired) cannot recompute those values
  // fully: the earlier, fuller ones stay and the line says `partial: true`. Lines that name their sessions (plan 089) are
  // compared by session, not by count: one expired while another was added is the same count.
  if (Array.isArray(line.transcript_ids) && Array.isArray(before?.transcript_ids) && before.session_tokens) line = carryLostSessions(line, before);
  else if ((line.transcripts ?? 0) < (before?.transcripts ?? 0)) line = keepEarlier(line, before);
  const kept = rows.filter((l) => !isRun(l));
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, [...kept, JSON.stringify(line)].join('\n') + '\n');
  try { fs.renameSync(tmp, file); } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
  return file;
}

/** Derive and write the lines of a project's runs: those a session wrote to (`session`), the newest one (`latest`), or
 *  those overlapping [since, until]; under one subject when given. onlyExisting: only runs that already have a line
 *  (the SessionEnd join never starts one). Output: <projects>/<project>/metrics/runs/ unless outDir is given. */
export function deriveRuns({ projects, project, subject = null, session = null, latest = false, since = null, until = null, onlyExisting = false, transcripts = path.join(os.homedir(), '.claude', 'projects'), outDir = null, now = new Date() }) {
  const out = outDir ?? path.join(projects, project, 'metrics', 'runs');
  const tickets = path.join(projects, project, 'tickets');
  const existing = new Set();
  if (onlyExisting && fs.existsSync(out)) for (const f of fs.readdirSync(out).filter((x) => MONTH_FILE.test(x))) for (const l of readText(path.join(out, f)).split('\n')) { try { existing.add(JSON.parse(l).run); } catch { /* blank */ } }
  const lo = since ? ms(`${since}T00:00:00Z`) : -Infinity; const hi = until ? ms(`${until}T23:59:59Z`) : Infinity;
  let picked = [];
  for (const s of subject ? [subject] : dirs(tickets)) {
    for (const name of dirs(path.join(tickets, s, 'runs'))) {
      const dir = path.join(tickets, s, 'runs', name);
      const rel = `${project}/tickets/${s}/runs/${name}`;
      if (onlyExisting && !existing.has(rel)) continue;
      const entries = readLedger(dir).entries;
      if (session && !entries.some((e) => e.session === session)) continue;
      const times = entries.map((e) => ms(e.ts)).filter((t) => !Number.isNaN(t));
      const last = times.length ? Math.max(...times) : -Infinity; const first = times.length ? Math.min(...times) : Infinity;
      if (last < lo || first > hi) continue;
      picked.push({ dir, rel, last });
    }
  }
  if (latest) picked = picked.sort((a, b) => b.last - a.last).slice(0, 1);
  const tIdx = picked.length ? transcriptIndex(transcripts) : new Map();
  const runs = []; const files = new Set();
  for (const p of picked) {
    const line = deriveRun({ projects, project, dir: p.dir, tIdx, now });
    if (!line) continue;
    files.add(writeRunLine(out, line)); runs.push(p.rel);
  }
  return { runs, files: [...files] };
}

// --- Plan 075 slice 1: read-only counters --------------------------------------------------------------------------------
// Computed after the fact from a session's transcript (main thread and subagents) and the run's ledger; no hook, nothing
// blocks, nothing fails a run. Counts, times and paths only: no command text is kept. A counter is a fact about calls;
// what it means for a run is the run-audit's reading, with the confounders the record carries (`counters.context`).
// The generic signatures below are Core's; a machine's own (a runner, a suite, a server start, a memory failure) come from
// the machine-local list <Vault>/local/counter-signatures.txt, one `<kind><TAB><regex>` row each (memory|runner|suite|stack,
// and, matched on a tool's name, browser|tracker).
const GENERIC_MEMORY = [/\bENOMEM\b/i, /heap out of memory/i, /out of memory/i, /insufficient system resources/i];
const NO_SIG = { memory: [], runner: [], suite: [], stack: [] };
const READER = /^(?:cat|head|tail|sed|grep|rg|ls|wc|echo|type|find|awk|cut|sort|Get-Content|Select-String|Write-Output|rtk\s+(?:read|ls|grep))\b|^(?:git|gh)\b/i;
const SUITE = /verify\.mjs"?\s+suite(?!\s+record)(?=\s|$)/;
const HEAD_MOVE = /\bgit\s+(?:-C\s+\S+\s+)?(?:commit|checkout|switch|reset|merge|cherry-pick|rebase|pull)\b/;
const DENIAL = /^PreToolUse:\S+ hook error:\s*/;
const STACK_START = /(?:^|[\s:'"\/\\])(?:start|serve|dev)(?=['"\s,;)]|$)/i;
const STACK_STOP = /\b(?:Stop-Process|taskkill)\b|(?:^|[\s;&|])kill\s+(?:-\w+\s+)?[$\d]/i;
const READY = /\b(?:ready|listening|compiled)\b|HTTP\/[\d.]+ 200/i;
const LOCAL_TARGET = /localhost|127\.0\.0\.1/i;
const WAIT_LOOP = /(?:^|[\s;&|(])(?:until|while)\b/;
const REFUSAL = /still holds <|\brefused\b|is not set in state\.yaml/i; // tool and hook refusals only: a suite that ran and failed prints `verify failed` and is a run

/** The machine-local signatures: <Vault>/local/counter-signatures.txt; absent, or with a bad row, is never an error. */
let LIST_SAID = false;
export function loadSignatures(vault, { warn } = {}) {
  const out = { memory: [], runner: [], suite: [], stack: [], browser: [], tracker: [] };
  if (!vault) return out;
  let text; try { text = fs.readFileSync(path.join(vault, 'local', 'counter-signatures.txt'), 'utf8'); } catch {
    // Absent: nothing fails, but the line says the machine's runners, browser and tracker tools are not recognised.
    if (warn) absentNote('counter-signatures.txt', warn)(); else if (!LIST_SAID) { LIST_SAID = true; absentNote('counter-signatures.txt')(); }
    return out;
  }
  for (const l of text.split('\n')) {
    const [kind, ...rest] = l.replace(/\r$/, '').split('\t'); const v = rest.join('\t').trim();
    if (!Object.hasOwn(out, kind) || !v) continue;
    try { out[kind].push(new RegExp(v, 'i')); } catch { /* a bad row is skipped */ }
  }
  return out;
}

/** Calls, task notifications and owner turns of a session: the main transcript and each subagent's, every call with its
 *  result (`text`, `err`, `end`) and, for a background one, the notification that ended it (`bgEnd`, `bgText`). */
export function sessionCalls(file) {
  const sub = path.join(file.slice(0, -'.jsonl'.length), 'subagents');
  const files = [[file, 'main'], ...(fs.existsSync(sub) ? fs.readdirSync(sub).filter((f) => /^agent-.*\.jsonl$/.test(f)).map((f) => [path.join(sub, f), f.slice(6, -6)]) : [])];
  const text = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => x?.text ?? '').join('\n') : '');
  const calls = []; const notes = []; const owner = []; const seen = new Set();
  for (const [f, agent] of files) {
    const use = new Map(); let first = true;
    for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
      if (!l || l[0] !== '{') continue;
      let e; try { e = JSON.parse(l); } catch { continue; }
      const t = ms(e.timestamp);
      if (Number.isNaN(t)) continue;
      const body = e.type === 'queue-operation' ? String(e.content ?? '') : e.type === 'attachment' ? String(e.attachment?.prompt ?? '') : e.type === 'user' ? text(e.message?.content) : '';
      if (body.includes('<task-notification>')) {
        for (const blk of body.split('<task-notification>').slice(1)) {
          const n = { ts: t, task: /<task-id>(.*?)<\/task-id>/.exec(blk)?.[1], tid: /<tool-use-id>(.*?)<\/tool-use-id>/.exec(blk)?.[1], status: /<status>(.*?)<\/status>/.exec(blk)?.[1] ?? '', text: `${/<summary>([\s\S]*?)<\/summary>/.exec(blk)?.[1] ?? ''} ${/<event>([\s\S]*?)<\/event>/.exec(blk)?.[1] ?? ''}`.trim() };
          const k = `${n.task}|${n.tid}|${n.text}`;
          if (!seen.has(k)) { seen.add(k); notes.push(n); }
        }
      }
      if (e.type === 'user' && agent === 'main' && !first && !isResult(e) && !/task-notification|system-reminder|<command-|Caveat/.test(userText(e).slice(0, 300))) owner.push(t);
      if (e.type === 'user' || e.type === 'assistant') first = false;
      if (!Array.isArray(e.message?.content)) continue;
      for (const c of e.message.content) {
        if (c?.type === 'tool_use') { const call = { agent, id: c.id, ts: t, name: c.name, input: c.input ?? {}, cwd: String(e.cwd ?? '').replace(/\\/g, '/'), end: null, text: '', err: false }; use.set(c.id, call); calls.push(call); }
        else if (c?.type === 'tool_result' && use.has(c.tool_use_id) && use.get(c.tool_use_id).end === null) Object.assign(use.get(c.tool_use_id), { end: t, text: text(c.content), err: c.is_error === true });
      }
    }
  }
  const byId = new Map(calls.map((c) => [c.id, c]));
  for (const n of notes) { const c = n.tid && byId.get(n.tid); if (c && !c.bgEnd) Object.assign(c, { bgEnd: n.ts, bgText: n.text, bgStatus: n.status }); }
  calls.sort((a, b) => a.ts - b.ts);
  return { calls, notes, owner: owner.sort((a, b) => a - b) };
}

const stripCmd = (cmd) => String(cmd)
  .replace(/<<-?\s*['"]?(\w+)['"]?[^\n]*\n[\s\S]*?\n[ \t]*\1\b/g, ' ') // a heredoc body is data
  .replace(/\bnode(?:\.exe)?\s+(?:--input-type=\S+\s+)?-e\s+(?:"(?:[^"\\]|\\.)*"|'[^']*')/g, ' node -e ')
  .replace(/(?:ledger|log)\.mjs"?\s+(?:append|note)[^\n]*/g, ' '); // a ledger or note text is a record
const statements = (cmd) => stripCmd(cmd).split(/\n|;|&&|\|\||(?<![|>])\|(?!\|)/).map((s) => s.trim().replace(/^(?:do|then|else|time|nohup|exec)\s+/, '').replace(/^\$\w+\s*=\s*/, '').trim()).filter(Boolean);
const isCheck = (s, sig) => !READER.test(s) && !isReaderStatement(s) && (RUNNER.test(s) || WRAPPED_SPEC.test(s) || SPEC_ARG.test(s) || KIT_RUN.test(s) || SUITE.test(s) || [...sig.runner, ...sig.suite].some((re) => re.test(s)));
// Plan 100 review: kept as at base 9477232d so same_proof_same_head and suite_runs_per_head stay comparable for historical runs;
// after plan 099 a bare `npm test` or `npx jest` is not a suite here (TESTS_NOTE).
const isSuite = (s, sig) => !READER.test(s) && (SUITE.test(s) || sig.suite.some((re) => re.test(s)));

// --- Plan 097 slice 4: test calls and minutes by kind ----------------------------------------------------------------------
// Derived from the calls the counters already read; no new record. A call is one execution of the first test statement it
// holds (a call with several runners is counted once, as the measurement of plan 097 did). The kinds: e2e; targeted (a test
// file, a name pattern or the tests related to a change); module (a runner with one config folder); suite (`verify.mjs suite`,
// the machine's bound full suite, or a runner with no scope: `npm test`, `npx jest`); typecheck; lint; batch (`verify.mjs checks`, runs before plan 099 only: the change's
// checks in one call). A command whose output goes to a file classifies like any other: the redirect is not part of it.
export const TESTS_NOTE = 'the batch kind is `verify.mjs checks` and is not available for runs after plan 099 (it reads zero there, not a measure): a direct e2e command is e2e, a runner with no scope is suite in tests_by_kind (suite_runs_per_head and same_proof_same_head keep their base 9477232d recognition, so a bare `npm test` after plan 099 is not counted there), and targeted, module, typecheck and lint classify the same before and after';
export const TEST_KINDS = ['e2e', 'targeted', 'module', 'suite', 'typecheck', 'lint', 'batch'];
const TEST_READER = /^(?:Test-Path|Get-ChildItem|Write-Error|printf|cat|head|tail|sed|grep|rg|ls|wc|echo|type|find|awk|cut|sort|Get-Content|Select-String|Write-Output|Write-Host|git|gh|cd|Set-Location|export|\$env:|#)\b/i;
const E2E_RUN = /\bnx\s+(?:e2e\b|run\s+[\w-]*e2e)|\bnx\s+(?:affected|run-many)\b.*(?:-t|--targets?)[= ]?\S*e2e|\bplaywright\s+test\b|\brun(?:-pw)?\.ps1\b|\be2e-one\.ps1\b|\bcypress\s+run\b|\.spec\.ts\b.*\b(?:e2e|kit)\b|\be2e-kit\b.*\.spec\.|\bnode\s+"?(?:[^\s"]*[\\\/])?scripts[\\\/]+run\.mjs\b|^(?:\w+=\S*\s+)*(?:npm|yarn|pnpm)\s+run\s+run(?=\s|$)/;
const UNIT_RUN = /\b(?:jest|vitest)\b|\bnx\s+(?:run\s+[\w:-]+:test|test|affected|run-many)\b|\b(?:npm|yarn|pnpm)\s+(?:run\s+)?test\b/;
const testStatements = (cmd) => stripCmd(cmd).replace(/@'[\s\S]*?'@/g, "''")
  .split(/\n|;|&&|\|\||(?<![|>])\|(?!\|)/).map((s) => s.trim().replace(/^(?:do|then|else|time|nohup|exec|&)\s+/, '').trim()).filter(Boolean);

/** The kind of one shell statement, or null when it runs no test, typecheck or lint. `sig.suite`: the machine's bound suite. */
export function testKind(stmt, sig = NO_SIG) {
  const s = String(stmt).trim();
  if (!s || TEST_READER.test(s)) return null;
  if (/verify\.mjs["']?\s+suite(?!\s+record)/.test(s) || (sig.suite ?? []).some((re) => re.test(s))) return 'suite';
  if (/verify\.mjs["']?\s+checks\b/.test(s)) return 'batch';
  if (E2E_RUN.test(s) && !/--list\b/.test(s)) return 'e2e';
  if (UNIT_RUN.test(s) && !/\bnx\b.*\b(?:e2e|lint|build)\b/.test(s)) {
    if (/--findRelatedTests|--related\b/.test(s)) return 'targeted';
    const nxWide = /\bnx\s+(?:run-many|affected)\b/.test(s); // there `-t` is nx's target, not a test name
    if (/\.(?:test|spec)\.[tj]sx?|--testPathPattern|--testNamePattern/.test(s) || (!nxWide && /\s-t\s/.test(s))) return 'targeted';
    if (/\bnx\s+affected\b/.test(s)) return 'module'; // the projects a change affects (plan 097 S5 review 10)
    if (nxWide || !/--config|--rootDir|--selectProjects|\bnx\s+(?:run\s+)?[\w-]+:?test|\bnx\s+test\s+\S|\$\w+\s*(?:>|$)/.test(s)) return 'suite';
    return 'module';
  }
  if (/\btsc\b/.test(s)) return 'typecheck';
  if (/\beslint\b|\bnx\b.*\blint\b/.test(s)) return 'lint';
  return null;
}

/** What a Bash or PowerShell call executes: the costliest kind among its test statements (`tsc && playwright test` is e2e;
 *  plan 097 S5 review 10) and, for an e2e one, its `--repeat-each` count (1 when absent). Null when the call runs no test. */
const KIND_COST = ['e2e', 'suite', 'batch', 'module', 'targeted', 'typecheck', 'lint'];
function bestTest(cmd, sig) {
  let best = null;
  for (const s of testStatements(cmd)) {
    const kind = testKind(s, sig);
    if (!kind || (best && KIND_COST.indexOf(kind) >= KIND_COST.indexOf(best.kind))) continue;
    best = { kind, rep: kind === 'e2e' ? Number(/--repeat-each[= ](\d+)/.exec(s)?.[1] ?? 1) : 1, stmt: s };
  }
  return best;
}
export function testExecution(cmd, sig = NO_SIG) {
  const b = bestTest(cmd, sig);
  return b && { kind: b.kind, rep: b.rep };
}
/** A statement as the same proof: output paths, redirections and `*OUT*=` variables are not part of what is proved. */
const proofKey = (s) => s.replace(/\s\d?>>?\s*\S+|\s2>&1|\s&>\s*\S+/g, ' ').replace(/\b\w*OUT\w*=\S+/g, '').replace(/--(?:output|outputFile|out|log)[\w-]*[= ]\S+/g, '').replace(/\s+/g, ' ').trim();
const underTree = (p, tree) => { const x = slash(p); return !tree || x === tree || x.startsWith(`${tree}/`); };
/** The folder a call works in: its last `cd` or `git -C` target, else the entry's cwd. */
function treeOf(c) {
  let t = c.cwd;
  for (const m of String(c.input?.command ?? '').matchAll(/(?:\bcd|Set-Location|pushd)\s+(?:-Path\s+)?("[^"]+"|'[^']+'|[^\s;&|)]+)|\bgit\s+-C\s+("[^"]+"|'[^']+'|\S+)/g)) {
    const d = drive((m[1] ?? m[2]).replace(/^["']|["']$/g, ''));
    t = ABS.test(d) ? d : `${t}/${d}`;
  }
  return slash(t).replace(/\/+$/, '');
}
/** A background call: asked for, or moved there by the harness after its timeout (a notification names it either way). */
const isBg = (c) => c.input?.run_in_background === true || c.bgEnd !== undefined;
const durMin = (c) => Math.max(0, ((isBg(c) && c.bgEnd ? c.bgEnd : c.end ?? c.ts) - c.ts) / 60000);
/** Exit code of a call: 0, a number, or null (a background call that never reported). */
function exitOf(c) {
  if (isBg(c)) { if (!c.bgEnd) return null; const m = /exit code (\d+)/i.exec(c.bgText ?? ''); return m ? Number(m[1]) : c.bgStatus && c.bgStatus !== 'completed' ? 1 : 0; }
  const m = /^Exit code:? (\d+)/m.exec(c.text); return m ? Number(m[1]) : c.err ? 1 : 0;
}
const denialOf = (c) => (c.err && DENIAL.test(c.text) ? { kind: 'hook', reason: c.text.replace(DENIAL, '') } : c.err && REFUSAL.test(c.text.slice(0, 400)) ? { kind: 'tool', reason: c.text.replace(/^Exit code:? \d+\s*/, '') } : null);
const synth = (c) => JSON.stringify({ timestamp: new Date(c.ts).toISOString(), cwd: c.cwd, message: { content: [{ type: 'tool_use', name: c.name, input: c.input }] } });

/** The state changes of a session in time order: edits of tracked work (the tools, or a shell command that may write) and
 *  commands that move HEAD. A check's own redirect and a refused call change nothing. */
function changeTimeline(calls) {
  const ev = [];
  for (const c of calls) {
    if (c.denied) continue;
    if (EDIT_TOOLS.has(c.name)) { for (const e of transcriptEdits([synth(c)])) ev.push({ ts: c.ts, path: e.path }); continue; }
    if (c.cmd === null) continue;
    if (!c.check.length) for (const e of transcriptEdits([synth(c)])) ev.push({ ts: c.ts, path: e.path });
    if (HEAD_MOVE.test(stripCmd(c.cmd))) ev.push({ ts: c.ts, head: true, tree: c.tree });
  }
  return ev;
}
const changes = (tree) => (e) => (e.head ? !tree || e.tree === tree : e.path === '(shell)' || underTree(e.path, tree) || KIT.test(slash(e.path)));

// --- Plan 098: established results run again --------------------------------------------------------------------------------
// `established_reruns`: test executions that re-establish a result already on record at the same state (plan 098 T-B3). A state
// is the tree the command works in, unchanged since the earlier execution (no edit under it, no kit edit, no HEAD move: the
// same timeline `same_proof_same_head` reads). Two kinds, over e2e and targeted executions that name a test:
//   base_rerun   a test run again in a base tree after it was red there, same command or same test file, nothing changed in that
//                tree between. Every execution of the call counts (`--repeat-each N` is N).
//   head_repeat  a test that was red at a base and never green there (a base red seen with no green is deterministic, plan 098
//                T-B2), run again outside a base tree at one unchanged state after a green run of it: each later call counts its
//                executions, and the first green call counts its `--repeat-each` beyond the first. A base red is one the
//                transcript shows (a red run in a base tree) or one the run's G1 record holds (`evidence/G1.md`, `Test:` file,
//                `Result: k/k` red), counted only for executions after that file was last written.
// Blind spots (the count is a lower bound for the first two and may over-count for the last):
//   - a base is recognised by the folder a command works in (a folder named `...-base-<sha>`, `base`, or `$...BASE...`); a spec
//     run from the e2e kit against a base stack served from another folder looks like a run at HEAD, and a `verify.mjs checks`
//     call, whose base run leaves no line in the transcript, is not seen at all (over the 71-run base only 7 of 1,320 e2e and
//     targeted calls work in a base folder, so `base_rerun` is near zero by construction: the base reruns that cost most run
//     inside verify.mjs and need a record the tool writes, not a transcript);
//   - a red is a non-zero exit, so a red from the spec itself (a locator, a timeout, a setup error) counts as the base red
//     although plan 098 T-B2 says it establishes nothing; a test copied into a base tree by a shell edit resets the state;
//   - a ticket that reports the defect as intermittent (plan 098 D4) is not known here, and `head_repeat` overlaps the passing
//     reruns `same_proof_same_head` counts: the two are never added.
export const ESTABLISHED_NOTE = 'test executions at a state whose result is already on record: a base test run again after its red, and repeats at one HEAD of a test red at the base (seen in a base tree or on record in G1) and never green there; lower bound for what runs outside the tree it names (e2e specs against a base stack, verify.mjs base runs), over-count where a red came from the spec itself or the ticket reports the defect as intermittent; overlaps same_proof_same_head, never added to it; not read from the batch records or evidence/final.md rows, where a verify.mjs base run is recorded: a transcript shows none of them, and for runs after plan 099 (no verify.mjs, no such records) that part is not available';
const TEST_PATH = /[\w.@$:/\\~-]*[\w-]\.(?:spec|test|cy)\.[cm]?[tj]sx?\b/g;
const BASE_TREE = /(?:^|[\/\\])[^\/\\]*[-_.]base(?:[-_.][0-9a-f]{6,})?(?=[\/\\]|$)|[\/\\]base(?=[\/\\]|$)|\$\{?\w*BASE\w*\}?/i;
/** Each e2e or targeted execution of a session that ended: when, its call's exit, the tree, its state (the number of changes of
 *  that tree before it: two executions of one tree with one number ran at one state), whether the tree is a base, the command
 *  as a proof and the test files it names. */
function testExecs(calls, tl, sig) {
  const out = [];
  for (const c of calls) {
    if (c.cmd === null || c.denied) continue;
    const b = bestTest(c.cmd, sig);
    const code = b ? exitOf(c) : null;
    if (!b || (b.kind !== 'e2e' && b.kind !== 'targeted') || code === null) continue;
    out.push({ ts: c.ts, rep: b.rep, code, tree: c.tree, base: BASE_TREE.test(c.tree), key: proofKey(b.stmt), minutes: durMin(c),
      state: tl.filter((e) => e.ts < c.ts && changes(c.tree)(e)).length, paths: [...new Set((b.stmt.match(TEST_PATH) ?? []).map((p) => path.posix.basename(slash(p))))] });
  }
  return out;
}
/** The reruns among a session's executions (`execs` of `testExecs`), each { ts, why, executions, minutes }. `seeds`: base reds on
 *  record from the run's G1 ({ ts, name }: a test file red at the base, from when it is on record). */
function establishedReruns(execs, seeds = []) {
  const same = (a, b) => a.key === b.key || a.paths.some((p) => b.paths.includes(p));
  const unchanged = (a, b) => a.tree === b.tree && a.state === b.state;
  const out = []; const reds = []; const greens = []; const headGreen = [];
  for (const x of execs) {
    if (x.base) {
      const prior = reds.find((r) => same(r, x) && unchanged(r, x));
      if (prior) out.push({ ts: x.ts, why: 'base_rerun', executions: x.rep, minutes: x.minutes });
      else if (x.code !== 0) reds.push(x);
      if (x.code === 0) greens.push(x);
      continue;
    }
    const known = reds.some((r) => same(r, x)) || seeds.some((s) => s.ts < x.ts && x.paths.includes(s.name));
    if (!known || greens.some((g) => same(g, x))) continue;
    const prior = headGreen.find((g) => same(g, x) && unchanged(g, x));
    if (prior) out.push({ ts: x.ts, why: 'head_repeat', executions: x.rep, minutes: x.minutes });
    else if (x.code === 0) {
      headGreen.push(x);
      if (x.rep > 1) out.push({ ts: x.ts, why: 'head_repeat', executions: x.rep - 1, minutes: (x.minutes * (x.rep - 1)) / x.rep });
    }
  }
  return out;
}
/** The batch calls of a session (`verify.mjs checks` with `--specs`, `--e2e`, `--final` or `--only-failed`), one per statement. */
function batchCalls(calls, sig) {
  const out = [];
  for (const c of calls) {
    if (c.cmd === null || c.denied) continue;
    for (const s of testStatements(c.cmd)) {
      if (testKind(s, sig) !== 'batch' || !/--(?:specs|e2e|final|only-failed)\b/.test(s)) continue;
      const repo = /--repo[= ]\s*(\S+)/.exec(s)?.[1]?.replace(/^["']|["']$/g, '') ?? null;
      out.push({
        ts: c.ts, end: isBg(c) && c.bgEnd ? c.bgEnd : c.end ?? c.ts, repo: repo && !repo.startsWith('$') ? repo : null,
        mode: /--final\b/.test(s) ? 'final' : /--only-failed\b/.test(s) ? 'only-failed' : 'batch', spec_runs: Number(/--spec-runs[= ](\d+)/.exec(s)?.[1] ?? 1),
      });
    }
  }
  return out;
}

/** Plan 100 S2: the e2e invocations of a session, one per statement (`playwright test`, the kit's `scripts/run.mjs`, `npm run run`),
 *  the direct equivalent of a `verify.mjs checks` batch once plan 099 removes it: the spec files it names, its `--repeat-each`
 *  count and, by construction, one runner start. */
function directCalls(calls, sig) {
  const out = [];
  for (const c of calls) {
    if (c.cmd === null || c.denied) continue;
    for (const s of testStatements(c.cmd)) {
      if (testKind(s, sig) !== 'e2e') continue;
      out.push({ ts: c.ts, specs: [...new Set((s.match(TEST_PATH) ?? []).map((p) => path.posix.basename(slash(p))))], spec_runs: Number(/--repeat-each[= ](\d+)/.exec(s)?.[1] ?? 1) });
    }
  }
  return out;
}

/** Plan 075 slice 1: the counters of one transcript (main thread and subagents), as time-stamped items that a run window
 *  apportions (`weigh`). `sig`: the machine's signatures on top of the generic ones. */
export function analyseSession(file, sig = NO_SIG) {
  const { calls, notes, owner } = sessionCalls(file);
  for (const c of calls) {
    c.cmd = c.name === 'Bash' || c.name === 'PowerShell' ? String(c.input?.command ?? '') : null;
    c.denied = denialOf(c);
    c.tree = treeOf(c);
    c.stmts = c.cmd === null ? [] : statements(c.cmd);
    c.check = c.stmts.filter((s) => isCheck(s, sig));
    c.suite = c.stmts.some((s) => isSuite(s, sig));
  }
  const tl = changeTimeline(calls);
  const out = { id: path.basename(file, '.jsonl'), same: [], owner };
  // 1. same_proof_same_head: an equal check, after a passing one, with nothing changed in its tree between them
  const seen = new Map();
  for (const c of calls) {
    if (!c.check.length || c.denied) continue;
    const key = `${c.tree}|${c.check.map(proofKey).join(' ;; ')}`;
    const prior = seen.get(key);
    if (prior && !tl.some((e) => e.ts > prior.ts && e.ts < c.ts && changes(c.tree)(e))) out.same.push({ ts: c.ts, first: prior.ts, again: c.ts, class: c.suite ? 'suite' : 'check', minutes: durMin(c) });
    if (exitOf(c) === 0) seen.set(key, c);
  }
  // 1b. plan 097 slice 4: each test execution with its kind, minutes and `--repeat-each` count (a refused call ran nothing)
  out.tests = calls.flatMap((c) => { const x = c.cmd !== null && !c.denied ? testExecution(c.cmd, sig) : null; return x ? [{ ts: c.ts, agent: c.agent, kind: x.kind, rep: x.rep, minutes: durMin(c) }] : []; });
  // 1c. plan 098: established results run again, and the batch calls (their records are joined per run, `batchCounts`)
  out.execs = testExecs(calls, tl, sig);
  out.batches = batchCalls(calls, sig);
  out.direct = directCalls(calls, sig);
  // 2. refused_calls: a hook denial or a tool refusal, with the seconds to the agent's next call
  out.refused = [];
  const byAgent = new Map();
  for (const c of calls) byAgent.set(c.agent, [...(byAgent.get(c.agent) ?? []), c]);
  for (const list of byAgent.values()) list.forEach((c, i) => {
    if (!c.denied) return;
    const next = list[i + 1];
    out.refused.push({ ts: c.ts, kind: c.denied.kind, signature: c.denied.reason.replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().slice(0, 80), mention_only: c.denied.kind === 'hook' && c.cmd !== null && !c.check.length, next_s: next ? Math.round((next.ts - (c.end ?? c.ts)) / 1000) : null });
  });
  // 3. suite_runs_per_head: a suite run is a suite call that ran; its HEAD is its tree and the commits made in it before
  out.suites = [];
  const nth = new Map(); const last = new Map();
  for (const c of calls.filter((x) => x.suite && !x.denied)) {
    const head = `${c.tree}#${tl.filter((e) => e.head && e.tree === c.tree && e.ts < c.ts).length}`;
    const n = nth.get(head) ?? 0;
    out.suites.push({ ts: c.ts, end: isBg(c) && c.bgEnd ? c.bgEnd : c.end ?? c.ts, minutes: durMin(c), head, nth: n, after_refusal: n > 0 && calls.some((r) => r.suite && r.denied && r.tree === c.tree && r.ts > last.get(head).ts && r.ts < c.ts && durMin(r) * 60 < 5) });
    nth.set(head, n + 1); last.set(head, c);
  }
  // 4. stack_starts_and_idle: a server started in the background, until it is stopped, ended on its own, or last used
  out.stacks = []; out.stack_iv = [];
  const isStart = (c) => c.cmd !== null && !c.check.length && !c.denied && (isBg(c) || /Start-Process|nohup|\bstart\s+\/b/i.test(c.cmd)) && c.stmts.some((s) => !READER.test(s) && (STACK_START.test(s) || sig.stack.some((re) => re.test(s))));
  const stops = calls.filter((c) => !c.denied && (c.name === 'TaskStop' || c.name === 'KillShell' || (c.cmd !== null && c.stmts.some((s) => STACK_STOP.test(s)))));
  const uses = calls.filter((c) => !c.denied && !isStart(c) && (c.check.length || /^mcp__browser__/i.test(c.name) || (sig.browser ?? []).some((re) => re.test(c.name))) && LOCAL_TARGET.test(JSON.stringify(c.input)));
  const starts = calls.filter(isStart);
  starts.forEach((s, i) => {
    const stop = stops.find((x) => x.ts > s.ts);
    const ended = isBg(s) && s.bgEnd && (!stop || s.bgEnd < stop.ts) ? s.bgEnd : null;
    const horizon = ended ?? stop?.ts ?? Infinity;
    const readyAt = Math.min(...[...calls.filter((x) => x !== s && !x.err && x.end > s.ts && x.end <= horizon && READY.test(x.text)).map((x) => x.end), ...notes.filter((n) => n.ts > s.ts && n.ts <= horizon && READY.test(n.text)).map((n) => n.ts)]);
    const used = uses.filter((u) => u.ts > s.ts && u.ts <= horizon);
    const lastUse = used.length ? Math.max(...used.map((u) => u.end ?? u.ts)) : null;
    const ready = Number.isFinite(readyAt) ? readyAt : null;
    const end = ended ?? stop?.ts ?? lastUse ?? s.ts;
    out.stacks.push({
      ts: s.ts, head: `${s.tree}#${tl.filter((e) => e.head && e.tree === s.tree && e.ts < s.ts).length}`, crashed: ended !== null && exitOf(s) !== 0,
      restart: starts.slice(0, i).some((p) => p.tree === s.tree && s.ts - p.ts <= 15 * 60000 && !stops.some((x) => x.ts > p.ts && x.ts < s.ts)),
      start_to_ready: ready === null ? null : (ready - s.ts) / 60000, ready_to_first_use: ready !== null && used.length ? (used[0].ts - ready) / 60000 : null,
      last_use_to_stop: lastUse !== null && stop && !ended ? (stop.ts - lastUse) / 60000 : null,
    });
    out.stack_iv.push([s.ts, end]);
  });
  // 5. wait_ended_by_timeout: a monitor that expired, or a wait loop (a sleeping until/while) that ended with no match
  out.waits = [];
  for (const n of notes) { const m = /Monitor[\s\S]*?expired after (\d+)m/i.exec(n.text); if (m) out.waits.push({ ts: n.ts, kind: 'monitor_expired', minutes: Number(m[1]) }); }
  for (const c of calls) {
    if (c.cmd === null || c.denied || !WAIT_LOOP.test(stripCmd(c.cmd)) || !SLEEP.test(stripCmd(c.cmd))) continue;
    const bg = isBg(c);
    if (bg ? c.bgEnd && (exitOf(c) !== 0 || /No matches found/i.test(c.bgText)) : exitOf(c) !== 0 || /No matches found/i.test(c.text)) out.waits.push({ ts: bg ? c.bgEnd : c.end ?? c.ts, kind: 'loop_no_match', minutes: durMin(c) });
  }
  // 6. the machine's side: this session's heavy intervals (suites, stack lifetimes), its memory failures and when it was active
  out.suite_iv = out.suites.map((s) => [s.ts, s.end]);
  out.calls_ts = calls.map((c) => c.ts);
  out.mem = [];
  const memory = [...GENERIC_MEMORY, ...sig.memory];
  const memHit = (t) => memory.map((re) => re.exec(t)).find(Boolean)?.[0].toLowerCase().slice(0, 40);
  for (const c of calls) { if (c.cmd === null && c.name !== 'Monitor') continue; const h = memHit(c.text); if (h) out.mem.push({ ts: c.end ?? c.ts, sig: h }); }
  for (const n of notes) { const h = memHit(n.text); if (h) out.mem.push({ ts: n.ts, sig: h }); }
  return out;
}

/** The transcripts of the machine (every folder under the transcripts root) written to since `since`, other than the given
 *  sessions: the sessions that may have run beside a run. */
function machineAnalyses(root, since, ownIds) {
  const out = [];
  for (const slug of dirs(root)) {
    for (const f of fs.readdirSync(path.join(root, slug))) {
      if (!f.endsWith('.jsonl') || ownIds.includes(f.slice(0, -6))) continue;
      const p = path.join(root, slug, f);
      try { if (fs.statSync(p).mtimeMs >= since) out.push(p); } catch { /* gone */ }
    }
  }
  return out;
}

/** The pieces of a run's window over one session, cut where a run sharing the session starts or ends, each with the number
 *  of runs live in it (`k`): what a counter's items inside it are divided by (the plan 052 apportioning). */
function windowPieces(start, end, others) {
  const cuts = [...new Set([start, end, ...others.flatMap((o) => [o.start, o.lastMs]).filter((t) => t > start && t < end)])].sort((a, b) => a - b);
  const pairs = cuts.length < 2 ? [[start, end]] : cuts.slice(0, -1).map((a, i) => [a, i === cuts.length - 2 ? cuts[i + 1] : cuts[i + 1] - 1]);
  return pairs.map(([a, b]) => ({ a, b, k: 1 + others.filter((o) => o.start <= (a + b) / 2 && o.lastMs >= (a + b) / 2).length }));
}
const weigher = (pieces) => (t) => { const p = pieces.find((x) => t >= x.a && t <= x.b); return p ? 1 / p.k : 0; };
const r1 = (x) => Math.round(x * 10) / 10;

/** 8. The subject's size from git: per repository of the run (state `repos.<name>.{base, worktree}`), the files and lines
 *  changed from the base to HEAD. Reported beside a comparison, never a cap. Null when the run gives no repo and base. */
export function subjectSize(state) {
  const out = {};
  for (const [name, r] of Object.entries(state.repos ?? {})) {
    if (!r?.base || !r?.worktree) continue;
    const g = spawnSync('git', ['-C', String(r.worktree), 'diff', '--numstat', String(r.base), 'HEAD'], { encoding: 'utf8', windowsHide: true, timeout: 10000 });
    if (g.status !== 0) continue;
    let files = 0; let added = 0; let removed = 0;
    for (const l of g.stdout.split('\n')) { const m = /^(\d+|-)\t(\d+|-)\t/.exec(l); if (m) { files++; added += Number(m[1]) || 0; removed += Number(m[2]) || 0; } }
    out[name] = { files, added, removed };
  }
  return Object.keys(out).length ? out : null;
}

/** 7. Owner turns between each waiting gate and its answer line (the one for its sheet, else the next answer), beyond the
 *  first: more than one turn means the owner was asked or asked again before the gate was answered. Counts turns, never
 *  reads them. A gate with no answer line has no count (null). */
function ownerTurnsPerGate(entries, turns) {
  const timed = entries.filter((e) => !Number.isNaN(ms(e.ts)) && e.late !== true);
  const gates = timed.filter((e) => e.kind === 'gate' && e.result === 'waiting').map((g) => {
    const after = timed.filter((e) => e.kind === 'answer' && ms(e.ts) >= ms(g.ts));
    const ans = after.find((e) => e.sheet === g.id) ?? after[0];
    const n = ans ? turns.filter((t) => t > ms(g.ts) && t <= ms(ans.ts)).length : null;
    return { gate: g.id ?? null, turns: n, beyond_first: n === null ? null : Math.max(0, n - 1) };
  });
  return { gates, beyond_first: gates.reduce((n, g) => n + (g.beyond_first ?? 0), 0) };
}

/** 6. Heavy jobs (suites, stack lifetimes) of the run's sessions that overlap another session's of the machine inside the
 *  window [from, to], with the memory failures inside the overlaps; and whether another session was active at all. */
function machineOverlap(parts, { others = [], from, to }) {
  const own = parts.flatMap(({ a, weigh }) => [...a.suite_iv, ...a.stack_iv].map(([s, e]) => ({ s: Math.max(s, from), e: Math.min(e, to), weigh })));
  const mem = new Map(); let pairs = 0; let minutes = 0; const sessions = new Set();
  for (const o of others) {
    for (const [os, oe] of [...o.suite_iv, ...o.stack_iv]) for (const x of own) {
      const lo = Math.max(x.s, os); const hi = Math.min(x.e, oe);
      if (!(hi > lo) || x.weigh(lo) === 0) continue;
      pairs += x.weigh(lo); minutes += (x.weigh(lo) * (hi - lo)) / 60000; sessions.add(o.id);
      for (const m of [...o.mem, ...parts.flatMap(({ a }) => a.mem)]) if (m.ts >= lo - 60000 && m.ts <= hi + 60000) mem.set(`${m.ts}|${m.sig}`, m.sig);
    }
  }
  const bySig = {}; for (const s of mem.values()) bySig[s] = (bySig[s] ?? 0) + 1;
  const active = others.filter((o) => o.calls_ts.some((t) => t >= from && t <= to));
  return {
    heavy_overlap_machine: { pairs: r1(pairs), minutes: r1(minutes), sessions: sessions.size, memory_failures: Object.entries(bySig).map(([signature, count]) => ({ signature, count })) },
    parallel_sessions: active.length > 0, parallel_session_count: active.length,
  };
}

/** The counters of one run: `parts` = [{a: analysis, weigh}] per session transcript of the run; `machine`: the other
 *  sessions' analyses and the window, for the counters that look beside the run. */
export function runCounters(parts, machine = null, entries = []) {
  const sum = (items, f) => items.reduce((n, i) => n + i.w * f(i.x), 0);
  const inWin = (pick) => parts.flatMap(({ a, weigh }) => pick(a).map((x) => ({ x, w: weigh(x.ts), id: a.id })).filter((i) => i.w > 0));
  const iso = (t) => new Date(t).toISOString();
  const same = inWin((a) => a.same);
  const refused = inWin((a) => a.refused);
  const bySig = new Map();
  for (const i of refused) { const k = `${i.x.kind}|${i.x.mention_only}|${i.x.signature}`; bySig.set(k, [...(bySig.get(k) ?? []), i]); }
  const suites = inWin((a) => a.suites);
  // A HEAD here is `<tree>#<commits made in the session before the run>`: it is a session's own count, not a SHA, so a suite
  // rerun at the same HEAD by a resumed session (a new transcript, the count restarts) cannot be told from a first run.
  const med1 = (xs) => { const m = median(xs, false); return m === null ? null : r1(m); }; // a zero median stays zero
  const heads = new Map();
  for (const i of suites) heads.set(`${i.id}|${i.x.head}`, [...(heads.get(`${i.id}|${i.x.head}`) ?? []), i]);
  const extra = suites.filter((i) => i.x.nth > 0);
  const stacks = inWin((a) => a.stacks);
  const stackHeads = new Map();
  for (const i of stacks) stackHeads.set(`${i.id}|${i.x.head}`, [...(stackHeads.get(`${i.id}|${i.x.head}`) ?? []), i]);
  const waits = inWin((a) => a.waits);
  return {
    same_proof_same_head: { count: r1(sum(same, () => 1)), minutes: r1(sum(same, (x) => x.minutes)), pairs: same.map(({ x }) => ({ class: x.class, first: iso(x.first), again: iso(x.again), minutes: r1(x.minutes) })) },
    refused_calls: {
      total: r1(sum(refused, () => 1)), mention_only: r1(sum(refused.filter((i) => i.x.mention_only), () => 1)),
      signatures: [...bySig.values()].map((l) => ({ signature: l[0].x.signature, kind: l[0].x.kind, mention_only: l[0].x.mention_only, count: r1(sum(l, () => 1)), sessions: new Set(l.map((i) => i.id)).size, seconds_to_next: median(l.map((i) => i.x.next_s), false) })).sort((p, q) => q.count - p.count),
    },
    suite_runs_per_head: {
      runs: r1(sum(suites, () => 1)), heads: heads.size, extra_runs: r1(sum(extra, () => 1)), extra_minutes: r1(sum(extra, (x) => x.minutes)), extra_after_refusal: r1(sum(extra.filter((i) => i.x.after_refusal), () => 1)),
      per_head: [...heads.values()].map((l) => ({ runs: r1(sum(l, () => 1)), minutes: r1(sum(l, (x) => x.minutes)), first: iso(Math.min(...l.map((i) => i.x.ts))) })),
    },
    stack_starts_and_idle: {
      starts: r1(sum(stacks, () => 1)), heads: stackHeads.size, max_starts_per_head: Math.max(0, ...[...stackHeads.values()].map((l) => l.length)),
      restarts_after_crash: r1(sum(stacks.filter((i) => i.x.restart), () => 1)), crashed: r1(sum(stacks.filter((i) => i.x.crashed), () => 1)),
      start_to_ready_min: med1(stacks.map((i) => i.x.start_to_ready)), ready_to_first_use_min: med1(stacks.map((i) => i.x.ready_to_first_use)), last_use_to_stop_min: med1(stacks.map((i) => i.x.last_use_to_stop)),
    },
    wait_ended_by_timeout: { count: r1(sum(waits, () => 1)), minutes: r1(sum(waits, (x) => x.minutes)), items: waits.map(({ x }) => ({ kind: x.kind, minutes: r1(x.minutes), at: iso(x.ts) })) },
    ...(machine ? machineOverlap(parts, machine) : {}),
    owner_turns_per_gate: ownerTurnsPerGate(entries, parts.flatMap(({ a }) => a.owner)),
  };
}

/** Plan 097 slice 4: a run's test calls and minutes by kind, and the repeat multiplier of its e2e calls, from the same parts
 *  as `runCounters` (a call of a session shared with another run is apportioned). `tests_repeat`: e2e calls against the
 *  executions they stand for (`--repeat-each N` runs each test N times), and the calls and minutes that repeated. */
export function testCounts(parts) {
  const items = parts.flatMap(({ a, weigh }) => (a.tests ?? []).map((x) => ({ x, w: weigh(x.ts) })).filter((i) => i.w > 0));
  const sum = (list, f) => r1(list.reduce((n, i) => n + i.w * f(i.x), 0));
  const kind = (k) => items.filter((i) => i.x.kind === k);
  const e2e = kind('e2e'); const rep = e2e.filter((i) => i.x.rep > 1);
  return {
    tests_by_kind: { ...Object.fromEntries(TEST_KINDS.map((k) => [k, { calls: sum(kind(k), () => 1), minutes: sum(kind(k), (x) => x.minutes) }])), total: { calls: sum(items, () => 1), minutes: sum(items, (x) => x.minutes) }, note: TESTS_NOTE },
    tests_repeat: {
      e2e_calls: sum(e2e, () => 1), e2e_executions: sum(e2e, (x) => x.rep), repeat_calls: sum(rep, () => 1), repeat_executions: sum(rep, (x) => x.rep), repeat_minutes: sum(rep, (x) => x.minutes),
      repeat_each: [...new Set(rep.map((i) => i.x.rep))].sort((p, q) => p - q),
    },
  };
}

/** Plan 098: a run's established reruns (see `establishedReruns`), from the same parts as `testCounts` (apportioned alike). */
export function establishedCounts(parts, seeds = []) {
  const items = parts.flatMap(({ a, weigh }) => establishedReruns(a.execs ?? [], seeds).map((x) => ({ x, w: weigh(x.ts) })).filter((i) => i.w > 0));
  const sum = (list, f) => r1(list.reduce((n, i) => n + i.w * f(i.x), 0));
  const of = (why) => { const l = items.filter((i) => i.x.why === why); return { calls: sum(l, () => 1), executions: sum(l, (x) => x.executions), minutes: sum(l, (x) => x.minutes) }; };
  return { executions: sum(items, (x) => x.executions), calls: sum(items, () => 1), minutes: sum(items, (x) => x.minutes), base_rerun: of('base_rerun'), head_repeat: of('head_repeat'), note: ESTABLISHED_NOTE };
}

// Plan 098 (W1, D5): runner starts per batch. A batch call is one `verify.mjs checks` call with `--specs`, `--e2e`, `--final` or
// `--only-failed`. Its specs come from the run's own record of it (`evidence/proof-batches.jsonl`: each spec with its `via`; the
// e2e runner runs `e2e` and `kit` specs, the test runner the `test` ones), joined to the call by time (the record written inside
// the call, else the latest call before it, because a batch started with `nohup ... &` returns at once). `specs` are the specs that
// ran; a spec the record marks reused (`reused`, from an earlier batch) is counted in `reused` and never in `specs` or
// `per_spec_starts`. The runner starts come only from a `runner_starts` object the record holds (`{ e2e, test, kit? }`, written by
// a tool that shares a runner start; a `kit` start is an e2e runner start and is added to `e2e`); a record
// with none gives null and says why, never a guess. `per_spec_starts` is what a tool that starts the runner once per spec and
// per `--spec-runs` repeat makes (the tool before plan 098), an upper bound when a spec row did not run. Blind spots: a call that
// wrote no record (a malformed call, a refusal) or whose record is gone has no specs; a call joined to the wrong record when two
// batches of one run overlap in time.
export const BATCH_NOTE = 'specs that ran (reused ones counted apart) from the run\'s proof-batches record joined to the call by time; runner_starts only where the record holds it (null otherwise, with the reason); per_spec_starts is what one start per spec run would make, an upper bound; a call with no record has no specs; the record exists only for runs that called verify.mjs: it is not available for runs after plan 099 (calls, specs and runner_starts here read zero or null there, which is not a measure), and `direct` holds the e2e invocations of those runs, read from the transcript';
// Plan 100 S2: after plan 099 no tool writes a batch record, so the e2e invocations are read from the transcript: each playwright
// or other e2e runner call, the kit's `scripts/run.mjs` or `npm run run`, with the spec files its command line names (a run that
// names none, by a pattern or a project, has no specs) and one runner start. Blind spots: a spec list read from a file or a
// variable is not seen; a call that failed to start is still a start; a runner that starts once per spec in a wrapper is one here.
export const DIRECT_NOTE = 'e2e invocations read from the transcript (verify.mjs is gone after plan 099): one runner start each, the specs its command line names (none when it names a pattern or a project, a list read from a file is not seen), per_spec_starts what a tool starting once per spec and repeat would make; the same measure before 099 only for the verify.mjs batches above';
/** The base reds on record in the run's G1 (`evidence/G1.md`): the test file of its `Test:` line, when `Result: k/k` says every
 *  run was red, stamped with the file's last write. [] when there is no G1, no such line or a red that was not k of k. */
export function g1Seeds(dir) {
  const f = path.join(dir, 'evidence', 'G1.md');
  const text = readText(f);
  if (text === null) return [];
  const test = /^[-*\s]*Test:\s*([^\n]*)/im.exec(text)?.[1] ?? '';
  const name = /([\w.-]+\.(?:spec|test|cy)\.[cm]?[tj]sx?)\b/.exec(test)?.[1]?.toLowerCase();
  const res = /Result:\s*(\d+)\s*\/\s*(\d+)/.exec(text);
  if (!name || !res || Number(res[1]) < 1 || res[1] !== res[2]) return [];
  return [{ ts: fs.statSync(f).mtimeMs, name }];
}
export function readBatchRecords(dir) {
  const text = readText(path.join(dir, 'evidence', 'proof-batches.jsonl'));
  return (text ?? '').split('\n').flatMap((l) => { try { const r = l.trim() ? JSON.parse(l) : null; return r && typeof r === 'object' ? [r] : []; } catch { return []; } });
}
export function batchCounts(parts, records) {
  const dItems = parts.flatMap(({ a, weigh }) => (a.direct ?? []).map((x) => ({ x, w: weigh(x.ts) })).filter((i) => i.w > 0)).sort((p, q) => p.x.ts - q.x.ts);
  const dSum = (f) => r1(dItems.reduce((n, i) => n + i.w * f(i.x), 0));
  const direct = {
    calls: dSum(() => 1), specs: { e2e: dSum((x) => x.specs.length), test: 0 }, per_spec_starts: { e2e: dSum((x) => x.specs.length * x.spec_runs), test: 0 },
    runner_starts: { e2e: dSum(() => 1), test: 0 },
    batches: dItems.map(({ x }) => ({ at: new Date(x.ts).toISOString(), specs: { e2e: x.specs.length, test: 0 }, spec_runs: x.spec_runs, runner_starts: { e2e: 1, test: 0 } })), note: DIRECT_NOTE,
  };
  const items = parts.flatMap(({ a, weigh }) => (a.batches ?? []).map((x) => ({ x, w: weigh(x.ts) })).filter((i) => i.w > 0)).sort((p, q) => p.x.ts - q.x.ts);
  const recs = records.filter((r) => Number.isFinite(Date.parse(r.ts))).sort((p, q) => Date.parse(p.ts) - Date.parse(q.ts));
  const claimed = new Map();
  for (const r of recs) {
    const t = Date.parse(r.ts);
    const open = items.filter((i) => i.x.ts <= t && !claimed.has(i) && (!i.x.repo || i.x.repo === r.repo));
    const it = open.filter((i) => t <= i.x.end + 5000).at(-1) ?? open.at(-1);
    if (it) claimed.set(it, r);
  }
  const runner = (via) => (via === 'test' ? 'test' : 'e2e');
  const num = (v) => (Number.isFinite(v) ? v : 0);
  // the kit's specs are e2e specs run through the e2e command, so a recorded `kit` start is an e2e runner start
  const startsOf = (r) => (r.runner_starts && typeof r.runner_starts === 'object' ? { e2e: num(r.runner_starts.e2e) + num(r.runner_starts.kit), test: num(r.runner_starts.test) } : null);
  const batches = items.map((it) => {
    const { x, w } = it; const r = claimed.get(it) ?? null;
    const specs = { e2e: 0, test: 0 }; const reused = { e2e: 0, test: 0 }; // reused: a spec that stood from an earlier batch and was not run
    const stood = new Set((r?.reused ?? []).map((u) => u?.spec));
    for (const [p, s] of Object.entries(r?.specs ?? {})) (s.reused || stood.has(p) ? reused : specs)[runner(s.via)]++;
    const recorded = r ? startsOf(r) : null;
    return {
      at: new Date(x.ts).toISOString(), mode: x.mode, repo: r?.repo ?? x.repo, spec_runs: x.spec_runs, w, record: r?.id ?? null,
      specs: r ? specs : null, reused: r ? reused : null, per_spec_starts: r ? { e2e: specs.e2e * x.spec_runs, test: specs.test * x.spec_runs } : null, runner_starts: recorded,
      runner_starts_why: recorded ? null : r ? 'the batch record holds no runner_starts' : 'no batch record matched this call',
    };
  });
  const sumOf = (list, f) => r1(list.reduce((n, b) => n + b.w * f(b), 0));
  const matched = batches.filter((b) => b.specs); const rec = batches.filter((b) => b.runner_starts);
  return {
    calls: sumOf(batches, () => 1), with_record: sumOf(matched, () => 1), with_recorded_starts: sumOf(rec, () => 1),
    specs: { e2e: sumOf(matched, (b) => b.specs.e2e), test: sumOf(matched, (b) => b.specs.test) },
    reused: { e2e: sumOf(matched, (b) => b.reused.e2e), test: sumOf(matched, (b) => b.reused.test) },
    per_spec_starts: { e2e: sumOf(matched, (b) => b.per_spec_starts.e2e), test: sumOf(matched, (b) => b.per_spec_starts.test) },
    runner_starts: rec.length ? { e2e: sumOf(rec, (b) => b.runner_starts.e2e), test: sumOf(rec, (b) => b.runner_starts.test) } : null,
    runner_starts_why: rec.length ? null : matched.length ? 'no batch record holds runner_starts' : 'no batch call matched a batch record',
    batches: batches.map(({ w, ...b }) => b), direct, note: BATCH_NOTE,
  };
}

// Plan 097 slice 4 (decision D4): escape candidates. A later run of the Vault on the same subject whose records name a defect
// is a candidate for a person to label (escaped, found later by design, unrelated); never a verdict. The records that name a
// defect are the final sheet's verdict (`sheets/final*.md`: `Verdict: FAIL`) and a finding classed as caused by the change
// (`evidence/F*.md`: `Cause class`). Blind spot: a breakage in another module that no later run on this subject records,
// or one found after the Vault's last run, is not seen; the tracker read is the real measure.
export const ESCAPE_NOTE = 'candidates for a person to label, not a verdict; cross-module breakage no later run on this subject records is a blind spot';
const VERDICT_FAIL = /\bVerdict[^:\n]{0,40}:\s*FAIL\b/;
const CAUSED_BY_CHANGE = /Cause class:\s*(?:caused by (?:this|the) change|the change|introduced)\b/i;
/** The defect signals one run folder's records name: [{signal, file}] ('verdict_fail' | 'introduced_finding'). */
export function defectSignals(dir) {
  const out = [];
  const files = (sub, re) => (fs.existsSync(path.join(dir, sub)) ? fs.readdirSync(path.join(dir, sub)).filter((f) => re.test(f)).sort() : []);
  for (const f of files('sheets', /^final.*\.md$/)) if (VERDICT_FAIL.test(readText(path.join(dir, 'sheets', f)) ?? '')) out.push({ signal: 'verdict_fail', file: `sheets/${f}` });
  for (const f of files('evidence', /^F\d+.*\.md$/)) if (CAUSED_BY_CHANGE.test(readText(path.join(dir, 'evidence', f)) ?? '')) out.push({ signal: 'introduced_finding', file: `evidence/${f}` });
  return out;
}
/** The candidates of one run: runs of `all` ({subject, rel, dir, start, playbook}) on its subject that started later and name a
 *  defect. A re-test by the same playbook is not a later defect. `signalsOf` reads one folder (cached by the caller). */
export function escapeCandidates(run, all, signalsOf = defectSignals) {
  const later = all.filter((o) => o.rel !== run.rel && o.subject === run.subject && o.start > run.start && !(run.playbook === 'ticket-tester' && o.playbook === 'ticket-tester'));
  return { later_runs: later.length, candidates: later.flatMap((o) => signalsOf(o.dir).map((s) => ({ run: o.rel, playbook: o.playbook, ...s }))), note: ESCAPE_NOTE };
}

/** Every run of one project that overlaps [since, until] (from its start to its last ledger line), with its facts.
 *  excludeRun: the current audit's own run folder (as `rel` prints it); earlier audits are runs like any other. */
export function collect({ projects, project, since, until, transcripts = path.join(os.homedir(), '.claude', 'projects'), excludeRun = null }) {
  const lo = ms(`${since}T00:00:00Z`); const hi = ms(`${until}T23:59:59Z`);
  // Edits under the Vault are run records, and under ~/.claude the harness's own files: neither is tracked work.
  const notWork = [path.dirname(path.resolve(projects)), path.join(os.homedir(), '.claude')];
  const tickets = path.join(projects, project, 'tickets');
  const tIdx = transcriptIndex(transcripts);
  const dIdx = digestIndex(projects, project);
  const runs = []; const skipped = []; const found = [];
  const savedLines = savedRunLines(projects, project); const phaseCostOf = new Map(); // plan 095: the phase cost outlives the transcript only in the saved line
  const sig = loadSignatures(path.dirname(path.resolve(projects)));
  const analyses = new Map(); // transcript -> its counters, read once
  const analysisOf = (p) => { if (!analyses.has(p)) analyses.set(p, analyseSession(p, sig)); return analyses.get(p); };
  // Pass 1: every run folder, in the period or not, so a session shared with a run outside the period is still seen as shared.
  for (const subject of dirs(tickets)) {
    const subj = path.join(tickets, subject);
    for (const name of dirs(path.join(subj, 'runs'))) {
      const dir = path.join(subj, 'runs', name);
      const rel = `${project}/tickets/${subject}/runs/${name}`;
      if (rel === excludeRun) continue;
      // A folder with no readable start is dated by its newest file: listed as skipped only when that falls in the period.
      const skip = (why) => {
        const t = Math.max(...[dir, ...fs.readdirSync(dir).map((f) => path.join(dir, f))].map((f) => fs.statSync(f).mtimeMs));
        if (t >= lo && t <= hi) skipped.push({ run: rel, why });
      };
      const s = readText(path.join(dir, 'state.yaml'));
      if (s === null) { skip('no state.yaml'); continue; }
      let state; try { state = parse(s); } catch (e) { skip(`state.yaml unreadable: ${e.message.slice(0, 80)}`); continue; }
      const start = ms(state.started);
      if (Number.isNaN(start)) { skip('state.yaml has no started'); continue; }
      const entries = readLedger(dir).entries;
      const lastMs = Math.max(ms(state.updated) || start, ...entries.map((e) => ms(e.ts)).filter((t) => !Number.isNaN(t)));
      found.push({ subject, dir, rel, state, start, lastMs, entries, ids: [...new Set(entries.map((e) => e.session).filter(Boolean))] });
    }
  }
  // plan 097 S4: every run of the project (any period) as a later-run candidate, its records read once
  const laterRuns = found.map((f) => ({ subject: f.subject, rel: f.rel, dir: f.dir, start: f.start, playbook: f.state.playbook ?? null }));
  const signalCache = new Map();
  const signalsOf = (d) => { if (!signalCache.has(d)) signalCache.set(d, defectSignals(d)); return signalCache.get(d); };
  const users = new Map();
  for (const f of found) for (const id of f.ids) users.set(id, (users.get(id) ?? 0) + 1);
  for (const { subject, dir, rel, state, start, lastMs, entries, ids } of found) {
    if (lastMs < lo || start > hi) continue;
    {
      const own = [...dIdx.values()].filter((d) => d.subject === subject);
      const ended = new Date(lastMs).toISOString();
      // Each ledger line carries the session that wrote it; a ledger older than that falls back to time overlap.
      const sessions = ids.length ? ids.map((id) => dIdx.get(id)).filter(Boolean) : own.filter((d) => ms(d.started) <= lastMs && ms(d.ended) >= start);
      const missingDigests = ids.length ? ids.length - sessions.length : sessions.length ? 0 : 1; // no digest at all: facts unknown
      const paths = sessions.map((d) => tIdx.get(d.session)).filter(Boolean);
      const lines = new Map(paths.map((p) => [p, sessionLines(p)]));
      const edits = sessions.length && paths.length === sessions.length && !missingDigests
        ? paths.flatMap((p) => transcriptEdits(lines.get(p), { exclude: notWork })) : null;
      const changedFile = fs.existsSync(path.join(dir, 'evidence')) ? fs.readdirSync(path.join(dir, 'evidence')).find((f) => /changed.*\.txt$/.test(f)) : null;
      // A session another run also wrote to is costed inside this run's window, from its transcript; where another run's
      // window over that session overlaps this one, the cost there is split evenly between them (`split`, plan 052). With
      // the transcript gone its whole cost is marked `whole-session` and kept out of the medians.
      const shared = sessions.filter((d) => (users.get(d.session) ?? 0) > 1);
      const windowed = new Map();
      for (const d of shared) {
        const p = tIdx.get(d.session);
        if (!p) continue;
        const others = found.filter((o) => o.rel !== rel && o.ids.includes(d.session) && o.start <= lastMs && o.lastMs >= start);
        windowed.set(d.session, windowCost(lines.get(p), p, d.session, start, lastMs, others));
      }
      const sum = (k) => sessions.reduce((n, d) => n + d[k], 0);
      const part = (k, whole) => sessions.reduce((n, d) => n + (windowed.has(d.session) ? windowed.get(d.session)[k] : whole(d)), 0);
      const kpi = kpiRow(dir);
      // Plan 065: the model of each dispatch and main-thread message inside the run's window, and R-AGT-03 from them.
      const scans = paths.map((p) => scanTiers(p, start - WINDOW_PAD, lastMs + WINDOW_PAD));
      const tiers = { dispatches: scans.flatMap((s) => s.dispatches), main_models: {}, agents: scans.flatMap((s) => s.agents) };
      for (const s of scans) for (const [m, n] of Object.entries(s.main_models)) tiers.main_models[m] = (tiers.main_models[m] ?? 0) + n;
      const dl = deriveRun({ projects, project, dir, transcripts, tIdx }); // plan 073: the time map, from the same derivation
      // the phase cost of this derivation, unless the saved line covered more transcripts (some expired or are not on this machine)
      const saved = savedLines.get(rel);
      phaseCostOf.set(rel, dl?.phase_cost && (dl.transcripts ?? 0) >= (saved?.transcripts ?? 0) ? dl.phase_cost : saved?.phase_cost ?? dl?.phase_cost ?? null);
      // Plan 075 slice 1: the counters, each session's items apportioned over the run's window as the cost is
      const parts = sessions.filter((d) => tIdx.get(d.session)).map((d) => {
        const others = found.filter((o) => o.rel !== rel && o.ids.includes(d.session) && o.start <= lastMs && o.lastMs >= start);
        return { a: analysisOf(tIdx.get(d.session)), weigh: weigher(windowPieces(start, lastMs, others)) };
      });
      const tierRule = sessions.length && paths.length === sessions.length && !missingDigests ? tierVerdict(tiers.dispatches, agentTiers(path.join(CORE_DIR, 'agents'))) : { v: 'unknown', why: `${sessions.length - paths.length + missingDigests} session(s) with no transcript or digest` };
      runs.push({
        run: rel, playbook: state.playbook ?? null, subject: state.subject ?? subject, status: state.status ?? null, started: state.started, ended,
        kpi: { wall_min: kpi.wall_min, owner_turns: kpi.owner_turns, gates_pass: kpi.gates_pass, gates_fail: kpi.gates_fail, review_rounds: kpi.review_rounds, claims: kpi.claims, side_effects: kpi.side_effects, phase_min: phaseMinutes(entries, state.playbook), gate_waits: gateWaits(entries), estimate: estimateRow(state) },
        counters: { ...(parts.length ? runCounters(parts,{ others: machineAnalyses(transcripts, start, ids).map(analysisOf), from: start, to: lastMs }, entries) : {}),
          // what every comparison must carry beside it: the main thread's model, the subject's size, and the knowledge the run
          // cited (kpi.knowledge_hits counts only evidence citing knowledge/, never what the run read)
          context: { main_models: tiers.main_models, subject_size: subjectSize(state), cited_knowledge: kpi.knowledge_hits } },
        time_map: dl?.minutes ? { main: dl.minutes, agents: dl.minutes_agents, calls: dl.calls, subagents: dl.agents } : null,
        ...(parts.length ? { ...testCounts(parts), established_reruns: establishedCounts(parts, g1Seeds(dir)), runner_starts_per_batch: batchCounts(parts, readBatchRecords(dir)) } : { tests_by_kind: null, tests_repeat: null, established_reruns: null, runner_starts_per_batch: null }),
        escape_candidates: escapeCandidates({ subject, rel, start, playbook: state.playbook ?? null }, laterRuns, signalsOf),
        record_waste: recordWaste(dir, entries),
        cost: {
          // A session shared with another run is priced from the same transcript window as its tokens; the others from their
          // digest, or from the whole transcript when the digest cannot price (a model switch, say). No transcript: unknown.
          usd: sessions.length && !missingDigests ? roundUsd(sessions.map((d) => {
            const p = tIdx.get(d.session);
            if (shared.includes(d)) return windowed.get(d.session)?.usd ?? null;
            return digestCost(d) ?? (p ? transcriptCost(p) : null);
          })) : null,
          sessions: sessions.length, missing_digests: missingDigests, tokens: part('tokens', (d) => d.tokens + d.tokens_agents), tokens_agents: sum('tokens_agents'),
          cache_read_share: sum('tokens') && !windowed.size ? Math.round((sum('cache_read') / sum('tokens')) * 100) / 100 : null,
          active_min: part('active_min', (d) => d.active_min), turns: sum('turns'), tool_calls: part('tool_calls', (d) => d.tool_calls), owner_turns: part('owner_turns', (d) => d.owner_turns),
          peak_context: sessions.reduce((m, d) => Math.max(m, d.peak_context), 0), compactions: sum('compactions'),
          denials: sum('denials'), tool_errors: sum('tool_errors'), flags: [...new Set(sessions.flatMap((d) => d.flags))],
          transcripts: paths.length, session_ids: sessions.map((d) => d.session),
          ...(shared.length ? { shared: windowed.size !== shared.length ? 'whole-session' : [...windowed.values()].some((w) => w.split) ? 'split' : 'windowed' } : {}),
        },
        contract: contractVerdicts({
          playbook: state.playbook, status: state.status, started: state.started, ended, entries, audit: auditRun(dir, rel), digests: sessions, missingDigests, edits, classify: classifyEdits,
          finalMessage: readText(path.join(dir, 'final-message.md')), approved: listFile(path.join(dir, 'approved-files.txt')), changed: changedFile ? listFile(path.join(dir, 'evidence', changedFile)) : null,
        }),
        first_failure: firstFailure(entries),
        tiers,
      });
      runs.at(-1).contract['R-AGT-03'] = tierRule;
    }
  }
  skipped.sort((a, b) => a.run.localeCompare(b.run));
  runs.sort((a, b) => ms(a.started) - ms(b.started));
  const playbooks = {};
  for (const r of runs) {
    const p = (playbooks[r.playbook ?? 'unknown'] ??= { runs: 0, status: {}, contract_fail: {}, contract_unknown: {}, matrix: {}, _t: [], _m: [], _o: [], _c: [], _u: [], _g: [], _p: [], _e: [] });
    p.runs++; p.status[r.status] = (p.status[r.status] ?? 0) + 1;
    for (const [rule, { v }] of Object.entries(r.contract)) { if (v === 'fail') p.contract_fail[rule] = (p.contract_fail[rule] ?? 0) + 1; if (v === 'unknown') p.contract_unknown[rule] = (p.contract_unknown[rule] ?? 0) + 1; }
    if (r.first_failure) { const k = `${r.first_failure.last_pass ?? 'start'} -> ${r.first_failure.first_fail}`; p.matrix[k] = (p.matrix[k] ?? 0) + 1; }
    if (r.cost.sessions && r.cost.shared !== 'whole-session') { p._t.push(r.cost.tokens); p._m.push(r.cost.active_min); p._c.push(r.cost.peak_context); p._u.push(r.cost.usd); }
    p._o.push(r.kpi.owner_turns);
    p._g.push(...(r.kpi.gate_waits ?? []).map((g) => g.min));
    p._p.push({ phase_min: r.kpi.phase_min, phase_cost: phaseCostOf.get(r.run) ?? null });
    p._e.push(r.kpi.estimate?.ratio);
  }
  for (const p of Object.values(playbooks)) {
    Object.assign(p, { median_tokens: median(p._t), median_active_min: median(p._m), median_owner_turns: median(p._o), median_peak_context: median(p._c), median_cost_usd: median(p._u, false), priced_runs: p._u.filter((x) => typeof x === 'number').length, gate_wait_samples: p._g.length, median_gate_wait_min: median(p._g, false) });
    p.phases = phaseSummary(p._p);
    p.estimate = { n: p._e.filter((x) => typeof x === 'number').length, median_ratio: median(p._e, false) };
    delete p._t; delete p._m; delete p._o; delete p._c; delete p._u; delete p._g; delete p._p; delete p._e;
  }
  // plan 089 S2: the playbooks with no run folder, from the digests; a session that also wrote a run folder is marked
  const no_ledger = noLedgerRows([...dIdx.values()], lo, hi, new Set(found.flatMap((r) => r.ids)));
  return { v: 1, project, since, until, generated: new Date().toISOString(), runs, skipped, playbooks, no_ledger };
}

export function summaryLines(out) {
  const L = [`collect: ${out.project} ${out.since}..${out.until}: ${out.runs.length} run(s), ${out.skipped.length} skipped`];
  for (const [name, p] of Object.entries(out.playbooks)) {
    const list = (o) => Object.entries(o).map(([k, n]) => `${k} ${n}`).join(', ') || 'none';
    L.push(`  ${name}: ${p.runs} run(s), median ${p.median_tokens ?? '?'} tokens, ${p.median_cost_usd === null ? '$?' : `$${p.median_cost_usd.toFixed(2)}${p.priced_runs !== undefined && p.priced_runs < p.runs ? ` (${p.priced_runs} of ${p.runs} priced)` : ''}`}, ${p.median_active_min ?? '?'} min, ${p.median_owner_turns ?? '?'} owner turns, gate wait ${p.median_gate_wait_min == null ? '?' : `${Math.round(p.median_gate_wait_min * 10) / 10} min over ${p.gate_wait_samples}`}; contract fails: ${list(p.contract_fail)}; unknown: ${list(p.contract_unknown)}`);
    // plan 095: where the time went, per phase: median minutes between ledger lines over the runs that spent any (n), and the
    // categories that took most of it (average minutes per run, from the saved phase cost: a lower bound, it keeps three)
    if (p.phases && Object.values(p.phases).some((v) => v.n > 0)) L.push(`    phase minutes (runs): ${Object.entries(p.phases).filter(([, v]) => v.n > 0).map(([k, v]) => `${k} ${Math.round(v.median_min * 10) / 10} (${v.n})${v.top.length ? `, mostly ${v.top.map(([c, m]) => `${c} ${m}`).join(' and ')} over ${v.n_split} run(s)` : ''}`).join('; ')}`);
    if (p.phases && p.estimate?.n) L.push(`    estimate: ${p.estimate.median_ratio} x the go-ahead estimate, median over ${p.estimate.n} run(s)`);
  }
  for (const [name, p] of Object.entries(out.no_ledger ?? {})) {
    const res = Object.entries(p.results).map(([k, n]) => `${k} ${n}`).join(', ');
    L.push(`  no run folder: ${name}: ${p.sessions} session(s) with ${p.invoked} invoked entr${p.invoked === 1 ? 'y' : 'ies'} (${p.with_run_line} with a run folder), entry results ${res}; session totals: ${p.session_totals.owner_turns} owner turns, ${p.session_totals.tokens} tokens, ${p.session_totals.active_min} min`);
  }
  for (const s of out.skipped) L.push(`  skipped ${s.run}: ${s.why}`);
  return L;
}

/** collect.mjs derive: the derived lines of a project's runs (plan 056 slice 2a); `log.mjs note` and its SessionEnd join
 *  call the same deriveRuns. With no filter, every run (a backfill). */
function deriveMain(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) if (argv[i] === '--only-existing' || argv[i] === '--latest') a[argv[i].slice(2)] = true; else if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[++i];
  if (!a.projects || !a.project) { console.error('usage: collect.mjs derive --projects <Vault>/projects --project <id> [--subject S] [--session id | --latest] [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--only-existing] [--transcripts <dir>] [--out-dir <dir>]'); return 2; }
  if (!fs.existsSync(path.join(a.projects, a.project))) { console.error(`collect: no project folder ${a.project}`); return 2; }
  const r = deriveRuns({ projects: a.projects, project: a.project, subject: a.subject ?? null, session: a.session ?? null, latest: a.latest === true, since: a.since ?? null, until: a.until ?? null, onlyExisting: a['only-existing'] === true, outDir: a['out-dir'] ?? null, ...(a.transcripts ? { transcripts: a.transcripts } : {}) });
  console.log(`derive: ${r.runs.length} run(s)${r.files.length ? ` -> ${r.files.join(', ')}` : ''}`);
  return 0;
}

function main(argv) {
  if (argv[0] === 'derive') return deriveMain(argv.slice(1));
  const a = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[++i];
  if (!a.projects || !a.project) { console.error('usage: collect.mjs --projects <Vault>/projects --project <id> [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--transcripts <dir>] [--exclude-run <run>] [--out <file>]'); return 2; }
  if (!fs.existsSync(path.join(a.projects, a.project))) { console.error(`collect: no project folder ${a.project}`); return 2; }
  const day = (t) => new Date(t).toISOString().slice(0, 10);
  const until = a.until ?? day(Date.now());
  const since = a.since ?? day(ms(`${until}T00:00:00Z`) - 13 * 86400000);
  const out = collect({ projects: a.projects, project: a.project, since, until, excludeRun: a['exclude-run'] ?? null, ...(a.transcripts ? { transcripts: a.transcripts } : {}) });
  if (a.out) { fs.mkdirSync(path.dirname(a.out), { recursive: true }); fs.writeFileSync(a.out, JSON.stringify(out, null, 1) + '\n'); console.log(summaryLines(out).join('\n')); }
  else console.log(JSON.stringify(out, null, 1));
  return 0;
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/').replace(/^(?=[A-Za-z]:)/, '/')}`) process.exitCode = main(process.argv.slice(2));
