#!/usr/bin/env node
// verify: the final verification of a run as one tool (plan 073 slice 3, "Proof by tools"). It runs the checks the
// project's bindings name (run contract §2: test_cmd, lint_cmd, typecheck_cmd, build_cmd, e2e, full_suite, else the
// project's `bindings.check_defaults`, else not run) and writes their results into a block of <run>/evidence/final.md, which G4 reads (checks.mjs g4).
//   node verify.mjs checks <run> --repo <key> --project <project.yaml> --base-tree <dir> [--tree <dir>] [--url <u>]
//        [--base-url <u>] [--runs <N>] [--test <path>] [--failure <text>] [--regression-cmd <cmd>] [--related <list file>]
//        [--timeout-min <m>] [--out <dir>]
//     the regression test red at the base with G1's failure and N of N green at HEAD (N is 1 for a red for the reported reason,
//     plan 098 T-B2; max(3, k) when intermittent), the related tests (every test that imports a touched file), the tests of each module the diff touches
//     (plan 096 T-B1), the type check, lint and build, each failure compared by its ID with the run's `baseline` line; the
//     full-suite row stays as a requested suite wrote it, or `not run: on request`. A row recorded passing with the same command
//     stands and is printed (`reused <check>`): at this HEAD on a clean tracked tree, or at an earlier HEAD when no file it reaches
//     changed since (plan 098 T-B3); G1's red at the base stands for the whole run when it matched the ticket's actual, its build
//     is the base SHA and the test asserts what G1's copy asserted (plan 098 E1); a base SHA missing from state.yaml is the merge base with the PR base, taken from git and printed.
//     Plan 076: `--mode change` (the default for a run that is not bug-resolution's) has no regression row and must run the
//     touched-flow e2e instead; `--specs` (criterion tests, through test_cmd) and `--e2e` (touched-flow and parity specs, through
//     the e2e binding or `--e2e-cmd`) list one spec per line, each run `--spec-runs` times (default 1) as its own `Spec <path>`
//     row, which `checks.mjs ac` and `design` map to. Every row ends with the SHA it ran at (`At`).
//   Plan 079 slice 3 (B1 to B3 of shared/qa.md): the listed specs run as batches, never along the way. Each call with `--specs` or
//     `--e2e` records a batch in <run>/evidence/proof-batches.jsonl (each spec once, every failure reported):
//     checks ... --only-failed [--diff-base <ref> | --changed <list file>] [--kit <dir>]
//        reruns the specs that failed in the last recorded batch, plus the regression specs of the kit areas
//        (<kit>/areas/<tag>.md, `## Code paths` globs, `## Regression specs` bullets) that the given diff reaches; with no kit
//        area or no diff, only the failed ones. It rewrites no row of final.md.
//     checks ... --final [--specs <list>] [--e2e <list>] [--kit <dir>]
//        the checks, every listed spec and the touched areas' regression specs, once, at the shipping HEAD (with `--full`, the
//        suite command too, on request),
//        recorded as the FINAL batch: the only batch the AC matrix cites (`verify.mjs cite`; G4 reads the record)
//     a spec green at the same HEAD, tracked state, content and command stands in any batch, the final one included (plan 098
//     D1, superseding plan 079 B3), and is named; a runner bound with <files> takes the batch in one start (D5); one that failed and then passed at the same HEAD, the same tree state and
//     the same spec content is recorded as flaky; nothing here retries in a loop
//   node verify.mjs cite <run> --repo <key> [--tree <dir>]   prints the final batch at the tree's HEAD, exit 1 when there is none or it is red
//   node verify.mjs suite <run> --repo <key> --project <project.yaml> [--tree <dir>] [--timeout-min <m>] [--out <dir>]
//     the full suite once at HEAD, on request only (plan 096 T-B1), refused while a `process` line of the run is still up (EFF-09); stamps its SHA, so a
//     commit after it makes G4 ask for a rerun
//   node verify.mjs suite ci <run> --repo <key> --project <project.yaml> --pr <number> [--tree <dir>]
//     with `full_suite: ci:<check>[,<check>]` bound (plan 085 D2, ci-suite.mjs) and a PR already at the block's HEAD: each named
//     check SUCCESS there is the suite row's proof; otherwise `suite` runs locally through test_cmd
//   node verify.mjs ids <test|tsc|lint> <output file> [--cwd <dir>]
//     prints the failure IDs of a runner's output, one per line, in the form a `baseline` line records and G4 compares
// Exit 1 on a failing check, 2 on a usage error. Raw output goes to <out> (default <tmp>/eos/<run name>/), never the run.
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parse } from '../lib/yaml-subset.mjs';
import { readLedger, append } from './ledger.mjs';
import { ciBound, ciSpec, ciProof, hostReader } from './ci-suite.mjs';
import { withSecrets } from '../lib/secrets.mjs';

export const ROWS = ['Regression test', 'Related tests', 'Module tests', 'Type check', 'Lint', 'Build', 'Full suite'];
const SUITE = 'Full suite';
const FLOWS = 'Touched-flow e2e';
// Plan 076 slice 5: a run that is not a bug's (feature-development, ticket-tester) has no reproduction to rerun; the
// touched flows' e2e takes its place among the rows that must run.
export const CHANGE_ROWS = ['Related tests', 'Module tests', 'Type check', 'Lint', 'Build', FLOWS, SUITE];
// Plan 096 T-B1 (working-defaults §8): the tests of each module the diff touches; the full suite runs on request only.
const MODULES = 'Module tests';
// Rows that never pass the proof as `not run`, unless their binding is `kind: none` (the project's own choice).
const MUST = { bug: new Set(['Regression test']), change: new Set([FLOWS]) };
const MUST_RUN = MUST.bug;
/** The verify mode of a run: `bug` for bug-resolution (and a state.yaml that names no playbook), else `change`. */
export const modeOf = (state) => (!state?.playbook || state.playbook === 'bug-resolution' ? 'bug' : 'change');
const TEST_FILE = /[\w@.\/\\-]+\.(?:spec|test|cy)\.\w+|[\w@.\/\\-]*test_[\w.-]*\.py\b|[\w@.\/\\-]+_test\.(?:py|go)\b|[\w@.\/\\-]+_spec\.rb\b/g;
const E2E = /(^|\/)e2e\/|\.e2e\.|\.cy\./;
/** Changed files no unit test reaches, so they name no module (plan 096 T-B1): documents, lockfiles, images. */
const NO_MODULE = /\.(md|mdx|txt|rst|log|png|jpe?g|gif|svg|ico|webp)$|(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|LICENSE|CODEOWNERS)$/i;
/** Root files that reach every module (plan 097 T-B1): lockfiles, the manifest, workspace and root test or build configuration. */
// A lockfile at any depth (NO_MODULE drops it from the modules, so it is named here), or a root manifest or unit-test or build
// configuration; an e2e runner's configuration reaches no unit test.
const ROOT_WIDE = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|poetry\.lock|Pipfile\.lock|go\.sum|Cargo\.lock|Gemfile\.lock|composer\.lock)$|^(package\.json|go\.mod|pyproject\.toml|requirements[\w.-]*\.txt|setup\.cfg|pytest\.ini|tox\.ini|conftest\.py|pnpm-workspace\.yaml|nx\.json|turbo\.json|lerna\.json|angular\.json|tsconfig(\.[\w-]+)?\.json|(jest|vitest|vite|webpack|babel|karma)\.config\.[cm]?[jt]s|babel\.config\.json|\.babelrc)$/;
/** A runner's "no test found" exit (jest, vitest, pytest). */
const NO_TESTS = /No tests? (files )?found|no tests ran/i;
const PLACEHOLDER = /<[A-Za-z][\w-]*>/;
const SHA40 = /^[0-9a-f]{40}$/;
const ANSI = /\x1b\[[0-9;]*m/g;
const DEFAULT_TIMEOUT_MIN = 60;
const norm = (p) => p.replace(/\\/g, '/').replace(/^\.\//, '');
const sha12 = (s) => String(s ?? '').trim().slice(0, 12);
const readIf = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : null);
const cell = (s) => String(s).replace(/\|/g, '/').replace(/\n/g, ' ');
const isTestFile = (f) => { const m = f.match(new RegExp(TEST_FILE.source)); return (m && m[0] === f) || /(^|\/)__tests__\/.+\.[cm]?[jt]sx?$/.test(f); };
/** A test, an e2e spec or a file under a test folder: what may change after a review without a new round (plan 076). */
export const isTestPath = (f) => isTestFile(norm(f)) || E2E.test(norm(f)) || /(^|\/)(?:tests?|__tests__|e2e|specs?)\//.test(norm(f));

/** The shell every check runs in: Git's bash on Windows, found from git itself (never the `bash` on PATH, which can be
 *  WSL's), else bash or sh. */
export function defaultShell({ platform = process.platform, exists = fs.existsSync, env = process.env, run = spawnSync } = {}) {
  if (platform !== 'win32') return exists('/bin/bash') ? '/bin/bash' : '/bin/sh';
  const roots = [];
  const r = run('git', ['--exec-path'], { encoding: 'utf8', windowsHide: true, timeout: 10000 });
  if (r?.status === 0 && r.stdout?.trim()) roots.push(path.resolve(r.stdout.trim(), '..', '..', '..'));
  for (const v of ['ProgramFiles', 'ProgramW6432', 'ProgramFiles(x86)']) if (env[v]) roots.push(path.join(env[v], 'Git'));
  if (env.LOCALAPPDATA) roots.push(path.join(env.LOCALAPPDATA, 'Programs', 'Git'));
  for (const root of roots) { const b = path.join(root, 'bin', 'bash.exe'); if (exists(b)) return b; }
  throw new Error('Git bash not found (from git --exec-path or Program Files\\Git): install Git for Windows; WSL bash is never used');
}
let SHELL;

/** Stop a process and every process under it, by PID, hidden: `taskkill /PID <pid> /T /F` on Windows, then the children
 *  that outlived it (found by their parent PID); elsewhere the process group, then the children by parent PID. */
export function killTree(pid, { platform = process.platform, run = spawnSync, signal = process.kill.bind(process) } = {}) {
  const hidden = { encoding: 'utf8', windowsHide: true, timeout: 30000 };
  if (platform === 'win32') {
    run('taskkill', ['/PID', String(pid), '/T', '/F'], hidden);
    const q = run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Get-CimInstance Win32_Process -Filter 'ParentProcessId=${Number(pid)}' | ForEach-Object { $_.ProcessId }`], hidden);
    for (const child of String(q?.stdout ?? '').split(/\s+/).filter((x) => /^\d+$/.test(x))) run('taskkill', ['/PID', child, '/T', '/F'], hidden);
    return;
  }
  try { signal(-pid, 'SIGKILL'); } catch { run('pkill', ['-KILL', '-P', String(pid)], hidden); }
}

/** Default exec: a hidden shell ([R-OPS-03]) with a timeout; exit code and stdout with stderr. A null status (a timeout,
 *  a signal) is a failure with its reason. */
export function shellExec(cmd, { cwd, timeoutMs = DEFAULT_TIMEOUT_MIN * 60000, spawn = spawnSync, shell, killTree: kill = killTree, platform = process.platform } = {}) {
  const sh = shell ?? (SHELL ??= defaultShell());
  // On POSIX the shell leads its own process group (detached), so a timeout stops the whole group; never on Windows,
  // where detached opens a console.
  const r = spawn(cmd, { cwd, shell: sh, windowsHide: true, detached: platform !== 'win32', encoding: 'utf8', timeout: timeoutMs, maxBuffer: 256 * 1024 * 1024 });
  // A timeout stops the shell only: what it started is stopped by PID, never by name ([R-OPS-01]).
  if (r.error?.code === 'ETIMEDOUT' && r.pid) kill(r.pid);
  const stopped = r.status === null || r.status === undefined
    ? `\n${r.error?.code === 'ETIMEDOUT' ? `timed out after ${Math.round(timeoutMs / 60000)} min` : `stopped${r.signal ? ` by ${r.signal}` : ''}`}` : '';
  return { code: r.status ?? 1, out: `${r.stdout ?? ''}${r.stderr ?? ''}${r.error ? `\n${r.error.message}` : ''}${stopped}` };
}

// The run contract §2 default for a missing check binding: the project's own `bindings.check_defaults` (a command, or a map by
// repository), never a guess from the tree (the tool names no tool, script or ecosystem). Nothing there: not run, never
// counted green. The build runs only when bound.
function defaultCmd(bindings, name, repo) {
  if (name === 'build_cmd') return null;
  let v = bindings?.check_defaults?.[name];
  if (v && typeof v === 'object' && typeof v.cmd !== 'string') v = v[repo];
  if (v && typeof v === 'object') v = v.cmd;
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

/** A check binding for one repository: { cmd, source: 'binding' | 'default' } or { notRun: reason } (run contract §2). */
export function resolveCmd(bindings, name, repo, tree) {
  // Plan 085 D2: a suite bound as CI has no local command; its proof is the PR's CI at the shipping SHA.
  if (name === 'full_suite' && ciBound(bindings, repo)) return { notRun: 'full_suite bound as ci; the PR\'s CI counts only once the PR has the shipping HEAD (`verify.mjs suite ci`), else the suite runs locally through test_cmd' };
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
  const d = defaultCmd(bindings, name, repo);
  if (d) return { cmd: d, source: 'default' };
  return { notRun: `no ${name} bound` };
}

/** A shell word: kept as it is when plain, else single-quoted for bash. */
const quote = (s) => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);
/** The command with its files and URL filled in, each quoted for the shell, then the placeholders the run's context holds
 *  (`extra`: name to value, such as `checkout` and `lib`); a placeholder with no value stays. */
export function fill(cmd, files, url, extra = {}) {
  return fillContext(cmd.replace(/<path>|<files>/g, () => files.map(quote).join(' ')).replace(/<url>/g, () => (url ? quote(url) : '<url>')), extra);
}
/** Only the context's placeholders filled (a command that takes no file list keeps `<path>` and is refused with it). */
export const fillContext = (cmd, extra = {}) => cmd.replace(/<([A-Za-z][\w-]*)>/g, (m, name) => (extra[name] !== undefined && extra[name] !== null ? quote(String(extra[name])) : m));
/** Plan 096 T-B1: the files that mark a module, the folder a test runner is configured for. A project lays its modules out
 *  otherwise binds `bindings.module_markers` (a list of file names). */
export const MODULE_MARKERS = ['jest.config.js', 'jest.config.ts', 'jest.config.mjs', 'jest.config.cjs', 'jest.config.json',
  'vitest.config.ts', 'vitest.config.js', 'vitest.config.mts', 'vitest.config.mjs', 'karma.conf.js', '.mocharc.json', '.mocharc.js',
  '.mocharc.yml', 'package.json', 'project.json', 'pyproject.toml', 'pytest.ini', 'tox.ini', 'go.mod', 'Cargo.toml', 'pom.xml',
  'build.gradle', 'build.gradle.kts', 'Gemfile', 'composer.json'];
/** The module of a file: its nearest folder, the tree's root included (`.`), that holds a module marker; null when none does. */
export function moduleOf(tree, file, markers = MODULE_MARKERS) {
  const parts = norm(file).split('/'); parts.pop();
  for (let i = parts.length; i >= 0; i--) if (markers.some((m) => fs.existsSync(path.join(tree, ...parts.slice(0, i), m)))) return i ? parts.slice(0, i).join('/') : '.';
  return null;
}
/** The library of a file: its nearest folder holding one of the project's own marker files (`bindings.lib_manifests`, a list of
 *  file names), relative to the tree; with none bound, or none found, the first folder. A project whose libraries are laid out
 *  otherwise binds its command without `<lib>`. */
export function libOf(tree, file, markers = []) {
  const parts = norm(file).split('/'); parts.pop();
  for (let i = parts.length; i > 0; i--) if (markers.some((m) => fs.existsSync(path.join(tree, ...parts.slice(0, i), m)))) return parts.slice(0, i).join('/');
  return parts[0] ?? '.';
}
/** The placeholders the run's context holds: the checkout (every check runs in it, so `.`) and the library of the files, only when
 *  they all belong to one: across two libraries `<lib>` stays, and the check is refused rather than run on one of them (review H2).
 *  Filling a placeholder is a generic default: a project whose commands need none binds them without it. */
const contextOf = (tree, files, bindings) => {
  const markers = Array.isArray(bindings?.lib_manifests) ? bindings.lib_manifests.map(String) : [];
  const libs = new Set((files ?? []).map((f) => libOf(tree, f, markers)));
  return { checkout: '.', ...(libs.size === 1 ? { lib: [...libs][0] } : {}) };
};
const unfilled = (cmd) => cmd.match(PLACEHOLDER)?.[0] ?? null;
const refusedRow = (check, cmd) => ({ status: 'fail', result: `refused: ${unfilled(cmd)} has no value`, vs: 'n/a',
  problem: `${check}: the command still holds ${unfilled(cmd)}: ${unfilled(cmd) === '<url>' ? 'pass --url or ' : ''}bind a command without it` });

// Failure IDs, compared by kind with the baseline: a test is `<file> > <name>` (a bare `<file>` only when the runner names
// no test, such as a file that fails to load); a type error is `<file>: TS<code>: <message>`; a lint failure is
// `lint: <file>: <rule>`. Paths are relative to the tree, so the base and HEAD trees give the same ID.
// A drive path (C:\…) is absolute on any host, so output a Windows runner wrote parses alike on POSIX.
const DRIVE = /^[A-Za-z]:[\\/]/;
const relTo = (p, cwd) => {
  if (!cwd || !(path.isAbsolute(p) || DRIVE.test(p))) return norm(p);
  return norm((DRIVE.test(p) ? path.win32 : path).relative(cwd, p));
};
// node --test: the spec reporter's "failing tests" summary (`test at <file>:<line>:<col>`, then `✖ <name> (<ms>)`), or the
// TAP reporter's `not ok` lines with their `location:`. A suite whose subtests failed is no failure of its own, a TODO
// failure counts none, and a test named after its file (a file that fails to load) is the bare file. Both reporters give
// the leaf name only, so a name repeated in one file (`works` in two describes) is numbered, `works (2)`, and stays two
// failures. Null: not node's output.
const numbered = (ids) => { const seen = new Map(); return ids.map((id) => { const n = (seen.get(id) ?? 0) + 1; seen.set(id, n); return n > 1 ? `${id} (${n})` : id; }); };
function nodeTestIds(text, cwd) {
  const lines = text.split('\n').map((l) => l.replace(/\r$/, ''));
  const id = (file, name) => { const f = relTo(file, cwd); return relTo(name, cwd) === f ? f : `${f} > ${name}`; };
  const summary = lines.findIndex((l) => /^✖ failing tests:\s*$/.test(l));
  if (summary >= 0) {
    const ids = []; let file = null;
    for (const l of lines.slice(summary + 1)) {
      const at = l.match(/^test at (.+?):\d+:\d+\s*$/);
      if (at) { file = at[1]; continue; }
      // A cancelled test prints no duration; a TODO failure is no failure.
      const x = l.match(/^✖ (.+?)(?: \(\d+(?:\.\d+)?m?s\))?\s*$/);
      if (x && file && !/\s#\s*TODO\b/i.test(l)) ids.push(id(file, x[1]));
      if (x) file = null;
    }
    return numbered(ids);
  }
  if (!/^TAP version \d+/m.test(text) || !/^\s*location: '/m.test(text)) return null;
  const unescape = (s) => s.replace(/\\\\/g, '\\').replace(/\\#/g, '#');
  const ids = [];
  lines.forEach((l, i) => {
    const m = l.match(/^\s*not ok \d+ - (.*?)(?:\s+#\s+(\w+).*)?$/);
    if (!m || /^todo$/i.test(m[2] ?? '')) return;
    let loc = null; let parent = false;
    for (const y of lines.slice(i + 1)) {
      if (/^\s*\.\.\.\s*$/.test(y)) break;
      loc = y.match(/^\s*location: '(.+?):\d+:\d+'\s*$/)?.[1] ?? loc;
      if (/^\s*failureType: 'subtestsFailed'/.test(y)) parent = true;
    }
    if (loc && !parent) ids.push(id(unescape(loc), unescape(m[1])));
  });
  return numbered(ids);
}
const FAIL_LINE = /^\s*(?:FAIL(?:ED)?|✕|✗|×|not ok|\d+\))\s|\bfail(?:ed|ing|ure)?\b/i;
const splitName = (s) => s.replace(/\[[^\]]*\]/g, ' ').split(/\s*(?:›|>|::)\s*/)
  .map((x) => x.replace(/─+.*$/, '').replace(/\s+\(?\d+(?:\.\d+)?\s*m?s\)?\s*$/, '').trim()).filter(Boolean).join(' > ');
/** A failed run whose output is a launch error: it names no test, counts none and says the command itself could not run (an
 *  unknown option, no tests found, a missing module or program, a total of zero). Only that positive evidence makes a failed
 *  run `infra`: a timeout, an interruption or a silent exit is a failure of the spec, so it is never paired with a later pass as
 *  a flake nor dropped from the batch's red. */
const LAUNCH_ERROR = /\bunknown (?:option|argument)\b|\bunrecognized (?:option|argument)\b|\binvalid (?:option|argument)\b|\bno tests? found\b|\bno spec files? found\b|\bcommand not found\b|is not recognized as an internal or external command|\bcannot find module\b|\bENOENT\b|\bmissing script\b|^\s*usage:|\btotal 0:|\bTests:\s+0 total\b|\bRan 0 tests\b|no such file or directory/im;
export function launchError(out) {
  const text = String(out ?? '').replace(ANSI, '');
  // A status line of a runner that ran the test (the kit's `timedOut`, `interrupted`, `failed`, `passed`) is a test that ran, whatever
  // its error text says.
  const ran = testIds(text).length > 0 || totalOf('test', text, 0) !== null || /\b[1-9]\d*\s+(?:passed|passing)\b|^(?:#|ℹ) pass [1-9]/m.test(text)
    || /^\s*(?:timedOut|interrupted|failed|passed)\s/m.test(text) || /\b[1-9]\d*\s+(?:timedOut|interrupted)\b/.test(text)
    || /\btotal [1-9]\d*:/.test(text);
  return !ran && LAUNCH_ERROR.test(text);
}

/** One test printed in two path forms is one failure: a runner that runs per project prints the file from the checkout while it
 *  runs (`libs/x/src/a.test.ts`) and from the project root in its summary (`src/a.test.ts`). The shorter form is dropped only
 *  when a longer id of the same name ends in it at a folder boundary and the shorter path is no file of the checkout (`cwd`),
 *  so the same test of two projects stays two failures, and so does a root project's own file. */
function oneForm(ids, cwd) {
  const split = (id) => { const i = id.indexOf(' > '); return i < 0 ? [id, ''] : [id.slice(0, i), id.slice(i)]; };
  const parts = ids.map(split);
  const isFile = (rel) => { try { return Boolean(cwd) && fs.existsSync(path.join(cwd, rel)); } catch { return false; } };
  return ids.filter((id, k) => !parts.some(([file, name], j) => j !== k && name === parts[k][1] && file.length > parts[k][0].length && file.endsWith(`/${parts[k][0]}`) && !isFile(parts[k][0])));
}
export function testIds(out, cwd) { return oneForm(testIdsRaw(out, cwd), cwd); }
function testIdsRaw(out, cwd) {
  const text = out.replace(ANSI, '');
  const node = nodeTestIds(text, cwd);
  if (!node) return otherTestIds(text, cwd);
  // An output with node's and another runner's results (a workspace running both) keeps the other runner's failures.
  // That pass reads only another runner's own failure lines (FAIL, a cross, a numbered failure, a bullet): node's
  // error and TAP lines would give IDs that name no test.
  const OTHER = /^\s*(?:FAIL(?:ED)?|✕|✗|×|\d+\))\s|^\s*●\s/;
  const rest = otherTestIds(text.split('\n').filter((l) => OTHER.test(l)).join('\n'), cwd);
  return [...node, ...rest.filter((id) => !node.includes(id))];
}
function otherTestIds(out, cwd) {
  // Named IDs keep their repeats, so two failing cases of one test.each count as two.
  const named = []; const files = new Set(); let current = null;
  for (const raw of out.replace(ANSI, '').split('\n')) {
    // A passing file ends the failing one, and a console block names no test: its bullet is output, never a failure.
    if (/^\s*PASS\s/.test(raw)) { current = null; continue; }
    const bullet = raw.match(/^\s*●\s+(.+?)\s*$/);
    if (bullet) { if (current && !/^(?:Test suite failed to run|Console)\b/i.test(bullet[1])) named.push(`${current} > ${splitName(bullet[1])}`); continue; }
    if (!FAIL_LINE.test(raw)) continue;
    const m = new RegExp(TEST_FILE.source).exec(raw);
    if (!m) continue;
    const file = relTo(m[0], cwd);
    const name = splitName(raw.slice(m.index + m[0].length).replace(/^:\d+(?::\d+)?/, '').split(/\s+-\s+/)[0]);
    if (name) named.push(`${file} > ${name}`); else { files.add(file); current = file; }
  }
  const withNames = new Set(named.map((id) => id.split(' > ')[0]));
  return [...named, ...[...files].filter((f) => !withNames.has(f))];
}
export const tscIds = (out, cwd) => [...out.replace(ANSI, '').matchAll(/^\s*(.+?)(?:\(\d+,\d+\)|:\d+:\d+)\s*[:-]\s*error\s+(TS\d+)\s*:\s*(.*?)\s*$/gm)]
  .map((m) => `${relTo(m[1].trim(), cwd)}: ${m[2]}: ${m[3]}`);
const ruleOf = (msg) => {
  const t = msg.trim();
  return t.match(/[[(]([\w@/.-]+)[\])]$/)?.[1] ?? t.match(/\s{2,}(\S+)$/)?.[1] ?? t.match(/^([A-Z]+\d+)\b/)?.[1] ?? t;
};
export function lintIds(out, cwd) {
  const ids = []; let current = null;
  for (const raw of out.replace(ANSI, '').split('\n')) {
    const l = raw.replace(/\s+$/, '');
    const unix = l.match(/^((?:[A-Za-z]:)?[^:\s][^:]*?):(\d+):(\d+):?\s+(.+)$/);
    if (unix) { ids.push(`lint: ${relTo(unix[1], cwd)}: ${ruleOf(unix[4])}`); continue; }
    const stylish = l.match(/^\s+\d+:\d+\s+(?:error|warning)\s+(.*)$/);
    if (stylish) { if (current) ids.push(`lint: ${current}: ${ruleOf(stylish[1])}`); continue; }
    if (/^\S.*\.\w+$/.test(l) && !/\s{2,}/.test(l) && !/\bproblems?\b/.test(l)) current = relTo(l.trim(), cwd);
  }
  return ids;
}
/** Strict failure lines (FAIL, a cross, not ok) that name no test file: an unhandled error, a setup file. */
const unnamedFailLines = (out) => out.replace(ANSI, '').split('\n')
  .filter((l) => /^\s*(?:FAIL(?:ED)?|✕|✗|×|not ok)\b/.test(l) && !new RegExp(TEST_FILE.source).test(l)).length;
const PARSERS = { test: testIds, tsc: tscIds, lint: lintIds };
const kindOf = (id) => (id.startsWith('lint: ') ? 'lint' : /: TS\d+: /.test(id) ? 'tsc' : 'test');

/** The newest `baseline` line of the repository at the run's base SHA (a line of another base proves nothing about this
 *  one; with no base in state.yaml, the newest line), or null. A SHA may be recorded short: either is a prefix. */
function baselineOf(entries, repo, base) {
  const atBase = (sha) => !base || (typeof sha === 'string' && sha.length >= 7 && (base.startsWith(sha) || sha.startsWith(base)));
  return entries.filter((e) => e.kind === 'baseline' && e.repo === repo && atBase(e.sha)).at(-1) ?? null;
}

/** Compare failing IDs with the baseline IDs of the same kind, each occurrence once: { status, vs, problem }. */
function compare(check, kind, repo, ids, baseline) {
  if (!ids.length) return { status: 'pass', vs: 'none' };
  if (!baseline) return { status: 'fail', vs: `no baseline line for ${repo}`, problem: `${check}: no baseline line for ${repo}: every failure is new (${ids.join(', ')})`, fresh: ids };
  if (baseline.status !== 'done') return { status: 'fail', vs: 'baseline running', problem: `${check}: the baseline for ${repo} is still running` };
  const left = new Map();
  for (const id of (baseline.failing ?? []).map((x) => norm(String(x)))) if (kindOf(id) === kind) left.set(id, (left.get(id) ?? 0) + 1);
  const fresh = [];
  for (const id of ids) { const n = left.get(id) ?? 0; if (n > 0) left.set(id, n - 1); else fresh.push(id); }
  if (!fresh.length) return { status: 'pass', vs: 'all failures in baseline' };
  return { status: 'fail', vs: `new: ${fresh.join(', ')}`, problem: `${check}: new: ${fresh.join(', ')}`, fresh };
}

/** Run one check through exec, its raw output to outDir; failing IDs by kind; compared with the baseline. */
function runCheck({ check, kind, repo, cmd, cwd, runCmd, outDir, baseline, timeoutMs, stamp }) {
  if (unfilled(cmd)) return refusedRow(check, cmd);
  const r = runCmd(cmd, { cwd, timeoutMs });
  // `stamp` (the full suite's HEAD) heads the raw output, so `suite record` can judge it again without a second run.
  fs.writeFileSync(path.join(outDir, `${check.toLowerCase().replace(/\W+/g, '-')}-${repo}.txt`), `${stamp ? `HEAD ${stamp}\n` : ''}$ ${cmd}\nexit ${r.code}\n${r.out}`);
  if (r.code === 0) return { status: 'pass', result: 'exit 0', vs: 'none', code: 0 };
  return { ...judge({ check, kind, repo, code: r.code, out: r.out, cwd, baseline }), out: r.out };
}

const nums = (out, re) => [...out.matchAll(re)].map((m) => Number(m[1]));
const most = (out, re) => { const n = nums(out, re); return n.length ? Math.max(...n) : null; };
/** The runner's own count of failures, or null when it prints none: what the parsed IDs must reach. Unhandled errors and
 *  a coverage threshold count as failures no test names. */
export function totalOf(kind, raw, named) {
  const out = raw.replace(ANSI, '');
  if (kind === 'tsc') return Math.max((out.match(/\berror\s+TS\d+\b/g) ?? []).length, ...nums(out, /\bFound (\d+) errors?\b/g)) || null;
  if (kind === 'lint') return Math.max(0, ...nums(out, /✖\s*(\d+)\s+problems?\b/g), ...nums(out, /\bFound (\d+) errors?\b/g)) || null;
  const t = most(out, /^\s*Tests?:?\s+(\d+)\s+failed/gm) ?? most(out, /^=+[^\n]*?\b(\d+)\s+failed/gm) ?? most(out, /^# fail (\d+)/gm) ?? most(out, /^ℹ fail (\d+)/gm)
    ?? most(out, /^\s*(\d+)\s+failed\s*$/gm) ?? most(out, /\b(\d+)\s+(?:failed|failing)\b/g);
  const extra = (most(out, /^\s*Errors\s+(\d+)\s+errors?\b/gm) ?? 0) + (out.match(/coverage[^\n]*threshold|threshold[^\n]*coverage/gi) ?? []).length;
  return t === null && !extra ? null : (t ?? named) + extra;
}

/** A non-zero exit judged: its IDs by kind, each named failure against the baseline, and none the runner counts unnamed. */
function judge({ check, kind, repo, code, out, cwd, baseline }) {
  const ids = kind ? PARSERS[kind](out, cwd) : [];
  if (!ids.length) return { status: 'fail', result: `exit ${code}`, vs: 'no failure named in the output', problem: `${check}: exit ${code}, no failure named in the output`, code };
  const total = totalOf(kind, out, ids.length);
  if (total !== null && total > ids.length) return { status: 'fail', result: `exit ${code}, ${total} failing, ${ids.length} named`, vs: 'unnamed failures',
    problem: `${check}: the runner counts ${total} failures, ${ids.length} named: a failure it does not name fails the row`, code };
  const unnamed = kind === 'test' && total === null ? unnamedFailLines(out) : 0;
  if (unnamed) return { status: 'fail', result: `exit ${code}, ${ids.length} named, ${unnamed} unnamed`, vs: 'unnamed failures',
    problem: `${check}: ${unnamed} FAIL line${unnamed === 1 ? '' : 's'} name${unnamed === 1 ? 's' : ''} no test: a failure it does not name fails the row`, code };
  // A test failing twice in the output (a runner's summary, or one test.each) is compared with the baseline once.
  const c = compare(check, kind, repo, kind === 'test' ? [...new Set(ids)] : ids, baseline);
  return { ...c, result: `exit ${code}, ${ids.length} failing`, code };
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

/** The tree's HEAD, refused when git does not print a 40-character commit SHA. */
function headOf(runCmd, tree) {
  const out = runCmd('git rev-parse HEAD', { cwd: tree }).out.trim();
  if (!SHA40.test(out)) throw new Error(`git rev-parse HEAD in ${tree} printed "${out.slice(0, 80)}": not a commit`);
  return out;
}

/** Is one SHA, recorded in full or short, the same commit as the other? (either is a prefix of the other) */
const sameSha = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length >= 7 && b.length >= 7 && (a.startsWith(b) || b.startsWith(a));

/** The base tree must be at the base SHA (workspace.md §3 item 4): a short or full SHA matches by prefix. */
function requireBaseTree(runCmd, baseTree, base) {
  const at = headOf(runCmd, baseTree);
  if (!sameSha(at, base)) throw new Error(`the base tree ${baseTree} is at ${sha12(at)}, the base is ${sha12(base)}: make the base tree at the base SHA (workspace.md §3 item 4)`);
}

/** The binding `pr_base` of the repository as a remote ref (`origin/<branch>`), else the remote's default branch. */
function prBaseRef(runCmd, bindings, repo, tree) {
  let v = bindings?.pr_base;
  if (v && typeof v === 'object') v = v[repo];
  if (typeof v === 'string' && v.trim()) return { ref: /^origin\//.test(v.trim()) ? v.trim() : `origin/${v.trim()}`, from: 'binding' };
  const r = runCmd('git symbolic-ref refs/remotes/origin/HEAD', { cwd: tree });
  const ref = r.code === 0 ? r.out.trim().replace(/^refs\/remotes\//, '') : '';
  return ref ? { ref, from: 'default' } : null;
}

/** The base SHA of a repository: `repos.<key>.base` of state.yaml, else the fix branch's merge base with the PR base, taken
 *  from git and printed (a note), and the base tree, when given, must be at it. Sets c.base; returns the notes. */
function ensureBase({ c, runCmd, repo, baseTree }) {
  if (c.base) return [];
  let sha = null; let why = 'no PR base found';
  try {
    const pb = prBaseRef(runCmd, c.bindings, repo, c.tree);
    if (pb) {
      const r = runCmd(`git merge-base HEAD ${pb.ref}`, { cwd: c.tree });
      sha = r.code === 0 && SHA40.test(r.out.trim()) ? r.out.trim() : null;
      why = sha ? '' : `git merge-base HEAD ${pb.ref} printed no commit`;
      if (sha) c.baseNote = `base SHA ${sha12(sha)} taken from git: merge base of HEAD with ${pb.ref} (${pb.from}), not set in state.yaml`;
    }
  } catch (e) { why = String(e.message).split('\n')[0]; }
  if (!sha) throw new Error(`repos.${repo}.base is not set in state.yaml and git gives no merge base with the PR base (${why}): the regression and lint read the base SHA`);
  c.base = sha;
  if (baseTree) requireBaseTree(runCmd, baseTree, sha);
  return [c.baseNote];
}

// Each row ends with the SHA it ran at (plan 076): a row kept from an earlier HEAD (the suite) shows its own.
const row = (check, command, status, result, vs, at = '') => `| ${check} | ${cell(command)} | ${cell(status)} | ${cell(result)} | ${cell(vs)} | ${cell(at)} |`;
const HEADER = '| Check | Command | Status | Result | vs baseline | At |';
const SEP = '|---|---|---|---|---|---|';
const BLOCK = (repo) => new RegExp(`<!-- verify:begin repo=${repo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} head=\\w+(?: clean)? -->[\\s\\S]*?<!-- verify:end -->`);
const BLOCKS = /<!-- verify:begin repo=(\S+) head=(\w+)(?: clean)? -->([\s\S]*?)<!-- verify:end -->/g;

/** Rewrite the repository's block in final.md, keeping every other line (the QA and AC matrix rows are the run's). */
function writeBlock(run, repo, head, rows, notes = [], clean) {
  const file = path.join(run, 'evidence', 'final.md');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // The marker says `clean` only when the tree had no uncommitted change when the checks were recorded (`clean`; a rewrite that
  // gives none, such as the suite's, keeps the block's mark): only such a row can stand for the commit alone (review H1).
  const old = readIf(file);
  const mark = (clean ?? / clean -->/.test(old?.match(BLOCK(repo))?.[0].split('\n')[0] ?? '')) ? ' clean' : '';
  const block = [`<!-- verify:begin repo=${repo} head=${sha12(head)}${mark} -->`, HEADER, SEP, ...rows, ...notes, '<!-- verify:end -->'].join('\n');
  const text = readIf(file);
  const next = text === null ? `# Final verification at ${repo}@${sha12(head)}\n\n${block}\n`
    : BLOCK(repo).test(text) ? text.replace(BLOCK(repo), () => block) : `${text.replace(/\n*$/, '\n\n')}${block}\n`;
  fs.writeFileSync(file, next);
  return file;
}

/** The lines of a block that are not its table (the skipped repositories), kept by a rewrite. */
const blockNotes = (text, repo) => (text?.match(BLOCK(repo))?.[0].split('\n').slice(1, -1).filter((l) => l.trim() && !/^\|/.test(l)) ?? []);

/** Was this repository's worktree made by this run? (a `step` line that says `made: this run`, shared/workspace.md §2a) */
const madeByRun = (entries, repo, wt) => entries.some((e) => {
  if (e.kind !== 'step') return false;
  const j = JSON.stringify(e).replace(/\\\\/g, '/').toLowerCase();
  return /\bmade\b/.test(j) && j.includes('this run') && (e.repo === repo || (!!wt && j.includes(norm(String(wt)).toLowerCase())));
});
/** Why a repository of state.yaml needs no verify block, or null when it needs one: no worktree, or no commit since its
 *  base in a worktree this run did not make (a repository the run only read, run contract §2). An unknown count needs one. */
function skipReason(repo, r, entries, countSince) {
  if (!r?.worktree) {
    const committed = entries.some((e) => e.kind === 'side_effect' && e.action === 'commit' && String(e.target ?? '').startsWith(`${repo}@`));
    return r?.fix_branch || committed || madeByRun(entries, repo, null) ? null : 'no worktree';
  }
  if (madeByRun(entries, repo, r.worktree) || !r.base) return null;
  let n;
  try { n = Number(String(countSince(r.worktree, r.base)).trim()); } catch { return null; }
  return Number.isInteger(n) && n === 0 ? 'no commit since its base, no worktree made by this run' : null;
}

const blockRows = (text, repo) => {
  const m = text?.match(BLOCK(repo));
  return m ? m[0].split('\n').filter((l) => /^\|/.test(l) && !/^\|\s*(?:Check|---)/.test(l)) : [];
};

// Imports of a test file: JS and TS specifiers (import, require, a mock) and Python modules.
const IMPORTS = /(?:\bfrom\s+|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+|\b\w+\.mock\(\s*)['"]([^'"]+)['"]/g;
const PY_IMPORTS = /^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/gm;
const stem = (p) => p.replace(/\.(?:[cm]?[jt]sx?|py|vue|svelte)$/, '').replace(/\/(?:index|__init__)$/, '');

/** The tracked test files that import one of the changed files (step 18: the tests that import the touched files). */
export function importers(tree, tracked, changed) {
  const targets = changed.map(stem);
  const hit = (s) => targets.some((t) => t === s || t.endsWith(`/${s}`));
  const out = [];
  for (const t of tracked.filter(isTestFile)) {
    const text = readIf(path.join(tree, t));
    if (!text) continue;
    const specs = [...text.matchAll(IMPORTS)].map((m) => m[1]);
    const py = [...text.matchAll(PY_IMPORTS)].map((m) => (m[1] ?? m[2]).replace(/^\.+/, '').replace(/\./g, '/')).filter(Boolean);
    const found = specs.some((s) => (s.startsWith('.') ? targets.includes(stem(path.posix.normalize(path.posix.join(path.posix.dirname(t), s))))
      : hit(stem(s.replace(/^[@~#]\//, ''))))) || py.some(hit);
    if (found) out.push(t);
  }
  return out;
}

// Plan 098 W9 (T-B8): a ceiling per command kind, so a hung runner never burns the suite's hour: one spec (the regression
// test included), a module or related run, a check (type check, lint, build), the suite. `--timeout-min` sets every kind.
export const CEILING_MIN = { spec: 15, tests: 30, check: 30, suite: DEFAULT_TIMEOUT_MIN };
/** The ceiling of one command in ms: `--timeout-min` when given, else its kind's; one runner start for n specs gets n spec
 *  ceilings, never more than the suite's. */
export const ceilingMs = (opts, kind, n = 1) => (Number(opts?.timeoutMin) || Math.min(CEILING_MIN[kind] * Math.max(1, n), CEILING_MIN.suite)) * 60000;

// Plan 098 T-B3 (E4, review H2): what a file changed since a row's record reaches; when unsure, the row runs again. A root
// manifest, lockfile or configuration reaches every row. A test file itself (by the runner's test-file pattern) reaches the type
// check and lint (which read it) and the rows that run it, never the build. Prose (a README, a changelog) outside any test folder
// reaches only the build, which may bundle it. Every other file (source, an image, and a helper, page object, fixture or snapshot
// under a test folder) reaches every row.
const PROSE = /\.(md|mdx|txt|rst|log)$|(^|\/)(LICENSE|CODEOWNERS)$/i;
const TEST_DIR = /(^|\/)(?:tests?|__tests__|__snapshots__|e2e|specs?|fixtures?)\//;
const isTestOnly = (f) => { const m = norm(f).match(new RegExp(TEST_FILE.source)); return Boolean(m && m[0] === norm(f)); };
export function reaches(check, f, { testPath = null, related = [], modules = [], moduleOf: modOf = () => null } = {}) {
  if (ROOT_WIDE.test(f)) return true;
  const test = isTestOnly(f);
  if (check === 'Build') return !test;
  if (PROSE.test(f) && !TEST_DIR.test(f)) return false;
  if (!test) return true;
  if (check === 'Regression test') return f === testPath;
  if (check === 'Related tests') return related.includes(f);
  if (check === MODULES) return modules.includes(modOf(f));
  return true;
}

/** Plan 098 E1 (review H1): a test's code with whitespace and comments dropped and every statement kept: strings and template
 *  literals as written, one space only between two word characters. Two copies with the same code run the same steps and
 *  assertions. `hash`: `#` starts a comment. Not for a language where indentation is code (INDENT_SIGNIFICANT, review N2). */
export const INDENT_SIGNIFICANT = /\.(?:py|pyi)$/i;
/** Plan 098 T-B2 (review L1): the Regression row's note when the tool derived one run at HEAD (no --runs, nothing intermittent). */
export const ONE_RUN = "; 1 run at HEAD: G1's red is deterministic (T-B2); a timing fix takes --runs";
export function codeOf(text, { hash = false } = {}) {
  const s = String(text ?? '').replace(/\r\n/g, '\n');
  const word = (ch) => /[\w$]/.test(ch ?? '');
  let out = ''; let gap = false; let i = 0;
  const emit = (t) => { if (gap && word(out.at(-1)) && word(t[0])) out += ' '; gap = false; out += t; };
  while (i < s.length) {
    const ch = s[i];
    if ((ch === '/' && s[i + 1] === '/') || (hash && ch === '#')) { while (i < s.length && s[i] !== '\n') i++; gap = true; continue; }
    if (ch === '/' && s[i + 1] === '*') { const e = s.indexOf('*/', i + 2); i = e < 0 ? s.length : e + 2; gap = true; continue; }
    if (/\s/.test(ch)) { gap = true; i++; continue; }
    if (ch === '"' || ch === "'" || ch === '`') {
      let j = i + 1;
      while (j < s.length && s[j] !== ch) j += s[j] === '\\' ? 2 : 1;
      emit(s.slice(i, j + 1)); i = j + 1; continue;
    }
    emit(ch); i++;
  }
  return out;
}
const minus = (a, b) => { const left = [...b]; return a.filter((x) => { const i = left.indexOf(x); if (i < 0) return true; left.splice(i, 1); return false; }); };

// Plan 098 W5 (T-B8, review M6): a failure that says the environment failed, not the code: the target refused the connection or
// its name does not resolve (the kit's red triage, class environment), or a trap the project binds. A selector or app trap is
// never an environment trap.
const ENV_SIGNS = ['ECONNREFUSED', 'net::ERR_CONNECTION_REFUSED', 'net::ERR_NAME_NOT_RESOLVED', 'getaddrinfo ENOTFOUND'];
/** The known environment traps: the built-in signs and `bindings.env_traps` (a list, or a map by repository), matched as text. */
export function envTraps(bindings, repo) {
  let b = bindings?.env_traps;
  if (b && typeof b === 'object' && !Array.isArray(b)) b = b[repo];
  const own = (Array.isArray(b) ? b : typeof b === 'string' ? [b] : []).map(String);
  return [...ENV_SIGNS, ...own].map((t) => t.trim()).filter(Boolean);
}
export const envTrapOf = (out, traps) => { const t = String(out ?? '').replace(ANSI, '').toLowerCase(); return traps.find((x) => t.includes(x.toLowerCase())) ?? null; };

/** The one listed spec a file path printed by a runner names (`:line` dropped); null when none does, or when two do (one is a
 *  path suffix of the other: ambiguous, review L12). */
const specOfFile = (file, specs) => {
  const f = norm(String(file)).replace(/:\d+(?::\d+)?$/, '');
  const hits = specs.filter((sp) => f === sp || sp.endsWith(`/${f}`) || f.endsWith(`/${sp}`));
  return hits.length === 1 ? hits[0] : null;
};

/** Plan 098 D5 (W1): which specs of one runner start failed, read from its output; null when the output cannot say it for each
 *  spec (no failure named, a failure in a file of no single listed spec, a runner count the names do not reach, a launch error, a
 *  test that timed out, was interrupted or did not run). */
export function failedSpecsOf(out, specs, cwd) {
  const text = String(out ?? '').replace(ANSI, '');
  if (launchError(text)) return null;
  if (/\b[1-9]\d*\s+(?:timedOut|timed out|interrupted|did not run|crashed)\b/i.test(text) || /^\s*(?:timedOut|interrupted)\s/m.test(text)) return null;
  const ids = testIds(text, cwd);
  if (!ids.length) return null;
  const total = totalOf('test', text, ids.length);
  if (total === null || total !== ids.length) return null;
  const failed = new Set();
  for (const id of ids) {
    const hit = specOfFile(id.split(' > ')[0], specs);
    if (!hit) return null;
    failed.add(hit);
  }
  return failed;
}

/** The file a runner's pass line is located at: its first `path:line[:col]` token, else the file of a Jest `PASS <file> [(time)]`
 *  line; null when the line has neither (a name in a title is no location). */
export const passLocation = (line) => {
  const l = String(line ?? '');
  const loc = l.match(/(?:^|[\s›>(])([\w@.\/\\-]+\.\w+):\d+(?::\d+)?(?=[\s)›]|$)/);
  if (loc) return loc[1];
  return l.match(/^\s*PASS\s+(\S+\.\w+)\s*(?:\([^)]*\))?\s*$/)?.[1] ?? null;
};

/** Plan 098 D5 (review H3): the specs of one runner start that show a test of their own that ran and passed (`passed`), and those
 *  that show their own failure (`failed`), from the kit's evidence file (an `evidence: <path>` line of the output: each test's file
 *  and status) or else the runner's own lines (a pass line naming the file; failures by failedSpecsOf). A spec in neither ran no
 *  test the output shows (no match, a bail, an `.only`, a crash) and runs alone.
 *  Plan 098 D5 (review N1): `code` is the start's exit code. When it is not 0 and the output cannot name every failure to one
 *  listed spec (a test that did not run, was interrupted or timed out, a count the named failures do not reach, a failure in no
 *  single listed spec, no failure named at all), no spec of that start counts green (`unattributed`): each runs alone. */
export function specOutcomes(out, specs, cwd, code = 0) {
  const text = String(out ?? '').replace(ANSI, '');
  const passed = new Set(); const failed = new Set();
  const evPath = text.match(/^evidence: (.+?)\s*$/m)?.[1];
  let ev = null;
  try { ev = evPath && fs.existsSync(evPath) ? JSON.parse(fs.readFileSync(evPath, 'utf8')) : null; } catch { ev = null; }
  let attributed = true;
  if (ev && Array.isArray(ev.tests)) {
    for (const t of ev.tests) {
      const sp = specOfFile(t?.file ?? '', specs);
      const st = t?.status;
      if (st !== 'passed' && st !== 'skipped' && !(sp && (st === 'failed' || st === 'timedOut'))) attributed = false;
      if (!sp) continue;
      if (st === 'passed') passed.add(sp); else if (st === 'failed' || st === 'timedOut') failed.add(sp);
    }
    if (!failed.size || /\b[1-9]\d*\s+(?:interrupted|did not run|crashed)\b/i.test(text)) attributed = false;
  } else {
    // Review round 4: a pass line credits only the spec at its location (the `file:line` part, or Jest's `PASS <file>`), never
    // a file name inside the test's title.
    for (const l of text.split('\n')) {
      if (!/^\s*(?:✓|✔|√|ok\b|PASS\b|passed\b)/i.test(l)) continue;
      const file = passLocation(l);
      const sp = file && specOfFile(file, specs);
      if (sp) passed.add(sp);
    }
    const named = failedSpecsOf(text, specs, cwd);
    if (named === null) attributed = false;
    for (const sp of named ?? []) failed.add(sp);
  }
  const unattributed = Number(code) !== 0 && !attributed;
  return { passed: unattributed ? new Set() : new Set([...passed].filter((sp) => !failed.has(sp))), failed, unattributed };
}

/** A stamped output, as `runCheck` writes one with a stamp (`HEAD <sha>`, `$ <command>`, `exit <n>`): { head, cmd, exit } or null. */
export const stampOf = (text) => {
  const m = String(text ?? '').replace(/\r\n/g, '\n').match(/^HEAD ([0-9a-f]{40})\n\$ ([^\n]*)\nexit (-?\d+)\n/);
  return m ? { head: m[1], cmd: m[2], exit: Number(m[3]) } : null;
};

/** Runner output folders, which never make a tree unclean: the common ones and `bindings.output_dirs` (a list, or a map by repository). */
export const OUTPUT_DIRS = ['test-results', 'playwright-report', 'blob-report', 'coverage', '.nyc_output'];
const outputDirs = (bindings, repo) => {
  let b = bindings?.output_dirs;
  if (b && typeof b === 'object' && !Array.isArray(b)) b = b[repo];
  return [...OUTPUT_DIRS, ...(Array.isArray(b) ? b : typeof b === 'string' ? [b] : []).map((x) => norm(String(x)).replace(/\/$/, ''))];
};

/** The working tree's state by `git status --porcelain --untracked-files=all`. Plan 098 W6 (review H4): a tracked change makes it
 *  unclean, and so does an untracked file, except the run's own specs (`own.specs`, or under `own.prefix`, the kit folder) and
 *  files under a runner output folder (`own.outputs`). `foreign`: the untracked files that count; `untracked`: all of them. */
function treeState(runCmd, tree, own = {}) {
  let out = null;
  try { const s = runCmd('git status --porcelain --untracked-files=all', { cwd: tree }); out = s.code === 0 ? s.out : null; } catch { out = null; }
  const lines = (out ?? '').split('\n').filter((l) => l.trim());
  const tracked = lines.filter((l) => !l.startsWith('??'));
  const untracked = lines.filter((l) => l.startsWith('??')).map((l) => norm(l.slice(3).trim().replace(/^"|"$/g, '')));
  const outputs = own.outputs ?? OUTPUT_DIRS;
  const ownFile = (u) => own.specs?.has(u) || (own.prefix && (u === own.prefix || u.startsWith(`${own.prefix}/`)))
    || outputs.some((o) => u === o || u === `${o}/` || u.startsWith(`${o}/`) || u.includes(`/${o}/`));
  const foreign = untracked.filter((u) => !ownFile(u));
  return { known: out !== null, clean: out !== null && !tracked.length && !foreign.length, tracked, foreign, untracked };
}

/** Regression test, related tests, type check, lint and build at HEAD, the touched modules' tests (plan 096 T-B1); the suite row kept when it ran at HEAD, else not run: on request. */
export function verifyChecks(opts) {
  const { run, repo, exec: runCmd = shellExec } = opts;
  const batchMode = opts.final ? 'final' : opts.onlyFailed ? 'only-failed' : (opts.specs || opts.e2e) ? 'batch' : null;
  if (opts.runs !== undefined && !(Number.isInteger(Number(opts.runs)) && Number(opts.runs) >= 1)) throw new Error(`--runs ${opts.runs}: a whole number of runs at HEAD, at least 1`);
  const specRuns = opts.specRuns === undefined ? 1 : Number(opts.specRuns);
  if (!(Number.isInteger(specRuns) && specRuns >= 1)) throw new Error(`--spec-runs ${opts.specRuns}: a whole number of runs, at least 1`);
  const c = context(opts);
  const mode = opts.mode ?? modeOf(c.state);
  if (!MUST[mode]) throw new Error(`--mode ${mode}: bug or change`);
  // A caller's own `timeoutMs: undefined` (runCheck passes one) never drops the kind's ceiling.
  const timed = (kind, n = 1) => (cmd, o = {}) => runCmd(cmd, { ...o, timeoutMs: o.timeoutMs ?? ceilingMs(opts, kind, n) });
  const says = ensureBase({ c, runCmd, repo, baseTree: opts.baseTree });
  const head = headOf(runCmd, c.tree);
  const h12 = sha12(head);
  const finalFile = path.join(run, 'evidence', 'final.md');
  const baseline = baselineOf(c.entries, repo, c.base);
  const rows = []; const problems = []; const reused = [];
  // A row the block already records passing stands: at this HEAD with a clean tree and the same command, or (plan 098 T-B3,
  // E4) at an earlier HEAD when no file it reaches changed since. The tool checks it (the model never claims it) and names the record.
  const final = readIf(finalFile);
  const priorMark = final?.match(BLOCK(repo))?.[0].split('\n')[0] ?? '';
  const priorHead = priorMark.match(/head=(\w+)/)?.[1];
  const priorClean = / clean -->/.test(priorMark); // a row proven on uncommitted edits never stands for the commit (review H1)
  const priorRows = blockRows(final, repo).map((l) => ({ line: l, cells: l.split('|').slice(1, -1).map((x) => x.trim()) }));
  // Plan 079 slice 3: the state a batch ran on is read here, before any check or spec runs (a runner's own output files would
  // make every tree look changed): clean or not, a fingerprint of the working-tree changes, and the commit's tree hash. Plan 098
  // W6: clean and the fingerprint count tracked files only; the run's own untracked specs and outputs do not count.
  // Plan 098 W6 (review H4): the run's own specs (listed now or in an earlier batch, the regression test) and the runner's
  // output folders are the only untracked files that leave the tree clean; any other untracked file keeps it unclean.
  const readList = (lf) => (lf ? (readIf(lf) ?? '').split('\n').map((l) => norm(l.trim())).filter((l) => l && !l.startsWith('#')) : []);
  const promotedTest = (readIf(path.join(run, 'evidence', 'E-S17.md')) ?? '').match(/Promoted:[^\n]*?(?:->|→)\s*`?([^\s`(]+)/)?.[1];
  const ownSpecs = new Set([...readList(opts.e2e), ...readList(opts.specs), ...readBatches(run, repo).flatMap((x) => Object.keys(x.specs ?? {})),
    ...[opts.test, promotedTest].filter(Boolean)].map(norm));
  const kitIn = opts.kit && !path.relative(c.tree, path.resolve(opts.kit)).startsWith('..') ? norm(path.relative(c.tree, path.resolve(opts.kit))) : null;
  // Plan 098 W6 (review N3, rounds 3 and 4): the run's playbook decides which own specs ship in the commit, not their folder or
  // extension. In a ticket-tester run its specs are never part of the state (checks-and-proofs.md, Writing a spec): they stay
  // exempt. In any other run the regression test and every own spec in the tree outside the kit folder, whatever its shape
  // (`.feature`, `*Test.java`, `*.e2e.ts`), must be in HEAD's tree, asked of git directly (`git ls-tree HEAD`), so neither
  // `git status` nor an ignore rule can hide one. Missing, the tree is unclean and the tool names it; a git failure is unclean too.
  let tracked = null;
  try { const r = runCmd('git ls-files', { cwd: c.tree }); tracked = r.code === 0 ? r.out.split('\n').map((l) => norm(l.trim())).filter(Boolean) : null; } catch { tracked = null; }
  const keepsUntracked = c.state?.playbook === 'ticket-tester';
  const inKit = (u) => kitIn && (u === kitIn || u.startsWith(`${kitIn}/`));
  const regressionTests = [opts.test, promotedTest].filter(Boolean).map(norm);
  const inTree = (sp) => { const rel = path.isAbsolute(sp) ? norm(path.relative(c.tree, sp)) : sp; return rel && !rel.startsWith('..') && !path.isAbsolute(rel) && fs.existsSync(path.join(c.tree, rel)) ? rel : null; };
  const mustTrack = [...new Set([...regressionTests, ...(keepsUntracked ? [] : [...ownSpecs].filter((sp) => !inKit(sp)))].map(inTree).filter(Boolean))];
  let notAtHead = []; let gitFailed = null;
  if (mustTrack.length) {
    try {
      const r = runCmd(`git ls-tree -r --name-only HEAD -- ${mustTrack.map((p) => `"${p}"`).join(' ')}`, { cwd: c.tree });
      if (r.code !== 0) gitFailed = `git ls-tree exited ${r.code}`;
      else { const atHead = new Set(r.out.split('\n').map((l) => norm(l.trim())).filter(Boolean)); notAtHead = mustTrack.filter((p) => !atHead.has(p)); }
    } catch (e) { gitFailed = `git ls-tree failed: ${String(e?.message ?? e).split('\n')[0]}`; }
  }
  const exempt = new Set([...ownSpecs].filter((sp) => !notAtHead.includes(inTree(sp))));
  const ts = treeState(runCmd, c.tree, { specs: exempt, outputs: outputDirs(c.bindings, repo), prefix: kitIn });
  for (const u of notAtHead) {
    says.push(`untracked ${u}: ${regressionTests.includes(u) ? 'the regression test' : 'a spec of this run'} is not in HEAD's tree, so the tree is unclean and no proof cites it: commit it (plan 098 W6)`);
  }
  if (gitFailed) says.push(`the tree counts unclean: git could not say whether the run's specs are in HEAD's tree (${gitFailed}) (plan 098 W6)`);
  const wasClean = ts.clean && !notAtHead.length && !gitFailed;
  const startState = {
    clean: wasClean,
    fp: (() => { if (!ts.known || gitFailed) return 'unknown'; try { return digest(`${ts.tracked.join('\n')}\0${ts.foreign.join('\n')}${notAtHead.length ? `\0${notAtHead.join('\n')}` : ''}\0${runCmd('git diff HEAD', { cwd: c.tree }).out}`); } catch { return 'unknown'; } })(),
    tree: (() => { try { const r = runCmd('git rev-parse HEAD^{tree}', { cwd: c.tree }); return r.code === 0 && r.out.trim() ? r.out.trim() : 'unknown'; } catch { return 'unknown'; } })(),
  };
  // A command that names an untracked file (or a file under an untracked folder) runs what no commit holds: its row never stands.
  const namesUntracked = (cmd) => ts.untracked.some((u) => String(cmd).includes(u.replace(/\/$/, '')));
  const since = new Map();
  const changedSince = (sha) => {
    if (!since.has(sha)) {
      let list = null;
      try { const r = runCmd(`git diff --name-only ${sha} HEAD`, { cwd: c.tree }); list = r.code === 0 ? r.out.split('\n').map((l) => norm(l.trim())).filter(Boolean) : null; } catch { list = null; }
      since.set(sha, list);
    }
    return since.get(sha);
  };
  const reuse = (check, cmd, resultOk = () => true, reach = () => true) => {
    if (!priorHead || !priorClean || !wasClean || namesUntracked(cmd)) return false;
    const r = priorRows.find((x) => x.cells[0] === check);
    if (!r || r.cells[2] !== 'pass' || r.cells[1] !== cell(cmd) || !resultOk(r.cells[3])) return false;
    if (head.startsWith(priorHead)) {
      rows.push(r.line); reused.push({ check, head: h12 });
      says.push(`reused ${check} (${repo}@${h12}, evidence/final.md): recorded passing at this HEAD, clean tracked tree, same command`);
      return true;
    }
    // Plan 098 T-B3 (E4): an earlier HEAD's row stands while no file it reaches changed since the SHA it ran at.
    const ranAt = r.cells[4].match(/stands from (\w+)/)?.[1] ?? r.cells[5];
    if (!ranAt || !sameSha(r.cells[5], priorHead)) return false;
    const files = changedSince(ranAt);
    if (!files || files.some(reach)) return false;
    rows.push(row(check, r.cells[1], 'pass', r.cells[3], `${r.cells[4].replace(/; stands from .*$/, '')}; stands from ${sha12(ranAt)}: no file it reaches changed`, h12));
    reused.push({ check, head: h12, from: sha12(ranAt) });
    says.push(`reused ${check} (${repo}@${sha12(ranAt)}, evidence/final.md): recorded passing at ${sha12(ranAt)}; none of the ${files.length} file(s) changed since reaches it${files.length ? ` (${files.slice(0, 5).join(', ')}${files.length > 5 ? ', …' : ''})` : ''} (plan 098 T-B3)`);
    return true;
  };
  const push = (check, command, r) => {
    // A check the project did not bind is a row `not run: no <check> bound`, never green: the ship sheet lists it as a default (run contract §2).
    if (/^no \w+ bound$/.test(r.notRun ?? '') && check !== 'Build' && !check.startsWith('Spec ')) {
      // The regression test (a bug), the touched-flow e2e (a change) and the suite must run: unbound they fail the proof.
      // Lint, type check and related tests are listed as a default.
      says.push(!MUST[mode].has(check) ? `${check}: not run: ${r.notRun}: list it on the ship sheet as a default, never as green`
        : mode === 'bug' ? `${check}: not run: ${r.notRun}: bind it, G4 fails without it` : `${check}: not run: ${r.notRun}: bind it or pass --e2e-cmd; the proof check fails without it`);
    }
    rows.push(row(check, command, r.notRun ? `not run: ${r.notRun}` : r.status, r.result ?? '', r.vs ?? '', h12)); if (r.problem) problems.push(r.problem); };
  const changedAll = runCmd(`git diff --name-only ${c.base} HEAD`, { cwd: c.tree }).out.split('\n').map((l) => norm(l.trim())).filter(Boolean);
  const changed = changedAll.filter((l) => fs.existsSync(path.join(c.tree, l)));

  // The specs that prove the run's criteria (--specs, through test_cmd) and the touched flows' e2e and parity specs (--e2e,
  // through the e2e binding or --e2e-cmd), each N of N at HEAD as its own row: what `checks.mjs ac` and `design` map to.
  const listOf = (f) => (f ? (readIf(f) ?? '').split('\n').map((l) => norm(l.trim())).filter((l) => l && !l.startsWith('#')) : []);
  const e2eBound = opts.e2eCmd ? { cmd: opts.e2eCmd } : resolveCmd(c.bindings, 'e2e', repo, c.tree);
  const kitDir = kitOf(opts, readBatches(run, repo));
  // Plan 098 D5 (W1): the kit's runner takes every spec of a batch in one start (its run script passes them to the runner).
  const kitBound = { cmd: opts.kitCmd ?? 'node scripts/run.mjs <files>' };
  // The kit is a tree of its own: a batch that ran its specs records the kit's state, so "the exact state" covers it too.
  startState.kit = kitStateOf(runCmd, kitDir);
  // The same exact state as a final batch that is green and only waits for the suite: nothing new would be learned by running
  // its specs again (EFF-08), so they are not run; the suite is what completes it.
  const rowsOk = Boolean(priorHead) && head.startsWith(priorHead) && priorRows.every((r) => r.cells[2] !== 'fail');
  const held = batchMode === 'final' && rowsOk ? heldFinal({ run, repo, startState, c, opts, head, listOf }) : null;
  if (held) return { file: finalFile, head, rows, problems: [], reused, notes: [...says, `${held.id} already holds every spec green at this exact state: not run again; stop the stack, then run \`verify.mjs suite\` to complete it`] };
  // Plan 079 slice 3: which specs this call runs (the listed ones, the failed ones, or the final batch's) and each one's result.
  const priorBatches = readBatches(run, repo);
  const plan = batchMode ? batchPlan({ c, run, repo, runCmd, opts, mode: batchMode, listOf, changed: changedAll, prior: priorBatches }) : { e2e: listOf(opts.e2e), test: listOf(opts.specs), notes: [] };
  says.push(...plan.notes);
  if (plan.stop) return { file: finalFile, head, rows, problems: plan.stop.problems, reused, notes: says };
  const testBound = resolveCmd(c.bindings, 'test_cmd', repo, c.tree);
  const t = testBound;

  // ---- Plan 098 W7 (T-B8): every command is built before any runs, and a malformed call (a missing spec, a command that keeps a
  // placeholder or takes no spec path, an unbound runner for a listed spec) is refused before any check runs.
  const malformed = [];
  // A kit's own spec (an area regression spec) runs through the kit's command in the kit folder, by its path in the kit; every other
  // spec runs in the tree.
  const jobs = [
    ...plan.e2e.map((s) => ({ spec: s, via: 'e2e', bound: e2eBound })),
    ...(plan.kit ?? []).map((s) => ({ spec: s, via: 'kit', bound: kitBound, kitRel: norm(path.relative(kitDir, s)) })),
    ...plan.test.map((s) => ({ spec: s, via: 'test', bound: testBound })),
  ];
  for (const j of jobs) {
    j.name = `Spec ${j.spec}`; j.cwd = j.kitRel ? kitDir : c.tree; j.stack = j.via !== 'test';
    if (j.bound.notRun) { malformed.push(`${j.name}: its runner is not bound (${j.bound.notRun}): bind ${j.via === 'test' ? 'test_cmd' : 'e2e'}${j.via === 'test' ? '' : ' or pass --e2e-cmd'}, or leave the spec out of the list`); continue; }
    // A command that does not take the spec's path runs the same thing for every spec, so its exit says nothing about this
    // one (plan 076 final review F5).
    if (!/<path>|<files>/.test(j.bound.cmd)) { malformed.push(`${j.name}: the command does not take the spec's path (<path>): bind one that runs this spec alone, or pass --e2e-cmd "<runner> <path>"`); continue; }
    // A spec that is not there: a runner told to pass on no tests would exit 0.
    if (j.kitRel && !fs.existsSync(j.spec)) { malformed.push(`${j.name}: not found in the kit: the area file lists a spec the kit does not hold`); continue; }
    if (!j.kitRel && !path.isAbsolute(j.spec) && !fs.existsSync(path.join(c.tree, j.spec))) { malformed.push(`${j.name}: not found in the tree at HEAD: write it there, or list its path as the tree holds it`); continue; }
    j.cmd = fill(j.bound.cmd, [j.kitRel ?? j.spec], opts.url, contextOf(c.tree, [j.spec], c.bindings));
    if (unfilled(j.cmd)) malformed.push(refusedRow(j.name, j.cmd).problem);
  }

  // Regression (a bug only): red at the base with G1's failure, N of N green at HEAD (references/reproduction.md §6).
  let reg = null;
  if (mode === 'bug') {
    const g1 = readIf(path.join(run, 'evidence', 'G1.md')) ?? '';
    const s17 = readIf(path.join(run, 'evidence', 'E-S17.md')) ?? '';
    const promoted = s17.match(/Promoted:[^\n]*?(?:->|→)\s*`?([^\s`(]+)/);
    const testPath = opts.test ? norm(opts.test) : promoted ? norm(promoted[1]) : null;
    reg = { g1, testPath };
    if (testPath) {
      const e2e = E2E.test(testPath);
      const bound = opts.regressionCmd ? { cmd: opts.regressionCmd } : e2e ? resolveCmd(c.bindings, 'e2e', repo, c.tree) : resolveCmd(c.bindings, 'test_cmd', repo, c.tree);
      const fallback = bound.notRun && e2e ? resolveCmd(c.bindings, 'test_cmd', repo, c.tree) : bound;
      const ctx = contextOf(c.tree, [testPath], c.bindings);
      Object.assign(reg, { e2e, fallback, headCmd: fallback.notRun ? null : fill(fallback.cmd, [testPath], opts.url, ctx), baseCmd: fallback.notRun ? null : fill(fallback.cmd, [testPath], opts.baseUrl, ctx) });
      if (!fallback.notRun && (unfilled(reg.headCmd) || unfilled(reg.baseCmd))) malformed.push(refusedRow('Regression test', unfilled(reg.headCmd) ? reg.headCmd : reg.baseCmd).problem);
    }
  }

  // Related tests (step 18): every test that imports a touched file, the changed tests, and the approved list's tests.
  const listed = [opts.related, path.join(run, 'approved-files.txt')].filter(Boolean)
    .flatMap((f) => (readIf(f) ?? '').split('\n')).map((l) => norm(l.trim())).filter((l) => l && !l.includes('*') && isTestFile(l));
  const found = [...changed.filter(isTestFile), ...importers(c.tree, tracked ?? [], changed)].filter((f) => !E2E.test(f));
  const related = [...new Set([...listed, ...found])];
  fs.writeFileSync(path.join(c.outDir, `related-${repo}.txt`), `${related.join('\n')}\n`);
  const relCmdOf = (list) => fill(t.cmd, list, opts.url, contextOf(c.tree, list, c.bindings));
  if (!t.notRun && related.length && unfilled(relCmdOf(related))) malformed.push(refusedRow('Related tests', relCmdOf(related)).problem);

  // Module tests (plan 096 T-B1, working-defaults §8): every test of each module the diff touches, through test_cmd over the
  // module folders, judged against the baseline as the related tests are. Only files a unit test can reach count: an e2e spec,
  // a document, a lockfile or a deleted file names no module. When the module is the repository root, its tests are the full
  // suite, which runs on request only (`suite`): the related tests stand as the proof.
  const markers = Array.isArray(c.bindings?.module_markers) ? c.bindings.module_markers.map(String) : MODULE_MARKERS;
  const modOf = (f) => moduleOf(c.tree, f, markers);
  const reachable = changedAll.filter((f) => !E2E.test(f) && !NO_MODULE.test(f) && fs.existsSync(path.join(c.tree, f)));
  const all = [...new Set(reachable.map(modOf).filter((m) => m !== null))].sort();
  // A file whose module is the root takes no other module's tests away: they run, and the root is named on the row.
  const modules = all.filter((m) => m !== '.');
  const atRoot = reachable.filter((f) => modOf(f) === '.');
  const rootList = `${atRoot.slice(0, 3).join(', ')}${atRoot.length > 3 ? ', …' : ''}`;
  const rootNote = atRoot.length ? `the repository is the module of ${rootList}: its tests are the full suite, which runs on request (§8 T-B1)` : '';
  const withRoot = (why) => (rootNote ? `${why}; ${rootNote}` : why);
  const moduleCmd = !modules.length || t.notRun || !/<path>|<files>/.test(t.cmd) ? null
    // Folders stand for files in the context, so `<lib>` is the module's own library, or stays unfilled across libraries.
    : fill(t.cmd, modules, opts.url, contextOf(c.tree, modules.map((m) => `${m}/_`), c.bindings));
  if (moduleCmd && unfilled(moduleCmd)) malformed.push(refusedRow(MODULES, moduleCmd).problem);

  const tc = resolveCmd(c.bindings, 'typecheck_cmd', repo, c.tree);
  const tcCmd = tc.notRun ? null : fillContext(tc.cmd, contextOf(c.tree, changed, c.bindings));
  if (tcCmd && unfilled(tcCmd)) malformed.push(refusedRow('Type check', tcCmd).problem);
  const li = resolveCmd(c.bindings, 'lint_cmd', repo, c.tree);
  const lintPlan = (() => {
    if (li.notRun) return { notRun: li.notRun };
    const takes = /<files>|<path>/.test(li.cmd);
    if (takes && !changed.length) return { notRun: 'no changed file since the base', cmd: li.cmd };
    // `bindings.lint_files` (a pattern, or one per repository) names the files the linter can read; a changed stylesheet or
    // image given to it would fail every run (the 2026-12-08 feature run: 29 files). What it leaves out is said, never silent.
    const lf = lintable(c.bindings, repo, changed);
    if (takes && lf.invalid) return { notRun: `lint_files is not a valid pattern (${lf.invalid})`, cmd: li.cmd };
    if (takes && !lf.files.length) return { notRun: 'no changed file matches lint_files', cmd: li.cmd };
    return { cmd: fill(li.cmd, lf.files, undefined, contextOf(c.tree, lf.files, c.bindings)), left: lf.left, run: true };
  })();
  if (lintPlan.run && unfilled(lintPlan.cmd)) malformed.push(refusedRow('Lint', lintPlan.cmd).problem);
  const bu = resolveCmd(c.bindings, 'build_cmd', repo, c.tree);
  const buCmd = bu.notRun ? null : fillContext(bu.cmd, contextOf(c.tree, changed, c.bindings));
  if (buCmd && unfilled(buCmd)) malformed.push(refusedRow('Build', buCmd).problem);

  if (malformed.length) {
    return { file: finalFile, head, rows: [], problems: malformed, reused: [], refused: true,
      notes: [...says, `refused before any check ran: ${malformed.length} malformed input(s); nothing ran and no record changed: fix the call, then run it again (plan 098 W7, T-B8)`] };
  }

  // ---- The runs. Plan 098 W8 (T-B7): the rows that need the stack (the e2e and kit specs, an e2e regression test) run first;
  // the tool then says the stack is no longer needed, so it is not up through the rows that do not need it.
  const traps = envTraps(c.bindings, repo);
  let envStop = null; // the first environment trap: the batch stops there (W5)
  const infra = new Set();
  const results = {};
  const starts = {};
  const start = (via) => { starts[via] = (starts[via] ?? 0) + 1; };
  const specFile = (spec) => {
    const roots = [opts.specRoot, c.tree, opts.kit && path.resolve(opts.kit)].filter(Boolean);
    const f = path.isAbsolute(spec) ? spec : roots.map((x) => path.join(x, spec)).find((x) => fs.existsSync(x));
    return f && fs.existsSync(f) ? digest(fs.readFileSync(f)) : 'missing';
  };
  // Plan 098 D1 (T-B3, E5): a spec green at this HEAD and tracked state, with the same content, command and runs, stands, in the
  // final batch too (the owner superseded plan 079 B3 on 2026-12-16). The latest record of the spec decides; a flaky one never stands.
  const standing = (j) => {
    const { tree, fp, kit } = startState;
    if (tree === 'unknown' || fp === 'unknown' || (j.via === 'kit' && kit === 'unknown')) return null;
    const hash = specFile(j.spec);
    if (hash === 'missing') return null;
    for (const b of [...priorBatches].reverse()) {
      const s = b.specs?.[j.spec];
      if (!s) continue;
      if (s.status !== 'pass' || !sameSha(b.head, head) || b.tree !== tree || b.fp !== fp || s.hash !== hash || s.cmd !== j.cmd || (s.runs ?? 1) < specRuns) return null;
      if (j.via === 'kit' && (b.kitState ?? null) !== (kit ?? null)) return null;
      if (priorBatches.some((x) => x.tree === tree && (x.flaky ?? []).includes(j.spec))) return null;
      return s.reused ?? b.id;
    }
    return null;
  };
  const tally = new Map();
  const classify = (j, r) => {
    const n = tally.get(j.spec) ?? { green: 0, judged: 0 };
    if (r.code === 0) n.green++;
    else {
      const trap = envTrapOf(r.out, traps);
      if (trap) { n.env = trap; envStop ??= { spec: j.spec, trap }; } else if (!launchError(r.out)) n.judged++;
    }
    tally.set(j.spec, n);
  };
  const runAlone = (j, i) => {
    const r = timed('spec')(j.cmd, { cwd: j.cwd });
    start(j.via);
    fs.writeFileSync(path.join(c.outDir, `spec-${repo}-${j.spec.replace(/\W+/g, '-').slice(-80)}-${i}.txt`), `$ ${j.cmd}\nexit ${r.code}\n${r.out}`);
    classify(j, r);
  };
  // Plan 098 D5 (W1, W11): one runner start for every spec of a runner whose command takes a file list (`<files>`), each spec
  // keeping its own row; when the output cannot say which spec failed (a crash, a count it does not name), each spec runs alone.
  // A command that takes `<path>` names one spec, so it keeps one start per spec.
  const runGroup = (g, i) => {
    const rels = g.map((j) => j.kitRel ?? j.spec);
    const cmd = fill(g[0].bound.cmd, rels, opts.url, contextOf(c.tree, g.map((j) => j.spec), c.bindings));
    if (unfilled(cmd)) { for (const j of g) if (!envStop) runAlone(j, i); return; }
    const r = timed('spec', g.length)(cmd, { cwd: g[0].cwd });
    start(g[0].via);
    fs.writeFileSync(path.join(c.outDir, `spec-${repo}-${g[0].via}-start-${i}.txt`), `$ ${cmd}\nexit ${r.code}\n${r.out}`);
    const trap = r.code !== 0 ? envTrapOf(r.out, traps) : null;
    if (trap) { envStop ??= { spec: `one runner start of ${g.length} specs`, trap }; for (const j of g) tally.set(j.spec, { ...(tally.get(j.spec) ?? { green: 0, judged: 0 }), env: trap }); return; }
    // Plan 098 D5 (review H3): a spec counts green only when the output shows a test of it that ran and passed, and failed only
    // when it shows its own failure; any other spec (no test matched, skipped by a bail or an `.only`, a crash) runs alone.
    const { passed, failed, unattributed } = specOutcomes(r.out, rels, g[0].cwd, r.code);
    const alone = [];
    for (const j of g) {
      const n = tally.get(j.spec) ?? { green: 0, judged: 0 }; const rel = j.kitRel ?? j.spec;
      if (passed.has(rel)) n.green++; else if (failed.has(rel)) n.judged++; else alone.push(j);
      tally.set(j.spec, n);
    }
    if (alone.length && unattributed) {
      says.push(`one runner start of ${g.length} specs (${g[0].via}) exited ${r.code} and its output cannot name every failure to one spec (a test that did not run, was interrupted or timed out, or an unnamed failure): no spec of it counts green, and ${alone.length} (${alone.map((j) => j.spec).join(', ')}) run alone (plan 098 D5, review N1)`);
      for (const j of alone) if (!envStop) runAlone(j, i);
    } else if (alone.length) {
      says.push(`one runner start of ${g.length} specs (${g[0].via}) shows no test that ran for ${alone.length} of them (${alone.map((j) => j.spec).join(', ')}): each runs alone (plan 098 D5)`);
      for (const j of alone) if (!envStop) runAlone(j, i);
    }
  };
  const specRow = (j, res) => push(j.name, j.cmd, res);
  const runJobs = (list) => {
    const todo = []; const standsFrom = new Map();
    for (const j of list) { const from = standing(j); if (from) standsFrom.set(j.spec, from); else todo.push(j); }
    const groups = new Map();
    for (const j of todo) { const k = `${j.via}\0${j.bound.cmd}\0${j.cwd}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(j); }
    for (let i = 1; i <= specRuns; i++) {
      for (const g of groups.values()) {
        if (envStop) break;
        if (g.length > 1 && /<files>/.test(g[0].bound.cmd)) runGroup(g, i);
        else for (const j of g) { if (envStop) break; runAlone(j, i); }
      }
    }
    for (const j of list) {
      const from = standsFrom.get(j.spec);
      if (from) {
        specRow(j, { status: 'pass', result: `${specRuns}/${specRuns} green at HEAD`, vs: `n/a; stands from ${from}` });
        reused.push({ check: j.name, head: h12, from });
        says.push(`reused ${j.name}: green in ${from} at this HEAD and tracked state, same spec content and command; not run again (plan 098 D1, T-B3)`);
        results[j.spec] = { status: 'pass', via: j.via, cmd: j.cmd, runs: specRuns, reused: from };
        continue;
      }
      const n = tally.get(j.spec);
      if (n?.env || !n) {
        // An environment trap (W5): no result of the spec; one the trap stopped before it ran is named as not run.
        specRow(j, { status: 'fail', result: n?.env ? `not a result: environment trap (${n.env})` : 'not run: the batch stopped at an environment trap', vs: 'n/a' });
        results[j.spec] = { status: 'fail', via: j.via, cmd: j.cmd, runs: specRuns, env: true };
        continue;
      }
      const ok = n.green === specRuns;
      // Every failed run ran no test: the batch did not prove the spec, but the spec did not fail either (a launch error).
      if (!ok && n.green + n.judged === 0) infra.add(j.spec);
      specRow(j, { status: ok ? 'pass' : 'fail', result: `${n.green}/${specRuns} green at HEAD`, vs: 'n/a', problem: ok ? null : `${j.name}: ${n.green}/${specRuns} green at HEAD` });
      results[j.spec] = { status: ok ? 'pass' : 'fail', via: j.via, cmd: j.cmd, runs: specRuns, ...(infra.has(j.spec) ? { infra: true } : {}) };
    }
  };
  const envNote = () => {
    if (!envStop || envStop.said) return;
    envStop.said = true;
    const stopped = Object.entries(results).filter(([, r]) => r.env).map(([p]) => p);
    problems.push(`environment: ${envStop.trap} in ${envStop.spec}: the batch stopped at its first occurrence; ${stopped.length} spec(s) have no result (${stopped.slice(0, 5).join(', ')}${stopped.length > 5 ? ', …' : ''}): not a result of any spec; fix the environment, then run the batch again (plan 098 W5, T-B8)`);
  };

  // Regression: G1's red at the base stands for the run (plan 098 E1); else one run at the base. Then N of N at HEAD.
  let regGreen = false;
  const runRegression = () => {
    if (!reg) return;
    const { g1, testPath } = reg;
    if (!testPath) { push('Regression test', 'none', { status: 'fail', result: 'no promoted test in E-S17.md', vs: 'n/a', problem: 'Regression test: no promoted test in E-S17.md; pass --test' }); return; }
    if (reg.fallback.notRun) { push('Regression test', 'none', { notRun: reg.fallback.notRun, problem: `Regression test: ${reg.fallback.notRun}` }); return; }
    const { headCmd, baseCmd } = reg;
    if (envStop) { push('Regression test', headCmd, { status: 'fail', result: `not run: an environment trap stopped the batch (${envStop.trap})`, vs: 'n/a', problem: `Regression test: not run: an environment trap stopped the batch (${envStop.trap}) (plan 098 W5)` }); return; }
    const kn = g1.match(/Result:\s*(\d+)\s*\/\s*(\d+)/);
    const k = Number(kn?.[1] ?? 0);
    const assertionLine = g1.match(/^.*Failing assertion:.*$/im)?.[0] ?? '';
    const assertion = g1.match(/Failing assertion:\s*expected\s+(.+?),\s*actual\s+(.+?)\s*(?:;|$)/im);
    // Plan 098 T-B2: only a red for the reported reason is the defect found, recorded as `matches the ticket's actual: yes`; a red
    // from the spec itself (a locator, a timeout, a setup error) or one that does not match establishes nothing.
    const reported = /matches the ticket's actual:\s*yes\b/i.test(assertionLine);
    // A red for the reported reason is deterministic, and one green run at HEAD proves the fix, unless it is intermittent: red k of
    // N (k < N) at the base, or a ticket that reports it as intermittent (D4: G1's `- Reported intermittent: yes`). A fix the
    // diagnosis names as timing has no field the tool can read: its runs are the go-ahead's `--runs`.
    const why = reported && kn && k < Number(kn[2]) ? `G1 red ${k}/${kn[2]}` : /^[-*\s]*Reported intermittent:\s*yes\b/im.test(g1) ? 'G1: Reported intermittent: yes (D4)' : null;
    const N = opts.runs !== undefined ? Number(opts.runs) : why ? Math.max(3, k) : 1;
    if (why && opts.runs === undefined) says.push(`Regression test: intermittent (${why}): ${N} runs at HEAD (T-B2)`);
    const unq = (s) => s.trim().replace(/^["“'`]+|["”'`]+$/g, '');
    const failure = opts.failure ? [opts.failure] : assertion ? [unq(assertion[1]), unq(assertion[2])] : null;
    const squash = (s) => s.replace(ANSI, '').replace(/\s+/g, ' ').toLowerCase();
    const b12 = sha12(c.base);
    const reachReg = (f) => reaches('Regression test', f, { testPath });
    if (reuse('Regression test', headCmd, (res) => res.includes(`red at the base ${b12}`) && new RegExp(`; ${N}/${N} green at HEAD(?:, which rules out [^;|]*)?$`).test(res.endsWith(ONE_RUN) ? res.slice(0, -ONE_RUN.length) : res), reachReg)) { regGreen = true; return; }
    // G1's red stands for the base when it was red for the reported reason at this base SHA and the test now in the tree asserts
    // what G1's copy asserted: the tool compares the bytes, else the assertion lines, and the SHA; the model never claims "unchanged".
    const g1Red = (() => {
      if (opts.failure || !assertion) return null;
      if (!reported) { says.push(`G1's red does not stand for the base: its failing assertion does not say \`matches the ticket's actual: yes\`, and a red from the spec itself is no red (plan 098 T-B2): one run at the base`); return null; }
      const repro = g1.match(/^[-*\s]*Test:\s*(evidence\/repro\/[^\s;,]+)/im)?.[1];
      const build = g1.match(/^[-*\s]*Build:\s*([0-9a-f]{7,40})\b/im)?.[1];
      if (!repro || !build || !kn || k < 1 || !sameSha(build, c.base)) return null;
      const copy = path.join(run, repro); const now = path.join(c.tree, testPath);
      if (!fs.existsSync(copy) || !fs.existsSync(now)) return null;
      const [a, b] = [fs.readFileSync(copy), fs.readFileSync(now)];
      if (a.equals(b)) return { red: `${kn[1]}/${kn[2]}`, how: 'the test file is G1\'s byte for byte' };
      // Plan 098 E1 (review H1): only whitespace and comments may differ; any other edit (an import, a route, a locator, a wait,
      // a seed, an assertion) calls for one base run, and the tool names it.
      // Plan 098 E1 (review N2): where indentation is code (Python), dropping it would hide an assert moved out of a loop, so
      // only the same bytes stand there.
      if (INDENT_SIGNIFICANT.test(testPath)) {
        says.push(`G1's red at the base ${b12} does not stand: the regression test differs from G1's copy (${repro}), and in ${path.extname(testPath)} indentation is code, so only the same bytes stand; one run at the base (plan 098 E1)`);
        return null;
      }
      if (codeOf(a.toString('utf8')) === codeOf(b.toString('utf8'))) return { red: `${kn[1]}/${kn[2]}`, how: 'the test file differs from G1\'s copy only in whitespace and comments' };
      const lines = (x) => x.toString('utf8').replace(/\r\n/g, '\n').split('\n').map((l) => codeOf(l)).filter(Boolean);
      const removed = minus(lines(a), lines(b)); const added = minus(lines(b), lines(a));
      const q = (xs) => (xs.length ? xs.slice(0, 3).map((x) => `\`${x}\``).join(', ') : 'none');
      says.push(`G1's red at the base ${b12} does not stand: the regression test differs from G1's copy (${repro}) beyond whitespace and comments: removed ${q(removed)}; added ${q(added)}; one run at the base (plan 098 E1)`);
      return null;
    })();
    let baseRed = null; let baseNote = ''; let sameFailure = false; let env = null;
    if (g1Red) {
      baseRed = true; sameFailure = true;
      says.push(`reused G1's red at the base ${b12}: ${g1Red.how} and G1's build is this base SHA (${g1Red.red} red; plan 098 E1: it stands for the whole run)`);
    } else if (!opts.baseTree) baseNote = 'not run at the base: no --base-tree';
    else {
      // The HEAD version of the test is placed in the base tree for one run, then the tree is put back as it was, byte for
      // byte (a raw read: no line-ending change).
      const dst = path.join(opts.baseTree, testPath);
      const before = fs.existsSync(dst) ? fs.readFileSync(dst) : null;
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(path.join(c.tree, testPath), dst);
      try {
        const r = timed('spec')(baseCmd, { cwd: opts.baseTree });
        fs.writeFileSync(path.join(c.outDir, `regression-${repo}-base.txt`), `$ ${baseCmd}\nexit ${r.code}\n${r.out}`);
        env = r.code !== 0 ? envTrapOf(r.out, traps) : null;
        if (env) baseNote = `not a result at the base: environment trap (${env})`;
        else { baseRed = r.code !== 0; sameFailure = !!failure && failure.every((x) => squash(r.out).includes(squash(x))); }
      } finally {
        if (before === null) fs.rmSync(dst, { force: true }); else fs.writeFileSync(dst, before);
      }
    }
    let green = 0; let ran = 0;
    for (let i = 1; i <= N && !env; i++) {
      const r = timed('spec')(headCmd, { cwd: c.tree });
      ran++;
      fs.writeFileSync(path.join(c.outDir, `regression-${repo}-${i}.txt`), `$ ${headCmd}\nexit ${r.code}\n${r.out}`);
      if (r.code === 0) green++;
      else env = envTrapOf(r.out, traps);
    }
    const baseText = env && baseRed === null && !g1Red ? baseNote : baseRed === null ? baseNote : !baseRed ? `green at the base ${b12} (0/1 red)`
      : g1Red ? `red at the base ${b12} (reused G1: ${g1Red.red} red, G1's assertion)`
      : sameFailure ? `red at the base ${b12} (1/1, ${opts.failure ? `"${opts.failure}"` : "G1's assertion"})`
        : `red at the base ${b12} (1/1) without ${opts.failure ? `"${opts.failure}"` : "G1's assertion"}`;
    const ok = !env && baseRed === true && sameFailure && green === N;
    const p = [];
    if (env) p.push(`Regression test: environment trap (${env}): not a result; fix the environment, then run it again (plan 098 W5, T-B8)`);
    else if (baseRed === null) p.push(`Regression test: ${baseNote}`);
    if (baseRed === false) p.push(`Regression test: green at the base ${b12}: it does not show the defect`);
    if (baseRed === true && !failure) p.push('Regression test: G1.md has no `Failing assertion: expected X, actual Y` line to find at the base: pass --failure with the text the runner prints');
    else if (baseRed === true && !sameFailure) p.push(`Regression test: red at the base, but not with G1's failure (${failure.join('; ')}): pass --failure with the text the runner prints when its wording differs`);
    if (!env && green !== N) p.push(`Regression test: ${green}/${N} green at HEAD`);
    // Plan 097 T-B2: green repeats say what they rule out: M green runs rule out, at about 95%, a failure rate above 1 − 0.05^(1/M).
    // A red run rules nothing out, so the clause is only for a row green on every run.
    const rulesOut = N > 1 && green === N ? `, which rules out a failure rate above about ${Math.round((1 - 0.05 ** (1 / N)) * 100)}% (T-B2)` : '';
    // Plan 098 T-B2 (review L1): an N of 1 the tool derived says why, so a timing fix is not proven by one silent run. "G1's red"
    // (not a bare "red"): checks.mjs g4 reads a red word away from a base word as red at HEAD.
    const oneRun = N === 1 && opts.runs === undefined ? ONE_RUN : '';
    rows.push(row('Regression test', headCmd, ok ? 'pass' : 'fail', `${baseText}; ${env ? `${green}/${ran} green at HEAD, stopped at an environment trap` : `${green}/${N} green at HEAD${rulesOut}${oneRun}`}`, 'n/a', h12));
    problems.push(...p);
    regGreen = ok;
  };

  const stackJobs = jobs.filter((j) => j.stack);
  const unitJobs = jobs.filter((j) => !j.stack);
  runJobs(stackJobs);
  const regOnStack = Boolean(reg?.e2e && !reg.fallback?.notRun && batchMode !== 'only-failed');
  if (regOnStack && batchMode !== 'only-failed') runRegression();
  if (stackJobs.length || regOnStack) {
    const msg = `stack no longer needed: the rows that need it (${[stackJobs.length ? `${stackJobs.length} e2e spec(s)` : '', regOnStack ? 'the regression test' : ''].filter(Boolean).join(', ')}) are done, and the rest (${batchMode === 'only-failed' ? 'none' : 'unit specs, module and related tests, type check, lint, build'}) need none: stop it now (plan 098 W8, T-B7)`;
    says.push(msg);
    if (typeof opts.onStackFree === 'function') opts.onStackFree(msg);
  }
  runJobs(unitJobs);
  envNote();
  for (const s of infra) says.push(`infra: ${s}: the command ran no test (no test named, none counted, none passed): a launch, quoting or path error, not a result of the spec; it is not a flake when the next run passes; fix the command and run the spec again`);
  // Plan 098 §3: the runner starts this call made, by runner, for `collect.mjs` runner_starts_per_batch (W1).
  const batchExtra = { runner_starts: { e2e: starts.e2e ?? 0, test: starts.test ?? 0, ...(starts.kit ? { kit: starts.kit } : {}) }, dropped: plan.dropped ?? [] };
  // A rerun of what failed is a batch of its own: the other rows are not rechecked at a HEAD they were not run at, and no row of final.md changes.
  if (batchMode === 'only-failed') {
    const b = recordBatch({ c, run, repo, head, runCmd, mode: batchMode, results, opts, notes: says, kitDir, startState, extra: batchExtra });
    return { file: finalFile, head, rows, problems: [...problems, ...b.problems], reused, notes: says };
  }
  if (!regOnStack) runRegression();

  // Module tests: a CI status at this SHA (plan 098 E11, `verify.mjs modules ci`) stands as the row; else they run here.
  let moduleOk = false;
  const ciRow = priorRows.find((x) => x.cells[0] === MODULES && /^ci: /.test(x.cells[1]) && x.cells[2] === 'pass');
  const reachMod = (f) => reaches(MODULES, f, { modules, moduleOf: modOf });
  if (ciRow && priorHead && head.startsWith(priorHead) && priorClean && wasClean && sameSha(ciRow.cells[5], head)) {
    rows.push(ciRow.line); reused.push({ check: MODULES, head: h12, from: 'ci' }); moduleOk = true;
    says.push(`reused Module tests (${repo}@${h12}, evidence/final.md): ${ciRow.cells[1]} green at this HEAD; a CI status at the subject SHA is the module tests' proof (plan 098 E11)`);
  } else if (!all.length) push(MODULES, 'none', { notRun: 'no test-runner configuration above the changed files' });
  else if (!modules.length) push(MODULES, 'none', { notRun: rootNote });
  // An unbound test_cmd keeps its own wording (push lists it as a default); every other reason names the root files too.
  else if (t.notRun) push(MODULES, 'none', { notRun: t.notRun });
  else if (!moduleCmd) push(MODULES, 'none', { notRun: withRoot('test_cmd takes no <path> or <files>, so it would run the whole suite: bind one that takes the module folders') });
  else if (reuse(MODULES, moduleCmd, () => true, reachMod)) moduleOk = true;
  else {
    const r = runCheck({ check: MODULES, kind: 'test', repo, cmd: moduleCmd, cwd: c.tree, runCmd: timed('tests'), outDir: c.outDir, baseline });
    // A runner that finds no test in the folders exits non-zero (jest, vitest): nothing ran, so nothing failed.
    if (r.code !== 0 && NO_TESTS.test(r.out ?? '')) push(MODULES, moduleCmd, { notRun: withRoot(`no tests in ${modules.join(', ')}`) });
    else { push(MODULES, moduleCmd, { ...r, result: `${r.result}; ${modules.length} module(s): ${modules.join(', ')}${rootNote ? `; ${rootNote}` : ''}` }); moduleOk = r.status === 'pass'; }
  }

  // Related tests. Plan 098 E6 (T-B3): a test file that already ran green at HEAD in this call (the regression test or a spec
  // through test_cmd, or inside a module the Module tests row ran green) is not run again here; the row names each.
  const covered = new Map();
  if (regGreen && reg?.testPath && !reg.e2e && !opts.regressionCmd && !t.notRun) covered.set(reg.testPath, 'Regression test');
  for (const j of unitJobs) if (results[j.spec]?.status === 'pass') covered.set(j.spec, j.name);
  if (moduleOk) for (const f of related) if (!covered.has(f) && modules.some((m) => f.startsWith(`${m}/`))) covered.set(f, MODULES);
  const toRun = related.filter((f) => !covered.has(f));
  const coveredText = covered.size && related.some((f) => covered.has(f))
    ? `; ${related.filter((f) => covered.has(f)).length} covered in this call: ${related.filter((f) => covered.has(f)).map((f) => `${f} (${covered.get(f)})`).join(', ')}` : '';
  // Plan 097 T-B6: an existing test the diff edits (modified since the base, by git) is named for the review (R-TEST-03).
  const modified = new Set(runCmd(`git diff --name-only --diff-filter=MR ${c.base} HEAD`, { cwd: c.tree }).out.split('\n').map((l) => norm(l.trim())).filter(Boolean));
  const edited = changed.filter((f) => isTestFile(f) && modified.has(f));
  const editedNote = edited.length ? `; edited existing tests: ${edited.join(', ')} (T-B6: the review reads each)` : '';
  if (edited.length) says.push(`Edited existing tests: ${edited.join(', ')}: the review reads each (working-defaults §8 T-B6, R-TEST-03)`);
  // Plan 098 G3: when the repository is the module, only the direct importers run: the indirect dependents are named as not run.
  const indirect = atRoot.length ? `; indirect dependents not run: the repository is the module of ${rootList}, so only the tests that import a changed file directly ran (§8 T-B1)` : '';
  if (indirect) says.push(`Related tests: indirect dependents not run: the repository is the module of ${rootList}; list it on the ship sheet (plan 098 G3)`);
  const reachRel = (f) => reaches('Related tests', f, { related });
  if (t.notRun) push('Related tests', 'none', { notRun: t.notRun });
  else if (!related.length) push('Related tests', 'none', { notRun: `no test imports a changed file${indirect}` });
  else if (!toRun.length) push('Related tests', 'none', { status: 'pass', result: `0 run${coveredText}${editedNote}${indirect}`, vs: 'none' });
  else {
    const cmd = relCmdOf(toRun);
    if (!reuse('Related tests', cmd, () => true, reachRel)) {
      const r = unfilled(cmd) ? refusedRow('Related tests', cmd) : runCheck({ check: 'Related tests', kind: 'test', repo, cmd, cwd: c.tree, runCmd: timed('tests'), outDir: c.outDir, baseline });
      push('Related tests', cmd, { ...r, result: `${r.result}; ${toRun.length} test files${editedNote}${coveredText}${indirect}` });
    }
  }

  // Type check against the recorded baseline.
  if (tc.notRun) push('Type check', 'none', { notRun: tc.notRun });
  else if (!reuse('Type check', tcCmd, () => true, (f) => reaches('Type check', f))) push('Type check', tcCmd, runCheck({ check: 'Type check', kind: 'tsc', repo, cmd: tcCmd, cwd: c.tree, runCmd: timed('check'), outDir: c.outDir, baseline }));

  // Lint on the files changed since the base, against lint's own baseline IDs.
  if (!lintPlan.run) push('Lint', lintPlan.cmd ?? 'none', { notRun: lintPlan.notRun });
  else {
    const { cmd, left } = lintPlan;
    if (left.length) says.push(`Lint: lint_files left out ${left.length} changed file(s): ${left.slice(0, 5).join(', ')}${left.length > 5 ? ', …' : ''}`);
    if (!reuse('Lint', cmd, () => true, (f) => reaches('Lint', f))) {
      const lr = runCheck({ check: 'Lint', kind: 'lint', repo, cmd, cwd: c.tree, runCmd: timed('check'), outDir: c.outDir, baseline });
      // The row says what the pattern left out, so a pass on a partial list is not read as a pass on every changed file.
      push('Lint', cmd, left.length ? { ...lr, result: `${lr.result ?? ''} (lint_files left out ${left.length} changed file(s))`.trim() } : lr);
    }
  }

  // Build, when bound (bug-resolution go-ahead-to-finish.md §2, the related checks): any failure fails the row. Plan 098 W10
  // (T-B7): the stack's build at this HEAD serves the row when its stamped output (`--build-output`) shows the bound command,
  // exit 0, at this HEAD, on a clean tracked tree; the row's own build output is stamped the same way, so a stack can use it.
  const stackBuild = () => {
    if (!opts.buildOutput) return false;
    const s = stampOf(readIf(opts.buildOutput));
    const why = !s ? 'it does not start with `HEAD <sha>`, `$ <command>`, `exit <n>`' : s.head !== head ? `it built ${sha12(s.head)}, HEAD is ${h12}`
      : s.cmd !== buCmd ? `it ran \`${s.cmd}\`, the bound build is \`${buCmd}\`: not the same build` : s.exit !== 0 ? `it exited ${s.exit}` : !wasClean ? 'the tree has uncommitted tracked changes' : null;
    if (why) { says.push(`--build-output ${opts.buildOutput} does not serve the Build row: ${why}; the build runs`); return false; }
    push('Build', buCmd, { status: 'pass', result: `exit 0 (the stack's build at ${h12}: ${opts.buildOutput})`, vs: 'none' });
    reused.push({ check: 'Build', head: h12, from: opts.buildOutput });
    says.push(`reused the stack's build for the Build row: ${opts.buildOutput} built ${h12} with the bound build command, exit 0 (plan 098 W10, T-B7)`);
    return true;
  };
  if (bu.notRun) push('Build', 'none', { notRun: bu.notRun });
  else if (!stackBuild() && !reuse('Build', buCmd, () => true, (f) => reaches('Build', f))) push('Build', buCmd, runCheck({ check: 'Build', kind: null, repo, cmd: buCmd, cwd: c.tree, runCmd: timed('check'), outDir: c.outDir, baseline, stamp: head }));

  // The touched flows' e2e row: every --e2e spec of this call green at HEAD.
  if (mode === 'change' || plan.e2e.length) {
    if (e2eBound.notRun) push(FLOWS, 'none', { notRun: e2eBound.notRun });
    else if (!plan.e2e.length) push(FLOWS, 'none', { notRun: 'no touched-flow spec listed: pass --e2e <list>' });
    else {
      const green = plan.e2e.filter((s) => results[s]?.status === 'pass').length;
      const ok = green === plan.e2e.length;
      push(FLOWS, fillContext(e2eBound.cmd.replace(/\s*<path>|\s*<files>/g, ''), contextOf(c.tree, plan.e2e, c.bindings)),
        { status: ok ? 'pass' : 'fail', result: `${green} of ${plan.e2e.length} specs green at HEAD`, vs: 'n/a', problem: ok ? null : `${FLOWS}: ${green} of ${plan.e2e.length} specs green at HEAD` });
    }
  }

  // The full suite runs on request only (plan 096 T-B1: `verify.mjs suite`, or `--final --full`); a row it wrote is kept, so a
  // stale one shows.
  const old = blockRows(readIf(finalFile), repo).find((l) => l.startsWith(`| ${SUITE} |`));
  // Only a row the suite wrote at this HEAD stands; an older one would ask for the suite again, which nobody asked for.
  const oldAt = old?.match(/\|\s*at (\w+)/)?.[1] ?? old?.match(/last ran at (\w+)/)?.[1];
  if (old && oldAt && sameSha(oldAt, head) && !/\|\s*pending\s*\|/.test(old) && !/\|\s*not run: on request/.test(old)) rows.push(old);
  else {
    // Plan 097 T-B1: a lockfile, the manifest or a root test or build configuration reaches every module: the suite is
    // recommended on the ship sheet, and the owner decides.
    const wide = changedAll.filter((f) => ROOT_WIDE.test(f));
    if (wide.length) says.push(`Full suite: recommended, ${wide.join(', ')} reach every module that depends on them: list it on the ship sheet for the owner (working-defaults §8 T-B1)`);
    rows.push(row(SUITE, 'none', `not run: on request (plan 096 T-B1: the module and related tests are the proof; \`verify.mjs suite\` runs it${old && oldAt && !sameSha(oldAt, head) ? `; last ran at ${sha12(oldAt)}` : ''}${wide.length ? `; suite recommended: ${wide.join(', ')} reach every module that depends on them` : ''})`, '', '', h12));
  }

  // The proof batch row is kept as the suite row is: its own head says when it is stale (blockProblems).
  const oldBatch = blockRows(readIf(finalFile), repo).find((l) => l.startsWith(`| ${PROOF} |`));
  if (oldBatch) rows.push(oldBatch);

  const countSince = (wt, base) => runCmd(`git rev-list --count ${base}..HEAD`, { cwd: wt }).out;
  const skipped = Object.entries(c.state.repos ?? {}).filter(([k]) => k !== repo).map(([k, r]) => [k, skipReason(k, r, c.entries, countSince)]).filter(([, why]) => why);
  // Plan 098 G1: the existing tests the diff edits are a line of the block, which the review reads, whether the Related row ran,
  // stood or was covered.
  const blockLines = [...(skipped.length ? [`Skipped repositories: ${skipped.map(([k, why]) => `${k} (${why})`).join('; ')}`] : []),
    ...(edited.length ? [`Edited existing tests: ${edited.join(', ')} (T-B6, R-TEST-03: the review reads each)`] : [])];
  const file = writeBlock(run, repo, head, rows, blockLines, wasClean);
  if (!batchMode) return { file, head, rows, problems, reused, notes: says };
  // The batch is recorded after the block is written (its row joins it), and the final batch also runs the suite, once.
  const b = recordBatch({ c, run, repo, head, runCmd, mode: batchMode, results, opts, notes: says, kitDir, startState, extra: batchExtra });
  return { file, head, rows: [...rows, b.line], problems: [...problems, ...b.problems], reused, notes: says };
}

/** full_suite, else test_cmd over the repository, else the §2 default (shared/workspace.md §3, item 4). */
function suiteCmd(bindings, repo, tree) {
  const s = resolveCmd(bindings, 'full_suite', repo, tree);
  // A suite bound as ci with no usable CI result falls back to the local run through test_cmd, like an unbound one (plan 085 D2).
  if (!s.notRun || /kind: none|skill|recipe/.test(s.notRun)) return s;
  const t = resolveCmd(bindings, 'test_cmd', repo, tree);
  return t.notRun ? s : { cmd: t.cmd.replace(/\s*<path>|\s*<files>/g, ''), source: t.source };
}

/** Refused while a `process` line of the run is still up (EFF-09); the tree's HEAD, the block's rows and notes. */
function suiteStart(opts, { local = true } = {}) {
  const { run, repo, exec: runCmd = shellExec } = opts;
  const c = context(opts);
  const last = new Map();
  for (const e of c.entries) if (e.kind === 'process') last.set(e.pid ?? e.task_id, e);
  const up = local ? [...last.values()].filter((e) => e.event === 'started') : []; // a CI read loads nothing here
  if (up.length) throw new Error(up.map((e) => `pid ${e.pid ?? e.task_id} (${e.command}) is still up: stop the dev server and the e2e before the full suite (EFF-09)`).join('\n'));
  const head = headOf(runCmd, c.tree);
  const text = readIf(path.join(run, 'evidence', 'final.md'));
  const m = text?.match(BLOCK(repo));
  return { c, runCmd, head, file: path.join(run, 'evidence', 'final.md'), blockHead: m ? m[0].match(/head=(\w+)/)[1] : null,
    rows: blockRows(text, repo).filter((l) => !l.startsWith(`| ${SUITE} |`)), notes: blockNotes(text, repo) };
}

/** The runner's own count line ("Tests: 1 failed, 3 passed", "ℹ fail 1", "# fail 1", "2 failed"), or ''. */
function countsOf(raw) {
  const out = raw.replace(ANSI, '');
  const line = out.split('\n').map((l) => l.trim()).find((l) => /^Tests?:?\s+\d+\s+(?:failed|passed)|^\d+\s+(?:failed|passed)\b|^=+[^\n]*\b\d+\s+(?:failed|passed)/.test(l));
  if (line) return line.replace(/^=+\s*|\s*=+$/g, '').replace(/^Tests?:?\s+/, '');
  const node = ['fail', 'pass'].map((k) => out.match(new RegExp(`^(?:ℹ|#) ${k} (\\d+)`, 'm'))?.[1]).filter(Boolean);
  return node.length === 2 ? `${node[0]} failed, ${node[1]} passed` : '';
}
/** The first error line after the failure's name in the output (its assertion or error), or ''. */
function failureMessage(raw, id) {
  const lines = raw.replace(ANSI, '').split('\n');
  const leaf = id.includes(' > ') ? id.split(' > ').at(-1).replace(/ \(\d+\)$/, '') : id;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (!lines[i].includes(leaf)) continue;
    const msg = lines.slice(i, i + 12).find((l, k) => (k > 0 || !l.trim().startsWith('FAIL')) && /\b(?:\w*Error|Expected|expected|Received|assert)\b/.test(l));
    if (msg) return msg.trim().slice(0, 200);
  }
  return '';
}

/** workspace.md §3 items 3 to 5, by the tool: the named HEAD failures the baseline does not cover rerun in the base tree,
 *  at the base SHA, limited to their files: the suite command itself when it takes `<files>`, else the bound `test_cmd`
 *  with its file list (never a guessed default), else the suite whole. A bare file (it failed to load) is never rerun or
 *  covered here: it can fail at the base for another reason, and item 5's load-failure route decides it. Each named ID
 *  failing there joins a new `baseline` line `done`, with the earlier line's IDs when that line is at the same base SHA;
 *  the line is appended even when nothing failed at the base, its output kept in the run under its own name. */
function baseRerun({ c, run, repo, fresh, suite, runCmd, baseTree }) {
  const named = fresh.filter((id) => id.includes(' > '));
  if (!named.length) return { note: 'base rerun: none, a file that failed to load goes by workspace.md §3 item 5' };
  const notes = ensureBase({ c, runCmd, repo });
  requireBaseTree(runCmd, baseTree, c.base);
  const files = [...new Set(named.map((id) => id.split(' > ')[0]))];
  const t = resolveCmd(c.bindings, 'test_cmd', repo, baseTree);
  const cmd = /<files>/.test(suite) ? fill(suite, files)
    : t.source === 'binding' && /<path>|<files>/.test(t.cmd) ? fill(t.cmd, files) : suite.replace(/\s*<files>/g, '');
  const r = runCmd(cmd, { cwd: baseTree });
  // Raw output stays out of the run (contract §4b): it goes to the out folder; the run keeps the summary the line cites.
  fs.mkdirSync(path.join(run, 'evidence'), { recursive: true });
  let n = 1;
  while (fs.existsSync(path.join(run, 'evidence', `baseline-${repo}-${sha12(c.base)}-${n}.txt`))) n += 1;
  const rel = `evidence/baseline-${repo}-${sha12(c.base)}-${n}.txt`;
  const raw = path.join(c.outDir, `baseline-${repo}-${sha12(c.base)}-${n}.raw.txt`);
  fs.writeFileSync(raw, `$ ${cmd}\nexit ${r.code}\n${r.out}`);
  const atBase = r.code === 0 ? [] : testIds(r.out, baseTree);
  // The summary of run contract §4b: command, commit, exit, counts, each failure with its message (at most 20), no path
  // of this machine; the message is how a reader sees whether the base failed for the reason HEAD did.
  const failures = [...new Set(atBase)].slice(0, 20).map((id) => `- ${id}: ${failureMessage(r.out, id) || 'no message in the output'}`);
  fs.writeFileSync(path.join(run, rel), [`# Base rerun of ${repo}`, `- Command: ${cmd}`, `- Commit: ${sha12(c.base)} (the base tree)`, `- Exit: ${r.code}`,
    `- Counts: ${countsOf(r.out) || `${new Set(atBase).size} failing named`}`, `- Rerun for: ${named.join('; ')}`,
    `- Failing at the base: ${atBase.length ? '' : 'none'}`, ...failures, ''].join('\n'));
  if (r.code !== 0 && !atBase.length) return { notes, problem: `${SUITE}: the base rerun (${cmd}) exited ${r.code} and names no failure: see ${raw}` };
  const before = (baselineOf(c.entries, repo, c.base)?.failing ?? []).map((x) => norm(String(x)));
  const failing = [...before, ...[...new Set(atBase.filter((id) => id.includes(' > ')))].filter((id) => !before.includes(id))];
  const line = append(run, 'baseline', { repo, sha: c.base, file: rel, failing, status: 'done' });
  const hit = named.filter((id) => atBase.includes(id)).length;
  return { line, notes, note: `base rerun: ${hit} of ${named.length} failing at the base` };
}

/** The full suite once at HEAD, after every process of the run has stopped (EFF-09): the bound command, or `--cmd` for a
 *  suite bound as a skill or recipe that has a shell command; the command is recorded in its row. With `--base-tree`, the
 *  failures the baseline does not cover rerun at the base (baseRerun) and HEAD is judged again against the new line. */
export function verifySuite(opts) {
  const { run, repo } = opts;
  const { c, runCmd, head, file, blockHead, rows, notes } = suiteStart(opts);
  // A passing CI row at this HEAD (`suite ci`, plan 085 D2) is the suite's proof already: kept, nothing runs over it.
  const ciRow = ciBound(c.bindings, repo) && !opts.cmd ? blockRows(readIf(file), repo).find((l) => l.startsWith(`| ${SUITE} | ci: `)) : null;
  if (ciRow && ciRow.split('|').map((x) => x.trim())[3] === 'pass' && ciRow.includes(`| at ${sha12(head)}:`)) {
    completeFinalBatch(run, repo, head, 'pass'); // a final batch left pending (a process was up) is completed by this proof
    return { file, head, problems: [], notes: [`kept the passing CI row of the full suite at ${sha12(head)}`], via: 'ci' };
  }
  const timeoutMs = (Number(opts.timeoutMin) || DEFAULT_TIMEOUT_MIN) * 60000;
  // Plan 098 W9: the suite's ceiling, which runCheck's own `timeoutMs: undefined` never drops.
  const timed = (cmd, o = {}) => runCmd(cmd, { ...o, timeoutMs: o.timeoutMs ?? timeoutMs });
  const s = opts.cmd ? { cmd: opts.cmd, source: '--cmd' } : suiteCmd(c.bindings, repo, c.tree);
  // A suite command with a file list (`<files>`) runs whole at HEAD; the base rerun fills it with the failing files.
  const headCmd = s.cmd?.replace(/\s*<files>/g, '');
  let r;
  if (s.notRun) r = { notRun: s.notRun };
  else r = runCheck({ check: SUITE, kind: 'test', repo, cmd: headCmd, cwd: c.tree, runCmd: timed, outDir: c.outDir, baseline: baselineOf(c.entries, repo, c.base), stamp: head });
  const problems = []; const says = [];
  if (r.fresh?.length && opts.baseTree) {
    const b = baseRerun({ c, run, repo, fresh: r.fresh, suite: s.cmd, runCmd: timed, baseTree: opts.baseTree });
    says.push(...(b.notes ?? []));
    if (b.problem) problems.push(b.problem);
    else if (!b.line) r = { ...r, vs: `${r.vs} (${b.note})` };
    else {
      const again = judge({ check: SUITE, kind: 'test', repo, code: r.code, out: r.out, cwd: c.tree, baseline: b.line });
      r = { ...again, vs: `${again.vs} (${b.note})`, problem: again.problem && `${again.problem} (${b.note})` };
    }
  }
  rows.push(r.notRun ? row(SUITE, 'none', `not run: ${r.notRun}`, '', '', sha12(head)) : row(SUITE, headCmd, r.status, `at ${sha12(head)}: ${r.result}`, r.vs, sha12(head)));
  writeBlock(run, repo, blockHead ?? head, rows, notes);
  const all = [...problems, ...(r.problem ? [r.problem] : [])];
  completeFinalBatch(run, repo, head, r.notRun ? 'not run' : all.length ? 'fail' : 'pass');
  return { file, head, problems: all, notes: says, notRun: !!r.notRun };
}

/** An exit 0 never decides alone: the output names no failure, counts none, and shows a passing test. */
function cleanExit(out, cwd) {
  const ids = testIds(out, cwd);
  const total = totalOf('test', out, ids.length) ?? 0;
  const fail = (why) => ({ status: 'fail', result: 'exit 0', vs: why, problem: `${SUITE}: exit 0, but the output ${why}` });
  if (ids.length) return fail(`names ${ids.length} failure${ids.length === 1 ? '' : 's'} (${[...new Set(ids)].join(', ')})`);
  if (total > 0) return fail(`names 0 failures and counts ${total}`);
  if (!/\b[1-9]\d*\s+(?:passed|passing)\b|^(?:#|ℹ) pass [1-9]/m.test(out.replace(ANSI, ''))) return fail('shows no passing test');
  return { status: 'pass', result: 'exit 0', vs: 'none' };
}

/** The output of a suite bound as a skill that is not a shell command, run by its skill at the block's HEAD: the tool reads
 *  its failure IDs itself (testIds, nothing typed in, [R-ART-02]) and writes the row as `recorded`. */
export function verifySuiteRecord(opts) {
  const { run, repo, output } = opts;
  const code = Number(opts.exit);
  if (!output || opts.exit === undefined || opts.exit === '' || !Number.isInteger(code)) throw new Error('suite record needs --output <file> and --exit <code> (an integer)');
  const { c, runCmd, head, file, blockHead, rows, notes } = suiteStart(opts);
  if (!blockHead) throw new Error(`final.md has no verify block for ${repo}: run \`verify.mjs checks\` first`);
  if (!head.startsWith(blockHead)) throw new Error(`the tree's HEAD is ${sha12(head)}, the block's is ${blockHead}: rerun \`verify.mjs checks\`, then the suite`);
  if (!fs.existsSync(output)) throw new Error(`no output file at ${output}`);
  const out = fs.readFileSync(output, 'utf8').replace(/\r\n/g, '\n');
  // The suite's own output (`HEAD <sha>`, `$ <command>`, `exit <n>`) says how it ended: a typed --exit that differs is refused, so a
  // crash that printed "120 passed" cannot be recorded as a pass.
  const stamped = out.match(/^HEAD [0-9a-f]{40}\n\$ [^\n]*\nexit (-?\d+)\n/);
  if (stamped && Number(stamped[1]) !== code) throw new Error(`${output} says exit ${stamped[1]}, not --exit ${opts.exit}: the exit of a stamped output is the file's own`);
  // The run wrapper echoes `git rev-parse HEAD` first, so a suite started at another commit cannot be recorded here.
  if (!out.includes(head)) throw new Error(`${output} does not carry the HEAD SHA ${head}: echo \`git rev-parse HEAD\` into the output before the suite runs, at HEAD`);
  const r = code === 0 ? cleanExit(out, c.tree) : judge({ check: SUITE, kind: 'test', repo, code, out, cwd: c.tree, baseline: baselineOf(c.entries, repo, c.base) });
  const bound = resolveCmd(c.bindings, 'full_suite', repo, c.tree).notRun?.match(/bound as (skill|recipe): ([^;]+)/);
  const how = bound ? `${bound[1]} ${bound[2].trim()}` : 'run outside verify.mjs';
  rows.push(row(SUITE, `recorded: ${how}, ${output}`, r.status === 'pass' ? 'recorded' : r.status, `at ${sha12(head)}: ${r.result}`, r.vs, sha12(head)));
  writeBlock(run, repo, blockHead, rows, notes);
  completeFinalBatch(run, repo, head, r.status === 'pass' ? 'pass' : 'fail');
  return { file, head, problems: r.problem ? [r.problem] : [] };
}

/** Plan 085 D2: with `full_suite: ci` bound (ci-suite.mjs), the project's CI on the PR at the block's HEAD is the suite's
 *  proof. `opts.readCi({ repo, pr, sha })` reads the host (ci-suite.mjs hostReader; a fake in tests). Only green at this HEAD
 *  writes a passing row; another SHA, red, pending or none writes a row G4 refuses. Not bound: refused, the suite runs locally. */
export async function verifySuiteCi(opts) {
  const { run, repo, pr } = opts;
  const { c, head, file, blockHead, rows, notes } = suiteStart(opts, { local: false });
  const spec = ciSpec(c.bindings, repo);
  if (!spec) throw new Error(`full_suite of ${repo} is not bound as ci: a local run is the proof (\`verify.mjs suite\`)`);
  if (!spec.checks.length) throw new Error(`full_suite of ${repo} is bound as ci with no check named: bind \`ci:<check>[,<check>]\`, the CI checks that run the full suite`);
  if (!blockHead) throw new Error(`final.md has no verify block for ${repo}: run \`verify.mjs checks\` first`);
  if (!head.startsWith(blockHead)) throw new Error(`the tree's HEAD is ${sha12(head)}, the block's is ${blockHead}: rerun \`verify.mjs checks\`, then the suite`);
  if (!pr) throw new Error('suite ci needs --pr <number>: the PR whose CI ran at the shipping HEAD');
  const read = await opts.readCi({ repo, pr, sha: head });
  const v = ciProof({ sha: head, read, checks: spec.checks });
  const at = v.proof ? sha12(head) : sha12(read?.head ?? 'unknown');
  // The row names the checks it read; one that is not proven is pending (the local run replaces it) or failing (red).
  rows.push(row(SUITE, `ci: PR #${pr}, checks ${spec.checks.join(', ')}`, v.status, `at ${at}: ${v.seen || 'no check read'}`, v.why ?? 'n/a', sha12(head)));
  writeBlock(run, repo, blockHead, rows, notes);
  // Only a proof or a red check completes the final batch; an unproven read leaves it waiting for the local suite.
  if (v.proof || v.status === 'fail') completeFinalBatch(run, repo, head, v.proof ? 'pass' : 'fail');
  return { file, head, problems: v.proof ? [] : [`${SUITE}: ${v.why}`] };
}

/** Plan 098 E11 (T-B3): a CI status at the subject SHA is the Module tests row. With `module_ci` (else `full_suite`) bound as
 *  `ci:<check>[,<check>]`, each named check SUCCESS at the tree's HEAD (ci-suite.mjs ciProof) writes the row
 *  `| Module tests | ci: PR #<n>, checks … | pass |` into the block at that HEAD, which `checks` then keeps instead of running the
 *  modules locally. Anything else writes nothing, and `checks` runs them. `opts.readCi` as for `suite ci`. */
export async function verifyModulesCi(opts) {
  const { run, repo, pr, exec: runCmd = shellExec } = opts;
  const c = context(opts);
  const spec = ciSpec({ full_suite: c.bindings.module_ci ?? c.bindings.full_suite }, repo);
  if (!spec) throw new Error(`neither module_ci nor full_suite of ${repo} is bound as ci:<check>: the module tests run locally (\`verify.mjs checks\`)`);
  if (!spec.checks.length) throw new Error(`module_ci or full_suite of ${repo} is bound as ci with no check named: bind \`ci:<check>[,<check>]\``);
  if (!pr) throw new Error('modules ci needs --pr <number>: the PR whose CI ran at the subject SHA');
  const head = headOf(runCmd, c.tree);
  const file = path.join(run, 'evidence', 'final.md');
  const read = await opts.readCi({ repo, pr, sha: head });
  const v = ciProof({ sha: head, read, checks: spec.checks });
  if (!v.proof) return { file, head, problems: [`${MODULES}: the CI of PR #${pr} is not accepted (${v.why}): \`verify.mjs checks\` runs the module tests locally`], notes: [] };
  const clean = treeState(runCmd, c.tree).clean;
  const text = readIf(file);
  const m = text?.match(BLOCK(repo));
  const blockHead = m?.[0].match(/head=(\w+)/)?.[1];
  const same = Boolean(blockHead) && head.startsWith(blockHead);
  // At the block's HEAD every other row is kept; at a new HEAD only the suite and proof batch rows, which carry their own SHA.
  const keep = blockRows(text, repo).filter((l) => (same ? !l.startsWith(`| ${MODULES} |`) : l.startsWith(`| ${SUITE} |`) || l.startsWith(`| ${PROOF} |`)));
  const line = row(MODULES, `ci: PR #${pr}, checks ${spec.checks.join(', ')}`, 'pass', `at ${sha12(head)}: ${v.seen}`, 'n/a', sha12(head));
  writeBlock(run, repo, head, [...keep, line], blockNotes(text, repo), clean && (!same || / clean -->/.test(m[0].split('\n')[0])));
  return { file, head, problems: [], notes: [`${MODULES}: CI of PR #${pr} green at ${sha12(head)} (${v.seen}): \`verify.mjs checks\` keeps it at this HEAD instead of running the modules (plan 098 E11)`] };
}

/** The rows of a verify block: [check, command, status, result, vs, at]; `at` is the block's head for a row written
 *  before rows carried their own SHA (plan 076). */
const parseRows = (body, head) => body.split('\n').filter((l) => /^\|/.test(l) && !/^\|\s*(?:Check|---)/.test(l))
  .map((l) => l.split('|').slice(1, -1).map((x) => x.trim())).map((c) => [...c.slice(0, 5), c[5] || head]);

/** Every verify block of final.md: { repo, head, rows } (parseRows). */
export const verifyBlocks = (text) => [...(text ?? '').matchAll(BLOCKS)].map(([, repo, head, body]) => ({ repo, head, rows: parseRows(body, head) }));

// ---- Proof batches (plan 079 slice 3) -------------------------------------------------------------------------------
// The e2e and parity specs run as batches: one batch of every listed spec (`checks --specs/--e2e`, each spec once), reruns of
// only what failed (`--only-failed`, plus what a diff reaches), and one FINAL batch at the shipping HEAD (`--final`) that reruns
// everything and is the only result the AC matrix cites. Each batch is a line of <run>/evidence/proof-batches.jsonl; an old
// run has none, and its final.md reads as it always did.
const PROOF = 'Proof batch';
const batchFile = (run) => path.join(run, 'evidence', 'proof-batches.jsonl');
const digest = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

/** The recorded batches of a repository, oldest first; a line repeating an id (a final batch completed by the suite) replaces it. */
export function readBatches(run, repo) {
  const byId = new Map();
  for (const l of (readIf(batchFile(run)) ?? '').split('\n')) {
    let e; try { e = JSON.parse(l); } catch { continue; }
    if (e && typeof e.id === 'string' && (!repo || e.repo === repo)) byId.set(e.id, e);
  }
  return [...byId.values()];
}
const writeBatch = (run, rec) => { fs.mkdirSync(path.dirname(batchFile(run)), { recursive: true }); fs.appendFileSync(batchFile(run), `${JSON.stringify(rec)}\n`); };
const failedOf = (rec) => Object.entries(rec.specs ?? {}).filter(([, s]) => s.status !== 'pass').map(([p]) => p);
// A flaky spec (it failed, then passed with nothing changed) is not confirmed: a final batch carrying one is not green (ac-verify.md section 3).
const isGreen = (rec) => !failedOf(rec).length && (rec.kind !== 'final' || ((rec.suite?.status === 'pass' || rec.suite?.status === 'not run') && !(rec.flaky ?? []).length));

/** The final batch the AC matrix may cite for a repository at a HEAD: { ok, record } or { ok: false, reason }. Only a final
 *  batch counts, at that HEAD, with every spec green and the suite passing; a batch or a rerun of what failed never does. */
export function finalBatch(run, repo, head) {
  const finals = readBatches(run, repo).filter((r) => r.kind === 'final');
  if (!finals.length) return { ok: false, reason: `no final batch is recorded for ${repo}: run \`verify.mjs checks --final\` at the shipping HEAD` };
  const at = finals.filter((r) => sameSha(r.head, head));
  if (!at.length) return { ok: false, reason: `the last final batch of ${repo} ran at ${sha12(finals.at(-1).head)}, HEAD is ${sha12(head)}: rerun \`verify.mjs checks --final\`` };
  const record = at.at(-1);
  // A batch run on a tree with uncommitted changes proves that code, not the commit that ships.
  if (record.clean !== true) return { ok: false, record, reason: `the final batch ${record.id} of ${repo} ran on a tree with uncommitted changes, so it proves no commit: commit them, then rerun \`verify.mjs checks --final\` at the new HEAD` };
  if (record.suite?.status === 'pending') return { ok: false, record, reason: `the final batch ${record.id} of ${repo} waits for the full suite, which runs on request only (plan 096 T-B1): rerun \`verify.mjs checks --final\`, or, when the owner asked for the suite, stop the processes of the run, then run \`verify.mjs suite\`` };
  return isGreen(record) ? { ok: true, record }
    : (record.flaky ?? []).length && !failedOf(record).length && record.suite?.status !== 'fail'
      ? { ok: false, record, reason: `the final batch ${record.id} of ${repo} has flaky specs, which are not confirmed: flaky: ${record.flaky.join(', ')}: triage each (read why it failed once and passed with no change) and fix the spec or the code it covers (a commit that changes no file keeps the flag; any change to the tree clears it, so the fix's diff is what the review checks); then rerun \`verify.mjs checks --final\`; after two fix cycles, ask the owner (B4)` }
      : { ok: false, record, reason: `the final batch ${record.id} of ${repo} is red: ${[...failedOf(record).slice(0, 5), ...(record.suite?.status === 'fail' ? ['the full suite'] : []), ...(record.flaky ?? []).map((p) => `flaky: ${p}`)].join('; ') || 'a spec failed'}` };
}

const batchText = (rec) => `${rec.kind === 'final' ? 'final ' : ''}batch ${rec.id} at ${sha12(rec.head)}: ${Object.keys(rec.specs ?? {}).length} specs, ${failedOf(rec).length} failing${rec.flaky?.length ? `, flaky: ${rec.flaky.join(', ')}` : ''}${rec.kind === 'final' ? `; suite ${rec.suite?.status ?? 'pending'}` : ''}`;
const batchRow = (rec) => row(PROOF, rec.cmd ?? 'none', rec.suite?.status === 'pending' ? 'pending' : isGreen(rec) ? 'pass' : 'fail', batchText(rec), 'n/a', sha12(rec.head));

/** Put one row into the repository's block of final.md without touching its other rows or its head mark. */
function setBlockRow(run, repo, line) {
  const file = path.join(run, 'evidence', 'final.md');
  const text = readIf(file);
  const m = text?.match(BLOCK(repo));
  if (!m) return false;
  const lines = m[0].split('\n').filter((l) => !l.startsWith(`| ${PROOF} |`));
  const lastRow = lines.reduce((n, l, i) => (/^\|/.test(l) ? i : n), 0);
  lines.splice(lastRow + 1, 0, line);
  fs.writeFileSync(file, text.replace(BLOCK(repo), () => lines.join('\n')));
  return true;
}

/** The suite ran after a final batch whose suite was pending (a process was up when the batch ran): its result completes that
 *  batch, a new line with the same id, and the block's row follows. */
function completeFinalBatch(run, repo, head, status) {
  const rec = readBatches(run, repo).filter((r) => r.kind === 'final' && sameSha(r.head, head)).at(-1);
  if (!rec || rec.suite?.status !== 'pending') return;
  const done = { ...rec, suite: { status } };
  done.green = isGreen(done);
  writeBatch(run, done);
  setBlockRow(run, repo, batchRow(done));
}

/** The glob of a code path as a regular expression: `**` crosses folders, `*` and `?` stay in one. */
const globRe = (g) => new RegExp(`^${norm(g).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\//g, '\u0000').replace(/\*\*/g, '\u0001').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]')
  .replace(/\u0000/g, '(?:.*/)?').replace(/\u0001/g, '.*')}$`);

/** The kit's areas that declare code paths: `<kit>/areas/<tag>.md`, its level-2 `## Code paths` section's bullets (globs) and its
 *  `## Regression specs` section's bullets (the first word of each bullet is the path; a backtick around it is dropped). Any
 *  other heading ends the section. An area with no code path cannot be reached. */
export function readAreas(kit) {
  const dir = kit ? path.join(kit, 'areas') : null;
  if (!dir || !fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort().map((f) => {
    const code = []; const specs = []; let section = null;
    for (const l of (readIf(path.join(dir, f)) ?? '').split('\n')) {
      const h = l.match(/^##\s+(.*?)\s*$/);
      if (h) { section = /^code paths?$/i.test(h[1]) ? code : /^regression specs?$/i.test(h[1]) ? specs : null; continue; }
      if (/^#\s/.test(l)) { section = null; continue; }
      const b = l.match(/^\s*[-*]\s+`?([^`\s]+)`?/);
      if (b && section) section.push(norm(b[1]));
    }
    return { tag: f.replace(/\.md$/, ''), code, specs };
  }).filter((a) => a.code.length);
}
/** The areas a diff reaches (their regression specs), and the changed paths no area claims. */
export function areasReached(areas, changed) {
  const res = areas.map((a) => ({ ...a, re: a.code.map(globRe) }));
  const reached = res.filter((a) => changed.some((f) => a.re.some((r) => r.test(norm(f)))));
  return { reached, unmapped: changed.filter((f) => !res.some((a) => a.re.some((r) => r.test(norm(f))))) };
}

/** The changed files the project's linter can read: `bindings.lint_files` is a pattern (a string, or a map by repository);
 *  with none bound, every changed file, as before. */
function lintable(bindings, repo, changed) {
  const lf = bindings?.lint_files;
  const pat = typeof lf === 'string' ? lf : lf?.[repo];
  if (!pat) return { files: changed, left: [] };
  let re;
  try { re = new RegExp(pat); } catch { return { invalid: pat, files: [], left: [] }; }
  const files = changed.filter((f) => re.test(f));
  return { files, left: changed.filter((f) => !files.includes(f)) };
}

/** A hash of the kit's state (its commit and uncommitted changes), or null when no kit is in play, `unknown` when git cannot say. */
function kitStateOf(runCmd, kitDir) {
  if (!kitDir) return null;
  try {
    const [h, s, d] = ['git rev-parse HEAD', 'git status --porcelain', 'git diff HEAD'].map((g) => runCmd(g, { cwd: kitDir }));
    if (h.code !== 0 || s.code !== 0 || d.code !== 0) return 'unknown';
    return digest(`${h.out.trim()}\0${s.out}\0${d.out}`);
  } catch { return 'unknown'; }
}

/** The repository's last batch when it is a final batch, green in every spec, with no flaky one, waiting only for the suite, at
 *  this commit, and recorded at this exact state: the commit's tree, the working-tree changes, each spec's content and the kit's state. Null
 *  otherwise. A list given now must name specs it holds. Every difference runs the specs again: this stands only on equality. */
function heldFinal({ run, repo, startState, c, opts, head, listOf }) {
  const { tree, fp, clean, kit } = startState;
  // The repository's last batch of any kind: a batch recorded after the final one (a flake seen since) ends the hold. A call with
  // inputs of its own (more runs per spec, another command, a url, a diff) asks for something the held batch did not do.
  const b = readBatches(run, repo).at(-1);
  if (opts.specRuns !== undefined || opts.e2eCmd || opts.url || opts.kitCmd || opts.diffBase || opts.changed || opts.specRoot) return null;
  // Plan 096 T-B1: a pending suite holds the batch only when this call asks for the suite (`--full`).
  if (!opts.full || !b || b.kind !== 'final' || !sameSha(b.head, head) || b.suite?.status !== 'pending' || !clean || !b.clean || tree === 'unknown' || fp === 'unknown') return null;
  if (b.tree !== tree || b.fp !== fp || (b.kitState ?? null) !== (kit ?? null) || kit === 'unknown') return null;
  const specs = Object.entries(b.specs ?? {});
  if (!specs.length || failedOf(b).length || (b.flaky ?? []).length) return null;
  for (const [p, s] of specs) {
    const f = path.isAbsolute(p) ? p : [c.tree, opts.kit && path.resolve(opts.kit)].filter(Boolean).map((x) => path.join(x, p)).find((x) => fs.existsSync(x));
    if (!f || s.hash === 'missing' || digest(fs.readFileSync(f)) !== s.hash) return null;
  }
  const asked = [...listOf(opts.e2e), ...listOf(opts.specs)];
  if (asked.some((p) => !(p in (b.specs ?? {})))) return null;
  return b;
}

/** Which specs this call runs, by how they run: { e2e, test, notes, stop }. A plain call runs the listed ones (`--e2e` through
 *  the e2e binding, `--specs` through test_cmd), each once. `--only-failed` runs the specs that failed in the last recorded
 *  batch, plus the regression specs of the kit areas the given diff (`--diff-base`, `--changed`) reaches. `--final` runs the
 *  listed ones plus the regression specs of the areas the run's own diff reaches. A kit spec (an area regression spec) is kept by its absolute path and
 *  run by the kit's own command in the kit folder. `stop` is a finished result when there is nothing to run. */
/** The kit folder of this call: --kit, else the one the run's last batch with kit specs recorded. */
const kitOf = (opts, prior) => (opts.kit ? path.resolve(opts.kit) : prior.filter((r) => r.kit).at(-1)?.kit ?? null);

function batchPlan({ c, run, repo, runCmd, opts, mode, listOf, changed: ownChanged, prior }) {
  const notes = []; const e2e = []; const test = []; const kit = []; const dropped = [];
  const kitDir = kitOf(opts, prior);
  let diff = null;
  if (opts.changed) diff = listOf(opts.changed);
  else if (opts.diffBase) diff = runCmd(`git diff --name-only ${opts.diffBase} HEAD`, { cwd: c.tree }).out.split('\n').map((l) => norm(l.trim())).filter(Boolean);
  else if (mode === 'final') diff = ownChanged;
  const areas = readAreas(kitDir);
  let areaSpecs = [];
  if (diff && areas.length) {
    const { reached, unmapped } = areasReached(areas, diff);
    areaSpecs = [...new Set(reached.flatMap((a) => a.specs))].map((s) => (path.isAbsolute(s) ? norm(s) : norm(path.join(kitDir, s))));
    notes.push(`areas reached by the diff: ${reached.map((a) => a.tag).join(', ') || 'none'}${unmapped.length ? `; unmapped: ${unmapped.join(', ')}` : ''}`);
  } else if (mode !== 'batch') {
    notes.push(!areas.length ? 'no kit area with code paths (--kit <dir>, areas/<tag>.md): only the failed or listed specs run, no area regression specs'
      : 'no diff given (--diff-base or --changed): no area regression specs added');
  }
  if (mode === 'only-failed') {
    const last = prior.at(-1);
    if (!last) return { notes, stop: { problems: ['--only-failed: no batch is recorded yet: run `verify.mjs checks --specs <list>` or `--e2e <list>` first'] } };
    for (const [p, s] of Object.entries(last.specs ?? {})) if (s.status !== 'pass') (s.via === 'test' ? test : s.via === 'kit' ? kit : e2e).push(p);
    kit.push(...areaSpecs.filter((s) => !kit.includes(s)));
    if (kit.length && !kitDir) return { notes, stop: { problems: [`--only-failed: a kit spec failed in ${last.id} (${kit[0]}) and no kit folder is recorded: pass --kit <dir>`] } };
    if (!e2e.length && !test.length && !kit.length) return { notes: [...notes, `--only-failed: nothing failed in ${last.id} and no area reached: nothing to rerun`], stop: { problems: [] } };
  } else {
    e2e.push(...listOf(opts.e2e));
    test.push(...listOf(opts.specs));
    // The final batch is every spec of the run: the lists given now and the specs of the run's earlier batches (so a call with no
    // list still reruns them all, never a green batch of no spec), plus the regression specs of the touched areas.
    if (mode === 'final') {
      // A list given now is the list. With none, the specs of the earlier batches, minus any that no longer exists at HEAD (said, not silent).
      if (e2e.length || test.length) {
        // The latest recorded result of each spec: one that is red, still in the tree and left out of the list cannot be skipped.
        const latest = new Map();
        for (const b of prior) for (const [p, s] of Object.entries(b.specs ?? {})) if (s.via !== 'kit') latest.set(p, s.status);
        const omitted = [...latest].filter(([p, st]) => st !== 'pass' && !e2e.includes(p) && !test.includes(p) && (path.isAbsolute(p) ? fs.existsSync(p) : fs.existsSync(path.join(c.tree, p)))).map(([p]) => p);
        if (omitted.length) return { notes, stop: { problems: [`--final: the list leaves out ${omitted.length === 1 ? 'a spec that' : 'specs that'} failed in an earlier batch and ${omitted.length === 1 ? 'is' : 'are'} still in the tree: ${omitted.join(', ')}: pass ${omitted.length === 1 ? 'it' : 'them'} in the list, or delete ${omitted.length === 1 ? 'it' : 'them'}`] } };
        // Plan 098 G2: an earlier green spec the list leaves out is not proved by this final batch: named, never silent.
        const left = [...latest].filter(([p, st]) => st === 'pass' && !e2e.includes(p) && !test.includes(p) && (path.isAbsolute(p) ? fs.existsSync(p) : fs.existsSync(path.join(c.tree, p)))).map(([p]) => p);
        if (left.length) {
          dropped.push(...left);
          notes.push(`--final: the list leaves out ${left.length} spec(s) green in earlier batches, which this final batch does not prove: ${left.join(', ')}: list them, or name on the ship sheet why they no longer apply (plan 098 G2)`);
        }
      }
      if (!e2e.length && !test.length) for (const b of prior.filter((x) => x.kind !== 'only-failed')) for (const [p, s] of Object.entries(b.specs ?? {})) {
        if (s.via === 'kit') continue;
        if (!(path.isAbsolute(p) ? fs.existsSync(p) : fs.existsSync(path.join(c.tree, p)))) { if (!notes.some((n) => n.startsWith(`dropped ${p}:`))) { notes.push(`dropped ${p}: no longer in the tree at HEAD (renamed or deleted); pass --e2e <list> to name it again`); dropped.push(p); } continue; }
        const into = s.via === 'test' ? test : e2e;
        if (!e2e.includes(p) && !test.includes(p)) into.push(p);
      }
      kit.push(...areaSpecs.filter((s) => !kit.includes(s)));
    }
  }
  return { e2e, test, kit, notes, dropped };
}

/** Record one batch: each spec's result (as the `Spec` rows judged it), flaky ones named, the batch row into the block, and for
 *  the final batch the suite, once. A process of the run still up holds the suite back (EFF-09): the batch stays pending, and the
 *  suite command completes it. */
function recordBatch({ c, run, repo, head, runCmd, mode, results, opts, notes, kitDir, startState, extra = {} }) {
  const problems = [];
  const prior = readBatches(run, repo);
  const roots = [opts.specRoot, c.tree, opts.kit && path.resolve(opts.kit)].filter(Boolean);
  const specs = {};
  for (const [p, r] of Object.entries(results)) {
    const f = path.isAbsolute(p) ? p : roots.map((x) => path.join(x, p)).find((x) => fs.existsSync(x));
    // Plan 098 D1: the command and the runs of each spec are recorded, so a later batch at the same state can let it stand.
    specs[p] = { status: r.status, via: r.via, hash: f && fs.existsSync(f) ? digest(fs.readFileSync(f)) : 'missing', ...(r.cmd ? { cmd: r.cmd, runs: r.runs ?? 1 } : {}),
      ...(r.infra ? { infra: true } : {}), ...(r.env ? { env: true } : {}), ...(r.reused ? { reused: r.reused } : {}) };
  }
  const { fp, tree, clean: status } = startState;
  const rec = { id: `${repo}-batch-${prior.length + 1}`, repo, kind: mode, head, tree, fp, clean: status, ts: new Date().toISOString(), cmd: 'Spec rows', specs, flaky: [] };
  // Plan 098 §3 (W1): the runner starts this call made; D1: the specs that stood; G2: the earlier specs a --final list left out.
  if (extra.runner_starts) rec.runner_starts = extra.runner_starts;
  const stood = Object.entries(specs).filter(([, s]) => s.reused).map(([p, s]) => ({ spec: p, from: s.reused }));
  if (stood.length) rec.reused = stood;
  if (extra.dropped?.length) rec.dropped = extra.dropped;
  if (kitDir && Object.values(specs).some((s) => s.via === 'kit')) { rec.kit = kitDir; rec.kitState = startState.kit; }
  // Flaky: it failed in the batch before, and now passes with nothing changed between the two (the same commit, the same tree
  // state and the same spec content). It is recorded as flaky; the tool never retries.
  for (const [p, s] of Object.entries(specs)) {
    if (s.status !== 'pass') continue;
    const before = prior.slice().reverse().find((b) => b.specs?.[p]?.status !== undefined && b.specs[p].status !== 'pass' && !b.specs[p].infra && !b.specs[p].env && b.tree === tree && tree !== 'unknown' && b.fp === fp && fp !== 'unknown' && b.specs[p].hash === s.hash && s.hash !== 'missing');
    if (before) {
      rec.flaky.push(p);
      notes.push(`flaky: ${p} failed in ${before.id} and passed in ${rec.id} with no change between (same commit, same tree, same spec): recorded as flaky`);
    }
  }
  // A spec that turned flaky at this HEAD stays flaky for the final batch, whichever batch saw it (a fix is another HEAD).
  if (mode === 'final') for (const b of prior) if (b.tree === tree && tree !== 'unknown') for (const p of b.flaky ?? []) if (specs[p] && !rec.flaky.includes(p)) rec.flaky.push(p);
  // Plan 096 T-B1: the suite joins the final batch only on request (`--full`).
  if (mode === 'final' && !opts.full) rec.suite = { status: 'not run' };
  else if (mode === 'final') {
    try {
      const s = verifySuite(opts);
      // A suite that did not run is never recorded as passing (plan 085 D2 review, F9).
      rec.suite = { status: s.notRun ? 'not run' : s.problems.length ? 'fail' : 'pass' };
      problems.push(...s.problems); notes.push(...(s.notes ?? []));
    } catch (e) {
      // Only a process of the run still up (EFF-09) holds the suite back; any other error is an error.
      if (!/is still up/.test(String(e.message))) throw e;
      rec.suite = { status: 'pending' };
      notes.push(`final batch waits for the full suite: ${String(e.message).split('\n')[0]}; stop it, then run \`verify.mjs suite\` to complete ${rec.id}`);
    }
  }
  rec.green = isGreen(rec);
  writeBatch(run, rec);
  const line = batchRow(rec);
  // Only the final batch has a row in the block (the Spec rows already show a plain batch); a rerun touches none.
  if (mode === 'final') setBlockRow(run, repo, line);
  notes.push(`${mode === 'final' ? 'final batch' : mode === 'only-failed' ? 'rerun' : 'batch'} ${rec.id}: ${Object.keys(specs).length} specs${stood.length ? ` (${stood.length} stood from earlier batches: ${stood.map((x) => `${x.spec} (${x.from})`).join(', ')})` : ''}, ${failedOf(rec).length} failing${rec.flaky.length ? `, ${rec.flaky.length} flaky` : ''}${mode === 'final' && rec.green ? ' (the batch the AC matrix cites)' : ''}`);
  return { problems, rec, line };
}

/** What the proof reads (checks.mjs g4, proof): each block, every row of its mode present, none failing or pending, the
 *  rows that must run run (unless bound as kind: none), the suite at the block's HEAD and every other passing row at it
 *  too. `mode`: `bug` (the default: the regression test) or `change` (the touched-flow e2e). */
export function blockProblems(text, { mode = 'bug' } = {}) {
  const blocks = verifyBlocks(text);
  if (!blocks.length) return ['final.md has no block written by verify.mjs: run `verify.mjs checks`'];
  const required = mode === 'change' ? CHANGE_ROWS : ROWS;
  const must = MUST[mode] ?? MUST_RUN;
  const out = [];
  for (const { repo, head, rows } of blocks) {
    const names = [...required, ...rows.map((x) => x[0]).filter((n) => !required.includes(n))];
    for (const name of names) {
      const r = rows.find((x) => x[0] === name);
      if (!r) { out.push(`final.md: ${name} (${repo}) has no row: run \`verify.mjs checks\``); continue; }
      const [, , status, result, , at] = r;
      if (status === 'pending') out.push(`final.md: ${name} (${repo}) is pending: run \`verify.mjs suite\` at the shipping HEAD`);
      else if (status === 'fail') out.push(`final.md: ${name} (${repo}) failed: ${result}`);
      else if (status.startsWith('not run:')) {
        if (must.has(name) && !/\bbound as kind: none\b/.test(status)) out.push(`final.md: ${name} (${repo}) was ${status}: it runs every time unless its binding is kind: none`);
      } else if (name === SUITE && (status === 'pass' || status === 'recorded')) {
        const ran = result.match(/^at (\w+)/)?.[1];
        if (ran !== head) out.push(`final.md: Full suite (${repo}) ran at ${ran ?? 'an unknown commit'}, HEAD is ${head}: rerun \`verify.mjs suite\``);
      } else if (status !== 'pass') out.push(`final.md: ${name} (${repo}) has status ${status}`);
      else if (!sameSha(at, head)) out.push(`final.md: ${name} (${repo}) ran at ${at}, the block is at ${head}: rerun \`verify.mjs checks\``);
      // Only a final batch is the proof: a plain batch or a rerun of what failed is not (the row exists only in a run that ran batches).
      else if (name === PROOF && !/^final batch \S+ at \w+/.test(result)) out.push(`final.md: ${PROOF} (${repo}) is not a final batch: run \`verify.mjs checks --final\` at the shipping HEAD`);
    }
  }
  return out;
}

const gitHead = (wt) => execFileSync('git', ['-C', wt, 'rev-parse', 'HEAD'], { encoding: 'utf8', windowsHide: true, timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/** One block per repository of state.yaml that the run changed (commits since its base, or a worktree it made), each at the real HEAD of that repository's worktree (G4, checks.mjs g4). */
const gitCount = (wt, base) => execFileSync('git', ['-C', wt, 'rev-list', '--count', `${base}..HEAD`], { encoding: 'utf8', windowsHide: true, timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] }).trim();

export function headProblems(run, text, { headOf: readHead = gitHead, countSince = gitCount } = {}) {
  const state = parse(readIf(path.join(run, 'state.yaml')) ?? '') ?? {};
  const repos = Object.entries(state.repos ?? {});
  if (!repos.length) return ['state.yaml names no repository: G4 cannot match the verify blocks with the trees'];
  const heads = new Map([...(text ?? '').matchAll(BLOCKS)].map((m) => [m[1], m[2]]));
  if (!heads.size) return []; // blockProblems already says that final.md has no block
  const out = [];
  let entries = null;
  for (const [repo, r] of repos) {
    const h = heads.get(repo);
    if (!h && skipReason(repo, r, (entries ??= readLedger(run).entries), countSince)) continue; // read only: named in the block
    if (!h) { out.push(`final.md has no verify block for ${repo}: run \`verify.mjs checks\` --repo ${repo}`); continue; }
    if (!r?.worktree) { out.push(`state.yaml: repos.${repo}.worktree is not set: G4 cannot read its HEAD`); continue; }
    let real;
    try { real = String(readHead(r.worktree)).trim(); } catch (e) { out.push(`${repo}: cannot read HEAD in ${r.worktree}: ${String(e.message).split('\n')[0]}`); continue; }
    if (!real.startsWith(h)) { out.push(`final.md: the block of ${repo} is at ${h}, the tree's HEAD is ${sha12(real)}: rerun \`verify.mjs checks\`, and \`verify.mjs suite\` only when the owner asked for the suite (working-defaults §8 T-B1)`); continue; }
    // B3 (shared/qa.md): the final batch is the only proof the AC matrix cites. A run that recorded batches (it listed specs with
    // --specs or --e2e) needs a green final batch at the tree's real HEAD (the record, not the row alone); a plain batch or a rerun of
    // what failed is not the proof. A run with no batch record (a run of before, or one that listed no spec) is read as it always was.
    if (readBatches(run, repo).length || verifyBlocks(text).find((b) => b.repo === repo)?.rows.some((x) => x[0] === PROOF)) { const fb = finalBatch(run, repo, real); if (!fb.ok) out.push(`final.md: ${fb.reason}`); }
  }
  return out;
}

/** Is this module the script node was started with? (a path with spaces or escapes in its URL included) */
export const isMain = (argv1, url) => !!argv1 && path.resolve(argv1) === fileURLToPath(url);

const USAGE = [
  'usage: verify.mjs <command> ... (exit 0 clean, 1 a failing check, 2 a usage error; raw output goes to --out, default <tmp>/eos/<run name>/)',
  '  checks <run> --repo <key> --project <project.yaml> [--base-tree <dir>] [--mode bug|change] [--specs <list>] [--e2e <list>] [--e2e-cmd <cmd>] [--spec-runs <N>] [--only-failed [--diff-base <ref> | --changed <list>]] [--final [--full]] [--kit <dir>] [--kit-cmd <cmd>] [--spec-root <dir>] [--tree <dir>] [--url <u>] [--base-url <u>] [--runs <N>=1+] [--test <path>] [--failure <text>] [--regression-cmd <cmd>] [--related <list>] [--build-output <file>] [--timeout-min <m>] [--out <dir>]',
  '    e.g. node "$EOS_CORE/tools/run-state/verify.mjs" checks "$RUN" --repo fe --project "$PROJECT_YAML" --base-tree "$BASE_TREE" --test src/x.test.ts --failure "expected 2 got 3"',
  '    the tests of each touched module (plan 096 T-B1) and the related tests run unless a record stands (plan 098 T-B3: the same HEAD and tracked state, or no reached file changed since; each reuse is named); the full suite only on request (`suite`, or `--final --full`); the regression runs once at HEAD for a red for the reported reason, max(3, k) when intermittent (`--runs` overrides); a malformed call is refused before any check runs; a runner bound with <files> takes a whole batch in one start',
  '  modules ci <run> --repo <key> --project <project.yaml> --pr <number> [--tree <dir>]',
  '    with module_ci (else full_suite) bound as ci:<check>[,<check>] (plan 098 E11): each named check SUCCESS at HEAD writes the Module tests row, which `checks` keeps at that HEAD',
  '  cite <run> --repo <key> [--tree <dir>]',
  '    e.g. node "$EOS_CORE/tools/run-state/verify.mjs" cite "$RUN" --repo fe',
  '  suite <run> --repo <key> --project <project.yaml> [--tree <dir>] [--base-tree <dir>] [--cmd <command>] [--timeout-min <m>] [--out <dir>]',
  '    e.g. node "$EOS_CORE/tools/run-state/verify.mjs" suite "$RUN" --repo fe --project "$PROJECT_YAML" --timeout-min 20',
  '  suite record <run> --repo <key> --project <project.yaml> --output <file> --exit <code> [--tree <dir>]',
  '    e.g. node "$EOS_CORE/tools/run-state/verify.mjs" suite record "$RUN" --repo fe --project "$PROJECT_YAML" --output "$OUT/suite.txt" --exit 0',
  '    a suite verdict that looks wrong (a parser or baseline defect) is judged again from the suite\'s own raw output, which starts with `HEAD <sha>`: pass that file here with the `exit` its third line names (a different --exit is refused); the whole suite runs again only when HEAD moved or the first run never finished',
  '  suite ci <run> --repo <key> --project <project.yaml> --pr <number> [--tree <dir>]',
  '    e.g. node "$EOS_CORE/tools/run-state/verify.mjs" suite ci "$RUN" --repo fe --project "$PROJECT_YAML" --pr 42',
  '    only with full_suite bound as ci:<check>[,<check>] (plan 085 D2) and a PR that already has the block\'s HEAD: each named check completed SUCCESS there is the suite\'s proof; another SHA, a named check skipped, neutral, missing, pending or red is not, and `suite` then runs locally through test_cmd',
  '  ids <test|tsc|lint> <output file> [--cwd <dir>]',
  '    e.g. node "$EOS_CORE/tools/run-state/verify.mjs" ids test "$OUT/base-suite.txt" --cwd "$BASE_TREE"',
].join(String.fromCharCode(10));

if (isMain(process.argv[1], import.meta.url)) {
  const argv = process.argv.slice(2);
  const record = argv[0] === 'suite' && argv[1] === 'record';
  const ci = (argv[0] === 'suite' || argv[0] === 'modules') && argv[1] === 'ci';
  const [cmd, run, ...rest] = record || ci ? [argv[0], ...argv.slice(2)] : argv;
  const flag = (n) => { const i = rest.indexOf(`--${n}`); return i >= 0 ? rest[i + 1] : undefined; };
  if (argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') { console.log(USAGE); process.exit(0); }
  const usage = (why) => { console.error(why ? `verify: ${why}\n${USAGE}` : USAGE); process.exit(2); };
  if (cmd === 'ids') {
    const file = rest[0];
    if (!PARSERS[run] || !file || !fs.existsSync(file)) usage();
    for (const id of PARSERS[run](fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), flag('cwd'))) console.log(id);
    process.exit(0);
  }
  if (cmd === 'cite') {
    if (!run || !flag('repo')) usage();
    try {
      const state = parse(readIf(path.join(run, 'state.yaml')) ?? '') ?? {};
      const wt = flag('tree') ?? state.repos?.[flag('repo')]?.worktree;
      if (!wt) usage('cite needs --tree or repos.<key>.worktree in state.yaml');
      const head = gitHead(wt); const fb = finalBatch(run, flag('repo'), head);
      console.log(fb.ok ? `${batchText(fb.record)}` : `verify: ${fb.reason}`);
      process.exit(fb.ok ? 0 : 1);
    } catch (e) { console.error(`verify: ${e.message}`); process.exit(1); }
  }
  if (!['checks', 'suite', 'modules'].includes(cmd) || (cmd === 'modules' && !ci) || !run || !flag('repo') || !flag('project')) usage();
  if (record && (!flag('output') || flag('exit') === undefined)) usage('suite record needs --output <file> and --exit <code>');
  if (flag('runs') !== undefined && !(Number.isInteger(Number(flag('runs'))) && Number(flag('runs')) >= 1)) usage('--runs: at least 1 run at HEAD');
  // `C:foo` is relative to the drive's current folder: a Windows path whose backslashes a shell ate, which wrote outputs into
  // the session's repository (2026-12-15).
  if (/^[A-Za-z]:(?![\\/])/.test(flag('out') ?? '')) usage(`--out ${flag('out')} is relative to the drive's current folder: quote the path or use forward slashes`);
  const opts = { run, repo: flag('repo'), project: flag('project'), tree: flag('tree'), outDir: flag('out'), baseTree: flag('base-tree'), url: flag('url'),
    baseUrl: flag('base-url'), runs: flag('runs'), test: flag('test'), failure: flag('failure'), regressionCmd: flag('regression-cmd'), related: flag('related'), timeoutMin: flag('timeout-min'),
    mode: flag('mode'), specs: flag('specs'), e2e: flag('e2e'), e2eCmd: flag('e2e-cmd'), specRuns: flag('spec-runs'),
    onlyFailed: rest.includes('--only-failed'), final: rest.includes('--final'), full: rest.includes('--full'), kit: flag('kit'), diffBase: flag('diff-base'), changed: flag('changed'), specRoot: flag('spec-root'), kitCmd: flag('kit-cmd'),
    cmd: flag('cmd'), output: flag('output'), exit: flag('exit'), pr: flag('pr'), buildOutput: flag('build-output') };
  if (ci && !opts.pr) usage(`${cmd} ci needs --pr <number>`);
  // Plan 098 W8: the moment the stack is no longer needed is printed when it comes, not after the remaining rows.
  const early = new Set();
  opts.onStackFree = (m) => { early.add(m); console.log(`verify: ${m}`); };
  try {
    if (ci) {
      const project = parse(readIf(opts.project) ?? '') ?? {};
      const read = hostReader(project, opts.repo, { env: withSecrets(process.env) });
      opts.readCi = ({ pr }) => read({ pr });
    }
    const r = cmd === 'checks' ? verifyChecks(opts) : cmd === 'modules' ? await verifyModulesCi(opts) : record ? verifySuiteRecord(opts) : ci ? await verifySuiteCi(opts) : verifySuite(opts);
    for (const n of r.notes ?? []) if (!early.has(n)) console.log(`verify: ${n}`);
    for (const p of r.problems) console.log(`verify: ${p}`);
    console.log(`${r.problems.length ? 'verify failed' : 'verify clean'}: ${r.file} at ${sha12(r.head)}`);
    process.exit(r.problems.length ? 1 : 0);
  } catch (e) { console.error(`verify: ${e.message}`); process.exit(1); }
}
