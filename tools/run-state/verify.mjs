#!/usr/bin/env node
// verify: the final verification of a run as one tool (plan 073 slice 3, "Proof by tools"). It runs the checks the
// project's bindings name (run contract §2: test_cmd, lint_cmd, typecheck_cmd, e2e, full_suite, else their §2 defaults)
// and writes their results into a block of <run>/evidence/final.md, which G4 reads (checks.mjs g4) instead of prose.
//   node verify.mjs checks <run> --repo <key> --project <project.yaml> --base-tree <dir> [--tree <dir>] [--url <u>]
//        [--base-url <u>] [--runs <N>] [--test <path>] [--regression-cmd <cmd>] [--related <list file>] [--out <dir>]
//     the regression test red at the base and N of N green at HEAD, the related tests, the type check and lint, each
//     failure compared with the run's `baseline` line; the full-suite row stays as it was, or `pending`
//   node verify.mjs suite <run> --repo <key> --project <project.yaml> [--tree <dir>] [--out <dir>]
//     the full suite once at HEAD, refused while a `process` line of the run is still up (EFF-09); stamps its SHA, so a
//     commit after it makes G4 ask for a rerun
// Exit 1 on a failing check, 2 on a usage error. Raw output goes to <out> (default <tmp>/eos/<run name>/), never the run.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parse } from '../lib/yaml-subset.mjs';
import { readLedger } from './ledger.mjs';

export const ROWS = ['Regression test', 'Related tests', 'Type check', 'Lint', 'Full suite'];
const SUITE = 'Full suite';
const TEST_FILE = /[\w@.\/\\-]+\.(?:spec|test|cy)\.\w+|[\w@.\/\\-]*test_[\w.-]*\.py\b|[\w@.\/\\-]+_test\.(?:py|go)\b|[\w@.\/\\-]+_spec\.rb\b/g;
const norm = (p) => p.replace(/\\/g, '/').replace(/^\.\//, '');
const sha12 = (s) => String(s ?? '').trim().slice(0, 12);
const readIf = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : null);
const cell = (s) => String(s).replace(/\|/g, '/').replace(/\n/g, ' ');

/** Default exec: a hidden shell ([R-OPS-03]); exit code and stdout with stderr. */
export function shellExec(cmd, { cwd }) {
  const r = spawnSync(cmd, { cwd, shell: true, windowsHide: true, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  return { code: r.status ?? 1, out: `${r.stdout ?? ''}${r.stderr ?? ''}${r.error ? `\n${r.error.message}` : ''}` };
}

// The run contract §2 defaults for a missing check binding: package.json scripts through the lockfile's package
// manager, then scripts/gates.sh targets. Nothing found: not run, never guessed.
function defaultCmd(name, tree) {
  const pkgText = readIf(path.join(tree, 'package.json'));
  if (pkgText) {
    let scripts = {};
    try { scripts = JSON.parse(pkgText).scripts ?? {}; } catch { scripts = {}; }
    const pm = fs.existsSync(path.join(tree, 'pnpm-lock.yaml')) ? 'pnpm' : fs.existsSync(path.join(tree, 'yarn.lock')) ? 'yarn'
      : fs.existsSync(path.join(tree, 'bun.lockb')) ? 'bun' : 'npm';
    const pass = pm === 'npm' ? 'npm test -- <path>' : `${pm} test <path>`;
    if (name === 'test_cmd' && scripts.test) return pass;
    if (name === 'full_suite' && scripts.test) return `${pm} test`;
    if (name === 'lint_cmd' && scripts.lint) return `${pm} run lint`;
    if (name === 'typecheck_cmd') { const s = ['typecheck', 'type-check'].find((k) => scripts[k]); if (s) return `${pm} run ${s}`; }
  }
  if (fs.existsSync(path.join(tree, 'scripts', 'gates.sh'))) {
    const t = { test_cmd: 'one <path>', lint_cmd: 'lint-files <files>', full_suite: 'offline' }[name];
    if (t) return `bash scripts/gates.sh ${t}`;
  }
  if (name === 'e2e') for (const c of ['playwright.config.ts', 'playwright.config.js', 'playwright.config.mjs']) if (fs.existsSync(path.join(tree, c))) return 'npx playwright test <path>';
  return null;
}

/** A check binding for one repository: { cmd, source: 'binding' | 'default' } or { notRun: reason } (run contract §2). */
export function resolveCmd(bindings, name, repo, tree) {
  let v = bindings?.[name];
  const kinds = (o) => o && typeof o === 'object' && ['cmd', 'skill', 'recipe', 'kind'].some((k) => k in o);
  if (v && typeof v === 'object' && !kinds(v)) v = v[repo];
  if (typeof v === 'string' && v.trim()) return { cmd: v.trim(), source: 'binding' };
  if (v && typeof v === 'object') {
    if (typeof v.cmd === 'string') return { cmd: v.cmd, source: 'binding' };
    if (v.skill) return { notRun: `${name} bound as skill: ${v.skill}; run it and record its result` };
    if (v.recipe) return { notRun: `${name} bound as recipe: ${v.recipe}; run it and record its result` };
    if (v.kind === 'none') return { notRun: `${name} bound as kind: none` };
  }
  const d = defaultCmd(name, tree);
  if (d) return { cmd: d, source: 'default' };
  return { notRun: `no ${name} bound and no default found` };
}

const fill = (cmd, files, url) => cmd.replace(/<path>|<files>/g, files.join(' ')).replace(/<url>/g, url ?? '<url>');

/** The newest `baseline` line of the repository, or null. */
function baselineOf(entries, repo) {
  return entries.filter((e) => e.kind === 'baseline' && e.repo === repo).at(-1) ?? null;
}

/** Compare failing IDs with the baseline: { status, vs, problem }. */
function compare(check, repo, ids, baseline) {
  if (!ids.length) return { status: 'pass', vs: 'none' };
  if (!baseline) return { status: 'fail', vs: `no baseline line for ${repo}`, problem: `${check}: no baseline line for ${repo}: every failure is new (${ids.join(', ')})` };
  if (baseline.status !== 'done') return { status: 'fail', vs: 'baseline running', problem: `${check}: the baseline for ${repo} is still running` };
  const known = new Set((baseline.failing ?? []).map(norm));
  const fresh = ids.filter((id) => !known.has(id) && !known.has(id.split(': ')[0]));
  if (!fresh.length) return { status: 'pass', vs: 'all failures in baseline' };
  return { status: 'fail', vs: `new: ${fresh.join(', ')}`, problem: `${check}: new: ${fresh.join(', ')}` };
}

const testIds = (out) => [...new Set(out.split('\n').filter((l) => /^\s*(?:FAIL|✕|✗|×|not ok)\b|\bfail(?:ed|ing|ure)\b/i.test(l))
  .flatMap((l) => l.match(TEST_FILE) ?? []).map(norm))];
const tscIds = (out) => [...new Set([...out.matchAll(/^\s*(.+?)(?:\(\d+,\d+\)|:\d+:\d+)\s*[:-]\s*error\s+(TS\d+)/gm)].map((m) => `${norm(m[1].trim())}: ${m[2]}`))];
const lintIds = (out, files) => files.filter((f) => out.replace(/\\/g, '/').includes(f));

/** Run one check through exec, its raw output to outDir; failing IDs by parser; compared with the baseline. */
function runCheck({ check, repo, cmd, cwd, runCmd, outDir, parser, baseline }) {
  const r = runCmd(cmd, { cwd });
  fs.writeFileSync(path.join(outDir, `${check.toLowerCase().replace(/\W+/g, '-')}-${repo}.txt`), `$ ${cmd}\nexit ${r.code}\n${r.out}`);
  if (r.code === 0) return { status: 'pass', result: 'exit 0', vs: 'none', code: 0 };
  const ids = parser(r.out);
  if (!ids.length) return { status: 'fail', result: `exit ${r.code}`, vs: 'no failure named in the output', problem: `${check}: exit ${r.code}, no failure named in the output`, code: r.code };
  const c = compare(check, repo, ids, baseline);
  return { ...c, result: `exit ${r.code}, ${ids.length} failing`, code: r.code };
}

function context({ run, repo, project, tree, outDir }) {
  const state = parse(readIf(path.join(run, 'state.yaml')) ?? '') ?? {};
  const r = state.repos?.[repo] ?? {};
  const wt = tree ?? r.worktree;
  if (!wt) throw new Error(`no worktree for ${repo}: pass --tree or set repos.${repo}.worktree in state.yaml`);
  const proj = parse(readIf(project) ?? '') ?? {};
  const out = outDir ?? path.join(os.tmpdir(), 'eos', path.basename(run));
  fs.mkdirSync(out, { recursive: true });
  return { state, base: r.base, tree: wt, bindings: proj.bindings ?? {}, outDir: out, entries: readLedger(run).entries };
}

const row = (check, command, status, result, vs) => `| ${check} | ${cell(command)} | ${cell(status)} | ${cell(result)} | ${cell(vs)} |`;
const BLOCK = (repo) => new RegExp(`<!-- verify:begin repo=${repo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} head=\\w+ -->[\\s\\S]*?<!-- verify:end -->`);

/** Rewrite the repository's block in final.md, keeping every other line (the QA and AC matrix rows are the run's). */
function writeBlock(run, repo, head, rows) {
  const file = path.join(run, 'evidence', 'final.md');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const block = [`<!-- verify:begin repo=${repo} head=${sha12(head)} -->`, '| Check | Command | Status | Result | vs baseline |', '|---|---|---|---|---|', ...rows, '<!-- verify:end -->'].join('\n');
  const text = readIf(file);
  const next = text === null ? `# Final verification at ${repo}@${sha12(head)}\n\n${block}\n`
    : BLOCK(repo).test(text) ? text.replace(BLOCK(repo), () => block) : `${text.replace(/\n*$/, '\n\n')}${block}\n`;
  fs.writeFileSync(file, next);
  return file;
}

const blockRows = (text, repo) => {
  const m = text?.match(BLOCK(repo));
  return m ? m[0].split('\n').filter((l) => /^\|/.test(l) && !/^\|\s*(?:Check|---)/.test(l)) : [];
};

/** Regression test, related tests, type check and lint at HEAD; the suite row kept or pending. */
export function verifyChecks(opts) {
  const { run, repo, exec: runCmd = shellExec } = opts;
  const c = context(opts);
  const head = runCmd('git rev-parse HEAD', { cwd: c.tree }).out.trim();
  const baseline = baselineOf(c.entries, repo);
  const rows = []; const problems = [];
  const push = (check, command, r) => { rows.push(row(check, command, r.notRun ? `not run: ${r.notRun}` : r.status, r.result ?? '', r.vs ?? '')); if (r.problem) problems.push(r.problem); };

  // Regression: red at the base, N of N green at HEAD (references/reproduction.md §6).
  const s17 = readIf(path.join(run, 'evidence', 'E-S17.md')) ?? '';
  const promoted = s17.match(/Promoted:[^\n]*?(?:->|→)\s*`?([^\s`(]+)/);
  const testPath = opts.test ? norm(opts.test) : promoted ? norm(promoted[1]) : null;
  const k = Number((readIf(path.join(run, 'evidence', 'G1.md')) ?? '').match(/Result:\s*(\d+)\s*\/\s*\d+/)?.[1] ?? 0);
  const N = Number(opts.runs) || Math.max(3, k);
  if (!testPath) push('Regression test', 'none', { status: 'fail', result: 'no promoted test in E-S17.md', vs: 'n/a', problem: 'Regression test: no promoted test in E-S17.md; pass --test' });
  else {
    const e2e = /(^|\/)e2e\/|\.e2e\.|\.cy\./.test(testPath);
    const bound = opts.regressionCmd ? { cmd: opts.regressionCmd } : e2e ? resolveCmd(c.bindings, 'e2e', repo, c.tree) : resolveCmd(c.bindings, 'test_cmd', repo, c.tree);
    const fallback = bound.notRun && e2e ? resolveCmd(c.bindings, 'test_cmd', repo, c.tree) : bound;
    if (fallback.notRun) push('Regression test', 'none', { status: 'fail', result: fallback.notRun, vs: 'n/a', problem: `Regression test: ${fallback.notRun}` });
    else {
      const headCmd = fill(fallback.cmd, [testPath], opts.url);
      let green = 0;
      for (let i = 1; i <= N; i++) {
        const r = runCmd(headCmd, { cwd: c.tree });
        fs.writeFileSync(path.join(c.outDir, `regression-${repo}-${i}.txt`), `$ ${headCmd}\nexit ${r.code}\n${r.out}`);
        if (r.code === 0) green++;
      }
      let baseRed = null; let baseNote = '';
      if (!opts.baseTree) baseNote = 'not run at the base: no --base-tree';
      else {
        // The HEAD version of the test is placed in the base tree for one run, then the tree is put back as it was.
        const dst = path.join(opts.baseTree, testPath);
        const before = readIf(dst);
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.copyFileSync(path.join(c.tree, testPath), dst);
        try {
          const baseCmd = fill(fallback.cmd, [testPath], opts.baseUrl);
          const r = runCmd(baseCmd, { cwd: opts.baseTree });
          fs.writeFileSync(path.join(c.outDir, `regression-${repo}-base.txt`), `$ ${baseCmd}\nexit ${r.code}\n${r.out}`);
          baseRed = r.code !== 0;
        } finally {
          if (before === null) fs.rmSync(dst, { force: true }); else fs.writeFileSync(dst, before);
        }
      }
      const b12 = sha12(c.base);
      const baseText = baseRed === null ? baseNote : baseRed ? `red at the base ${b12} (1/1)` : `green at the base ${b12} (0/1 red)`;
      const ok = baseRed === true && green === N;
      const p = [];
      if (baseRed === null) p.push(`Regression test: ${baseNote}`);
      if (baseRed === false) p.push(`Regression test: green at the base ${b12}: it does not show the defect`);
      if (green !== N) p.push(`Regression test: ${green}/${N} green at HEAD`);
      rows.push(row('Regression test', headCmd, ok ? 'pass' : 'fail', `${baseText}; ${green}/${N} green at HEAD`, 'n/a'));
      problems.push(...p);
    }
  }

  // Related tests: the test files of the approved list (or --related), with test_cmd.
  const listFile = opts.related ?? path.join(run, 'approved-files.txt');
  const related = (readIf(listFile) ?? '').split('\n').map((l) => norm(l.trim())).filter((l) => l && !l.includes('*') && (l.match(TEST_FILE)?.[0] === l));
  const t = resolveCmd(c.bindings, 'test_cmd', repo, c.tree);
  if (t.notRun) push('Related tests', 'none', { notRun: t.notRun });
  else if (!related.length) push('Related tests', 'none', { notRun: `no test file in ${path.basename(listFile)}` });
  else { const cmd = fill(t.cmd, related, opts.url); push('Related tests', cmd, runCheck({ check: 'Related tests', repo, cmd, cwd: c.tree, runCmd, outDir: c.outDir, parser: testIds, baseline })); }

  // Type check against the recorded baseline.
  const tc = resolveCmd(c.bindings, 'typecheck_cmd', repo, c.tree);
  if (tc.notRun) push('Type check', 'none', { notRun: tc.notRun });
  else push('Type check', tc.cmd, runCheck({ check: 'Type check', repo, cmd: tc.cmd, cwd: c.tree, runCmd, outDir: c.outDir, parser: tscIds, baseline }));

  // Lint on the files changed since the base.
  const changed = c.base ? runCmd(`git diff --name-only ${c.base} HEAD`, { cwd: c.tree }).out.split('\n').map((l) => norm(l.trim())).filter((l) => l && fs.existsSync(path.join(c.tree, l))) : [];
  const li = resolveCmd(c.bindings, 'lint_cmd', repo, c.tree);
  if (li.notRun) push('Lint', 'none', { notRun: li.notRun });
  else if (/<files>|<path>/.test(li.cmd) && !changed.length) push('Lint', li.cmd, { notRun: 'no changed file since the base' });
  else { const cmd = fill(li.cmd, changed); push('Lint', cmd, runCheck({ check: 'Lint', repo, cmd, cwd: c.tree, runCmd, outDir: c.outDir, parser: (o) => lintIds(o, changed), baseline })); }

  // The full suite runs later, once, at the shipping HEAD (`verify.mjs suite`): its row is kept, so a stale one shows.
  const old = blockRows(readIf(path.join(run, 'evidence', 'final.md')), repo).find((l) => l.startsWith(`| ${SUITE} |`));
  if (old && !/\|\s*pending\s*\|/.test(old)) rows.push(old);
  else { const s = suiteCmd(c.bindings, repo, c.tree); rows.push(s.notRun ? row(SUITE, 'none', `not run: ${s.notRun}`, '', '') : row(SUITE, s.cmd, 'pending', 'not run yet', 'n/a')); }

  const file = writeBlock(run, repo, head, rows);
  return { file, head, rows, problems };
}

/** full_suite, else test_cmd over the repository, else the §2 default (shared/workspace.md §3, item 4). */
function suiteCmd(bindings, repo, tree) {
  const s = resolveCmd(bindings, 'full_suite', repo, tree);
  if (!s.notRun || /kind: none|skill|recipe/.test(s.notRun)) return s;
  const t = resolveCmd(bindings, 'test_cmd', repo, tree);
  return t.notRun ? s : { cmd: t.cmd.replace(/\s*<path>|\s*<files>/g, ''), source: t.source };
}

/** The full suite once at HEAD, after every process of the run has stopped (EFF-09). */
export function verifySuite(opts) {
  const { run, repo, exec: runCmd = shellExec } = opts;
  const c = context(opts);
  const last = new Map();
  for (const e of c.entries) if (e.kind === 'process') last.set(e.pid ?? e.task_id, e);
  const up = [...last.values()].filter((e) => e.event === 'started');
  if (up.length) throw new Error(up.map((e) => `pid ${e.pid ?? e.task_id} (${e.command}) is still up: stop the dev server and the e2e before the full suite (EFF-09)`).join('\n'));
  const head = runCmd('git rev-parse HEAD', { cwd: c.tree }).out.trim();
  const s = suiteCmd(c.bindings, repo, c.tree);
  const file = path.join(run, 'evidence', 'final.md');
  const text = readIf(file);
  const m = text?.match(BLOCK(repo));
  const blockHead = m ? m[0].match(/head=(\w+)/)[1] : sha12(head);
  const rows = blockRows(text, repo).filter((l) => !l.startsWith(`| ${SUITE} |`));
  let r;
  if (s.notRun) r = { notRun: s.notRun };
  else r = runCheck({ check: SUITE, repo, cmd: s.cmd, cwd: c.tree, runCmd, outDir: c.outDir, parser: testIds, baseline: baselineOf(c.entries, repo) });
  rows.push(r.notRun ? row(SUITE, 'none', `not run: ${r.notRun}`, '', '') : row(SUITE, s.cmd, r.status, `at ${sha12(head)}: ${r.result}`, r.vs));
  writeBlock(run, repo, blockHead, rows);
  return { file, head, problems: r.problem ? [r.problem] : [] };
}

/** What G4 reads (checks.mjs g4): each repository's block, every row present, none failing or pending, the suite at HEAD. */
export function blockProblems(text) {
  const blocks = [...(text ?? '').matchAll(/<!-- verify:begin repo=(\S+) head=(\w+) -->([\s\S]*?)<!-- verify:end -->/g)];
  if (!blocks.length) return ['final.md has no block written by verify.mjs: run `verify.mjs checks`'];
  const out = [];
  for (const [, repo, head, body] of blocks) {
    const rows = body.split('\n').filter((l) => /^\|/.test(l) && !/^\|\s*(?:Check|---)/.test(l)).map((l) => l.split('|').slice(1, -1).map((x) => x.trim()));
    for (const name of ROWS) {
      const r = rows.find((x) => x[0] === name);
      if (!r) { out.push(`final.md: ${name} (${repo}) has no row: run \`verify.mjs checks\``); continue; }
      const [, , status, result] = r;
      if (status === 'pending') out.push(`final.md: ${name} (${repo}) is pending: run \`verify.mjs suite\` at the shipping HEAD`);
      else if (status === 'fail') out.push(`final.md: ${name} (${repo}) failed: ${result}`);
      else if (name === SUITE && status === 'pass') {
        const at = result.match(/^at (\w+)/)?.[1];
        if (at !== head) out.push(`final.md: Full suite (${repo}) ran at ${at ?? 'an unknown commit'}, HEAD is ${head}: rerun \`verify.mjs suite\``);
      } else if (status !== 'pass' && !status.startsWith('not run:')) out.push(`final.md: ${name} (${repo}) has status ${status}`);
    }
  }
  return out;
}

const USAGE = 'usage: verify.mjs checks <run> --repo <key> --project <project.yaml> --base-tree <dir> [--tree <dir>] [--url <u>] [--base-url <u>] [--runs <N>] [--test <path>] [--regression-cmd <cmd>] [--related <list>] [--out <dir>] | suite <run> --repo <key> --project <project.yaml> [--tree <dir>] [--out <dir>]';

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))) {
  const [cmd, run, ...rest] = process.argv.slice(2);
  const flag = (n) => { const i = rest.indexOf(`--${n}`); return i >= 0 ? rest[i + 1] : undefined; };
  if (!['checks', 'suite'].includes(cmd) || !run || !flag('repo') || !flag('project')) { console.error(USAGE); process.exit(2); }
  const opts = { run, repo: flag('repo'), project: flag('project'), tree: flag('tree'), outDir: flag('out'), baseTree: flag('base-tree'), url: flag('url'),
    baseUrl: flag('base-url'), runs: flag('runs'), test: flag('test'), regressionCmd: flag('regression-cmd'), related: flag('related') };
  try {
    const r = cmd === 'checks' ? verifyChecks(opts) : verifySuite(opts);
    for (const p of r.problems) console.log(`verify: ${p}`);
    console.log(`${r.problems.length ? 'verify failed' : 'verify clean'}: ${r.file} at ${sha12(r.head)}`);
    process.exit(r.problems.length ? 1 : 0);
  } catch (e) { console.error(`verify: ${e.message}`); process.exit(1); }
}
