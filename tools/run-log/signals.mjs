// signals: the tests-phase signals of plan 079 (slice 4), computed from transcript records and run files. Node, no dependencies.
// The audit REPORTS these; nothing here refuses a call or enforces a cap. They feed a run's retro and the next eval:
//   1 spec_reruns   a spec run again with nothing changed in between (outside the one final batch)
//   2 probe_specs   throwaway specs written to hunt data or explore (names like probe, explore, scratch)
//   3 stack_login   stack or login work done by an agent other than the first one that did it
//   4 unlanded      a fact in the run's records with no proven line in the kit worktree's area files
//   5 first_reads   a tests agent whose first calls were not the brief of a touched area
//   6 early_unit    unit runs before the first e2e batch: how many, whole-suite, repeated at an unchanged state
//   7 reviews       review rounds in the tests phase (after the first e2e batch)
// An agent is { id, label, records }: records are parsed transcript entries or their JSON lines. All functions are pure.
// "State" is what a spec's result depends on: edits to non-spec code and git commands that move the tree change the
// shared state; an edit to a spec changes that spec only. A transcript has no SHA, so edits stand in for it.
// Plan 100 S2: plan 099 removes verify.mjs, so a run calls the project's own e2e runner directly. An e2e call is recognised by
// `testKind` of the eval collector (the same classifier: playwright, cypress, nx e2e, the kit's scripts/run.mjs, npm run run) on top
// of the patterns below; the verify.mjs batch and proof-batches.jsonl paths stay for runs before 099.
import { testKind } from '../eval/collect.mjs';

const E2E_RUN = /\bplaywright\s+test\b|\brun(?:-pw)?\.ps1\b|\be2e-one\.ps1\b|\bcypress\s+run\b/;
// The run's proof batch: `verify.mjs checks` with a spec list (--specs, --e2e) or a batch mode (--only-failed, --final). The script path may be
// quoted ("$EOS_CORE/tools/run-state/verify.mjs") or use backslashes. A plain `checks` (lint, unit) is not a batch.
const VERIFY_CALL = /\bverify\.mjs["']?\s+checks\b/;
const BATCH_FLAG = /--(?:specs|e2e|only-failed|final)(?![\w-])/;
const SPEC_FILE = /[\w$%{}@.\\/-]+\.spec\.[tj]sx?/g;
const SPEC_EXT = /\.spec\.[tj]sx?$/;
const TEMPLATE_NAME = /[$%{}]/; // a loop variable or a template, not a spec name
const CODE_EXT = /\.(?:tsx?|jsx?|mjs|cjs|css|scss|less|json|graphql|gql|html|vue|py|cs|java|go|rs)$/i;
const NOT_CODE_DIR = /[\\/](?:work|evidence|sheets|verification|subagents|node_modules)[\\/]/;
const TREE_MOVE = /\bgit\s+(?:apply|checkout|pull|rebase|merge|cherry-pick|reset|restore|switch)\b|\bsed\s+-i\b|(?:^|[\s;&|])patch\s/;
const PROBE_TOKENS = new Set(['probe', 'probes', 'explore', 'scratch', 'throwaway', 'spike', 'hunt', 'discover', 'tmp', 'temp']);
const UNIT_RUN = /\b(?:jest|vitest)\b|\bnx\s+(?:run\s+[\w:-]+:test|test|affected)\b|\bnpm\s+(?:run\s+)?test\b|\b(?:yarn|pnpm)\s+test\b/;
const UNIT_SCOPED = /\.(?:test|spec)\.[tj]sx?|--findRelatedTests|--testPathPattern|--onlyChanged|--changedSince|\s-t\s/;
const STACK_WORK = /\bStart-Process\b|\bnx\s+run\s+[\w:-]+:(?:start|serve)\b|\bnpm\s+(?:run\s+)?(?:start|dev|serve)\b|\bnest\s+start\b|\bnode\s+(?:dist|build)[\\/]\S*main|\bdocker(?:[ -]compose)?\s+(?:up|run|start)\b|\bredis-server\b|\bstack\.mjs\s+(?:up|down|start|stop)\b|\bStop-Process\b|\btaskkill\b/;
const PORT_PROBE = /\bGet-NetTCPConnection\b|\bnetstat\b|\bTest-NetConnection\b|\bwait-on\b/; // checking a port is not starting a stack
const LOGIN_WORK = /storageState|setStorageState|\bauth[\w.-]*\.json\b|global-?setup|auth\.setup|login\.setup|--project[= ]\s*setup\b|QA_PASS|_PASSWORD/;
const BRIEF = /\bnpm\s+run\s+brief\b|\bbrief\.mjs\b|scripts[\\/]brief\b/;
const AREA_FILE = /[\\/]areas[\\/][^\\/]+\.md$/;
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const SHELL_WRITE = [/(?:>>?|\btee\b(?:\s+-a)?)\s*["']?([^\s"'|;<>&]+\.\w+)/g, /\b(?:Set-Content|Out-File|Add-Content)\b[^|;\n]*?["']?([^\s"'|;<>]+\.\w+)/g];

// A command that only reads (grep, cat, git log...) may name a runner or a server without running it: its segments are dropped.
const READER = /^\s*(?:(?:\{|\(|do|then|else)\s+)?(?:\$?\w+=\S*\s+)*(?:grep|rg|cat|head|tail|ls|echo|awk|wc|find|type|printf|cp|rm|Remove-Item|Select-String|Get-Content|Write-Output|sed\s+-n|git\s+(?:status|log|diff|show|branch|rev-parse|ls-files|remote|config))\b/;
// A heredoc or PowerShell here-string body is data fed to a command (a ledger line, a script), never a command of its own.
const HEREDOC = /<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2(?=\s|$)/g;
const HERESTRING = /@(['"])\r?\n[\s\S]*?\r?\n\1@/g;
const unbody = (cmd) => String(cmd).replace(HEREDOC, '<<body').replace(HERESTRING, "''");
// Simple variables assigned in the same command (K=<kit>; F=$K/specs/a.spec.ts, or PowerShell $F = '...') are expanded, so a run
// that names its spec through a variable still names it. Two passes cover one level of nesting.
const VAR_SET = /(?:^|[\s;&(])\$?([A-Za-z_]\w*)\s*=\s*("[^"$]*(?:\$\{?\w+\}?[^"$]*)*"|'[^']*'|[^\s;'"]+)/g;
function expandVars(cmd) {
  let t = String(cmd);
  for (let pass = 0; pass < 2; pass++) {
    const vars = new Map([...unbody(t).matchAll(VAR_SET)].map((m) => [m[1], m[2].replace(/^['"]|['"]$/g, '')]));
    if (!vars.size) break;
    // the value goes in quoted, so a variable that only holds a command string ($c | Out-File) never reads as a run of it
    t = t.replace(/\$\{(\w+)\}|\$(\w+)(?!\s*=)/g, (all, a, b) => (vars.has(a ?? b) ? `'${vars.get(a ?? b).replace(/'/g, '')}'` : all));
  }
  return t;
}
/** Split a command on ; && || | & and newlines outside quotes (a ; inside an evidence string is text, not a separator). */
function splitCmd(cmd) {
  const out = []; let cur = ''; let q = null;
  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i];
    // bash escapes a quote inside double quotes (`"a\"b"`); a Windows path may end in a backslash (`"C:\kit\"; next`): a `\"`
    // followed by a separator or the end closes the string
    if (q) { cur += ch; if (q === '"' && ch === '\\' && cmd[i + 1] === '"' && i + 2 < cmd.length && !/[\s;|&)]/.test(cmd[i + 2])) cur += cmd[++i]; else if (ch === q) q = null; continue; }
    if (ch === "'" || ch === '"') { q = ch; cur += ch; continue; }
    // PowerShell's call operator (`& "x.ps1"`, `$o = & 'x'`, `{ & "x" }`) is not a separator: it starts a segment or follows = { (
    if (ch === '&' && cmd[i + 1] !== '&' && /(?:^|[={(])\s*$/.test(cur)) { cur += ch; continue; }
    if (ch === '\n' || ch === ';' || ch === '|' || ch === '&') { out.push(cur); cur = ''; if ((ch === '|' || ch === '&') && cmd[i + 1] === ch) i++; continue; }
    if (ch !== '\r') cur += ch;
  }
  out.push(cur);
  return out;
}
/** The segments of a shell command that do something: split on ; && || | & and newlines outside quotes, readers dropped. */
const doing = (cmd) => splitCmd(unbody(cmd)).filter((s) => s.trim() && !READER.test(s)).join(' ; ');
// A segment runs the e2e runner when the runner shows outside quotes (a quoted runner is an evidence line, a string or an
// assignment that only names it), or inside the arguments of a launcher (powershell, bash -c, Start-Process). --list lists, never runs.
// The launcher itself must stand outside quotes, so it is matched on the segment with its quoted strings blanked.
const LAUNCHER = /(?:^|[\s{(=\\/])(?:&\s*''|(?:Start-Process|powershell(?:\.exe)?|pwsh(?:\.exe)?|bash|sh|cmd(?:\.exe)?|wsl|Invoke-Expression|iex)\b)/i;
const unquoted = (seg) => seg.replace(/'[^']*'|"(?:[^"\\]|\\.)*"/g, "''");
// A quoted path to the kit runner (`node "$KIT/scripts/run.mjs" a.spec.ts`) is the command itself, not a string that names it.
const bareRunnerPath = (g) => g.replace(/["']([^"'\n]*scripts[\/]+run\.(?:mjs|sh|ps1))["']/g, '$1');
const FILE_CMD = /^\s*(?:cp|mv|copy|Copy-Item|Move-Item|Set-Content|Out-File|Add-Content|rm|del|Remove-Item)\b/i;
const isE2eSeg = (t) => E2E_RUN.test(t) || (!FILE_CMD.test(t) && testKind(t) === 'e2e');
const runSegs = (run) => String(run).split(' ; ').filter((g) => (LAUNCHER.test(unquoted(g)) ? isE2eSeg(g) : isE2eSeg(unquoted(bareRunnerPath(g)))) && !/--list\b/.test(g));
// What makes two runs of one spec different runs: the env the command sets for the runner (the target, a data tool's mode; an
// output path is not a target) and the test selection (--grep, --project, file:line). The env: PowerShell `$env:X=` and bash
// `export X=` in the segments up to the runner, and the `X=v` prefix of the runner's own segment; a plain shell variable is not env.
const ENV_SET = /(?:\$env:|\bexport\s+)([A-Z][A-Z0-9_]*)\s*=\s*("[^"]*"|'[^']*'|[^\s;]+)/g;
const PREFIX_ENV = /^\s*((?:[A-Z][A-Z0-9_]*=(?:"[^"]*"|'[^']*'|\S+)\s+)+)/;
const NOT_TARGET = /OUT|LOG|REPORT|RESULT|TRACE|FACTS|DIR$/;
const SELECT = /--(?:grep(?:-invert)?|project)(?:[= ]|['"],\s*['"])\s*("[^"]*"|'[^']*'|[^\s'",]+)|\s-g\s+("[^"]*"|'[^']*'|[^\s'",]+)|\.spec\.[tj]sx?:\d+(?::\d+)?/g;
/** The key's selection part: env set before the runner (an env set after it serves another tool) and the test selection. */
function selectionOf(cmd, segs) {
  const all = splitCmd(unbody(cmd)); const first = all.findIndex((g) => runSegs(doing(g)).length);
  const upTo = (first < 0 ? all : all.slice(0, first + 1)).join(' ; ');
  const prefixes = segs.map((g) => PREFIX_ENV.exec(g)?.[1] ?? '').join(' ');
  const env = [...upTo.matchAll(ENV_SET), ...prefixes.matchAll(/([A-Z][A-Z0-9_]*)=("[^"]*"|'[^']*'|\S+)/g)].filter((m) => !NOT_TARGET.test(m[1])).map((m) => m[1] + '=' + m[2].replace(/^['"]|['"]$/g, ''));
  const sel = segs.flatMap((g) => [...g.matchAll(SELECT)].map((m) => m[0].replace(/['",]/g, ' ').replace(/[= ]+/, '=').replace(/\s+/g, ' ').trim()));
  return [...new Set([...env, ...sel])].sort().join(' ');
}
// A run's result, from its tool output: the runner's summary lines (Playwright's `  N failed` / `  N passed` alone on a line, or a
// kit summary's `passed X, failed Y`), and the exit code the agent echoed for the runner (`exit 1`, `exit=1`), which decides
// whatever counts another command printed. The harness's own `Exit code N` covers the whole call (a trailing grep), so it
// counts only when no summary shows. The signature is the first failing test and error line; with neither there is none, and
// the same-failure check skips the run. Line anchors use [ \t]* so a long output of blank lines stays linear.
function outcomeOf(text) {
  const t = String(text ?? '');
  // interrupted and timed-out tests count as failed
  const failed = +(/^[ \t]*(\d+)[ \t]+(?:failed|interrupted|timed ?out)\b/im.exec(t)?.[1] ?? /\bpassed[:=]?[ \t]+\d+,[ \t]*failed[:=]?[ \t]+(\d+)/.exec(t)?.[1] ?? 0);
  const passed = +(/^[ \t]*(\d+)[ \t]+passed\b/m.exec(t)?.[1] ?? /\bpassed[:=]?[ \t]+(\d+),[ \t]*failed/.exec(t)?.[1] ?? 0);
  const echoed = /^[ \t]*exit[ \t]*[=:]?[ \t]*(\d+)\b/m.exec(t); const harness = /^Exit code (\d+)/m.exec(t);
  const status = echoed ? (+echoed[1] ? 'fail' : failed ? 'fail' : 'pass')
    : failed ? 'fail' : passed ? 'pass' : harness && +harness[1] ? 'fail' : null;
  const failLines = t.match(/^[ \t]*(?:✘|×|\d+\))[ \t].*$/gm) ?? [];
  const title = failLines[0] ?? ''; const err = /^[ \t]*(?:Error|TimeoutError)\b.*$/m.exec(t)?.[0] ?? '';
  const sig = title || err ? title.replace(/\(\d+(?:\.\d+)?m?s\)/g, '').replace(/^[ \t]*(?:✘|×)[ \t]*\d+[ \t]*/, '').trim() + ' | ' + err.trim() : null;
  return { status, failed, passed, failedSpecs: specsIn(failLines.join('\n').replace(/(\.spec\.[tj]sx?):\d+(?::\d+)?/g, '$1')), sig };
}
const resultText = (c) => (Array.isArray(c) ? c.map((x) => x?.text ?? '').join('\n') : String(c ?? ''));
const parse = (r) => { if (typeof r !== 'string') return r; if (!r.includes('"tool_use"')) return null; try { return JSON.parse(r); } catch { return null; } };
const isShell = (c) => c.name === 'Bash' || c.name === 'PowerShell';
const cut = (s, n = 70) => { const t = String(s).replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const base = (p) => String(p).split(/[\\/]/).pop();
const at = (c) => `${c.label}#${c.n}`;
const specsIn = (text) => [...new Set((String(text).match(SPEC_FILE) || []).map(base))].filter((s) => SPEC_EXT.test(s) && !TEMPLATE_NAME.test(s));

/** The proof batches of a run's evidence/proof-batches.jsonl: [{ id, kind, ts, specs }], oldest first. verify.mjs keys a batch's
 *  `specs` by path (an object) and repeats a line with the same id when a final batch is completed by the suite (the later line
 *  replaces the earlier); a list of paths and a single `spec` are read too. */
export function batchesOf(text) {
  const byId = new Map(); let k = 0;
  for (const l of String(text ?? '').split('\n')) {
    try {
      const e = JSON.parse(l);
      const listed = Array.isArray(e.specs) ? e.specs : Object.keys(e.specs ?? {});
      const specs = [...listed, ...(e.spec ? [e.spec] : [])].flatMap((s) => specsIn(String(s)));
      if (specs.length) byId.set(typeof e.id === 'string' ? e.id : `#${k++}`, { id: e.id ?? null, repo: e.repo ?? null, kind: e.kind ?? null, ts: String(e.ts ?? ''), specs });
    } catch { /* not a record */ }
  }
  return [...byId.values()];
}

/** The specs a proof batch runs: the files named by --e2e and --specs when readable, else none (merge() then tries the batch records). */
function listedSpecs(run, opts) {
  const names = [];
  for (const m of run.matchAll(/--(?:e2e|specs)\s+["']?([^\s"']+)/g)) {
    let text = null;
    try { text = opts.readFile?.(m[1]) ?? null; } catch { text = null; }
    if (text !== null) names.push(...specsIn(text));
  }
  return [...new Set(names)];
}

/** The tool calls of one agent, in order, each { agent, label, n (1-based), ts, name, input, text, run, e2e, final, specs, file }. */
function callsOf(a, order, opts = {}) {
  const out = []; const seen = new Set(); let n = 0;
  const results = new Map(); // tool_use id -> its output text, for a run's outcome
  for (const raw of a.records || []) {
    let r = raw;
    if (typeof raw === 'string') { if (!raw.includes('"tool_result"')) continue; try { r = JSON.parse(raw); } catch { continue; } }
    for (const b of Array.isArray(r?.message?.content) ? r.message.content : []) if (b?.type === 'tool_result' && b.tool_use_id) results.set(b.tool_use_id, resultText(b.content));
  }
  for (const raw of a.records || []) {
    const r = parse(raw);
    const content = r?.message?.content;
    if (!Array.isArray(content)) continue;
    for (const b of content) {
      if (b?.type !== 'tool_use' || seen.has(b.id)) continue;
      if (b.id) seen.add(b.id);
      const input = b.input || {};
      const shell = isShell({ name: b.name });
      const text = shell ? String(input.command ?? '') : JSON.stringify(input).slice(0, 4000);
      const run = shell ? doing(text) : '';
      const verify = shell && VERIFY_CALL.test(run) && BATCH_FLAG.test(run);
      const repo = verify ? /--repo\s+["']?([^\s"']+)/.exec(run)?.[1] ?? null : null;
      const expanded = shell && !verify ? doing(expandVars(text)) : '';
      const segs = expanded ? runSegs(expanded) : [];
      // a runner that names its spec through a loop variable (`for s in a.spec.ts b.spec.ts; do ... "$s"`) runs the specs the
      // command lists outside its readers
      const specs = verify ? listedSpecs(run, opts) : segs.length ? (specsIn(segs.join(' ; ')).length ? specsIn(segs.join(' ; ')) : specsIn(expanded)) : [];
      const e2e = shell && (verify || segs.length > 0);
      out.push({ agent: a.id, label: a.label || a.id, order, n: ++n, ts: r.timestamp || '', name: b.name, input, text, run, verify, repo, e2e, final: verify && /--final\b/.test(run), specs, sel: e2e && !verify ? selectionOf(text, segs) : '', outcome: e2e ? outcomeOf(results.get(b.id)) : null, file: input.file_path ?? input.notebook_path ?? '' });
    }
  }
  return out;
}

/** Every call of every agent in time order (ties keep agent, then call order). Each proof batch call is paired with the record of the
 *  run's proof-batches file written between it and the next batch call (by order when a timestamp is missing): the record gives the
 *  specs it ran and whether it was the final batch; the call's own list file is the fallback. */
function merge(agents, opts = {}) {
  const all = agents.flatMap((a, i) => callsOf(a, i, opts));
  all.sort((x, y) => (x.ts && y.ts && x.ts !== y.ts ? (x.ts < y.ts ? -1 : 1) : x.order - y.order || x.n - y.n));
  const calls = all.filter((c) => c.verify);
  const records = opts.batches ?? [];
  const repos = new Set(records.map((r) => r.repo).filter(Boolean));
  const used = new Set();
  // Each record goes to the latest unused batch call of its repository that started before it was written (by order when a
  // timestamp is missing). A call naming no --repo matches a record only when the run has one repository.
  for (const r of records) {
    const fits = calls.filter((c) => !used.has(c) && (!r.repo || (c.repo ? c.repo === r.repo : repos.size <= 1)) && (!(c.ts && r.ts) || c.ts <= r.ts));
    const c = r.ts ? fits.findLast((x) => x.ts) ?? fits[0] : fits[0];
    if (!c) continue;
    used.add(c);
    c.specs = r.specs;
    if (r.kind === 'final') c.final = true;
  }
  return all;
}

const isE2e = (c) => c.e2e;
const isCode = (f) => CODE_EXT.test(f) && !NOT_CODE_DIR.test(f) && !SPEC_EXT.test(f);
/** The files a shell call writes: a redirect, tee, Set-Content, Out-File or Add-Content target. */
function shellWrites(c) {
  if (!isShell(c)) return [];
  return SHELL_WRITE.flatMap((rx) => [...c.text.matchAll(rx)].map((m) => m[1]));
}
/** The specs a call writes: Edit/Write of a spec file, or a shell write into one. */
function specWrites(c) {
  if (EDIT_TOOLS.has(c.name)) return SPEC_EXT.test(c.file) ? [base(c.file)] : [];
  return [...new Set(shellWrites(c).filter((f) => SPEC_EXT.test(f)).map(base))].filter((s) => !TEMPLATE_NAME.test(s));
}

// A script that writes files (node -e, a node heredoc, a PowerShell write): the specs it names get a new version; a code file it
// names, or a target it does not name (a variable), changes the shared state, since the walk cannot tell what it wrote.
const SCRIPT_WRITE = /\b(?:writeFileSync|appendFileSync|writeFile|copyFileSync|renameSync|unlinkSync)\b|\[IO\.File\]::Write/;
const CODE_PATH = /[\w$.\\/-]+\.(?:tsx?|jsx?|mjs|cjs|css|scss|less|graphql|gql|html|vue)\b/g;
const BROWSER_WRITE = /^mcp__.*browser.*(?:click|type|fill|select_option|press_key|drag|drop|file_upload|run_code|evaluate|handle_dialog)/i;
// A server start changes what a spec runs against (a base/HEAD swap starts the other build); a stop alone (killing one's own hung
// run) does not.
const SERVER_START = new RegExp(STACK_WORK.source.replace(/\|\\bStop-Process\\b|\|\\btaskkill\\b/g, ''));
function scriptWrites(c) {
  if (!isShell(c)) return null;
  // in a call that also runs the runner, only a write before the runner changes what it runs; readers (a grep for
  // writeFileSync) are not writes
  let text = c.text;
  if (c.e2e) { const all = splitCmd(unbody(text)); const i = all.findIndex((g) => runSegs(doing(g)).length); text = i > 0 ? all.slice(0, i).join('\n') : ''; }
  text = splitCmd(text).filter((s) => s.trim() && !READER.test(s)).join('\n');
  if (!SCRIPT_WRITE.test(text)) return null;
  const specs = specsIn(text); const code = (text.match(CODE_PATH) || []).filter(isCode);
  return { specs, shared: code.length > 0 || specs.length === 0 };
}

/** Walk the calls once, tagging each with the shared code state and the version of every spec at that moment. A stack start or
 *  stop changes the state too: the build or target the specs run against may have changed. */
function walk(calls) {
  let state = 0; const ver = {};
  return calls.map((c) => {
    for (const s of specWrites(c)) ver[s] = (ver[s] || 0) + 1;
    const w = scriptWrites(c);
    if (w) { for (const s of w.specs) ver[s] = (ver[s] || 0) + 1; if (w.shared) state++; }
    if (isShell(c) && !c.e2e && SERVER_START.test(c.run)) state++;
    if (BROWSER_WRITE.test(c.name)) state++; // a click or a fill in the browser tool can change the data a spec reads
    if (EDIT_TOOLS.has(c.name) && isCode(c.file)) state++;
    else if (isShell(c) && (TREE_MOVE.test(c.run) || shellWrites(c).some(isCode))) state++;
    return { c, state, ver: { ...ver } };
  });
}

/** 1. Specs run again at an unchanged state. A run in the final batch (`verify.mjs checks --final`) is the one proof of the whole set and is never a rerun. */
export function specReruns(agents, opts = {}) {
  const steps = walk(merge(agents, opts));
  const groups = new Map(); const runsBy = new Map();
  for (const { c, state, ver } of steps) {
    if (!isE2e(c)) continue;
    for (const s of c.specs) {
      runsBy.set(s, (runsBy.get(s) || 0) + 1);
      if (c.final) continue;
      const key = `${s}|${state}|${ver[s] || 0}|${c.sel ?? ''}`;
      const g = groups.get(key) || { spec: s, runs: [] };
      g.runs.push(c); groups.set(key, g);
    }
  }
  const per = new Map();
  for (const g of groups.values()) {
    const reruns = g.runs.length - 1;
    if (reruns <= 0) continue;
    const p = per.get(g.spec) || { spec: g.spec, runs: runsBy.get(g.spec), reruns: 0, at: at(g.runs[1]) };
    p.reruns += reruns; per.set(g.spec, p);
  }
  // Real faults, read from the runs' output (a run whose output shows no counts is skipped):
  // - green after a fail: the spec failed, then passed with nothing changed, and the pass was kept, though a fail then a pass
  //   with no change is a flaky spec (ac-verify §1). A run of several specs fails for a spec its failed-test lines name.
  // - same failure: after a change, the spec's next run (same selection) fails with the same first failed test and error, which
  //   is a gap at once (qa.md, "the same failure twice after a named change"); past_same_failure: a third run kept going. Two
  //   identical fails with nothing changed are a blind rerun, already counted in the reruns.
  const failsFor = (c, s) => c.outcome?.status === 'fail' && (c.specs.length === 1 || c.outcome.failedSpecs.includes(s));
  const green_after_fail = []; const same_failure = []; const past_same_failure = [];
  for (const g of groups.values()) for (let i = 1; i < g.runs.length; i++) {
    const prev = g.runs[i - 1]; const cur = g.runs[i];
    if (failsFor(prev, g.spec) && cur.outcome?.status === 'pass' && cur.specs.length === 1) green_after_fail.push({ spec: g.spec, at: at(cur) });
  }
  const lastBy = new Map();
  for (const { c, state, ver } of steps) {
    if (!isE2e(c) || c.final || c.specs.length !== 1 || !c.outcome?.status) continue;
    const k = `${c.specs[0]}|${c.sel ?? ''}`; const last = lastBy.get(k); const at_ = `${state}|${ver[c.specs[0]] || 0}`;
    const sameSig = !!last && last.c.outcome.status === 'fail' && c.outcome.status === 'fail' && c.outcome.sig !== null && last.c.outcome.sig === c.outcome.sig;
    const same = sameSig && last.at_ !== at_; // a blind rerun with the same failure keeps the streak but is not counted here
    const streak = same ? last.streak + 1 : sameSig ? last.streak : 1;
    if (same && streak === 2) same_failure.push({ spec: c.specs[0], at: at(c) });
    if (same && streak === 3) past_same_failure.push({ spec: c.specs[0], at: at(c) });
    lastBy.set(k, { c, streak, at_ });
  }
  const specs = [...runsBy].map(([spec, runs]) => per.get(spec) || { spec, runs, reruns: 0, at: null }).sort((a, b) => b.reruns - a.reruns || b.runs - a.runs);
  return { total: specs.reduce((s, x) => s + x.reruns, 0), specs, green_after_fail, same_failure, past_same_failure };
}

const isProbeName = (spec) => spec.toLowerCase().replace(SPEC_EXT, '').split(/[^a-z0-9]+/).some((t) => PROBE_TOKENS.has(t));

/** 2. Probe specs: throwaway specs named like a probe (by name token, not substring), written or run. */
export function probeSpecs(agents, opts = {}) {
  const by = new Map();
  for (const c of merge(agents, opts)) {
    for (const s of specWrites(c)) if (isProbeName(s)) { const p = by.get(s) || { spec: s, runs: 0, by: c.label, at: at(c) }; by.set(s, p); }
    if (isE2e(c)) for (const s of c.specs) if (isProbeName(s)) { const p = by.get(s) || { spec: s, runs: 0, by: c.label, at: at(c) }; p.runs++; by.set(s, p); }
  }
  return { specs: [...by.values()].sort((a, b) => b.runs - a.runs) };
}

const touchesTests = (calls) => calls.some((c) => (c.e2e && (c.specs.length || c.verify)) || /^mcp__.*(?:browser|playwright)/i.test(c.name));

/** 3. Stack or login work. Candidates are the main thread (the run contract lets it start the stack) and every tests agent; the first of them
 *  to do it owns it, and each other agent that does it again is rediscovery. Checking a port is counted apart (`ports`) and is not stack work. */
export function stackLoginWork(agents, opts = {}) {
  const by = new Map(); const ports = new Map(); let firstId = null;
  const candidates = new Set(agents.filter((a, i) => a.id === 'main' || touchesTests(callsOf(a, i, opts))).map((a) => a.id));
  for (const c of merge(agents, opts)) {
    if (!candidates.has(c.agent)) continue;
    if (isShell(c) && PORT_PROBE.test(c.run)) ports.set(c.agent, (ports.get(c.agent) || 0) + 1);
    const stack = isShell(c) && STACK_WORK.test(c.run);
    const login = (isShell(c) || /run_code|evaluate/.test(c.name)) && LOGIN_WORK.test(c.run || c.text);
    if (!stack && !login) continue;
    const a = by.get(c.agent) || { id: c.agent, agent: c.label, stack: 0, login: 0, ports: 0, at: at(c) };
    if (stack) a.stack++;
    if (login) a.login++;
    by.set(c.agent, a);
    firstId ??= c.agent;
  }
  const list = [...by.values()];
  for (const a of list) a.ports = ports.get(a.id) || 0;
  const first = by.get(firstId)?.agent ?? null;
  const others = list.filter((a) => a.id !== firstId);
  return { first, agents: list, others, rediscovered: others.length > 0 };
}

const IGNORED_TOOLS = new Set(['ToolSearch', 'TodoWrite', 'TaskCreate', 'TaskUpdate']);
const CONTRACT_FILE = /(?:playbooks[\\/](?:_shared|shared)[\\/]qa\.md|qa-brief)/;
const isBrief = (c) => (isShell(c) && (BRIEF.test(c.run) || /areas[\\/][\w-]+\.md/.test(c.text))) || (c.name === 'Read' && AREA_FILE.test(c.file));
const isSourceRead = (c) => c.name === 'Read' && CODE_EXT.test(c.file) && !NOT_CODE_DIR.test(c.file) && !CONTRACT_FILE.test(c.file);

/** 5. For each tests agent, where its first area brief came in (1-based call number), null when it never did.
 *  Flagged (never the main thread): a spec run, a browser call or a source read came before the brief. ToolSearch, TodoWrite and the contract files do not count. */
export function firstReads(agents, opts = {}) {
  const out = []; const flagged = [];
  agents.forEach((a, i) => {
    const calls = callsOf(a, i, opts);
    if (!touchesTests(calls)) return;
    const k = calls.findIndex(isBrief);
    const head = k < 0 ? calls : calls.slice(0, k);
    const early = head.find((c) => !IGNORED_TOOLS.has(c.name) && !CONTRACT_FILE.test(c.file) && (c.e2e || /^mcp__.*(?:browser|playwright)/i.test(c.name) || isSourceRead(c)));
    const label = a.label || a.id;
    out.push({ agent: label, brief_at: k < 0 ? null : k + 1, first: calls.slice(0, 3).map((c) => cut(isShell(c) ? c.text : `${c.name} ${c.file}`, 50)) });
    if (early && a.id !== 'main') flagged.push(label);
  });
  return { agents: out, flagged };
}

/** 6. Unit-test runs before the first e2e batch: all, whole-suite (no file named), and repeats of one command at an unchanged state. */
export function earlyUnitRuns(agents, opts = {}) {
  const steps = walk(merge(agents, opts));
  const firstE2e = steps.find(({ c }) => isE2e(c));
  const seen = new Set(); let runs = 0; let whole = 0; let repeats = 0;
  for (const { c, state } of steps) {
    if (firstE2e && c === firstE2e.c) break;
    if (!isShell(c) || !UNIT_RUN.test(c.run) || c.e2e) continue;
    runs++;
    if (!UNIT_SCOPED.test(c.run)) whole++;
    const key = `${state}|${c.text.replace(/\s+/g, ' ').trim()}`;
    if (seen.has(key)) repeats++; seen.add(key);
  }
  return { runs, whole_suite: whole, repeats, first_e2e: firstE2e ? at(firstE2e.c) : null };
}

const isReviewDispatch = (c) => (c.name === 'Agent' || c.name === 'Task') && (/review/i.test(String(c.input.subagent_type ?? '')) || /review/i.test(String(c.input.description ?? '')));

/** 7. Review rounds in the tests phase: reviews dispatched after the first e2e batch, and the same from the ledger's review lines. */
export function testsPhaseReviews(agents, ledger = [], opts = {}) {
  const calls = merge(agents, opts);
  const firstE2e = calls.find(isE2e);
  const reviews = calls.filter(isReviewDispatch);
  const after = firstE2e ? reviews.filter((c) => c.ts > firstE2e.ts || (c.ts === firstE2e.ts && c.order > firstE2e.order)) : [];
  const rounds = ledger.filter((e) => e?.kind === 'review');
  const out = { total: reviews.length, after_first_e2e: after.length, at: after.map(at) };
  if (rounds.length) {
    out.ledger_total = rounds.length;
    out.ledger_after_first_e2e = firstE2e ? rounds.filter((e) => String(e.ts) > firstE2e.ts).length : 0;
  }
  return out;
}

// --- 4. facts in the run's records with no line in the kit ---------------------------------------------------------

const STOP = new Set(['that', 'this', 'with', 'from', 'when', 'then', 'will', 'only', 'never', 'which', 'there', 'their', 'about', 'after', 'before', 'where', 'while', 'would', 'should', 'could', 'because', 'every']);
function tokens(text) {
  const t = String(text).toLowerCase().match(/[a-z0-9_][a-z0-9_.:/@$#-]*[a-z0-9_]/g) || [];
  return [...new Set(t.filter((w) => !STOP.has(w) && (w.length >= 5 || /[\d_./:@$#-]/.test(w))))];
}
const KIT_WORDS = /\b(?:trap|recipe|how to|start with|env var|port|login|locator|data-testid|run one)\b/i;

/** The facts of a kit area file: a "- " bullet followed by an indented "  proved:" or "  observed:" line. */
export function kitFacts(text) {
  const lines = String(text).split(/\r?\n/); const out = [];
  lines.forEach((l, i) => { if (/^- /.test(l) && /^\s+(?:proved|observed):/.test(lines[i + 1] ?? '')) out.push(`${l.slice(2)} ${lines[i + 1].trim()}`); });
  return out;
}

/** Bullet facts of the run's records ({ file, text }): every bullet of a kit card, the trap/recipe/locator bullets of any other file. */
function recordFacts(records) {
  const out = [];
  for (const { file, text } of records) {
    const card = /kit-card/i.test(file);
    String(text).split(/\r?\n/).forEach((l, i) => {
      const m = /^\s*[-*] (.{20,})$/.exec(l);
      if (m && (card || KIT_WORDS.test(m[1]))) out.push({ file, line: i + 1, fact: m[1] });
    });
  }
  return out;
}

/** 4. Facts in the run's records that no proven kit line carries: at least half of a fact's distinctive tokens must appear in the kit's fact lines. */
export function unlandedFacts(records, kit) {
  const have = new Set(kit.flatMap(tokens));
  const facts = recordFacts(records).filter((f) => tokens(f.fact).length >= 3);
  const unlanded = facts.filter((f) => { const t = tokens(f.fact); return t.filter((w) => have.has(w)).length / t.length < 0.5; })
    .map((f) => ({ file: f.file, line: f.line, fact: cut(f.fact, 110) }));
  return { facts: facts.length, landed: facts.length - unlanded.length, unlanded };
}

// --- the report -------------------------------------------------------------------------------------------------

/** All signals for a set of agents ({ id, label, records }); null when no test activity shows. `ledger`: review lines; `files`: run records; `kit`: area file texts. */
export function testsSignals({ agents, ledger = [], files = null, kit = null, readFile, batches = [] }) {
  const opts = { readFile, batches };
  const all = merge(agents, opts);
  const active = all.some((c) => isE2e(c) || specWrites(c).length || (isShell(c) && UNIT_RUN.test(c.run)));
  if (!active) return null;
  const out = {
    e2e: all.filter(isE2e).length,
    spec_reruns: specReruns(agents, opts), probe_specs: probeSpecs(agents, opts), stack_login: stackLoginWork(agents, opts),
    first_reads: firstReads(agents, opts), early_unit: earlyUnitRuns(agents, opts), reviews: testsPhaseReviews(agents, ledger, opts),
  };
  if (files) out.unlanded = kit ? unlandedFacts(files, kit.flatMap(kitFacts)) : { skipped: 'no kit given' };
  return out;
}

/** The report as lines: each signal with its count and where to look. */
export function formatSignals(s) {
  const r = s.spec_reruns; const p = s.probe_specs; const k = s.stack_login; const f = s.first_reads; const u = s.early_unit; const v = s.reviews;
  const lines = [
    `spec reruns at an unchanged state (outside the final batch): ${r.total}${r.specs.filter((x) => x.reruns).slice(0, 6).map((x) => `\n  ${x.spec} ran ${x.runs}x, ${x.reruns} rerun(s), first at ${x.at}`).join('')}`,
    `green after a fail with nothing changed: ${r.green_after_fail.length}${r.green_after_fail.slice(0, 6).map((x) => `\n  ${x.spec} at ${x.at}`).join('')}`,
    `same failure twice (a gap at once): ${r.same_failure.length}, kept running after it: ${r.past_same_failure.length}${r.past_same_failure.slice(0, 6).map((x) => `\n  ${x.spec} at ${x.at}`).join('')}`,
    `probe specs: ${p.specs.length}${p.specs.slice(0, 6).map((x) => `\n  ${x.spec} ran ${x.runs}x, written by ${x.by} at ${x.at}`).join('')}`,
    `stack/login work by an agent other than the first (${k.first ?? 'none'}): ${k.others.length}${k.others.map((x) => `\n  ${x.agent}: stack ${x.stack}, login ${x.login}, port checks ${x.ports}, first at ${x.at}`).join('')}`,
    `first reads not an area brief: ${f.flagged.length} of ${f.agents.length} tests agent(s)${f.agents.filter((x) => f.flagged.includes(x.agent)).slice(0, 6).map((x) => `\n  ${x.agent}: brief at call ${x.brief_at ?? 'never'}; first: ${x.first.join(' | ')}`).join('')}`,
    `unit runs before the first e2e batch: ${u.runs} (whole suite ${u.whole_suite}, repeated at an unchanged state ${u.repeats}; first e2e at ${u.first_e2e ?? 'none'})`,
    `review rounds in the tests phase: ${v.after_first_e2e} of ${v.total} review dispatch(es)${v.ledger_total !== undefined ? `; ledger ${v.ledger_after_first_e2e} of ${v.ledger_total} round(s)` : ''}`,
  ];
  if (s.unlanded?.skipped) lines.push(`facts in the run's records with no proven kit line: ${s.unlanded.skipped} (pass --kit <kit worktree with areas/>)`);
  else if (s.unlanded) lines.push(`facts in the run's records with no proven kit line: ${s.unlanded.unlanded.length} of ${s.unlanded.facts}${s.unlanded.unlanded.slice(0, 6).map((x) => `\n  ${x.file}:${x.line} ${x.fact}`).join('')}`);
  return lines;
}

/** Agents from stream-json output (the SDK's print mode), where a subagent's messages carry the id of the Agent call that launched it. */
export function agentsFromStream(records) {
  const recs = records.map((r) => (typeof r === 'string' ? (r.trim() ? (() => { try { return JSON.parse(r); } catch { return null; } })() : null) : r)).filter(Boolean);
  const labels = new Map();
  for (const r of recs) for (const b of r.message?.content || []) if (b?.type === 'tool_use' && (b.name === 'Agent' || b.name === 'Task')) labels.set(b.id, cut(b.input?.description || b.input?.subagent_type || 'agent', 40));
  const by = new Map([[null, { id: 'main', label: 'main', records: [] }]]);
  for (const r of recs) {
    if (r.type !== 'assistant') continue;
    const k = r.parent_tool_use_id ?? null;
    if (!by.has(k)) by.set(k, { id: k, label: labels.get(k) ?? String(k), records: [] });
    by.get(k).records.push(r);
  }
  return [...by.values()];
}

/** The digest's compact form: counts and short evidence, no free text. */
export function digestSignals(s) {
  if (!s || !s.e2e) return undefined; // the digest carries them only when e2e ran
  return {
    spec_reruns: s.spec_reruns.total,
    green_after_fail: s.spec_reruns.green_after_fail.length,
    same_failure: s.spec_reruns.same_failure.length,
    past_same_failure: s.spec_reruns.past_same_failure.length,
    spec_reruns_top: s.spec_reruns.specs.filter((x) => x.reruns).slice(0, 5).map((x) => `${x.spec} x${x.runs}`),
    probe_specs: s.probe_specs.specs.slice(0, 5).map((x) => `${x.spec} x${x.runs}`),
    stack_login_agents: s.stack_login.agents.length,
    stack_login_rediscovered: s.stack_login.others.map((x) => x.agent).slice(0, 5),
    first_reads_flagged: s.first_reads.flagged.slice(0, 5),
    tests_agents: s.first_reads.agents.length,
    first_reads_flagged_n: s.first_reads.flagged.length,
    stack_login_others_n: s.stack_login.others.length,
    unit_runs_before_e2e: s.early_unit.runs,
    unit_runs_repeated: s.early_unit.repeats,
    review_rounds_after_e2e: s.reviews.after_first_e2e,
  };
}

// --- plan 082: the final verification's own signals --------------------------------------------------------------------
// Read from a run's ledger and evidence/proof-batches.jsonl only. They REPORT repeated work; nothing refuses a call. A repeat
// can be right (a fix moved the commit), so each count says what stood still, and the audit reads them against the run.

const HEX = /\b[0-9a-f]{12,40}\b/;
const STACK_START = /\bnx\s+run\s+[\w:-]+:(?:start|serve)\b|\bnpm\s+(?:run\s+)?(?:start|dev|serve)\b|\bdev server\b/i;

/** The proof batches of a run: one record per id, the later line replacing the earlier (verify.mjs completes a final batch by a second line). */
export function batchRecordsOf(text) {
  const byId = new Map();
  for (const l of String(text ?? '').split('\n')) {
    try { const e = JSON.parse(l); if (e && typeof e.id === 'string') byId.set(e.id, e); } catch { /* not a record */ }
  }
  return [...byId.values()];
}

// What these signals read exists only for runs that called verify.mjs: its `suite` process lines and proof-batches.jsonl.
export const VERIFICATION_NOTE = 'read from verify.mjs process lines and the proof-batches record: not available for runs after plan 099 (no verify.mjs, no record), where every count here is zero or null, which is not a measure; spec_reruns and the other tests_signals read the transcript and cover those runs';
/** Repeated work in the final verification, or null when the run has none of its records. */
export function verificationSignals({ ledger = [], batches = [] }) {
  const procs = ledger.filter((e) => e.kind === 'process' && e.event === 'started');
  const suites = procs.filter((e) => /verify\.mjs\s+suite\b/.test(e.command ?? ''));
  const stacks = procs.filter((e) => STACK_START.test(e.command ?? '') && !/verify\.mjs/.test(e.command ?? ''));
  const finals = batches.filter((b) => b.kind === 'final');
  if (!suites.length && !stacks.length && !batches.length) return null;
  const perSha = new Map();
  for (const e of suites) { const sha = e.command.match(HEX)?.[0]; if (sha) perSha.set(sha.slice(0, 12), (perSha.get(sha.slice(0, 12)) ?? 0) + 1); }
  const again = [...perSha].filter(([, n]) => n > 1);
  // A final batch repeats the one before it when the commit's tree, the working-tree changes and the kit's state are the same and
  // that earlier batch had no failing spec: the second run could learn nothing new.
  const failing = (b) => Object.values(b.specs ?? {}).some((s) => s.status !== 'pass');
  let repeats = 0;
  finals.forEach((b, i) => {
    const p = finals.slice(0, i).reverse().find((x) => x.repo === b.repo);
    if (p && p.tree && p.tree !== 'unknown' && p.tree === b.tree && p.fp === b.fp && (p.kitState ?? null) === (b.kitState ?? null) && !failing(p)) repeats += 1;
  });
  const specs = batches.flatMap((b) => Object.values(b.specs ?? {}));
  const trees = new Set(stacks.map((e) => e.command.match(HEX)?.[0]?.slice(0, 12)).filter(Boolean));
  return {
    suite_reruns: { runs: suites.length, reruns: again.reduce((n, [, c]) => n + c - 1, 0), at: again.map(([sha]) => sha) },
    final_batches: { total: finals.length, same_state_repeats: repeats },
    infra_specs: specs.filter((s) => s.infra).length,
    flaky_specs: batches.reduce((n, b) => n + (b.flaky ?? []).length, 0),
    cold_stack_starts: { total: stacks.length, trees: trees.size },
    note: VERIFICATION_NOTE,
  };
}

/** The signals as lines, each with what to look at. */
export function formatVerification(s) {
  const r = s.suite_reruns; const f = s.final_batches; const c = s.cold_stack_starts;
  return [
    `full suite runs at an unchanged commit: ${r.reruns} rerun(s) in ${r.runs} run(s)${r.at.length ? ` (at ${r.at.join(', ')})` : ''}`,
    `final batches: ${f.total}, repeated at an unchanged state: ${f.same_state_repeats}`,
    `specs failed by the command, not the spec (infra): ${s.infra_specs}; flaky: ${s.flaky_specs}`,
    `dev server starts: ${c.total} (${c.trees} tree(s) named in their lines)`,
    `note: ${s.note ?? VERIFICATION_NOTE}`,
  ];
}
