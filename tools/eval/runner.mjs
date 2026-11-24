#!/usr/bin/env node
// eval runner (plan 040, slice 5a): runs eval cases against two Core versions (arms) with a headless harness, grades
// each trial and compares the arms. Node, no dependencies. Format: docs/standards/evaluation/formats-and-runner.md.
//   node tools/eval/runner.mjs run --cases <case dir>... --arms prev=<git ref>,new=<git ref> --trials 3 --out <dir>
//        [--harness <cmd>] [--max-min 90] [--max-turns 150] [--repo <Core repo>] [--vault <Vault>] [--allow-skills a,b] [--dry-run | --setup-only]
//        (the Vault is read only: the fixture template and the fixture project; each trial writes to a scratch Vault)
//   node tools/eval/runner.mjs report --results <file> --prev <arm> --new <arm> [--gate a,b] [--flaky a,b] [--new-cases a,b] [--k 3] [--max-trials 9]
// Exit: run 0 done, 3 no auth, 64 usage; report 0 accept, 1 regression or reject, 2 inconclusive, 64 usage or results recorded twice.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { locateVault } from '../lib/locate.mjs';
import { parse as parseYaml } from '../lib/yaml-subset.mjs';

const slash = (p) => p.replace(/\\/g, '/');
const CORE_PARTS = ['rules', 'playbooks', 'agents', 'tools', 'evals'];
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

/** The environment a trial's agent or judge gets: this process's, less every tracker or host credential (GH_*, GITHUB_*,
 *  GITLAB_*, BITBUCKET* or *_BITBUCKET_*, JIRA*, ATLASSIAN*, CLICKUP*, LINEAR_*, ASANA*, NOTION_*, and any name ending in
 *  TOKEN, SECRET, PASSWORD or API_KEY) so a trial cannot post, push or call a tracker as its owner; only the Claude
 *  credentials (CLAUDE_*, ANTHROPIC_*) stay. A case that needs a credential gets it from its own fixture. */
export function trialEnv(base) {
  const keep = /^(CLAUDE|ANTHROPIC)_/i;
  const drop = /^(GH_|GITHUB_|GITLAB_|BITBUCKET|JIRA|ATLASSIAN|CLICKUP|LINEAR_|ASANA|NOTION_)|_BITBUCKET_|(TOKEN|SECRET|PASSWORD|API_KEY)$/i;
  return Object.fromEntries(Object.entries(base).filter(([k]) => keep.test(k) || !drop.test(k)));
}

/** Run the harness hidden with a time cap; stdout goes to a file. Resolves { code, timedOut, stderr }. */
function runHarness(harness, { prompt, maxTurns, cwd, env, maxMs, stdoutFile }) {
  const h = resolveHarness(harness);
  const args = [...h.pre, '-p', ...(h.shell ? [] : [prompt]), '--output-format', 'stream-json', '--verbose', '--max-turns', String(maxTurns)];
  const fd = fs.openSync(stdoutFile, 'w');
  return new Promise((resolve) => {
    let timedOut = false; let stderr = '';
    const child = spawn(h.file, args, { cwd, env: { ...trialEnv(process.env), ...env }, windowsHide: true, shell: h.shell, stdio: [h.shell ? 'pipe' : 'ignore', fd, 'pipe'] });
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

function readCase(dir) {
  const yaml = fs.readFileSync(path.join(dir, 'case.yaml'), 'utf8');
  const field = (k) => yaml.match(new RegExp(`^${k}:\\s*(.+?)\\s*$`, 'm'))?.[1].replace(/^["']|["']$/g, '');
  const name = field('name') ?? path.basename(dir);
  const { fm, body } = splitFrontmatter(fs.readFileSync(path.join(dir, 'prompt.md'), 'utf8'));
  const gdir = path.join(dir, 'graders');
  const graders = fs.existsSync(gdir) ? fs.readdirSync(gdir).filter((f) => f.endsWith('.md')).sort().map((f) => parseGrader(fs.readFileSync(path.join(gdir, f), 'utf8'), f)) : [];
  const tag = fm.tags?.match(/\[\s*([^,\]\s]+)/)?.[1];
  const cap = (k) => { const n = Number(field(k)); return Number.isFinite(n) && n > 0 ? n : null; };
  const cwd = field('cwd') ?? 'empty';
  return { dir, name, cwd, base: field('base') ?? null, repos: parseRepoCwd(cwd, field('base')), maxMin: cap('max_min'), maxTurns: cap('max_turns'), suite: field('suite') ?? 'capability', prompt: body, component: tag ? `playbook:${tag}` : `case:${name}`, graders };
}

// ---------- repo cwds: a case on a real repository (plan 064, slice 0c) ----------

const NO_PUSH = 'https://no-push.invalid/';
const MAP_FILES = ['project.yaml', 'environment.md', 'conventions.md', 'INDEX.md', '_topics.yaml', 'taxonomy.md', 'extensions'];

/** `repo:<key>[@<sha>][+<key>[@<sha>]...]`: the repositories of a case; a sha missing from the cwd is the case's `base`.
 *  Null for any other cwd. */
export function parseRepoCwd(cwd, base) {
  const m = /^repo:(.*)$/.exec(String(cwd ?? ''));
  if (!m) return null;
  const list = m[1].split('+').map((s) => s.trim()).filter(Boolean).map((p) => { const [key, sha] = p.split('@'); return { key, sha: sha || base || null }; });
  if (!list.length || list.some((r) => !/^[A-Za-z0-9_-]+$/.test(r.key) || (r.sha && !/^[0-9a-f]{7,40}$/i.test(r.sha)))) throw new Error(`bad repo cwd "${cwd}": expected repo:<key>[@<sha>][+<key>...]`);
  return list;
}

/** The Vault project folder a case lives in: the nearest folder above it that holds a project.yaml. */
export function projectDirOf(caseDir) {
  for (let d = path.dirname(path.resolve(caseDir)); path.dirname(d) !== d; d = path.dirname(d)) if (fs.existsSync(path.join(d, 'project.yaml'))) return d;
  return null;
}

const remoteKey = (u) => String(u ?? '').trim().replace(/^[a-z+]+:\/\/([^@/]*@)?/i, '').replace(/^[^@/:]+@/, '').replace(/^([^/:]+):/, '$1/').replace(/\.git$/i, '').replace(/\/+$/, '').toLowerCase();

/** The owner's own checkout of a repository: the first of its `checkout:` and `paths:` that is a primary clone (its
 *  .git is a folder: a linked worktree is never used) whose origin is the repository's remote. */
export function findCheckout(repo) {
  const cand = [...(repo.checkout ? [repo.checkout] : []), ...(repo.paths ?? []).filter((p) => !String(p).includes('*'))];
  for (const p of cand) {
    const dotGit = path.join(p, '.git');
    try { if (!fs.statSync(dotGit).isDirectory()) continue; } catch { continue; }
    let url; try { url = git(p, 'config', '--get', 'remote.origin.url'); } catch { continue; }
    if (repo.remote && !remoteKey(url).includes(remoteKey(repo.remote))) continue;
    return { dir: p, url };
  }
  return null;
}

/** Resolve a repo case before anything is made: its project folder, each repository's checkout and the sha in it. */
export function resolveRepoCase(c) {
  const projectDir = projectDirOf(c.dir);
  if (!projectDir) throw new Error(`case ${c.name}: no project.yaml above ${slash(c.dir)} (a repo: case lives in a Vault project folder)`);
  const text = fs.readFileSync(path.join(projectDir, 'project.yaml'), 'utf8');
  const repos = parseYaml(text).repos ?? {};
  const list = c.repos.map((r) => {
    const def = repos[r.key];
    if (!def) throw new Error(`case ${c.name}: repository "${r.key}" is not in ${slash(path.join(projectDir, 'project.yaml'))}`);
    const found = findCheckout({ remote: def.remote, paths: def.paths, checkout: def.checkout });
    if (!found) throw new Error(`case ${c.name}: no primary checkout of "${r.key}" (remote ${def.remote ?? '?'}) among its paths; a linked worktree or a clone of another remote is never used`);
    if (r.sha) { try { git(found.dir, 'rev-parse', '--verify', '--quiet', `${r.sha}^{commit}`); } catch { throw new Error(`case ${c.name}: commit ${r.sha} is not in ${slash(found.dir)} (git fetch it there first)`); } }
    const sha = r.sha ? git(found.dir, 'rev-parse', `${r.sha}^{commit}`) : git(found.dir, 'rev-parse', 'HEAD');
    return { key: r.key, sha, pinned: !!r.sha, checkout: found.dir, url: found.url, name: path.basename(found.dir) };
  });
  return { projectDir, id: path.basename(projectDir), repos: list };
}

/** The URL prefixes a push to this remote's host could start with: https, http and ssh forms, with and without the
 *  user the URL names, and the scp form `git@host:`. Fed to `url.<no-push>.pushInsteadOf`. */
export function pushPrefixes(url) {
  const m = /^(?:[a-z+]+:\/\/)?(?:([^@/\s]+)@)?([^/:\s]+)(?::(\d+))?[/:]/i.exec(String(url).trim());
  if (!m) return [];
  const [, user, host, port] = m;
  const out = [`https://${host}/`, `http://${host}/`, `ssh://${host}/`, `ssh://git@${host}/`, `git@${host}:`];
  if (port) out.push(`https://${host}:${port}/`, `http://${host}:${port}/`, `ssh://${host}:${port}/`, `ssh://git@${host}:${port}/`);
  if (user && user !== 'git') out.push(`https://${user}@${host}/`, `ssh://${user}@${host}/`, `${user}@${host}:`);
  return out;
}

/** Every linked worktree the clone knows (one the trial's agent made), removed before its folder goes, so none is left
 *  dangling outside it. Only worktrees registered in the clone's own .git, never the owner's checkout. */
export function removeCloneWorktrees(dir) {
  let list;
  try { list = git(dir, 'worktree', 'list', '--porcelain'); } catch { return; }
  const paths = list.split(/\r?\n/).filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9).trim()).slice(1); // the first is the clone itself
  for (const p of paths) {
    try { git(dir, 'worktree', 'remove', '--force', p); } catch { fs.rmSync(p, { recursive: true, force: true, maxRetries: 3 }); }
  }
  try { git(dir, 'worktree', 'prune'); } catch { /* nothing to prune */ }
}

/** A local clone of the owner's checkout, never a worktree: shared objects, its origin URL kept so the project still
 *  resolves by remote, no URL to push to, detached at the sha. With a sha the tree is cut there: no branch, remote ref
 *  or tag is left, so `git log --all` reaches nothing later. Without one it is detached at the checkout's HEAD and
 *  keeps the checkout's own remote-tracking refs (a read-only view of the repository today). */
export function cloneRepo(r, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  execFileSync('git', ['clone', '--shared', '--no-checkout', '--no-tags', '-q', r.checkout, dest], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  const g = (...a) => git(dest, ...a);
  g('config', 'remote.origin.url', r.url);
  g('config', 'remote.origin.pushurl', NO_PUSH);
  // A push to the remote's own URL typed out (not through `origin`) is rewritten to the dead one too.
  for (const prefix of pushPrefixes(r.url)) g('config', '--add', `url.${NO_PUSH}.pushInsteadOf`, prefix);
  g('checkout', '-q', '--detach', r.sha);
  // Every ref goes at once, by removing the files: `update-ref -d` per ref needs a lock file named after the ref, and a
  // long branch name of a real repository is past the Windows path limit. The reflogs go too: the first entry of
  // logs/HEAD names the checkout's tip.
  const gd = path.join(dest, '.git');
  fs.rmSync(path.join(gd, 'packed-refs'), { force: true });
  fs.rmSync(path.join(gd, 'logs'), { recursive: true, force: true });
  for (const s of ['heads', 'remotes', 'tags']) { fs.rmSync(path.join(gd, 'refs', s), { recursive: true, force: true }); fs.mkdirSync(path.join(gd, 'refs', s), { recursive: true }); }
  if (!r.pinned) {
    // No sha: the owner's own view of origin (its remote-tracking refs, short names only), read-only, for code reads at origin/<branch>.
    const names = git(r.checkout, 'for-each-ref', '--format=%(refname)', 'refs/remotes/origin').split('\n').filter((n) => n && n.length <= 60 && !n.endsWith('/HEAD'));
    for (let i = 0; i < names.length; i += 50) git(dest, 'fetch', '-q', '--no-tags', r.checkout, ...names.slice(i, i + 50).map((n) => `+${n}:${n}`));
  }
  return dest;
}

/** The trial's tree for a repo case: one repository is the trial dir itself (the agent starts in it and its origin names
 *  the project); several are folders of it, one per checkout. */
function makeRepoTrialDir(c, dest, plan) {
  if (plan.repos.length === 1) return cloneRepo(plan.repos[0], dest);
  fs.mkdirSync(dest, { recursive: true });
  for (const r of plan.repos) cloneRepo(r, path.join(dest, r.name));
  return dest;
}

/** The scratch Vault of a repo case: the project's maps and binding, never its tickets, metrics or evals. */
function makeProjectVault(dest, plan) {
  const to = path.join(dest, 'projects', plan.id);
  fs.mkdirSync(to, { recursive: true });
  for (const f of MAP_FILES) if (fs.existsSync(path.join(plan.projectDir, f))) fs.cpSync(path.join(plan.projectDir, f), path.join(to, f), { recursive: true });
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
function makeScratchVault(dest, project, c) {
  fs.mkdirSync(path.join(dest, 'projects'), { recursive: true });
  if (c?.plan) makeProjectVault(dest, c.plan); // a repo case: its own project's maps and binding, not the fixture
  else if (project) fs.cpSync(project, path.join(dest, 'projects', 'fixture'), { recursive: true });
}

function makeTrialDir(c, arm, dest, template) {
  if (c.cwd === 'fixture:prepare' || c.cwd === 'fixture:doc-sample') {
    const args = [path.join(arm.core, 'evals', 'fixtures', 'prepare.mjs'), ...(c.cwd === 'fixture:doc-sample' ? ['--doc-sample'] : []), dest, ...(c.cwd === 'fixture:prepare' ? ['--template', template] : [])];
    execFileSync(process.execPath, args, { windowsHide: true, stdio: 'pipe', env: { ...process.env, EOS_CORE: arm.core } });
  } else if (c.repos) makeRepoTrialDir(c, dest, c.plan);
  else if (c.cwd === 'empty') fs.mkdirSync(dest, { recursive: true });
  else throw new Error(`unknown cwd "${c.cwd}" in case ${c.name}`);
}

function removeTrialDir(c, arm, dest) {
  if (c.cwd.startsWith('fixture:')) execFileSync(process.execPath, [path.join(arm.core, 'evals', 'fixtures', 'prepare.mjs'), '--remove', dest], { windowsHide: true, stdio: 'pipe' });
  else {
    if (c.repos) for (const d of fs.existsSync(path.join(dest, '.git')) ? [dest] : fs.existsSync(dest) ? fs.readdirSync(dest).map((n) => path.join(dest, n)) : []) removeCloneWorktrees(d);
    fs.rmSync(dest, { recursive: true, force: true, maxRetries: 3 });
  }
}

// ---------- one trial ----------

async function grade(c, ctx, { trialDir, trialVault, transcript, judgeCfg, judgeDir, core }) {
  const results = [];
  for (const g of c.graders) {
    if (g.type === 'code') {
      // EOS_CORE and EOS_VAULT are the arm's Core and the trial's Vault, as the agent saw them; EOS_TRIAL_VAULT is the same Vault.
      const r = await runShell(g.command, { cwd: trialDir, env: { EOS_TRIAL_DIR: trialDir, EOS_TRIAL_VAULT: trialVault, EOS_TRANSCRIPT: transcript, EOS_CORE: core, EOS_VAULT: trialVault }, maxMs: CODE_GRADER_MAX_MS });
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
  const record = { schema: 1, date: started, run: ctx.run, trial_id: tid, component: c.component, version: `${arm.ref}@${arm.sha}`, suite: c.suite, harness: 'claude-code', harness_version: '', model: '', arm: arm.name, case: c.name, trial: k, pass: null, score: 0, tokens: { input: 0, output: 0, cache_read: 0, total: 0 }, time_ms: 0, tool_calls: { total: 0, errors: 0, rereads: 0 }, activated: [], files_read: 0, transcript, notes: '' };
  let keep = true;
  try {
    makeScratchVault(trialVault, ctx.fixtureProject, c);
    makeTrialDir(c, arm, trialDir, ctx.template);
    const t0 = Date.now();
    const maxMin = c.maxMin ?? ctx.maxMin; const maxTurns = c.maxTurns ?? ctx.maxTurns; // a case may need more than the default
    const h = await runHarness(ctx.harness, { prompt: c.prompt, maxTurns, cwd: trialDir, env: { CLAUDE_CONFIG_DIR: arm.cfg, EOS_CORE: arm.core, EOS_VAULT: trialVault }, maxMs: maxMin * 60000, stdoutFile: transcript });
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
      record.notes = record.capped === 'time' ? `time cap of ${maxMin} min reached; harness killed` : `turn cap of ${maxTurns} reached`;
    } else if (!record.error) {
      const graded = await grade(c, ctx, { trialDir, trialVault, transcript, judgeCfg: ctx.judgeCfg, judgeDir: ctx.judgeDir, core: arm.core });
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

// ---------- commands ----------

function opts(argv) {
  const o = { cases: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    if (key === 'dry-run' || key === 'setup-only') { o[key] = true; continue; }
    if (key === 'cases') { while (argv[i + 1] && !argv[i + 1].startsWith('--')) o.cases.push(argv[++i]); continue; }
    o[key] = argv[++i];
  }
  return o;
}

/** `run --setup-only`: make each repo case's trial tree and scratch Vault, show what a trial would start in (remotes,
 *  HEAD, refs, the Vault, the project the resolver finds) and tear it down. No model, no credential, no arm. */
function setupOnly(cases) {
  const detached = (d) => { try { git(d, 'symbolic-ref', '-q', 'HEAD'); return false; } catch { return true; } };
  const resolver = path.join(import.meta.dirname, '..', 'which-lite.mjs');
  let bad = 0;
  for (const c of cases) {
    if (!c.plan) { console.log(`case ${c.name}: cwd ${c.cwd} is not a repo case; nothing to set up`); continue; }
    const work = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-eval-setup-'));
    const trialDir = path.join(work, 'trial'); const trialVault = path.join(work, 'vault');
    try {
      makeScratchVault(trialVault, null, c);
      makeTrialDir(c, null, trialDir, null);
      console.log(`case ${c.name}: trial dir: ${slash(trialDir)}`);
      const dirs = c.plan.repos.length === 1 ? [trialDir] : c.plan.repos.map((r) => path.join(trialDir, r.name));
      for (const d of dirs) {
        const count = (...s) => git(d, 'for-each-ref', '--format=%(refname)', ...s).split('\n').filter(Boolean).length;
        console.log(`repo ${path.basename(d)}:\n${git(d, 'remote', '-v').split('\n').map((l) => `  ${l}`).join('\n')}\n  ${detached(d) ? 'HEAD detached at' : 'HEAD on a branch at'} ${git(d, 'rev-parse', '--short=12', 'HEAD')} (${git(d, 'rev-parse', 'HEAD')})`);
        console.log(`  refs: ${count('refs/heads')} branch(es), ${count('refs/remotes')} remote-tracking, ${count('refs/tags')} tag(s); git log --all: ${git(d, 'rev-list', '--all', '--count')} commit(s)`);
      }
      console.log(`scratch Vault projects/${c.plan.id}: ${fs.readdirSync(path.join(trialVault, 'projects', c.plan.id)).sort().join(', ')}`);
      const w = spawnSync(process.execPath, [resolver, '--cwd', dirs[0]], { encoding: 'utf8', windowsHide: true, env: { ...process.env, EOS_VAULT: trialVault } });
      const f = Object.fromEntries(String(w.stdout).split('\n').map((l) => l.split(/:\s+/)).filter((p) => p.length === 2));
      console.log(`project: ${f.id ?? `UNRESOLVED (exit ${w.status})`} repo: ${f.repo ?? '?'} (which-lite, EOS_VAULT the scratch Vault)`);
      if (!f.id) bad++;
    } catch (e) { console.error(`setup of ${c.name} failed: ${e.message}`); bad++; }
    let removed = false;
    try { removeTrialDir(c, null, trialDir); fs.rmSync(work, { recursive: true, force: true, maxRetries: 3 }); removed = !fs.existsSync(work); } catch (e) { console.error(`teardown of ${c.name}: ${e.message}`); }
    console.log(`removed: ${removed}`);
    if (!removed) bad++;
  }
  return bad ? 1 : 0;
}

async function cmdRun(argv) {
  const o = opts(argv);
  if (o['setup-only']) {
    if (!o.cases.length) { console.error('usage: runner.mjs run --cases <dir>... --setup-only'); return 64; }
    let cases;
    try { cases = o.cases.map((d) => { const c = readCase(path.resolve(d)); if (c.repos) c.plan = resolveRepoCase(c); return c; }); } catch (e) { console.error(`runner: ${e.message}`); return 64; }
    return setupOnly(cases);
  }
  const arms = parseArms(o.arms);
  if (!o.cases.length || arms.length < 1 || arms.some((a) => !a.name || !a.ref) || !o.out) {
    console.error('usage: runner.mjs run --cases <dir>... --arms prev=<ref>,new=<ref> --trials 3 --out <dir> [--harness <cmd>] [--max-min 90] [--max-turns 150] [--dry-run]');
    return 64;
  }
  const dry = !!o['dry-run'];
  if (!dry && !process.env.CLAUDE_CODE_OAUTH_TOKEN && !process.env.ANTHROPIC_API_KEY) {
    console.error('no credential: set CLAUDE_CODE_OAUTH_TOKEN (create it once with `claude setup-token`) or ANTHROPIC_API_KEY; a credential file is never copied into a trial.');
    return 3;
  }
  const trials = Number(o.trials ?? 3); const maxMin = Number(o['max-min'] ?? 90); const maxTurns = Number(o['max-turns'] ?? 150);
  const repo = path.resolve(o.repo ?? git(process.cwd(), 'rev-parse', '--show-toplevel'));
  const out = path.resolve(o.out);
  const cases = o.cases.map((d) => readCase(path.resolve(d)));
  // A repo case is resolved before anything is made: a missing checkout or sha stops the run, not a trial.
  try { for (const c of cases) if (c.repos) c.plan = resolveRepoCase(c); } catch (e) { console.error(`runner: ${e.message}`); return 64; }
  for (const a of arms) a.sha = git(repo, 'rev-parse', '--short', a.ref);
  const runId = `run-${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 17)}-${Math.random().toString(36).slice(2, 6)}`;
  const plan = cases.map((c) => ({ c, order: shuffle(arms) }));
  // A neutral folder per arm: the agent's transcript shows its EOS_CORE path, and a judge reads that transcript.
  for (const a of arms) a.dir = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
  const armRoot = (a) => path.join(out, '_arms', runId, a.dir);
  const inputs = vaultInputs(repo, o.vault);
  if (!dry && cases.some((c) => c.cwd === 'fixture:prepare') && !inputs.template) {
    console.error(`no fixture template: ${inputs.vault ? `${slash(path.join(inputs.vault, 'local', 'fixtures', 'shelf-app'))} is missing (run evals/fixtures/prepare.mjs --build-template)` : 'no Vault found (pass --vault, set EOS_VAULT or write local/vault.path)'}`);
    return 64;
  }
  if (dry) {
    console.log(`dry-run: ${cases.length * arms.length * trials} trial(s) planned (${cases.length} case(s) x ${arms.length} arm(s) x ${trials} trial(s)), at most ${CONCURRENCY} in parallel, ${maxMin} min and ${maxTurns} turns each unless a case sets its own; nothing is spawned`);
    for (const { c } of plan) for (const r of c.plan?.repos ?? []) console.log(`repo ${r.key}: ${slash(r.checkout)} at ${r.sha.slice(0, 12)} (${r.pinned ? 'pinned' : 'the checkout HEAD'}), a shared local clone with a push URL that cannot be reached; project ${c.plan.id}`);
    for (const { c, order } of plan) for (let k = 1; k <= trials; k++) for (const a of order) console.log(`trial: ${c.name} ${a.name} t${k} (ref ${a.ref}@${a.sha}) cwd ${c.cwd} graders ${c.graders.length} caps ${c.maxMin ?? maxMin} min ${c.maxTurns ?? maxTurns} turns`);
    for (const a of arms) console.log(`config: ${a.name} ${slash(path.join(armRoot(a), 'cfg'))} core ${slash(path.join(armRoot(a), 'core'))} (git archive ${a.ref}: ${CORE_PARTS.join(', ')})`);
    console.log(`results: ${slash(path.join(out, 'results.jsonl'))}`);
    return 0;
  }
  fs.mkdirSync(out, { recursive: true });
  const ready = arms.map((a) => setupArm(repo, a, armRoot(a)));
  const byName = Object.fromEntries(ready.map((a) => [a.name, a]));
  const judgeDir = path.join(out, '_arms', '_judge'); const judgeCfg = path.join(judgeDir, 'cfg');
  fs.mkdirSync(judgeCfg, { recursive: true }); fs.writeFileSync(path.join(judgeCfg, 'CLAUDE.md'), '');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-eval-'));
  const ctx = { out, work, run: runId, harness: o.harness ?? 'claude', maxMs: maxMin * 60000, maxMin, maxTurns, judgeCfg, judgeDir, template: inputs.template, fixtureProject: inputs.project, allowSkills: (o['allow-skills'] ?? '').split(',').filter(Boolean) };
  console.log(`${runId}: ${cases.length * arms.length * trials} trial(s)`);
  // one queue entry per case (its trials run in sequence); at most CONCURRENCY cases at a time
  const queue = plan.map((p) => async () => { for (let k = 1; k <= trials; k++) for (const a of p.order) await runTrial(p.c, byName[a.name], k, ctx); });
  const worker = async () => { while (queue.length) await queue.shift()(); };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker));
  try { fs.rmdirSync(work); } catch { /* kept trial dirs live there */ }
  console.log(`results: ${slash(path.join(out, 'results.jsonl'))}`);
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
