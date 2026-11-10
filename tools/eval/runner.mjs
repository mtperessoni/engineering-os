#!/usr/bin/env node
// eval runner (plan 040, slice 5a): runs eval cases against two Core versions (arms) with a headless harness, grades
// each trial and compares the arms. Node, no dependencies. Format: docs/standards/evaluation/formats-and-runner.md.
//   node tools/eval/runner.mjs run --cases <case dir>... --arms prev=<git ref>,new=<git ref> --trials 3 --out <dir>
//        [--harness <cmd>] [--max-min 90] [--max-turns 150] [--repo <Core repo>] [--allow-skills a,b] [--dry-run]
//   node tools/eval/runner.mjs report --results <file> --prev <arm> --new <arm> [--gate a,b] [--flaky a,b] [--new-cases a,b] [--k 3]
// Exit: run 0 done, 3 no auth, 64 usage; report 0 accept, 1 regression or reject, 2 inconclusive, 64 usage or results recorded twice.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';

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

/** A grader file: frontmatter `type: code|llm` (code also `command:`), body is the criterion text. */
export function parseGrader(text, file) {
  const { fm, body } = splitFrontmatter(text);
  const id = path.basename(file).replace(/\.md$/, '');
  const type = fm.type;
  if (type !== 'code' && type !== 'llm') throw new Error(`grader ${id}: type must be code or llm`);
  if (type === 'code') {
    if (!fm.command) throw new Error(`grader ${id}: a code grader needs a command: line in its frontmatter`);
    return { id, type, command: fm.command, text: body };
  }
  return { id, type, text: body };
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
  const u = result?.usage ?? {};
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
  else if (String(result.subtype ?? '').startsWith('error_max_turns')) out.error = 'turn cap reached (max-turns)';
  else if (result.is_error) out.error = `harness reported an error (${result.subtype ?? 'unknown'})`;
  return out;
}

// ---------- report ----------

const sum = (a) => a.reduce((s, x) => s + x, 0);

/** Compare two arms over a list of result records, by standard eval-driven-development.md §6. Pure.
 *  Per case: the arms need the same number of valid trials (pass not null), at least k; a case with fewer passes on the
 *  new arm after only k trials needs k more on both arms (`more`: rerun `run` into the same --out, whose new run id adds
 *  its trials); over all its trials it regresses at 2 fewer passes,
 *  or a gate case losing pass^k. A new case (rule 1) passes at least 2 of 3 on the new arm and more than on the previous
 *  one, pass^k for a gate case. The aggregate regresses beyond the noise floor (3 points or one standard error of the
 *  difference); tokens and wall time per valid trial at +25 %. Verdict: regression, reject, inconclusive or accept. */
export function report(rows, { prev, new: next, gate = [], flaky = [], newCases = [], k = 3 }) {
  const seen = new Set();
  for (const r of rows) {
    // A second run into the same --out adds its k trials (rule 2's "k more"); the same run appended twice is refused.
    const key = `${r.run ?? ''}|${r.arm}|${r.case}|${r.trial}`;
    if (seen.has(key)) throw new Error(`${r.case} trial ${r.trial} of arm ${r.arm}${r.run ? ` in ${r.run}` : ''} is recorded twice`);
    seen.add(key);
  }
  const ok = (r) => r.pass !== null && r.pass !== undefined;
  const valid = (arm, c) => rows.filter((r) => r.arm === arm && r.case === c && ok(r)).sort((a, b) => a.trial - b.trial);
  const names = [...new Set(rows.filter((r) => r.arm === prev || r.arm === next).map((r) => r.case))].filter((c) => !flaky.includes(c)).sort();
  const table = []; const regressed = []; const more = []; const uneven = [];
  const rejected = newCases.filter((c) => !names.includes(c)); // listed but never run: rule 1 is not met
  const all = (l) => l.length > 0 && l.every((r) => r.pass);
  for (const c of names) {
    const p = valid(prev, c); const n = valid(next, c);
    const versions = (l) => new Set(l.map((r) => r.version)).size;
    if (p.length < k || n.length < k || p.length !== n.length || versions(p) > 1 || versions(n) > 1) { uneven.push(c); continue; }
    const row = { case: c, prev: { passes: p.filter((r) => r.pass).length, trials: p.length }, new: { passes: n.filter((r) => r.pass).length, trials: n.length } };
    table.push(row);
    if (newCases.includes(c)) {
      const met = gate.includes(c) ? all(n) : row.new.passes * 3 >= row.new.trials * 2;
      if (!met || row.new.passes <= row.prev.passes) rejected.push(c);
      continue;
    }
    if (row.new.passes >= row.prev.passes) continue;
    if (p.length < 2 * k) { more.push(c); continue; }
    if (row.prev.passes - row.new.passes >= 2 || (gate.includes(c) && all(p) && !all(n))) regressed.push(c);
  }
  const arm = (name, key) => {
    // New cases are red on the previous arm by design: they stay out of the aggregate (rule 3), so they hide no regression.
    const rates = table.filter((r) => !newCases.includes(r.case)).map((r) => r[key].passes / r[key].trials);
    const mean = rates.length ? sum(rates) / rates.length : 0;
    const sd = rates.length > 1 ? Math.sqrt(sum(rates.map((x) => (x - mean) ** 2)) / (rates.length - 1)) : 0;
    const mine = rows.filter((r) => r.arm === name && ok(r) && table.some((t) => t.case === r.case));
    const tokens = sum(mine.map((r) => r.tokens?.total ?? 0)); const time = sum(mine.map((r) => r.time_ms ?? 0));
    return { name, mean, se: rates.length ? sd / Math.sqrt(rates.length) : 0, trials: mine.length, tokens, time_ms: time, tokens_per_trial: mine.length ? tokens / mine.length : 0, time_per_trial: mine.length ? time / mine.length : 0 };
  };
  const arms = { prev: arm(prev, 'prev'), new: arm(next, 'new') };
  const settled = table.length && !more.length && !uneven.length;
  if (settled && arms.prev.mean - arms.new.mean > Math.max(0.03, Math.hypot(arms.prev.se, arms.new.se)) + 1e-9) regressed.push('aggregate');
  if (table.length) {
    if (arms.prev.tokens_per_trial > 0 && arms.new.tokens_per_trial > arms.prev.tokens_per_trial * 1.25 + 1e-9) regressed.push('tokens');
    if (arms.prev.time_per_trial > 0 && arms.new.time_per_trial > arms.prev.time_per_trial * 1.25 + 1e-9) regressed.push('time');
  }
  const verdict = regressed.length ? 'regression' : rejected.length ? 'reject' : !settled ? 'inconclusive' : 'accept';
  return { verdict, regressed, rejected, more, uneven, cases: table.length, trials: arms.prev.trials + arms.new.trials, table, arms };
}

function formatReport(r, names) {
  const pct = (x) => `${(x * 100).toFixed(1)}%`;
  const lines = [`case | ${names.prev} | ${names.new}`];
  for (const t of r.table) lines.push(`${t.case} | ${t.prev.passes}/${t.prev.trials} | ${t.new.passes}/${t.new.trials}`);
  for (const k of ['prev', 'new']) {
    const a = r.arms[k];
    lines.push(`${a.name}: mean pass rate ${pct(a.mean)} (se ${pct(a.se)}), tokens ${a.tokens}, wall time ${(a.time_ms / 60000).toFixed(1)} min`);
  }
  lines.push(`cases: ${r.cases}, trials: ${r.trials}`);
  if (r.more.length) lines.push(`run k more trials on both arms: ${r.more.join(', ')}`);
  if (r.uneven.length) lines.push(`not compared (fewer than k or unequal valid trials, or two versions in one arm): ${r.uneven.join(', ')}`);
  if (r.rejected.length) lines.push(`new cases short of rule 1: ${r.rejected.join(', ')}`);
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

function readCase(dir) {
  const yaml = fs.readFileSync(path.join(dir, 'case.yaml'), 'utf8');
  const field = (k) => yaml.match(new RegExp(`^${k}:\\s*(.+?)\\s*$`, 'm'))?.[1].replace(/^["']|["']$/g, '');
  const name = field('name') ?? path.basename(dir);
  const { fm, body } = splitFrontmatter(fs.readFileSync(path.join(dir, 'prompt.md'), 'utf8'));
  const gdir = path.join(dir, 'graders');
  const graders = fs.existsSync(gdir) ? fs.readdirSync(gdir).filter((f) => f.endsWith('.md')).sort().map((f) => parseGrader(fs.readFileSync(path.join(gdir, f), 'utf8'), f)) : [];
  const tag = fm.tags?.match(/\[\s*([^,\]\s]+)/)?.[1];
  return { dir, name, cwd: field('cwd') ?? 'empty', suite: field('suite') ?? 'capability', prompt: body, component: tag ? `playbook:${tag}` : `case:${name}`, graders };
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

function makeTrialDir(c, arm, dest) {
  if (c.cwd === 'fixture:prepare' || c.cwd === 'fixture:doc-sample') {
    const args = [path.join(arm.core, 'evals', 'fixtures', 'prepare.mjs'), ...(c.cwd === 'fixture:doc-sample' ? ['--doc-sample'] : []), dest];
    execFileSync(process.execPath, args, { windowsHide: true, stdio: 'pipe', env: { ...process.env, EOS_CORE: arm.core } });
  } else if (c.cwd === 'empty') fs.mkdirSync(dest, { recursive: true });
  else throw new Error(`unknown cwd "${c.cwd}" in case ${c.name}`);
}

function removeTrialDir(c, arm, dest) {
  if (c.cwd.startsWith('fixture:')) execFileSync(process.execPath, [path.join(arm.core, 'evals', 'fixtures', 'prepare.mjs'), '--remove', dest], { windowsHide: true, stdio: 'pipe' });
  else fs.rmSync(dest, { recursive: true, force: true, maxRetries: 3 });
}

// ---------- one trial ----------

async function grade(c, ctx, { trialDir, transcript, judgeCfg, judgeDir }) {
  const results = [];
  for (const g of c.graders) {
    if (g.type === 'code') {
      const r = await runShell(g.command, { cwd: trialDir, env: { EOS_TRIAL_DIR: trialDir, EOS_TRANSCRIPT: transcript }, maxMs: CODE_GRADER_MAX_MS });
      results.push({ id: g.id, type: 'code', pass: r.timedOut ? null : r.code === 0, evidence: r.timedOut ? 'grader timed out' : `exit ${r.code}; ${r.out.trim().slice(-300)}` });
    } else {
      const prompt = `You are a grader. Judge the criterion below against the evidence on disk. Read the transcript (JSON lines) and inspect the trial directory with your tools; do not modify anything.\n\nCriterion:\n${g.text}\n\nTrial directory: ${slash(trialDir)}\nTranscript: ${slash(transcript)}\n\nEnd your answer with one JSON object and nothing after it: {"pass": true|false|null, "evidence": "<one or two sentences>"}. Use null when you cannot tell.`;
      const out = path.join(judgeDir, `judge-${process.pid}-${Math.random().toString(36).slice(2)}.jsonl`);
      const r = await runHarness(ctx.harness, { prompt, maxTurns: JUDGE_MAX_TURNS, cwd: judgeDir, env: { CLAUDE_CONFIG_DIR: judgeCfg }, maxMs: JUDGE_MAX_MS, stdoutFile: out });
      const p = parseTranscript(fs.readFileSync(out, 'utf8'));
      fs.rmSync(out, { force: true });
      const v = r.timedOut ? { pass: null, evidence: 'judge timed out' } : p.error && !p.final ? { pass: null, evidence: `judge failed: ${p.error}` } : parseJudgeVerdict(p.final);
      results.push({ id: g.id, type: 'llm', pass: v.pass, evidence: v.evidence });
    }
  }
  return results;
}

async function runTrial(c, arm, k, ctx) {
  const started = new Date().toISOString();
  // Under the run id: a second run into the same --out (k more trials) never overwrites the first run's transcripts.
  const caseDir = path.join(ctx.out, c.name); const tdir = path.join(caseDir, ctx.run, `${arm.name}-t${k}`);
  fs.mkdirSync(tdir, { recursive: true });
  const transcript = path.join(tdir, 'transcript.jsonl');
  const trialDir = path.join(ctx.work, `${c.name}-${ctx.run}-${arm.name}-t${k}`);
  const record = { schema: 1, date: started, run: ctx.run, component: c.component, version: `${arm.ref}@${arm.sha}`, suite: c.suite, harness: 'claude-code', harness_version: '', model: '', arm: arm.name, case: c.name, trial: k, pass: null, score: 0, tokens: { input: 0, output: 0, cache_read: 0, total: 0 }, time_ms: 0, tool_calls: { total: 0, errors: 0, rereads: 0 }, activated: [], files_read: 0, transcript, notes: '' };
  let keep = true;
  try {
    makeTrialDir(c, arm, trialDir);
    const t0 = Date.now();
    const h = await runHarness(ctx.harness, { prompt: c.prompt, maxTurns: ctx.maxTurns, cwd: trialDir, env: { CLAUDE_CONFIG_DIR: arm.cfg, EOS_CORE: arm.core }, maxMs: ctx.maxMs, stdoutFile: transcript });
    const p = parseTranscript(fs.readFileSync(transcript, 'utf8'));
    Object.assign(record, { tokens: p.tokens, time_ms: p.time_ms || Date.now() - t0, tool_calls: p.tool_calls, activated: p.activated, files_read: p.files_read, model: p.model, harness_version: p.harness_version });
    const foreign = p.init_skills.filter((s) => !arm.installed.includes(s) && !ctx.allowSkills.includes(s));
    if (h.timedOut) { record.time_ms = Date.now() - t0; record.error = `time cap of ${ctx.maxMin} min reached; harness killed`; }
    else if (foreign.length) record.error = `contaminated: init lists skills the arm did not install: ${foreign.join(', ')}`;
    else if (p.error) record.error = p.error + (h.stderr ? `; stderr: ${h.stderr.trim().slice(-200)}` : '');
    if (!record.error) {
      const graded = await grade(c, ctx, { trialDir, transcript, judgeCfg: ctx.judgeCfg, judgeDir: ctx.judgeDir });
      record.graders = graded;
      record.score = graded.length ? graded.filter((g) => g.pass === true).length / graded.length : 0;
      record.pass = graded.some((g) => g.pass === false) ? false : graded.length && graded.every((g) => g.pass === true) ? true : null;
      keep = record.pass !== true;
    }
  } catch (e) {
    record.pass = null; record.error = `infrastructure: ${e.message}`;
  }
  if (record.error) record.notes = record.error;
  if (keep) record.notes = `${record.notes ? `${record.notes}; ` : ''}trial dir kept: ${slash(trialDir)}`.slice(0, 600);
  else { try { removeTrialDir(c, arm, trialDir); } catch (e) { record.notes = `trial dir not removed: ${e.message}`; } }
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
  for (const a of arms) a.sha = git(repo, 'rev-parse', '--short', a.ref);
  const runId = `run-${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 17)}-${Math.random().toString(36).slice(2, 6)}`;
  const plan = cases.map((c) => ({ c, order: shuffle(arms) }));
  const armRoot = (a) => path.join(out, '_arms', runId, a.name);
  if (dry) {
    console.log(`dry-run: ${cases.length * arms.length * trials} trial(s) planned (${cases.length} case(s) x ${arms.length} arm(s) x ${trials} trial(s)), at most ${CONCURRENCY} in parallel, ${maxMin} min and ${maxTurns} turns each; nothing is spawned`);
    for (const { c, order } of plan) for (let k = 1; k <= trials; k++) for (const a of order) console.log(`trial: ${c.name} ${a.name} t${k} (ref ${a.ref}@${a.sha}) cwd ${c.cwd} graders ${c.graders.length}`);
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
  const ctx = { out, work, run: runId, harness: o.harness ?? 'claude', maxMs: maxMin * 60000, maxMin, maxTurns, judgeCfg, judgeDir, allowSkills: (o['allow-skills'] ?? '').split(',').filter(Boolean) };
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
  if (!o.results || !o.prev || !o.new) { console.error('usage: runner.mjs report --results <file> --prev <arm> --new <arm> [--gate a,b] [--flaky a,b] [--new-cases a,b] [--k 3]'); return 64; }
  const list = (s) => (s ?? '').split(',').filter(Boolean);
  const rows = fs.readFileSync(o.results, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
  let r;
  try { r = report(rows, { prev: o.prev, new: o.new, gate: list(o.gate), flaky: list(o.flaky), newCases: list(o['new-cases']), k: o.k ? Number(o.k) : 3 }); } catch (e) { console.error(`runner: ${e.message}`); return 64; }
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
