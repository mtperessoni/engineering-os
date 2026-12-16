#!/usr/bin/env node
// verify: the final verification of a run as one tool (plan 073 slice 3, "Proof by tools"). It runs the checks the
// project's bindings name (run contract §2: test_cmd, lint_cmd, typecheck_cmd, build_cmd, e2e, full_suite, else the
// project's `bindings.check_defaults`, else not run) and writes their results into a block of <run>/evidence/final.md, which G4 reads (checks.mjs g4).
//   node verify.mjs checks <run> --repo <key> --project <project.yaml> --base-tree <dir> [--tree <dir>] [--url <u>]
//        [--base-url <u>] [--runs <N>] [--test <path>] [--failure <text>] [--regression-cmd <cmd>] [--related <list file>]
//        [--timeout-min <m>] [--out <dir>]
//     the regression test red at the base with G1's failure and N of N green at HEAD (N is 1 when G1 was red on every run,
//     plan 096 T-B2), the related tests (every test that imports a touched file), the tests of each module the diff touches
//     (plan 096 T-B1), the type check, lint and build, each failure compared by its ID with the run's `baseline` line; the
//     full-suite row stays as a requested suite wrote it, or `not run: on request`. A row recorded passing at this HEAD, with a clean tree and the same
//     command, is reused and printed (`reused <check>`); G1's red at the base stands when the test file is G1's byte for byte and
//     its build is the base SHA; a base SHA missing from state.yaml is the merge base with the PR base, taken from git and printed.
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
//     a spec counts green once, in the final batch; one that failed and then passed at the same HEAD, the same tree state and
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
  const timeoutMs = (Number(opts.timeoutMin) || DEFAULT_TIMEOUT_MIN) * 60000;
  const timed = (cmd, o) => runCmd(cmd, { timeoutMs, ...o });
  const says = ensureBase({ c, runCmd, repo, baseTree: opts.baseTree });
  const head = headOf(runCmd, c.tree);
  const baseline = baselineOf(c.entries, repo, c.base);
  const rows = []; const problems = []; const reused = [];
  // A row the block already records passing at this HEAD, with a clean tree and the same command, stands: the tool checks the
  // equality (the model never claims it) and says so. Any other row runs again.
  const final = readIf(path.join(run, 'evidence', 'final.md'));
  const priorMark = final?.match(BLOCK(repo))?.[0].split('\n')[0] ?? '';
  const priorHead = priorMark.match(/head=(\w+)/)?.[1];
  const priorClean = / clean -->/.test(priorMark); // a row proven on uncommitted edits never stands for the commit (review H1)
  const priorRows = blockRows(final, repo).map((l) => ({ line: l, cells: l.split('|').slice(1, -1).map((x) => x.trim()) }));
  const wasClean = (() => { try { const s = runCmd('git status --porcelain', { cwd: c.tree }); return s.code === 0 && !s.out.trim(); } catch { return false; } })();
  // Plan 079 slice 3: the state a batch ran on is read here, before any check or spec runs (a runner's own output files would
  // make every tree look changed): clean or not, a fingerprint of the working-tree changes, and the commit's tree hash.
  const startState = {
    clean: wasClean,
    fp: (() => { try { return digest(`${runCmd('git status --porcelain', { cwd: c.tree }).out}\0${runCmd('git diff HEAD', { cwd: c.tree }).out}`); } catch { return 'unknown'; } })(),
    tree: (() => { try { const r = runCmd('git rev-parse HEAD^{tree}', { cwd: c.tree }); return r.code === 0 && r.out.trim() ? r.out.trim() : 'unknown'; } catch { return 'unknown'; } })(),
  };
  const reuse = (check, cmd, resultOk = () => true) => {
    if (!priorHead || !priorClean || !head.startsWith(priorHead)) return false;
    const r = priorRows.find((x) => x.cells[0] === check);
    if (!r || r.cells[2] !== 'pass' || r.cells[1] !== cell(cmd) || !resultOk(r.cells[3]) || !wasClean) return false;
    rows.push(r.line); reused.push({ check, head: sha12(head) });
    says.push(`reused ${check} (${repo}@${sha12(head)}, evidence/final.md): recorded passing at this HEAD, clean tree, same command`);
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
    rows.push(row(check, command, r.notRun ? `not run: ${r.notRun}` : r.status, r.result ?? '', r.vs ?? '', sha12(head))); if (r.problem) problems.push(r.problem); };
  const changedAll = runCmd(`git diff --name-only ${c.base} HEAD`, { cwd: c.tree }).out.split('\n').map((l) => norm(l.trim())).filter(Boolean);
  const changed = changedAll.filter((l) => fs.existsSync(path.join(c.tree, l)));

  // The specs that prove the run's criteria (--specs, through test_cmd) and the touched flows' e2e and parity specs (--e2e,
  // through the e2e binding or --e2e-cmd), each N of N at HEAD as its own row: what `checks.mjs ac` and `design` map to.
  const listOf = (f) => (f ? (readIf(f) ?? '').split('\n').map((l) => norm(l.trim())).filter((l) => l && !l.startsWith('#')) : []);
  const e2eBound = opts.e2eCmd ? { cmd: opts.e2eCmd } : resolveCmd(c.bindings, 'e2e', repo, c.tree);
  const kitDir = kitOf(opts, readBatches(run, repo));
  const kitBound = { cmd: opts.kitCmd ?? 'node scripts/run.mjs <path>' };
  // The kit is a tree of its own: a batch that ran its specs records the kit's state, so "the exact state" covers it too.
  startState.kit = kitStateOf(runCmd, kitDir);
  // The same exact state as a final batch that is green and only waits for the suite: nothing new would be learned by running
  // its specs again (EFF-08), so they are not run; the suite is what completes it.
  const rowsOk = Boolean(priorHead) && head.startsWith(priorHead) && priorRows.every((r) => r.cells[2] !== 'fail');
  const held = batchMode === 'final' && rowsOk ? heldFinal({ run, repo, startState, c, opts, head, listOf: (f) => (f ? (readIf(f) ?? '').split('\n').map((l) => norm(l.trim())).filter((l) => l && !l.startsWith('#')) : []) }) : null;
  if (held) return { file: path.join(run, 'evidence', 'final.md'), head, rows, problems: [], reused, notes: [...says, `${held.id} already holds every spec green at this exact state: not run again; stop the stack, then run \`verify.mjs suite\` to complete it`] };
  // A kit's own spec (an area regression spec) runs through the kit's command in the kit folder, by its path in the kit; every other
  // spec runs in the tree. The final batch reruns every spec: a row recorded green earlier at this HEAD is not reused there.
  const infra = new Set();
  const runSpec = (spec, bound, kitRel = null) => {
    const name = `Spec ${spec}`;
    const cwd = kitRel ? kitDir : c.tree;
    if (bound.notRun) { push(name, 'none', { notRun: bound.notRun }); return false; }
    // A command that does not take the spec's path runs the same thing for every spec, so its exit says nothing about this
    // one (plan 076 final review F5): the row fails, never green.
    if (!/<path>|<files>/.test(bound.cmd)) {
      push(name, bound.cmd, { status: 'fail', result: 'not run: the command takes no <path>', vs: 'n/a', problem: `${name}: the command does not take the spec's path (<path>): bind one that runs this spec alone, or pass --e2e-cmd "<runner> <path>"` });
      return false;
    }
    // A spec in the tree that is not there: a runner told to pass on no tests would exit 0 (a kit's spec, outside the
    // tree, is the runner's to find).
    if (kitRel && !fs.existsSync(spec)) {
      push(name, bound.cmd, { status: 'fail', result: 'not found in the kit', vs: 'n/a', problem: `${name}: not found in the kit: the area file lists a spec the kit does not hold` });
      return false;
    }
    if (!kitRel && !path.isAbsolute(spec) && !fs.existsSync(path.join(c.tree, spec))) {
      push(name, bound.cmd, { status: 'fail', result: 'not found in the tree at HEAD', vs: 'n/a', problem: `${name}: not found in the tree at HEAD: write it there, or list its path as the tree holds it` });
      return false;
    }
    const cmd = fill(bound.cmd, [kitRel ?? spec], opts.url, contextOf(c.tree, [spec], c.bindings));
    if (unfilled(cmd)) { push(name, cmd, refusedRow(name, cmd)); return false; }
    if (batchMode !== 'final' && reuse(name, cmd, (res) => res === `${specRuns}/${specRuns} green at HEAD`)) return true;
    let green = 0; let judged = 0;
    for (let i = 1; i <= specRuns; i++) {
      const r = timed(cmd, { cwd });
      fs.writeFileSync(path.join(c.outDir, `spec-${repo}-${spec.replace(/\W+/g, '-').slice(-80)}-${i}.txt`), `$ ${cmd}\nexit ${r.code}\n${r.out}`);
      if (r.code === 0) green++; else if (!launchError(r.out)) judged++;
    }
    const ok = green === specRuns;
    // Every failed run ran no test: the batch did not prove the spec, but the spec did not fail either (a launch error).
    if (!ok && green + judged === 0) infra.add(spec);
    push(name, cmd, { status: ok ? 'pass' : 'fail', result: `${green}/${specRuns} green at HEAD`, vs: 'n/a', problem: ok ? null : `${name}: ${green}/${specRuns} green at HEAD` });
    return ok;
  };
  // Plan 079 slice 3: which specs this call runs (the listed ones, the failed ones, or the final batch's) and each one's result.
  const priorBatches = readBatches(run, repo);
  const plan = batchMode ? batchPlan({ c, run, repo, runCmd, opts, mode: batchMode, listOf, changed: changedAll, prior: priorBatches }) : { e2e: listOf(opts.e2e), test: listOf(opts.specs), notes: [] };
  says.push(...plan.notes);
  if (plan.stop) return { file: path.join(run, 'evidence', 'final.md'), head, rows, problems: plan.stop.problems, reused, notes: says };
  const results = {};
  const track = (spec, bound, via) => { const ok = runSpec(spec, bound); results[spec] = { status: ok ? 'pass' : 'fail', via, ...(infra.has(spec) ? { infra: true } : {}) }; return ok; };
  const flowSpecs = plan.e2e;
  const flowResults = e2eBound.notRun ? [] : flowSpecs.map((s) => track(s, e2eBound, 'e2e'));
  if (e2eBound.notRun) for (const s of flowSpecs) results[s] = { status: 'fail', via: 'e2e' };
  const testBound = resolveCmd(c.bindings, 'test_cmd', repo, c.tree);
  for (const s of plan.test) track(s, testBound, 'test');
  for (const s of plan.kit ?? []) { const ok = runSpec(s, kitBound, norm(path.relative(kitDir, s))); results[s] = { status: ok ? 'pass' : 'fail', via: 'kit', ...(infra.has(s) ? { infra: true } : {}) }; }
  for (const s of infra) says.push(`infra: ${s}: the command ran no test (no test named, none counted, none passed): a launch, quoting or path error, not a result of the spec; it is not a flake when the next run passes; fix the command and run the spec again`);
  // A rerun of what failed is a batch of its own: the other rows are not rechecked at a HEAD they were not run at, and no row of final.md changes.
  if (batchMode === 'only-failed') {
    const b = recordBatch({ c, run, repo, head, runCmd, mode: batchMode, results, opts, notes: says, kitDir, startState });
    return { file: path.join(run, 'evidence', 'final.md'), head, rows, problems: [...problems, ...b.problems], reused, notes: says };
  }
  const flowRow = () => {
    if (mode !== 'change' && !flowSpecs.length) return;
    if (e2eBound.notRun) { push(FLOWS, 'none', { notRun: e2eBound.notRun }); return; }
    if (!flowSpecs.length) { push(FLOWS, 'none', { notRun: 'no touched-flow spec listed: pass --e2e <list>' }); return; }
    const green = flowResults.filter(Boolean).length;
    const ok = green === flowSpecs.length;
    push(FLOWS, fillContext(e2eBound.cmd.replace(/\s*<path>|\s*<files>/g, ''), contextOf(c.tree, flowSpecs, c.bindings)),
      { status: ok ? 'pass' : 'fail', result: `${green} of ${flowSpecs.length} specs green at HEAD`, vs: 'n/a', problem: ok ? null : `${FLOWS}: ${green} of ${flowSpecs.length} specs green at HEAD` });
  };

  // Regression (a bug only): red at the base with G1's failure, N of N green at HEAD (references/reproduction.md §6).
  if (mode === 'bug') {
  const g1 = readIf(path.join(run, 'evidence', 'G1.md')) ?? '';
  const s17 = readIf(path.join(run, 'evidence', 'E-S17.md')) ?? '';
  const promoted = s17.match(/Promoted:[^\n]*?(?:->|→)\s*`?([^\s`(]+)/);
  const testPath = opts.test ? norm(opts.test) : promoted ? norm(promoted[1]) : null;
  const kn = g1.match(/Result:\s*(\d+)\s*\/\s*(\d+)/);
  const k = Number(kn?.[1] ?? 0);
  // Plan 096 T-B2: a red on every run of two or more at the base is deterministic, and one green run at HEAD proves the fix; an
  // intermittent red (k of N, k < N), a single run (1/1 cannot tell the two apart) or none recorded keeps max(3, k).
  const N = opts.runs !== undefined ? Number(opts.runs) : k >= 2 && k === Number(kn[2]) ? 1 : Math.max(3, k);
  const assertion = g1.match(/Failing assertion:\s*expected\s+(.+?),\s*actual\s+(.+?)\s*(?:;|$)/im);
  const unq = (s) => s.trim().replace(/^["“'`]+|["”'`]+$/g, '');
  const failure = opts.failure ? [opts.failure] : assertion ? [unq(assertion[1]), unq(assertion[2])] : null;
  const squash = (s) => s.replace(ANSI, '').replace(/\s+/g, ' ').toLowerCase();
  if (!testPath) push('Regression test', 'none', { status: 'fail', result: 'no promoted test in E-S17.md', vs: 'n/a', problem: 'Regression test: no promoted test in E-S17.md; pass --test' });
  else {
    const e2e = E2E.test(testPath);
    const bound = opts.regressionCmd ? { cmd: opts.regressionCmd } : e2e ? resolveCmd(c.bindings, 'e2e', repo, c.tree) : resolveCmd(c.bindings, 'test_cmd', repo, c.tree);
    const fallback = bound.notRun && e2e ? resolveCmd(c.bindings, 'test_cmd', repo, c.tree) : bound;
    const ctx = contextOf(c.tree, [testPath], c.bindings);
    const headCmd = fallback.notRun ? null : fill(fallback.cmd, [testPath], opts.url, ctx);
    const baseCmd = fallback.notRun ? null : fill(fallback.cmd, [testPath], opts.baseUrl, ctx);
    const b12 = sha12(c.base);
    // G1's red stands for the base when its test file is the one now in the tree and its build is this base SHA: the tool
    // compares the bytes and the SHA; the model never claims "unchanged" (bug-resolution go-ahead-to-finish.md §2, the regression test).
    const g1Red = (() => {
      if (opts.failure || !assertion) return null;
      const repro = g1.match(/^[-*\s]*Test:\s*(evidence\/repro\/[^\s;,]+)/im)?.[1];
      const build = g1.match(/^[-*\s]*Build:\s*([0-9a-f]{7,40})\b/im)?.[1];
      const res = g1.match(/Result:\s*(\d+)\s*\/\s*(\d+)/);
      if (!repro || !build || !res || Number(res[1]) < 1 || res[1] !== res[2] || !sameSha(build, c.base)) return null;
      const copy = path.join(run, repro); const now = path.join(c.tree, testPath);
      return fs.existsSync(copy) && fs.existsSync(now) && fs.readFileSync(copy).equals(fs.readFileSync(now)) ? `${res[1]}/${res[2]}` : null;
    })();
    if (fallback.notRun) push('Regression test', 'none', { notRun: fallback.notRun, problem: `Regression test: ${fallback.notRun}` });
    else if (unfilled(headCmd) || unfilled(baseCmd)) push('Regression test', unfilled(headCmd) ? headCmd : baseCmd, refusedRow('Regression test', unfilled(headCmd) ? headCmd : baseCmd));
    else if (reuse('Regression test', headCmd, (res) => res.includes(`red at the base ${b12}`) && new RegExp(`; ${N}/${N} green at HEAD(?:, which rules out [^;|]*)?$`).test(res))) { /* the recorded row stands */ }
    else {
      let green = 0;
      for (let i = 1; i <= N; i++) {
        const r = timed(headCmd, { cwd: c.tree });
        fs.writeFileSync(path.join(c.outDir, `regression-${repo}-${i}.txt`), `$ ${headCmd}\nexit ${r.code}\n${r.out}`);
        if (r.code === 0) green++;
      }
      let baseRed = null; let baseNote = ''; let sameFailure = false; let viaG1 = false;
      if (g1Red) {
        baseRed = true; sameFailure = true; viaG1 = true;
        says.push(`reused G1's red at the base ${b12}: the test file is G1's byte for byte and G1's build is this base SHA (${g1Red} red)`);
      } else if (!opts.baseTree) baseNote = 'not run at the base: no --base-tree';
      else {
        // The HEAD version of the test is placed in the base tree for one run, then the tree is put back as it was, byte for
        // byte (a raw read: no line-ending change).
        const dst = path.join(opts.baseTree, testPath);
        const before = fs.existsSync(dst) ? fs.readFileSync(dst) : null;
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.copyFileSync(path.join(c.tree, testPath), dst);
        try {
          const r = timed(baseCmd, { cwd: opts.baseTree });
          fs.writeFileSync(path.join(c.outDir, `regression-${repo}-base.txt`), `$ ${baseCmd}\nexit ${r.code}\n${r.out}`);
          baseRed = r.code !== 0;
          sameFailure = !!failure && failure.every((t) => squash(r.out).includes(squash(t)));
        } finally {
          if (before === null) fs.rmSync(dst, { force: true }); else fs.writeFileSync(dst, before);
        }
      }
      const baseText = baseRed === null ? baseNote : !baseRed ? `green at the base ${b12} (0/1 red)`
        : viaG1 ? `red at the base ${b12} (reused G1: ${g1Red} red, G1's assertion)`
        : sameFailure ? `red at the base ${b12} (1/1, ${opts.failure ? `"${opts.failure}"` : "G1's assertion"})`
          : `red at the base ${b12} (1/1) without ${opts.failure ? `"${opts.failure}"` : "G1's assertion"}`;
      const ok = baseRed === true && sameFailure && green === N;
      const p = [];
      if (baseRed === null) p.push(`Regression test: ${baseNote}`);
      if (baseRed === false) p.push(`Regression test: green at the base ${b12}: it does not show the defect`);
      if (baseRed === true && !failure) p.push('Regression test: G1.md has no `Failing assertion: expected X, actual Y` line to find at the base: pass --failure with the text the runner prints');
      else if (baseRed === true && !sameFailure) p.push(`Regression test: red at the base, but not with G1's failure (${failure.join('; ')}): pass --failure with the text the runner prints when its wording differs`);
      if (green !== N) p.push(`Regression test: ${green}/${N} green at HEAD`);
      // Plan 097 T-B2: green repeats say what they rule out: M green runs rule out, at about 95%, a failure rate above 1 − 0.05^(1/M).
      // A red run rules nothing out, so the clause is only for a row green on every run.
      const rulesOut = N > 1 && green === N ? `, which rules out a failure rate above about ${Math.round((1 - 0.05 ** (1 / N)) * 100)}% (T-B2)` : '';
      rows.push(row('Regression test', headCmd, ok ? 'pass' : 'fail', `${baseText}; ${green}/${N} green at HEAD${rulesOut}`, 'n/a', sha12(head)));
      problems.push(...p);
    }
  }
  }

  // Related tests (step 18): every test that imports a touched file, the changed tests, and the approved list's tests.
  const listed = [opts.related, path.join(run, 'approved-files.txt')].filter(Boolean)
    .flatMap((f) => (readIf(f) ?? '').split('\n')).map((l) => norm(l.trim())).filter((l) => l && !l.includes('*') && isTestFile(l));
  const tracked = runCmd('git ls-files', { cwd: c.tree }).out.split('\n').map((l) => norm(l.trim())).filter(Boolean);
  const found = [...changed.filter(isTestFile), ...importers(c.tree, tracked, changed)].filter((f) => !E2E.test(f));
  const related = [...new Set([...listed, ...found])];
  fs.writeFileSync(path.join(c.outDir, `related-${repo}.txt`), `${related.join('\n')}\n`);
  // Plan 097 T-B6: an existing test the diff edits (modified since the base, by git) is named for the review (R-TEST-03).
  const modified = new Set(runCmd(`git diff --name-only --diff-filter=MR ${c.base} HEAD`, { cwd: c.tree }).out.split('\n').map((l) => norm(l.trim())).filter(Boolean));
  const edited = changed.filter((f) => isTestFile(f) && modified.has(f));
  const editedNote = edited.length ? `; edited existing tests: ${edited.join(', ')} (T-B6: the review reads each)` : '';
  if (edited.length) says.push(`Edited existing tests: ${edited.join(', ')}: the review reads each (working-defaults §8 T-B6, R-TEST-03)`);
  const t = resolveCmd(c.bindings, 'test_cmd', repo, c.tree);
  if (t.notRun) push('Related tests', 'none', { notRun: t.notRun });
  else if (!related.length) push('Related tests', 'none', { notRun: 'no test imports a changed file' });
  else {
    const cmd = fill(t.cmd, related, opts.url, contextOf(c.tree, related, c.bindings));
    if (!reuse('Related tests', cmd)) {
      const r = runCheck({ check: 'Related tests', kind: 'test', repo, cmd, cwd: c.tree, runCmd: timed, outDir: c.outDir, baseline });
      push('Related tests', cmd, { ...r, result: `${r.result}; ${related.length} test files${editedNote}` });
    }
  }

  // Module tests (plan 096 T-B1, working-defaults §8): every test of each module the diff touches, through test_cmd over the
  // module folders, judged against the baseline as the related tests are. Only files a unit test can reach count: an e2e spec,
  // a document, a lockfile or a deleted file names no module. When the module is the repository root, its tests are the full
  // suite, which runs on request only (`suite`): the related tests stand as the proof.
  const markers = Array.isArray(c.bindings?.module_markers) ? c.bindings.module_markers.map(String) : MODULE_MARKERS;
  const reachable = changedAll.filter((f) => !E2E.test(f) && !NO_MODULE.test(f) && fs.existsSync(path.join(c.tree, f)));
  const all = [...new Set(reachable.map((f) => moduleOf(c.tree, f, markers)).filter((m) => m !== null))].sort();
  // A file whose module is the root takes no other module's tests away: they run, and the root is named on the row.
  const modules = all.filter((m) => m !== '.');
  const atRoot = reachable.filter((f) => moduleOf(c.tree, f, markers) === '.');
  const rootNote = atRoot.length ? `the repository is the module of ${atRoot.slice(0, 3).join(', ')}${atRoot.length > 3 ? ', …' : ''}: its tests are the full suite, which runs on request (§8 T-B1)` : '';
  const withRoot = (why) => (rootNote ? `${why}; ${rootNote}` : why);
  if (!all.length) push(MODULES, 'none', { notRun: 'no test-runner configuration above the changed files' });
  else if (!modules.length) push(MODULES, 'none', { notRun: rootNote });
  // An unbound test_cmd keeps its own wording (push lists it as a default); every other reason names the root files too.
  else if (t.notRun) push(MODULES, 'none', { notRun: t.notRun });
  else if (!/<path>|<files>/.test(t.cmd)) push(MODULES, 'none', { notRun: withRoot('test_cmd takes no <path> or <files>, so it would run the whole suite: bind one that takes the module folders') });
  else {
    // Folders stand for files in the context, so `<lib>` is the module's own library, or stays unfilled across libraries.
    const cmd = fill(t.cmd, modules, opts.url, contextOf(c.tree, modules.map((m) => `${m}/_`), c.bindings));
    if (!reuse(MODULES, cmd)) {
      const r = runCheck({ check: MODULES, kind: 'test', repo, cmd, cwd: c.tree, runCmd: timed, outDir: c.outDir, baseline });
      // A runner that finds no test in the folders exits non-zero (jest, vitest): nothing ran, so nothing failed.
      if (r.code !== 0 && NO_TESTS.test(r.out ?? '')) push(MODULES, cmd, { notRun: withRoot(`no tests in ${modules.join(', ')}`) });
      else push(MODULES, cmd, { ...r, result: `${r.result}; ${modules.length} module(s): ${modules.join(', ')}${rootNote ? `; ${rootNote}` : ''}` });
    }
  }

  // Type check against the recorded baseline.
  const tc = resolveCmd(c.bindings, 'typecheck_cmd', repo, c.tree);
  const tcCmd = tc.notRun ? null : fillContext(tc.cmd, contextOf(c.tree, changed, c.bindings));
  if (tc.notRun) push('Type check', 'none', { notRun: tc.notRun });
  else if (!reuse('Type check', tcCmd)) push('Type check', tcCmd, runCheck({ check: 'Type check', kind: 'tsc', repo, cmd: tcCmd, cwd: c.tree, runCmd: timed, outDir: c.outDir, baseline }));

  // Lint on the files changed since the base, against lint's own baseline IDs.
  const li = resolveCmd(c.bindings, 'lint_cmd', repo, c.tree);
  if (li.notRun) push('Lint', 'none', { notRun: li.notRun });
  else if (/<files>|<path>/.test(li.cmd) && !changed.length) push('Lint', li.cmd, { notRun: 'no changed file since the base' });
  else if (/<files>|<path>/.test(li.cmd) && lintable(c.bindings, repo, changed).invalid) push('Lint', li.cmd, { notRun: `lint_files is not a valid pattern (${lintable(c.bindings, repo, changed).invalid})` });
  else if (/<files>|<path>/.test(li.cmd) && !lintable(c.bindings, repo, changed).files.length) push('Lint', li.cmd, { notRun: 'no changed file matches lint_files' });
  else {
    // `bindings.lint_files` (a pattern, or one per repository) names the files the linter can read; a changed stylesheet or
    // image given to it would fail every run (the 2026-12-08 feature run: 29 files). What it leaves out is said, never silent.
    const { files: lf, left } = lintable(c.bindings, repo, changed);
    if (left.length) says.push(`Lint: lint_files left out ${left.length} changed file(s): ${left.slice(0, 5).join(', ')}${left.length > 5 ? ', …' : ''}`);
    const cmd = fill(li.cmd, lf, undefined, contextOf(c.tree, lf, c.bindings));
    if (!reuse('Lint', cmd)) {
      const lr = runCheck({ check: 'Lint', kind: 'lint', repo, cmd, cwd: c.tree, runCmd: timed, outDir: c.outDir, baseline });
      // The row says what the pattern left out, so a pass on a partial list is not read as a pass on every changed file.
      push('Lint', cmd, left.length ? { ...lr, result: `${lr.result ?? ''} (lint_files left out ${left.length} changed file(s))`.trim() } : lr);
    }
  }

  // Build, when bound (bug-resolution go-ahead-to-finish.md §2, the related checks): any failure fails the row.
  const bu = resolveCmd(c.bindings, 'build_cmd', repo, c.tree);
  const buCmd = bu.notRun ? null : fillContext(bu.cmd, contextOf(c.tree, changed, c.bindings));
  if (bu.notRun) push('Build', 'none', { notRun: bu.notRun });
  else if (!reuse('Build', buCmd)) push('Build', buCmd, runCheck({ check: 'Build', kind: null, repo, cmd: buCmd, cwd: c.tree, runCmd: timed, outDir: c.outDir, baseline }));

  flowRow();

  // The full suite runs on request only (plan 096 T-B1: `verify.mjs suite`, or `--final --full`); a row it wrote is kept, so a
  // stale one shows.
  const old = blockRows(readIf(path.join(run, 'evidence', 'final.md')), repo).find((l) => l.startsWith(`| ${SUITE} |`));
  // Only a row the suite wrote at this HEAD stands; an older one would ask for the suite again, which nobody asked for.
  const oldAt = old?.match(/\|\s*at (\w+)/)?.[1] ?? old?.match(/last ran at (\w+)/)?.[1];
  if (old && oldAt && sameSha(oldAt, head) && !/\|\s*pending\s*\|/.test(old) && !/\|\s*not run: on request/.test(old)) rows.push(old);
  else {
    // Plan 097 T-B1: a lockfile, the manifest or a root test or build configuration reaches every module: the suite is
    // recommended on the ship sheet, and the owner decides.
    const wide = changedAll.filter((f) => ROOT_WIDE.test(f));
    if (wide.length) says.push(`Full suite: recommended, ${wide.join(', ')} reach every module that depends on them: list it on the ship sheet for the owner (working-defaults §8 T-B1)`);
    rows.push(row(SUITE, 'none', `not run: on request (plan 096 T-B1: the module and related tests are the proof; \`verify.mjs suite\` runs it${old && oldAt && !sameSha(oldAt, head) ? `; last ran at ${sha12(oldAt)}` : ''}${wide.length ? `; suite recommended: ${wide.join(', ')} reach every module that depends on them` : ''})`, '', '', sha12(head)));
  }

  // The proof batch row is kept as the suite row is: its own head says when it is stale (blockProblems).
  const oldBatch = blockRows(readIf(path.join(run, 'evidence', 'final.md')), repo).find((l) => l.startsWith(`| ${PROOF} |`));
  if (oldBatch) rows.push(oldBatch);

  const countSince = (wt, base) => runCmd(`git rev-list --count ${base}..HEAD`, { cwd: wt }).out;
  const skipped = Object.entries(c.state.repos ?? {}).filter(([k]) => k !== repo).map(([k, r]) => [k, skipReason(k, r, c.entries, countSince)]).filter(([, why]) => why);
  const file = writeBlock(run, repo, head, rows, skipped.length ? [`Skipped repositories: ${skipped.map(([k, why]) => `${k} (${why})`).join('; ')}`] : [], wasClean);
  if (!batchMode) return { file, head, rows, problems, reused, notes: says };
  // The batch is recorded after the block is written (its row joins it), and the final batch also runs the suite, once.
  const b = recordBatch({ c, run, repo, head, runCmd, mode: batchMode, results, opts, notes: says, kitDir, startState });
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
  const timed = (cmd, o) => runCmd(cmd, { timeoutMs, ...o });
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
  const notes = []; const e2e = []; const test = []; const kit = [];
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
      }
      if (!e2e.length && !test.length) for (const b of prior.filter((x) => x.kind !== 'only-failed')) for (const [p, s] of Object.entries(b.specs ?? {})) {
        if (s.via === 'kit') continue;
        if (!(path.isAbsolute(p) ? fs.existsSync(p) : fs.existsSync(path.join(c.tree, p)))) { if (!notes.some((n) => n.startsWith(`dropped ${p}:`))) notes.push(`dropped ${p}: no longer in the tree at HEAD (renamed or deleted); pass --e2e <list> to name it again`); continue; }
        const into = s.via === 'test' ? test : e2e;
        if (!e2e.includes(p) && !test.includes(p)) into.push(p);
      }
      kit.push(...areaSpecs.filter((s) => !kit.includes(s)));
    }
  }
  return { e2e, test, kit, notes };
}

/** Record one batch: each spec's result (as the `Spec` rows judged it), flaky ones named, the batch row into the block, and for
 *  the final batch the suite, once. A process of the run still up holds the suite back (EFF-09): the batch stays pending, and the
 *  suite command completes it. */
function recordBatch({ c, run, repo, head, runCmd, mode, results, opts, notes, kitDir, startState }) {
  const problems = [];
  const prior = readBatches(run, repo);
  const roots = [opts.specRoot, c.tree, opts.kit && path.resolve(opts.kit)].filter(Boolean);
  const specs = {};
  for (const [p, r] of Object.entries(results)) {
    const f = path.isAbsolute(p) ? p : roots.map((x) => path.join(x, p)).find((x) => fs.existsSync(x));
    specs[p] = { status: r.status, via: r.via, hash: f && fs.existsSync(f) ? digest(fs.readFileSync(f)) : 'missing', ...(r.infra ? { infra: true } : {}) };
  }
  const { fp, tree, clean: status } = startState;
  const rec = { id: `${repo}-batch-${prior.length + 1}`, repo, kind: mode, head, tree, fp, clean: status, ts: new Date().toISOString(), cmd: 'Spec rows', specs, flaky: [] };
  if (kitDir && Object.values(specs).some((s) => s.via === 'kit')) { rec.kit = kitDir; rec.kitState = startState.kit; }
  // Flaky: it failed in the batch before, and now passes with nothing changed between the two (the same commit, the same tree
  // state and the same spec content). It is recorded as flaky; the tool never retries.
  for (const [p, s] of Object.entries(specs)) {
    if (s.status !== 'pass') continue;
    const before = prior.slice().reverse().find((b) => b.specs?.[p]?.status !== undefined && b.specs[p].status !== 'pass' && !b.specs[p].infra && b.tree === tree && tree !== 'unknown' && b.fp === fp && fp !== 'unknown' && b.specs[p].hash === s.hash && s.hash !== 'missing');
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
  notes.push(`${mode === 'final' ? 'final batch' : mode === 'only-failed' ? 'rerun' : 'batch'} ${rec.id}: ${Object.keys(specs).length} specs, ${failedOf(rec).length} failing${rec.flaky.length ? `, ${rec.flaky.length} flaky` : ''}${mode === 'final' && rec.green ? ' (the batch the AC matrix cites)' : ''}`);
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
  '  checks <run> --repo <key> --project <project.yaml> [--base-tree <dir>] [--mode bug|change] [--specs <list>] [--e2e <list>] [--e2e-cmd <cmd>] [--spec-runs <N>] [--only-failed [--diff-base <ref> | --changed <list>]] [--final [--full]] [--kit <dir>] [--kit-cmd <cmd>] [--spec-root <dir>] [--tree <dir>] [--url <u>] [--base-url <u>] [--runs <N>=1+] [--test <path>] [--failure <text>] [--regression-cmd <cmd>] [--related <list>] [--timeout-min <m>] [--out <dir>]',
  '    e.g. node "$EOS_CORE/tools/run-state/verify.mjs" checks "$RUN" --repo fe --project "$PROJECT_YAML" --base-tree "$BASE_TREE" --test src/x.test.ts --failure "expected 2 got 3"',
  '    the tests of each touched module (plan 096 T-B1) and the related tests run every time; the full suite only on request (`suite`, or `--final --full`); the regression reruns once at HEAD when G1 was red on every run, else max(3, k) (`--runs` overrides)',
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
  const ci = argv[0] === 'suite' && argv[1] === 'ci';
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
  if (!['checks', 'suite'].includes(cmd) || !run || !flag('repo') || !flag('project')) usage();
  if (record && (!flag('output') || flag('exit') === undefined)) usage('suite record needs --output <file> and --exit <code>');
  if (flag('runs') !== undefined && !(Number.isInteger(Number(flag('runs'))) && Number(flag('runs')) >= 1)) usage('--runs: at least 1 run at HEAD');
  // `C:foo` is relative to the drive's current folder: a Windows path whose backslashes a shell ate, which wrote outputs into
  // the session's repository (2026-12-15).
  if (/^[A-Za-z]:(?![\\/])/.test(flag('out') ?? '')) usage(`--out ${flag('out')} is relative to the drive's current folder: quote the path or use forward slashes`);
  const opts = { run, repo: flag('repo'), project: flag('project'), tree: flag('tree'), outDir: flag('out'), baseTree: flag('base-tree'), url: flag('url'),
    baseUrl: flag('base-url'), runs: flag('runs'), test: flag('test'), failure: flag('failure'), regressionCmd: flag('regression-cmd'), related: flag('related'), timeoutMin: flag('timeout-min'),
    mode: flag('mode'), specs: flag('specs'), e2e: flag('e2e'), e2eCmd: flag('e2e-cmd'), specRuns: flag('spec-runs'),
    onlyFailed: rest.includes('--only-failed'), final: rest.includes('--final'), full: rest.includes('--full'), kit: flag('kit'), diffBase: flag('diff-base'), changed: flag('changed'), specRoot: flag('spec-root'), kitCmd: flag('kit-cmd'),
    cmd: flag('cmd'), output: flag('output'), exit: flag('exit'), pr: flag('pr') };
  if (ci && !opts.pr) usage('suite ci needs --pr <number>');
  try {
    if (ci) {
      const project = parse(readIf(opts.project) ?? '') ?? {};
      const read = hostReader(project, opts.repo, { env: withSecrets(process.env) });
      opts.readCi = ({ pr }) => read({ pr });
    }
    const r = cmd === 'checks' ? verifyChecks(opts) : record ? verifySuiteRecord(opts) : ci ? await verifySuiteCi(opts) : verifySuite(opts);
    for (const n of r.notes ?? []) console.log(`verify: ${n}`);
    for (const p of r.problems) console.log(`verify: ${p}`);
    console.log(`${r.problems.length ? 'verify failed' : 'verify clean'}: ${r.file} at ${sha12(r.head)}`);
    process.exit(r.problems.length ? 1 : 0);
  } catch (e) { console.error(`verify: ${e.message}`); process.exit(1); }
}
