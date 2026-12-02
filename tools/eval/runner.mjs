#!/usr/bin/env node
// eval runner (plan 040, slice 5a): runs eval cases against two Core versions (arms) with a headless harness, grades
// each trial and compares the arms. Node, no dependencies. Format: docs/standards/evaluation/formats-and-runner.md.
//   node tools/eval/runner.mjs run --cases <case dir>... --arms prev=<git ref>,new=<git ref> --trials 3 --out <dir>
//        [--harness <cmd>] [--max-min 90] [--max-turns 150] [--repo <Core repo>] [--vault <Vault>] [--allow-skills a,b] [--dry-run]
//        (the Vault is read only: the fixture template and the fixture project; each trial writes to a scratch Vault)
//   node tools/eval/runner.mjs run --suite regression --trials 3 [--out <dir>] [--dry-run]   (plan 069 slice 5)
//        a suite is every case folder of <repo>/evals/<suite>/. A case with `mode: check` in its case.yaml runs no agent: its code
//        graders run in the repo's working tree, so it needs no credential and no model call. The run prints each case's pass@k
//        (one of the k trials passes) and pass^k (all k pass) and the overall share of cases; exit 1 when a case is below pass^k.
//        A case with `cwd: core` runs in a copy of the arm's rules, playbooks, docs and agents; `{repo}` in a code grader's
//        command is the repository's path (so a grader script of the repo can be named whatever the trial directory is).
//   node tools/eval/runner.mjs report --results <file> --prev <arm> --new <arm> [--gate a,b] [--flaky a,b] [--new-cases a,b] [--k 3] [--max-trials 9]
// Exit: run 0 done, 3 no auth, 64 usage; report 0 accept, 1 regression or reject, 2 inconclusive, 64 usage or results recorded twice.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { locateVault } from '../lib/locate.mjs';

const slash = (p) => p.replace(/\\/g, '/');
const CORE_PARTS = ['rules', 'playbooks', 'agents', 'tools', 'evals', 'docs'];
const COPY_PARTS = ['rules', 'playbooks', 'docs', 'agents']; // what a `cwd: core` trial directory holds: never the tools or the evals
const CONCURRENCY = 2;
const JUDGE_MAX_TURNS = 30;
const JUDGE_MAX_MS = 15 * 60000;
const CODE_GRADER_MAX_MS = 10 * 60000;

// ---------- pure helpers ----------

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function splitFrontmatter(text) {
  const t = text.replace(/\r\n/g, '\n');
  if (!t.startsWith('---\n')) return { fm: {}, body: t.trim() };
  const end = t.indexOf('\n---', 4);
  if (end < 0) return { fm: {}, body: t.trim() };
  const fm = {};
  for (const line of t.slice(4, end).split('\n')) {
    const m = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (m) fm[m[1]] = m[2].trim();
  }
  return { fm, body: t.slice(end + 4).replace(/^\n/, '').trim() };
}

/** A grader file: frontmatter `type: code|llm` (code also `command:`), optional `blocking: true|false`; body is the
 *  criterion text. A code grader blocks by default. An llm grader is advisory by default (standard §5, §7): it is set
 *  `blocking: true` only once calibrate.mjs, or the owner's labels, mark its judge blocking. */
export function parseGrader(text, file) {
  const { fm, body } = splitFrontmatter(text);
  const id = path.basename(file).replace(/\.md$/, '');
  const type = fm.type;
  if (type !== 'code' && type !== 'llm') throw new Error(`grader ${id}: type must be code or llm`);
  if (fm.blocking !== undefined && fm.blocking !== 'true' && fm.blocking !== 'false') throw new Error(`grader ${id}: blocking must be true or false`);
  const blocking = fm.blocking === undefined ? type === 'code' : fm.blocking === 'true';
  if (type === 'code') {
    if (!fm.command) throw new Error(`grader ${id}: a code grader needs a command: line in its frontmatter`);
    return { id, type, command: fm.command, text: body, blocking };
  }
  return { id, type, text: body, blocking };
}

/** The last JSON object holding a `pass` key in the judge's final text; anything else is unknown (pass null). */
export function parseJudgeVerdict(text) {
  const s = String(text ?? '');
  for (let end = s.lastIndexOf('}'); end >= 0; end = s.lastIndexOf('}', end - 1)) {
    for (let start = s.lastIndexOf('{', end); start >= 0; start = s.lastIndexOf('{', start - 1)) {
      try {
        const o = JSON.parse(s.slice(start, end + 1));
        if (o && typeof o === 'object' && 'pass' in o) {
          return { pass: o.pass === true ? true : o.pass === false ? false : null, evidence: String(o.evidence ?? '') };
        }
      } catch { /* not this span */ }
    }
  }
  return { pass: null, evidence: 'no verdict JSON in the judge output' };
}

/** Parse a stream-json transcript (§4): tokens from the harness usage fields, tool calls, activations. */
export function parseTranscript(text) {
  const events = [];
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.trim()) continue;
    try { events.push(JSON.parse(line)); } catch { /* a non-JSON line is skipped */ }
  }
  const init = events.find((e) => e.type === 'system' && e.subtype === 'init');
  const result = [...events].reverse().find((e) => e.type === 'result');
  const reads = new Map();
  const activated = [];
  let total = 0; let errors = 0;
  const activate = (n) => { if (n && !activated.includes(n)) activated.push(n); };
  for (const e of events) {
    const content = e.message?.content;
    if (!Array.isArray(content)) continue;
    for (const b of content) {
      if (e.type === 'assistant' && b.type === 'tool_use') {
        total++;
        if (b.name === 'Skill') activate(b.input?.skill);
        if (b.name === 'Read' && b.input?.file_path) {
          const f = slash(String(b.input.file_path));
          reads.set(f, (reads.get(f) ?? 0) + 1);
          if (/(^|\/)SKILL\.md$/.test(f)) activate(f.split('/').slice(-2, -1)[0]);
        }
      } else if (e.type === 'user' && b.type === 'tool_result' && b.is_error) errors++;
    }
  }
  // A transcript cut at the time cap has no result event: its cost is the usage of its messages, each message id once.
  let u = result?.usage;
  if (!u) {
    const byId = new Map();
    for (const e of events) if (e.type === 'assistant' && e.message?.usage) byId.set(e.message.id ?? byId.size, e.message.usage);
    u = {};
    for (const x of byId.values()) for (const f of ['input_tokens', 'output_tokens', 'cache_read_input_tokens', 'cache_creation_input_tokens']) u[f] = (u[f] ?? 0) + (x[f] ?? 0);
  }
  const out = {
    tokens: { input: u.input_tokens ?? 0, output: u.output_tokens ?? 0, cache_read: u.cache_read_input_tokens ?? 0, total: (u.input_tokens ?? 0) + (u.output_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) },
    turns: result?.num_turns ?? 0,
    time_ms: result?.duration_ms ?? 0,
    tool_calls: { total, errors, rereads: [...reads.values()].reduce((s, n) => s + (n - 1), 0) },
    activated,
    files_read: reads.size,
    init_skills: Array.isArray(init?.skills) ? init.skills.map(String) : [],
    model: init?.model ?? result?.model ?? '',
    harness_version: init?.claude_code_version ?? '',
    final: typeof result?.result === 'string' ? result.result : '',
  };
  if (!result) out.error = 'transcript has no result event (cannot parse a final result)';
  else if (String(result.subtype ?? '').startsWith('error_max_turns')) out.capped = 'turns'; // the agent's failure, not the harness's
  else if (result.is_error) out.error = `harness reported an error (${result.subtype ?? 'unknown'})`;
  return out;
}

// ---------- report ----------

const sum = (a) => a.reduce((s, x) => s + x, 0);

// The gate's error budget (standard §6): a change that does nothing is blocked by each family below at most 2.5 % of
// the time, one-sided: the per-case tests together, the aggregate, each cost guard. The tests simulate it.
export const ALPHA = 0.025;
const Z = 1.96; // the one-sided 2.5 % normal quantile
const FLOOR = 0.03; // the aggregate's noise floor of evaluation.md: 3 points
const COST = 1.25; // tokens and wall time: +25 % per trial

const LF = [0];
const lf = (n) => { for (let i = LF.length; i <= n; i++) LF[i] = LF[i - 1] + Math.log(i); return LF[n]; };
const hyper = (x, N, K, n) => Math.exp(lf(K) - lf(x) - lf(K - x) + lf(N - K) - lf(n - x) - lf(N - K - n + x) - lf(N) + lf(n) + lf(N - n));

/** One-sided Fisher exact test: with no real difference, the chance that the new arm passes `np` or fewer of its `nn`
 *  trials when the previous arm passed `pp` of `pn`. `min` is the smallest p the test can reach with these margins. */
export function fisherLess(pp, pn, np, nn) {
  const N = pn + nn; const K = pp + np; const lo = Math.max(0, K - pn);
  let p = 0;
  for (let x = lo; x <= np; x++) p += hyper(x, N, K, nn);
  return { p: Math.min(1, p), min: hyper(lo, N, K, nn) };
}

/** Tarone's correction of Bonferroni for discrete tests: a case whose test can never reach the level (all trials pass
 *  on both arms, say) does not count, so stable cases do not dilute the test of the one that moved. */
export function taroneLevel(mins, alpha = ALPHA) {
  for (let m = 1; m <= mins.length; m++) if (mins.filter((x) => x <= alpha / m).length <= m) return alpha / m;
  return alpha;
}

/** Compare two arms over a list of result records, by standard eval-driven-development.md §6. Pure.
 *  A valid trial has pass true or false (a capped trial is a fail with its cost; an infrastructure error is null).
 *  Per case: one version per arm, else `uneven`; both arms are trimmed to the shorter one's valid trials, in the order
 *  they ran; under k of them, k more (`more`) until maxTrials, then `uneven`. A case whose
 *  new arm passes less often is tested with fisherLess at the taroneLevel over the compared cases, split over the
 *  looks maxTrials / k: below it, a regression; above it, k more trials on both arms while fewer than maxTrials ran
 *  (`more`: rerun `run` into the same --out); at maxTrials, noise. A new case (rule 1) passes at least 2 of 3 on the
 *  new arm and more than on the previous one, pass^k for a gate case. Once no case waits for more, the aggregate (mean
 *  of the case rates) regresses when it drops by more than max(3 points, Z x its binomial standard error). Tokens and wall time regress when the new arm's mean per trial is
 *  above +25 % beyond noise over all cases (one case over +25 % is a note), wall time for playbook cases only; slower
 *  time is accepted with an aggregate gain beyond noise
 *  (evaluation.md §5). Cases with no blocking grader (`gated: false`) are listed with their advisory passes and never
 *  compared. Verdict: regression, reject, inconclusive or accept. */
export function report(rows, { prev, new: next, gate = [], flaky = [], newCases = [], k = 3, maxTrials = 3 * k }) {
  const seen = new Set();
  for (const r of rows) {
    // A second run into the same --out adds its k trials (rule 2's "k more"); the same run appended twice is refused.
    const key = `${r.run ?? ''}|${r.arm}|${r.case}|${r.trial}`;
    if (seen.has(key)) throw new Error(`${r.case} trial ${r.trial} of arm ${r.arm}${r.run ? ` in ${r.run}` : ''} is recorded twice`);
    seen.add(key);
  }
  const ok = (r) => r.pass === true || r.pass === false;
  const valid = (arm, c) => rows.filter((r) => r.arm === arm && r.case === c && ok(r)); // record order: the order they ran
  const tried = (arm, c) => rows.filter((r) => r.arm === arm && r.case === c).length;
  const used = {}; // per compared case, the trials compared: both arms trimmed to the shorter one
  const names = [...new Set(rows.filter((r) => r.arm === prev || r.arm === next).map((r) => r.case))].filter((c) => !flaky.includes(c)).sort();
  const table = []; const regressed = []; const more = []; const uneven = []; const advisory = []; const notes = [];
  const rejected = newCases.filter((c) => !names.includes(c)); // listed but never run: rule 1 is not met
  const all = (l) => l.length > 0 && l.every((r) => r.pass);
  const count = (l, f) => ({ passes: l.filter(f).length, trials: l.length });
  for (const c of names) {
    let p = valid(prev, c); let n = valid(next, c);
    if (!p.length && !n.length) {
      const adv = (arm) => rows.filter((r) => r.arm === arm && r.case === c && r.gated === false && typeof r.advisory_pass === 'boolean');
      if (adv(prev).length || adv(next).length) { advisory.push({ case: c, prev: count(adv(prev), (r) => r.advisory_pass), new: count(adv(next), (r) => r.advisory_pass) }); continue; }
    }
    const versions = (l) => new Set(l.map((r) => r.version)).size;
    if (versions(p) > 1 || versions(n) > 1) { uneven.push(c); continue; }
    // An error leaves the arms unequal: compare the first trials of each, as many as the shorter arm has, never chosen
    // by outcome. Under k of them, k more on both arms, until maxTrials; then the arm cannot be measured (`uneven`).
    const nv = Math.min(p.length, n.length);
    if (nv < k) { (Math.max(tried(prev, c), tried(next, c)) < maxTrials ? more : uneven).push(c); continue; }
    p = p.slice(0, nv); n = n.slice(0, nv); used[c] = { p, n };
    const row = { case: c, prev: count(p, (r) => r.pass), new: count(n, (r) => r.pass) };
    table.push(row);
    if (newCases.includes(c)) {
      const met = gate.includes(c) ? all(n) : row.new.passes * 3 >= row.new.trials * 2;
      if (!met || row.new.passes <= row.prev.passes) rejected.push(c);
      continue;
    }
    Object.assign(row, fisherLess(row.prev.passes, row.prev.trials, row.new.passes, row.new.trials));
  }
  // New cases are red on the previous arm by design: they stay out of the case tests and the aggregate (rule 3).
  const tested = table.filter((r) => !newCases.includes(r.case));
  // A case is looked at after k, 2k ... maxTrials trials: the level is split over those looks (Bonferroni), so asking
  // for k more never buys a false block.
  const looks = Math.max(1, Math.ceil(maxTrials / k));
  const level = taroneLevel(tested.map((r) => r.min), ALPHA / looks);
  const rate = (x) => x.passes / x.trials;
  for (const row of tested) {
    if (rate(row.new) >= rate(row.prev)) continue;
    if (row.p <= level * (1 + 1e-9)) regressed.push(row.case);
    else if (Math.max(tried(prev, row.case), tried(next, row.case)) < maxTrials) more.push(row.case); // tried, not kept: the looks stay as budgeted
  }
  const m = tested.length;
  const arm = (name, key) => {
    const mean = m ? sum(tested.map((r) => rate(r[key]))) / m : 0;
    const se = m ? Math.sqrt(sum(tested.map((r) => rate(r[key]) * (1 - rate(r[key])) / r[key].trials))) / m : 0;
    const mine = table.flatMap((t) => used[t.case][key === 'prev' ? 'p' : 'n']);
    const tokens = sum(mine.map((r) => r.tokens?.total ?? 0)); const time = sum(mine.map((r) => r.time_ms ?? 0));
    return { name, mean, se, trials: mine.length, tokens, time_ms: time, tokens_per_trial: mine.length ? tokens / mine.length : 0, time_per_trial: mine.length ? time / mine.length : 0 };
  };
  const arms = { prev: arm(prev, 'prev'), new: arm(next, 'new') };
  // The standard error of the difference under no change: each case's pooled rate, binomial over its trials.
  const se = m ? Math.sqrt(sum(tested.map((r) => { const q = (r.prev.passes + r.new.passes) / (r.prev.trials + r.new.trials); return q * (1 - q) * (1 / r.prev.trials + 1 / r.new.trials); }))) / m : 0;
  const bar = Math.max(FLOOR, Z * se) + 1e-9;
  const diff = arms.prev.mean - arms.new.mean;
  // One look only: the aggregate is tested once no case waits for more trials.
  const settled = table.length > 0 && !more.length && !uneven.length;
  if (settled && m && diff > bar) regressed.push('aggregate');
  const gain = settled && m > 0 && -diff > bar;
  // Cost over all cases: the sum of (new mean - 1.25 x previous mean) above Z of its standard error, each case with its
  // own spread, so a noisy trial never trips it. One case alone is noted, never gated: k trials cannot estimate its spread.
  const mean = (l) => sum(l) / l.length;
  const costUp = (f, cases) => {
    const vr = (l) => (l.length > 1 ? sum(l.map((x) => (x - mean(l)) ** 2)) / (l.length - 1) : 0);
    let d = 0; let v = 0; let base = 0;
    for (const t of cases) {
      const a = used[t.case].p.map(f); const b = used[t.case].n.map(f);
      d += mean(b) - COST * mean(a); v += vr(b) / b.length + COST ** 2 * vr(a) / a.length; base += mean(a);
    }
    return base > 0 && d > Z * Math.sqrt(v) + 1e-9;
  };
  const noteCases = (label, f, cases) => {
    for (const t of cases) {
      const a = mean(used[t.case].p.map(f)); const b = mean(used[t.case].n.map(f));
      if (a > 0 && b > COST * a) notes.push(`${t.case}: ${label} x${(b / a).toFixed(2)} per trial (one case: noted, not gated)`);
    }
  };
  if (costUp((r) => r.tokens?.total ?? 0, table)) regressed.push('tokens');
  noteCases('tokens', (r) => r.tokens?.total ?? 0, table);
  // Wall time guards playbooks only (evaluation.md §5).
  const playbooks = table.filter((t) => used[t.case].n.some((r) => String(r.component ?? '').startsWith('playbook:')));
  if (playbooks.length && costUp((r) => r.time_ms ?? 0, playbooks)) { if (gain) notes.push('time over +25 % per trial, accepted: a quality gain beyond noise (evaluation.md §5)'); else regressed.push('time'); }
  noteCases('wall time', (r) => r.time_ms ?? 0, playbooks);
  if (!table.length && advisory.length) notes.push('no case has a blocking grader: the advisory passes are listed, never compared');
  const verdict = regressed.length ? 'regression' : rejected.length ? 'reject' : !settled ? 'inconclusive' : 'accept';
  return { verdict, regressed, rejected, more, uneven, advisory, notes, level, se, cases: table.length, trials: arms.prev.trials + arms.new.trials, table, arms };
}

function formatReport(r, names) {
  const pct = (x) => `${(x * 100).toFixed(1)}%`;
  const lines = [`case | ${names.prev} | ${names.new} | p`];
  for (const t of r.table) lines.push(`${t.case} | ${t.prev.passes}/${t.prev.trials} | ${t.new.passes}/${t.new.trials} | ${t.p === undefined ? 'new case' : t.p.toFixed(4)}`);
  for (const k of ['prev', 'new']) {
    const a = r.arms[k];
    lines.push(`${a.name}: mean pass rate ${pct(a.mean)} (se ${pct(a.se)}), tokens ${a.tokens}, wall time ${(a.time_ms / 60000).toFixed(1)} min`);
  }
  lines.push(`cases: ${r.cases}, trials: ${r.trials}; a case regresses at p <= ${r.level.toPrecision(3)}; the aggregate at a drop over ${pct(Math.max(FLOOR, Z * r.se))}`);
  for (const t of r.advisory) lines.push(`advisory only (no blocking grader; listed, never compared): ${t.case} | ${t.prev.passes}/${t.prev.trials} | ${t.new.passes}/${t.new.trials}`);
  if (r.more.length) lines.push(`run k more trials on both arms: ${r.more.join(', ')}`);
  if (r.uneven.length) lines.push(`not compared (fewer than k or unequal valid trials, or two versions in one arm): ${r.uneven.join(', ')}`);
  if (r.rejected.length) lines.push(`new cases short of rule 1: ${r.rejected.join(', ')}`);
  for (const n of r.notes) lines.push(`note: ${n}`);
  lines.push(`verdict: ${r.verdict}${r.regressed.length ? ` (${r.regressed.join(', ')})` : ''}`);
  return lines.join('\n');
}

// ---------- process helpers ----------

/** Split a command string into words; double and single quotes group. */
export function splitCommand(s) {
  const out = []; let cur = ''; let q = null; let has = false;
  for (const ch of s) {
    if (q) { if (ch === q) q = null; else cur += ch; } else if (ch === '"' || ch === "'") { q = ch; has = true; } else if (/\s/.test(ch)) { if (cur || has) out.push(cur); cur = ''; has = false; } else cur += ch;
  }
  if (cur || has) out.push(cur);
  return out;
}

/** Kill a process (and on Windows its children) by PID. Never by image name. */
function killTree(pid) {
  if (!pid) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  else { try { process.kill(pid, 'SIGKILL'); } catch { /* gone */ } }
}

/** The harness command: `claude` on Windows is resolved to its .exe; a .cmd shim needs a shell, so the prompt goes by stdin. */
function resolveHarness(cmd) {
  const words = splitCommand(cmd);
  let file = words[0]; let shell = false;
  if (file === 'claude' && process.platform === 'win32') {
    const found = spawnSync('where', ['claude'], { encoding: 'utf8', windowsHide: true }).stdout?.split(/\r?\n/).filter(Boolean) ?? [];
    const exe = found.find((f) => /\.exe$/i.test(f));
    if (exe) file = exe; else if (found.length) { file = found[0]; shell = true; }
  }
  return { file, pre: words.slice(1), shell };
}

/** Run the harness hidden with a time cap; stdout goes to a file. Resolves { code, timedOut, stderr }. */
function runHarness(harness, { prompt, maxTurns, cwd, env, maxMs, stdoutFile }) {
  const h = resolveHarness(harness);
  const args = [...h.pre, '-p', ...(h.shell ? [] : [prompt]), '--output-format', 'stream-json', '--verbose', '--max-turns', String(maxTurns)];
  const fd = fs.openSync(stdoutFile, 'w');
  return new Promise((resolve) => {
    let timedOut = false; let stderr = '';
    const child = spawn(h.file, args, { cwd, env: { ...process.env, ...env }, windowsHide: true, shell: h.shell, stdio: [h.shell ? 'pipe' : 'ignore', fd, 'pipe'] });
    const timer = setTimeout(() => { timedOut = true; killTree(child.pid); }, maxMs);
    if (h.shell) { child.stdin.on('error', () => {}); child.stdin.end(prompt); }
    child.stderr.on('data', (d) => { if (stderr.length < 4000) stderr += d; });
    const done = (code) => { clearTimeout(timer); fs.closeSync(fd); resolve({ code, timedOut, stderr }); };
    child.on('error', (e) => { stderr += String(e.message); done(-1); });
    child.on('close', (code) => done(code));
  });
}

function runShell(command, { cwd, env, maxMs }) {
  return new Promise((resolve) => {
    let out = ''; let timedOut = false;
    const child = spawn(command, { cwd, env: { ...process.env, ...env }, shell: true, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const timer = setTimeout(() => { timedOut = true; killTree(child.pid); }, maxMs);
    const keep = (d) => { if (out.length < 4000) out += d; };
    child.stdout.on('data', keep); child.stderr.on('data', keep);
    child.on('error', (e) => { clearTimeout(timer); resolve({ code: -1, out: String(e.message), timedOut }); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, out, timedOut }); });
  });
}

// ---------- setup ----------

const git = (repo, ...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, maxBuffer: 1 << 28 }).trim();

function parseArms(s) {
  return String(s ?? '').split(',').filter(Boolean).map((x) => { const i = x.indexOf('='); return { name: x.slice(0, i), ref: x.slice(i + 1) }; });
}

/** A case folder: case.yaml, prompt.md and graders/. `source_run` (optional) names the real run the case came from: a run id or a digest path (plan 070). */
export function readCase(dir) {
  const yaml = fs.readFileSync(path.join(dir, 'case.yaml'), 'utf8');
  const field = (k) => yaml.match(new RegExp(`^${k}:\\s*(.+?)\\s*$`, 'm'))?.[1].replace(/^["']|["']$/g, '');
  const name = field('name') ?? path.basename(dir);
  const mode = field('mode') ?? 'agent';
  const promptFile = path.join(dir, 'prompt.md');
  const { fm, body } = mode === 'check' && !fs.existsSync(promptFile) ? { fm: {}, body: '' } : splitFrontmatter(fs.readFileSync(promptFile, 'utf8'));
  const gdir = path.join(dir, 'graders');
  const graders = fs.existsSync(gdir) ? fs.readdirSync(gdir).filter((f) => f.endsWith('.md')).sort().map((f) => parseGrader(fs.readFileSync(path.join(gdir, f), 'utf8'), f)) : [];
  const tag = fm.tags?.match(/\[\s*([^,\]\s]+)/)?.[1];
  const source_run = field('source_run');
  return { dir, name, cwd: field('cwd') ?? 'empty', suite: field('suite') ?? 'capability', mode, prompt: body, component: tag ? `playbook:${tag}` : `case:${name}`, graders, ...(source_run ? { source_run } : {}) };
}

/** Extract rules/, playbooks/, agents/, tools/, evals/ of a ref into <arm>/core; make the isolated config in <arm>/cfg. */
function setupArm(repo, arm, root) {
  const core = path.join(root, 'core'); const cfg = path.join(root, 'cfg');
  fs.rmSync(root, { recursive: true, force: true });
  fs.mkdirSync(core, { recursive: true }); fs.mkdirSync(cfg, { recursive: true });
  const have = git(repo, 'ls-tree', '--name-only', arm.ref).split('\n').filter((p) => CORE_PARTS.includes(p));
  const tarFile = path.join(root, 'core.tar');
  execFileSync('git', ['-C', repo, 'archive', '--format=tar', '-o', tarFile, arm.ref, '--', ...have], { windowsHide: true });
  execFileSync('tar', ['-xf', '../core.tar'], { cwd: core, windowsHide: true }); // relative: GNU tar reads C: as a host
  fs.rmSync(tarFile);
  const rules = ['bootstrap', 'core', 'delivery'].map((r) => `@${slash(path.join(core, 'rules', `${r}.md`))}`);
  fs.writeFileSync(path.join(cfg, 'CLAUDE.md'), `${rules.join('\n')}\n`);
  const pb = path.join(core, 'playbooks'); const installed = [];
  if (fs.existsSync(pb)) {
    for (const e of fs.readdirSync(pb, { withFileTypes: true })) {
      if (!e.isDirectory() || e.name.startsWith('_') || !fs.existsSync(path.join(pb, e.name, 'SKILL.md'))) continue;
      execFileSync(process.execPath, [path.join(core, 'tools', 'install-skill.mjs'), '--src', path.join(pb, e.name), '--target', path.join(cfg, 'skills', e.name)], { windowsHide: true, stdio: 'pipe' });
      installed.push(e.name);
    }
  }
  const ag = path.join(core, 'agents');
  if (fs.existsSync(ag)) {
    fs.mkdirSync(path.join(cfg, 'agents'), { recursive: true });
    for (const f of fs.readdirSync(ag).filter((x) => x.endsWith('.md'))) fs.copyFileSync(path.join(ag, f), path.join(cfg, 'agents', f));
  }
  return { ...arm, core, cfg, installed, sha: git(repo, 'rev-parse', '--short', arm.ref) };
}

/** The real Vault's read-only inputs of a run: the fixture template and the fixture project's maps (fictional, no client data). */
function vaultInputs(repo, flag) {
  const vault = flag ? path.resolve(flag) : locateVault({ env: { ...process.env, EOS_CORE: '' }, core: repo }).vault;
  if (!vault) return {};
  const template = path.join(vault, 'local', 'fixtures', 'shelf-app');
  const project = path.join(vault, 'projects', 'fixture');
  return { template: fs.existsSync(template) ? template : null, project: fs.existsSync(project) ? project : null, vault };
}

/** A scratch Vault per trial (EOS_VAULT): the trial's run records land there, never in the real Vault, so a trial is
 *  never read as a field run. It holds a copy of the fixture project only. */
function makeScratchVault(dest, project) {
  fs.mkdirSync(path.join(dest, 'projects'), { recursive: true });
  if (project) fs.cpSync(project, path.join(dest, 'projects', 'fixture'), { recursive: true });
}

function makeTrialDir(c, arm, dest, template) {
  if (c.cwd === 'fixture:prepare' || c.cwd === 'fixture:doc-sample') {
    const args = [path.join(arm.core, 'evals', 'fixtures', 'prepare.mjs'), ...(c.cwd === 'fixture:doc-sample' ? ['--doc-sample'] : []), dest, ...(c.cwd === 'fixture:prepare' ? ['--template', template] : [])];
    execFileSync(process.execPath, args, { windowsHide: true, stdio: 'pipe', env: { ...process.env, EOS_CORE: arm.core } });
  } else if (c.cwd === 'core') { // a copy of the arm's Core: a retrieval case searches the repository itself (plan 070)
    fs.mkdirSync(dest, { recursive: true });
    for (const part of COPY_PARTS) if (fs.existsSync(path.join(arm.core, part))) fs.cpSync(path.join(arm.core, part), path.join(dest, part), { recursive: true });
  } else if (c.cwd === 'empty') fs.mkdirSync(dest, { recursive: true });
  else throw new Error(`unknown cwd "${c.cwd}" in case ${c.name}`);
}

function removeTrialDir(c, arm, dest) {
  if (c.cwd.startsWith('fixture:')) execFileSync(process.execPath, [path.join(arm.core, 'evals', 'fixtures', 'prepare.mjs'), '--remove', dest], { windowsHide: true, stdio: 'pipe' });
  else fs.rmSync(dest, { recursive: true, force: true, maxRetries: 3 });
}

// ---------- one trial ----------

async function grade(c, ctx, { trialDir, trialVault, transcript, judgeCfg, judgeDir }) {
  const results = [];
  for (const g of c.graders) {
    if (g.type === 'code') {
      const r = await runShell(g.command.replaceAll('{repo}', slash(ctx.repo)), { cwd: trialDir, env: { EOS_TRIAL_DIR: trialDir, EOS_TRIAL_VAULT: trialVault, EOS_TRANSCRIPT: transcript }, maxMs: CODE_GRADER_MAX_MS });
      results.push({ id: g.id, type: 'code', blocking: g.blocking, pass: r.timedOut ? null : r.code === 0, evidence: r.timedOut ? 'grader timed out' : `exit ${r.code}; ${r.out.trim().slice(-300)}` });
    } else {
      const prompt = `You are a grader. Judge the criterion below against the evidence on disk. Read the transcript (JSON lines) and inspect the trial directory and the trial's Vault (its run records) with your tools; do not modify anything.\n\nCriterion:\n${g.text}\n\nTrial directory: ${slash(trialDir)}\nTrial Vault: ${slash(trialVault)}\nTranscript: ${slash(transcript)}\n\nEnd your answer with one JSON object and nothing after it: {"pass": true|false|null, "evidence": "<one or two sentences>"}. Use null when you cannot tell.`;
      const out = path.join(judgeDir, `judge-${process.pid}-${Math.random().toString(36).slice(2)}.jsonl`);
      const r = await runHarness(ctx.harness, { prompt, maxTurns: JUDGE_MAX_TURNS, cwd: judgeDir, env: { CLAUDE_CONFIG_DIR: judgeCfg }, maxMs: JUDGE_MAX_MS, stdoutFile: out });
      const p = parseTranscript(fs.readFileSync(out, 'utf8'));
      fs.rmSync(out, { force: true });
      const v = r.timedOut ? { pass: null, evidence: 'judge timed out' } : p.error && !p.final ? { pass: null, evidence: `judge failed: ${p.error}` } : parseJudgeVerdict(p.final);
      results.push({ id: g.id, type: 'llm', blocking: g.blocking, pass: v.pass, evidence: v.evidence });
    }
  }
  return results;
}

async function runTrial(c, arm, k, ctx) {
  const started = new Date().toISOString();
  // A neutral trial id names every path a judge sees, so no path tells it which arm it grades. Under the run id: a
  // second run into the same --out (k more trials) never overwrites the first run's transcripts.
  const tid = Math.random().toString(36).slice(2, 10).padEnd(8, '0');
  const tdir = path.join(ctx.out, c.name, ctx.run, tid);
  fs.mkdirSync(tdir, { recursive: true });
  const transcript = path.join(tdir, 'transcript.jsonl');
  const trialDir = path.join(ctx.work, tid); const trialVault = path.join(ctx.work, `${tid}-vault`);
  const record = { schema: 1, date: started, run: ctx.run, trial_id: tid, component: c.component, version: `${arm.ref}@${arm.sha}`, suite: c.suite, harness: 'claude-code', harness_version: '', model: '', arm: arm.name, case: c.name, trial: k, pass: null, score: 0, tokens: { input: 0, output: 0, cache_read: 0, total: 0 }, time_ms: 0, tool_calls: { total: 0, errors: 0, rereads: 0 }, activated: [], files_read: 0, transcript, notes: '', ...(c.source_run ? { source_run: c.source_run } : {}) };
  let keep = true;
  try {
    makeScratchVault(trialVault, ctx.fixtureProject);
    makeTrialDir(c, arm, trialDir, ctx.template);
    const t0 = Date.now();
    const h = await runHarness(ctx.harness, { prompt: c.prompt, maxTurns: ctx.maxTurns, cwd: trialDir, env: { CLAUDE_CONFIG_DIR: arm.cfg, EOS_CORE: arm.core, EOS_VAULT: trialVault }, maxMs: ctx.maxMs, stdoutFile: transcript });
    const p = parseTranscript(fs.readFileSync(transcript, 'utf8'));
    Object.assign(record, { tokens: p.tokens, time_ms: p.time_ms || Date.now() - t0, tool_calls: p.tool_calls, activated: p.activated, files_read: p.files_read, model: p.model, harness_version: p.harness_version });
    const foreign = p.init_skills.filter((s) => !arm.installed.includes(s) && !ctx.allowSkills.includes(s));
    // A cap reached is the agent's failure: a fail with its tokens and time, so an arm that loops is seen (standard §6).
    // Contamination first: a trial that ran with foreign skills measures nothing, capped or not.
    if (foreign.length) record.error = `contaminated: init lists skills the arm did not install: ${foreign.join(', ')}`;
    else if (h.timedOut) { record.time_ms = Date.now() - t0; record.capped = 'time'; }
    else if (p.capped) record.capped = p.capped;
    else if (p.error) record.error = p.error + (h.stderr ? `; stderr: ${h.stderr.trim().slice(-200)}` : '');
    if (record.capped) {
      record.pass = false;
      record.notes = record.capped === 'time' ? `time cap of ${ctx.maxMin} min reached; harness killed` : `turn cap of ${ctx.maxTurns} reached`;
    } else if (!record.error) {
      const graded = await grade(c, ctx, { trialDir, trialVault, transcript, judgeCfg: ctx.judgeCfg, judgeDir: ctx.judgeDir });
      record.graders = graded;
      record.score = graded.length ? graded.filter((g) => g.pass === true).length / graded.length : 0;
      const verdict = (gs) => (gs.some((g) => g.pass === false) ? false : gs.length && gs.every((g) => g.pass === true) ? true : null);
      // Only blocking graders decide; an advisory (uncalibrated) judge is recorded, never counted (standard §5, §7).
      const blocking = graded.filter((g) => g.blocking);
      record.advisory_pass = verdict(graded);
      if (blocking.length) record.pass = verdict(blocking);
      else { record.gated = false; record.notes = 'no blocking grader: advisory only'; }
      keep = record.pass === false || (record.pass === null && record.advisory_pass !== true); // kept to read why
    }
  } catch (e) {
    record.pass = null; record.error = `infrastructure: ${e.message}`;
  }
  if (record.error) record.notes = record.error;
  if (keep) record.notes = `${record.notes ? `${record.notes}; ` : ''}trial dir kept: ${slash(trialDir)}, its Vault: ${slash(trialVault)}`.slice(0, 600);
  else {
    try { removeTrialDir(c, arm, trialDir); fs.rmSync(trialVault, { recursive: true, force: true, maxRetries: 3 }); } catch (e) { record.notes = `trial dir not removed: ${e.message}`; }
  }
  fs.appendFileSync(path.join(ctx.out, 'results.jsonl'), `${JSON.stringify(record)}\n`);
  const shown = record.error ? `error (${record.error})` : record.capped ? `fail (${record.capped} cap)` : record.gated === false ? `advisory ${record.advisory_pass}` : record.pass === null ? 'unknown' : record.pass ? 'pass' : 'fail';
  console.log(`${c.name} ${arm.name} t${k}: ${shown}`);
  return record;
}

// ---------- pass@k and the check trial ----------

/** Per case: pass@k (one of its first k trials passes) and pass^k (it has k trials and every one passes; an error or an
 *  unknown is not a pass); overall: the share of cases. A case is keyed with its arm when the rows hold more than one arm. */
export function passK(rows, k) {
  const arms = new Set(rows.map((r) => r.arm));
  const by = new Map();
  for (const r of rows) { const key = arms.size > 1 ? `${r.case} [${r.arm}]` : r.case; if (!by.has(key)) by.set(key, []); by.get(key).push(r.pass === true); }
  const cases = [...by].map(([name, all]) => { const t = all.slice(0, k); return { case: name, trials: t.length, passes: t.filter(Boolean).length, passAt: t.some(Boolean), passAll: t.length >= k && t.every(Boolean) }; });
  const share = (f) => (cases.length ? Math.round((cases.filter(f).length / cases.length) * 100) / 100 : 0);
  return { k, cases, passAt: share((c) => c.passAt), passAll: share((c) => c.passAll) };
}

function formatPassK(r) {
  const lines = r.cases.map((c) => `${c.case} | pass@${r.k} ${c.passAt ? 'yes' : 'no'} | pass^${r.k} ${c.passAll ? 'yes' : 'no'} | ${c.passes}/${c.trials}`);
  lines.push(`overall: pass@${r.k} ${r.passAt}, pass^${r.k} ${r.passAll} over ${r.cases.length} case(s)`);
  return lines.join('\n');
}

/** A `mode: check` trial: no agent and no model; the case's code graders run in the repo's working tree (EOS_TRIAL_DIR). */
async function runCheckTrial(c, arm, k, ctx) {
  const started = new Date().toISOString();
  const tid = Math.random().toString(36).slice(2, 10).padEnd(8, '0');
  const record = { schema: 1, date: started, run: ctx.run, trial_id: tid, component: c.component, version: `${arm.ref}@${arm.sha}`, suite: c.suite, harness: 'check', harness_version: '', model: '', arm: arm.name, case: c.name, trial: k, pass: null, score: 0, tokens: { input: 0, output: 0, cache_read: 0, total: 0 }, time_ms: 0, tool_calls: { total: 0, errors: 0, rereads: 0 }, activated: [], files_read: 0, transcript: '', notes: '', ...(c.source_run ? { source_run: c.source_run } : {}) };
  const t0 = Date.now();
  try {
    const graded = await grade(c, ctx, { trialDir: ctx.repo, trialVault: '', transcript: '' });
    record.graders = graded;
    record.score = graded.length ? graded.filter((g) => g.pass === true).length / graded.length : 0;
    record.pass = graded.some((g) => g.pass === false) ? false : graded.length && graded.every((g) => g.pass === true) ? true : null;
  } catch (e) { record.error = `infrastructure: ${e.message}`; }
  record.time_ms = Date.now() - t0;
  if (record.error) record.notes = record.error;
  fs.appendFileSync(path.join(ctx.out, 'results.jsonl'), `${JSON.stringify(record)}\n`);
  console.log(`${c.name} ${arm.name} t${k}: ${record.error ? `error (${record.error})` : record.pass === null ? 'unknown' : record.pass ? 'pass' : 'fail'}`);
  return record;
}

// ---------- commands ----------

function opts(argv) {
  const o = { cases: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    if (key === 'dry-run') { o[key] = true; continue; }
    if (key === 'cases') { while (argv[i + 1] && !argv[i + 1].startsWith('--')) o.cases.push(argv[++i]); continue; }
    o[key] = argv[++i];
  }
  return o;
}

async function cmdRun(argv) {
  const o = opts(argv);
  const arms = parseArms(o.arms);
  if (o.suite && !arms.length) arms.push({ name: 'new', ref: 'HEAD' });
  if ((!o.cases.length && !o.suite) || arms.length < 1 || arms.some((a) => !a.name || !a.ref) || (!o.out && !o.suite)) {
    console.error('usage: runner.mjs run --cases <dir>... --arms prev=<ref>,new=<ref> --trials 3 --out <dir> [--harness <cmd>] [--max-min 90] [--max-turns 150] [--dry-run]\n       runner.mjs run --suite <name> [--trials 3] [--out <dir>] [--dry-run]');
    return 64;
  }
  const dry = !!o['dry-run'];
  const trials = Number(o.trials ?? 3); const maxMin = Number(o['max-min'] ?? 90); const maxTurns = Number(o['max-turns'] ?? 150);
  const repo = path.resolve(o.repo ?? git(process.cwd(), 'rev-parse', '--show-toplevel'));
  const out = path.resolve(o.out ?? path.join(os.tmpdir(), 'eos', 'suite', `${o.suite}-${Date.now()}`));
  let dirs = o.cases;
  if (o.suite) {
    const sd = path.join(repo, 'evals', o.suite);
    const found = fs.existsSync(sd) ? fs.readdirSync(sd, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(sd, e.name, 'case.yaml'))).map((e) => path.join(sd, e.name)).sort() : [];
    if (!found.length) { console.error(`runner: no case in ${slash(sd)} (a case folder holds a case.yaml)`); return 64; }
    dirs = [...dirs, ...found];
  }
  const cases = dirs.map((d) => readCase(path.resolve(d)));
  const bad = cases.find((c) => c.mode === 'check' && c.graders.some((g) => g.type !== 'code'));
  if (bad) { console.error(`runner: case ${bad.name} is mode: check, so every grader must be type: code`); return 64; }
  const agent = cases.some((c) => c.mode !== 'check');
  if (!dry && agent && !process.env.CLAUDE_CODE_OAUTH_TOKEN && !process.env.ANTHROPIC_API_KEY) {
    console.error('no credential: set CLAUDE_CODE_OAUTH_TOKEN (create it once with `claude setup-token`) or ANTHROPIC_API_KEY; a credential file is never copied into a trial.');
    return 3;
  }
  for (const a of arms) a.sha = git(repo, 'rev-parse', '--short', a.ref);
  const runId = `run-${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 17)}-${Math.random().toString(36).slice(2, 6)}`;
  const plan = cases.map((c) => ({ c, order: shuffle(arms) }));
  // A neutral folder per arm: the agent's transcript shows its EOS_CORE path, and a judge reads that transcript.
  for (const a of arms) a.dir = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
  const armRoot = (a) => path.join(out, '_arms', runId, a.dir);
  const inputs = vaultInputs(repo, o.vault);
  if (!dry && agent && cases.some((c) => c.cwd === 'fixture:prepare') && !inputs.template) {
    console.error(`no fixture template: ${inputs.vault ? `${slash(path.join(inputs.vault, 'local', 'fixtures', 'shelf-app'))} is missing (run evals/fixtures/prepare.mjs --build-template)` : 'no Vault found (pass --vault, set EOS_VAULT or write local/vault.path)'}`);
    return 64;
  }
  if (dry) {
    console.log(`dry-run: ${cases.length * arms.length * trials} trial(s) planned (${cases.length} case(s) x ${arms.length} arm(s) x ${trials} trial(s)), at most ${CONCURRENCY} in parallel, ${maxMin} min and ${maxTurns} turns each; nothing is spawned`);
    for (const { c, order } of plan) for (let k = 1; k <= trials; k++) for (const a of order) console.log(`trial: ${c.name} ${a.name} t${k} (ref ${a.ref}@${a.sha}) cwd ${c.cwd} graders ${c.graders.length}${c.mode === 'check' ? ' check (no agent: the code graders run in the working tree)' : ''}`);
    if (agent) for (const a of arms) console.log(`config: ${a.name} ${slash(path.join(armRoot(a), 'cfg'))} core ${slash(path.join(armRoot(a), 'core'))} (git archive ${a.ref}: ${CORE_PARTS.join(', ')})`);
    console.log(`results: ${slash(path.join(out, 'results.jsonl'))}`);
    return 0;
  }
  fs.mkdirSync(out, { recursive: true });
  const ready = arms.map((a) => (agent ? setupArm(repo, a, armRoot(a)) : { ...a }));
  const byName = Object.fromEntries(ready.map((a) => [a.name, a]));
  const judgeDir = path.join(out, '_arms', '_judge'); const judgeCfg = path.join(judgeDir, 'cfg');
  if (agent) { fs.mkdirSync(judgeCfg, { recursive: true }); fs.writeFileSync(path.join(judgeCfg, 'CLAUDE.md'), ''); }
  const work = agent ? fs.mkdtempSync(path.join(os.tmpdir(), 'eos-eval-')) : out;
  const ctx = { repo, out, work, run: runId, harness: o.harness ?? 'claude', maxMs: maxMin * 60000, maxMin, maxTurns, judgeCfg, judgeDir, template: inputs.template, fixtureProject: inputs.project, allowSkills: (o['allow-skills'] ?? '').split(',').filter(Boolean) };
  console.log(`${runId}: ${cases.length * arms.length * trials} trial(s)`);
  // one queue entry per case (its trials run in sequence); at most CONCURRENCY cases at a time
  const done = [];
  const queue = plan.map((p) => async () => { for (let k = 1; k <= trials; k++) for (const a of p.order) done.push(await (p.c.mode === 'check' ? runCheckTrial : runTrial)(p.c, byName[a.name], k, ctx)); });
  const worker = async () => { while (queue.length) await queue.shift()(); };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker));
  if (agent) try { fs.rmdirSync(work); } catch { /* kept trial dirs live there */ }
  console.log(`results: ${slash(path.join(out, 'results.jsonl'))}`);
  if (o.suite || !agent) {
    const pk = passK(done, trials);
    console.log(formatPassK(pk));
    if (pk.cases.some((c) => !c.passAll)) return 1;
  }
  return 0;
}

function cmdReport(argv) {
  const o = opts(argv);
  if (!o.results || !o.prev || !o.new) { console.error('usage: runner.mjs report --results <file> --prev <arm> --new <arm> [--gate a,b] [--flaky a,b] [--new-cases a,b] [--k 3] [--max-trials 9]'); return 64; }
  const list = (s) => (s ?? '').split(',').filter(Boolean);
  const rows = fs.readFileSync(o.results, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
  const k = o.k ? Number(o.k) : 3;
  let r;
  try { r = report(rows, { prev: o.prev, new: o.new, gate: list(o.gate), flaky: list(o.flaky), newCases: list(o['new-cases']), k, maxTrials: o['max-trials'] ? Number(o['max-trials']) : 3 * k }); } catch (e) { console.error(`runner: ${e.message}`); return 64; }
  console.log(formatReport(r, { prev: o.prev, new: o.new }));
  return r.verdict === 'accept' ? 0 : r.verdict === 'inconclusive' ? 2 : 1;
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  if (cmd === 'run') return cmdRun(rest);
  if (cmd === 'report') return cmdReport(rest);
  console.error('usage: runner.mjs run|report ...');
  return 64;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(`runner: ${e.message}`); process.exitCode = 1; });
}
