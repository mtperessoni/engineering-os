// browser-use: an audit of whether screen work went through the browser tool, read from a session's transcripts (plan
// 071, [R-TEST-05]). A report, never a stop: nothing calls it during a run (the owner, 2026-12-07: the agent starts with
// the tool and asks the owner when it cannot; no check blocks the run). Facts are derived, never self-reported
// ([R-ART-02]): a `browser: used` line counts only when the tool's own result shows a page. Read-only; built-ins only.
//   node tools/run-state/browser-use.mjs <session id | transcript.jsonl> [--since <ISO time>]   print the findings
//   browserFacts(records)                      pages reached, specs written, spec runs, browser tool calls, the label
//   browserProblems(facts, who, {ownerAllowed}) the findings for one agent, as sentences
//   sessionBrowserProblems(sessionFile, since, {ownerAllowed})  the main thread and each subagent touched since `since`
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findSessionFile } from '../lib/owner-words.mjs';
import { checkKindOf } from '../lib/check-shapes.mjs';
import { readMachineList, absentNote } from '../lib/machine-lists.mjs';

// A browser tool of any MCP server: its calls are named `browser_<action>` (`mcp__<server>__browser_navigate`). A machine's own
// spec folders and runner commands are rows of <Vault>/local/scan-signatures.txt (`specdir`, `specrun`); without it the first
// read says so once, and only the generic shapes count.
const BROWSER_TOOL = /^mcp__[\w-]+__browser_/;
const SIG = { specdir: [], specrun: [] };
let SIG_ABSENT = null;
/** The machine's rows from the text of its list (null: absent); a bad row is skipped. */
export function useBrowserSignatures(text, { warn } = {}) {
  SIG.specdir = []; SIG.specrun = [];
  SIG_ABSENT = text === null || text === undefined ? absentNote('scan-signatures.txt', warn) : null;
  for (const l of String(text ?? '').split(/\r?\n/)) {
    const [kind, ...rest] = l.split('\t'); const v = rest.join('\t').trim();
    if (!Object.hasOwn(SIG, kind) || !v) continue;
    try { SIG[kind].push(new RegExp(kind === 'specdir' ? `(^|[\\\\/])${v}[\\\\/]` : `^(?:rtk\\s+)?(?:\\w+=\\S*\\s+)*(?:${v})`, 'i')); } catch { /* a bad row is skipped */ }
  }
}
useBrowserSignatures(readMachineList('scan-signatures.txt'));
const PAGE = /Page URL: (\S+)/g;
const REAL_PAGE = /^https?:\/\//;
// A browser spec drives a page; an API-only spec, a backend's unit test or supertest e2e named `.spec.ts`, does not.
// Read from the test callback's fixtures (`async ({ page })`, the kit's `async ({ user, app })`); a fragment that shows
// no fixture list counts by a page call, or by living in a browser spec folder.
const SPEC = /\.spec\.[cm]?[jt]sx?$/i;
const SPEC_DIR = { test: (file) => /(^|[\\/])(e2e-kit|specs|browser-tests?)[\\/]/i.test(file) || SIG.specdir.some((re) => re.test(file)) };
const PAGE_FIXTURES = new Set(['page', 'app', 'user', 'context', 'browser']);
const PAGE_CALL = /\bpage\.(goto|getBy\w*|locator|click|fill|waitFor\w*)\b/;
// Only a test callback's fixture list (`async ({ ... })`, `async function ({ ... })`) or a page taken from a helper
// (`const { page } = await asIdentity(...)`); an object literal argument (`mockResolvedValue({ user })`) is no fixture.
const FIXTURE_LIST = /\basync\s*(?:function\s*\w*\s*)?\(\s*\{([^}]*)\}/g;
const PAGE_FROM_HELPER = /\bconst\s*\{[^}]*\bpage\b[^}]*\}\s*=\s*await\s+(?:asIdentity|newPage|\w*[Ll]ogin\w*|\w*[Ss]ession\w*)\(/;
function drivesPage(text, file) {
  const fixtures = [...String(text).matchAll(FIXTURE_LIST)].flatMap((m) => m[1].split(',').map((x) => x.split(':')[0].trim()));
  if (fixtures.some((f) => PAGE_FIXTURES.has(f)) || PAGE_CALL.test(text) || PAGE_FROM_HELPER.test(text)) return true;
  return !fixtures.length && SPEC_DIR.test(file);
}
const SPEC_IN_SHELL = /(?:cat\s*>+|>+|Set-Content\s+(?:-Path\s+)?|Out-File\s+(?:-FilePath\s+)?|tee\s+)\s*["']?([^\s"'|;&>]+\.spec\.[cm]?[jt]sx?)/i;
// A command segment that starts the browser runner, after `cd`, `&&` or env assignments; a script that only names it
// does not. Quoted text is blanked first, so a pattern inside a script (`/<tool> test/`) is no command.
// Generic: a tool given the `test` verb and a spec file under a browser spec folder (not this runtime's own `node --test`; a bare
// `<tool> test:e2e`, or a backend's unit spec outside such a folder, may be no browser work), or a package script named `run` of
// the kit. A machine's runner command without a file, or its own spec folder, is a `specdir` or `specrun` row.
const underSpecDir = (seg) => seg.split(/\s+/).some((t) => /\.spec\.\w+$/.test(t) && SPEC_DIR.test(t));
const SPEC_RUN = { test: (seg) => (checkKindOf(seg) === 'test' && underSpecDir(seg) && !/^(?:rtk\s+)?(?:proxy\s+)?node\s+--test\b/.test(seg)) || /^(?:rtk\s+)?(?:\w+=\S*\s+)*[\w.-]+\s+run\s+run\b/.test(seg) || SIG.specrun.some((re) => re.test(seg)) };
const runsSpec = (cmd) => { SIG_ABSENT?.(); return String(cmd).replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, '""').split(/[;&|\n]+/).some((seg) => SPEC_RUN.test(seg.trim())); };
// The return's own line, at a line start as agents write it (`- browser: used`, `- **browser: used** (specs)`,
// `**Browser:** not used, <reason>`); a sentence that quotes the rule mid-line, or the brief's template line, does not count.
const LABEL = /^[ \t]*(?:[-*][ \t]+)?(?:\*\*|`)?browser:(?:\*\*|`)?[ \t]*(?:\*\*|`)?(used|not used)\b[*`.,:;]*[ \t]*(.*)$/gim;
// A recipe reason names the recipe it followed (method §1), so "no recipe existed" is no recipe.
const RECIPE = /recipes[\\/][\w.\\/-]+\.md/i;
const WRITERS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
const SHELL = new Set(['Bash', 'PowerShell']);
const textOf = (c) => (typeof c === 'string' ? c : (Array.isArray(c) ? c : []).map((b) => b?.text ?? '').join('\n'));
const writtenText = (inp) => [inp.content, inp.new_string, ...(Array.isArray(inp.edits) ? inp.edits.map((e) => e?.new_string) : [])].filter(Boolean).join('\n');

/** What `records` (one agent's, in order) show: pages the browser tool reached, browser spec files written, spec runs,
 *  browser tool calls, and the label of its last text that carries one ({used, reason} or null). */
export function browserFacts(records) {
  const uses = new Map(); const specs = new Set();
  let pages = 0; let runs = 0; let calls = 0; let label = null;
  for (const r of records) {
    const content = Array.isArray(r?.message?.content) ? r.message.content : [];
    for (const b of content) {
      if (b?.type === 'tool_use') {
        uses.set(b.id, b.name);
        const inp = b.input ?? {};
        if (BROWSER_TOOL.test(b.name)) calls++;
        else if (WRITERS.has(b.name) && SPEC.test(String(inp.file_path ?? '')) && drivesPage(writtenText(inp), String(inp.file_path))) specs.add(path.basename(String(inp.file_path)));
        else if (SHELL.has(b.name)) {
          const cmd = String(inp.command ?? '');
          if (runsSpec(cmd)) runs++;
          const m = SPEC_IN_SHELL.exec(cmd);
          if (m && drivesPage(cmd, m[1])) specs.add(path.basename(m[1]));
        }
      } else if (b?.type === 'tool_result' && BROWSER_TOOL.test(uses.get(b.tool_use_id) ?? '') && b.is_error !== true) {
        if ([...textOf(b.content).matchAll(PAGE)].some((m) => REAL_PAGE.test(m[1]))) pages++;
      } else if (b?.type === 'text' && r.type === 'assistant') {
        const all = [...String(b.text ?? '').matchAll(LABEL)].filter((m) => !/browser:.{0,6}(not )?used/i.test(m[2]) && !/<reason>/.test(m[2]));
        if (all.length) { const m = all.at(-1); label = { used: m[1].toLowerCase() === 'used', reason: m[2].replace(/[*`]/g, '').trim() }; }
      }
    }
  }
  return { pages, specs: [...specs], runs, calls, label };
}

/** The audit's findings for one agent (`who`: "agent <id>" or "the main thread"). A spec written without a page reached
 *  is no finding when the agent's label names the recipe it followed (method §1) or says the owner allowed specs (§6;
 *  the auditor reads the run's answer on sheet `browser`), or when `ownerAllowed` says so. The main thread's label
 *  summarizes its subagents, whose pages are in their own transcripts, so only its spec writing is read. */
export function browserProblems(facts, who, { ownerAllowed = false } = {}) {
  const out = [];
  const isAgent = who !== 'the main thread';
  if (isAgent && facts.label?.used && !facts.pages) out.push(`${who} says browser: used, but the browser tool reached no page (no tool result shows a page URL)`);
  const notUsed = facts.label && !facts.label.used;
  const allowed = ownerAllowed || (notUsed && (RECIPE.test(facts.label.reason) || /\bowner\b.{0,20}\ballow/i.test(facts.label.reason)));
  if (facts.specs.length && !facts.pages && !allowed) {
    out.push(`${who} wrote ${facts.specs.join(', ')} without the browser tool reaching the screen first: explore, then write the spec from the code the tool printed (shared/browser-testing.md §2, §3); a tool that cannot reach the screen is a blocker for the owner (§6), never a spec-only fallback`);
  }
  if (isAgent && !facts.label && (facts.specs.length || facts.runs || facts.calls)) out.push(`${who} did browser work, but its return has no browser: line (shared/browser-testing.md §4)`);
  return out;
}

/** A transcript's records; null when it cannot be read (gone, or past the string limit): nothing to report then. */
const readRecords = (file) => {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return null; }
  const out = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { out.push(JSON.parse(line)); } catch { /* a partial or corrupt line is skipped */ }
  }
  return out;
};
const touchedSince = (recs, since) => recs.some((r) => !(Date.parse(r?.timestamp) < since));

/** The problems of the main thread (`sessionFile`'s own records from `since` on) and of each subagent
 *  (`<session>/subagents/agent-*.jsonl`) with a record from `since` on. A subagent is judged on its whole transcript, so a
 *  continued agent keeps the pages it reached before `since`. */
export function sessionBrowserProblems(sessionFile, since = -Infinity, opts = {}) {
  const main = readRecords(sessionFile);
  const problems = main ? browserProblems(browserFacts(main.filter((r) => !r.isSidechain && !(Date.parse(r?.timestamp) < since))), 'the main thread', opts) : [];
  const dir = path.join(path.dirname(sessionFile), path.basename(sessionFile, '.jsonl'), 'subagents');
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => /^agent-.+\.jsonl$/.test(f)); } catch { /* no subagents */ }
  for (const f of files.sort()) {
    const file = path.join(dir, f);
    try { if (fs.statSync(file).mtimeMs < since) continue; } catch { continue; } // untouched since `since`, or gone
    const recs = readRecords(file);
    if (recs && touchedSince(recs, since)) problems.push(...browserProblems(browserFacts(recs), `agent ${f.slice(6, -6)}`, opts));
  }
  return problems;
}

/** The command line: a session id is looked up under EOS_TRANSCRIPTS_DIR, else CLAUDE_CONFIG_DIR/projects, else
 *  ~/.claude/projects. Always exits 0 unless the arguments are wrong: findings are for the owner to read. */
export function main(argv = process.argv.slice(2)) {
  const args = argv.flatMap((a) => (a.startsWith('--since=') ? ['--since', a.slice(8)] : [a]));
  const at = args.indexOf('--since');
  const since = at >= 0 ? Date.parse(args[at + 1]) : -Infinity;
  const rest = args.filter((a, i) => i !== at && !(at >= 0 && i === at + 1));
  const target = rest.length === 1 && !rest[0].startsWith('--') ? rest[0] : null;
  if (!target || Number.isNaN(since)) { console.error('usage: browser-use.mjs <session id | transcript.jsonl> [--since <ISO time>]'); process.exit(2); }
  const dir = process.env.EOS_TRANSCRIPTS_DIR ?? path.join(process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude'), 'projects');
  const file = target.endsWith('.jsonl') ? target : findSessionFile(dir, target);
  if (!file || !fs.existsSync(file)) { console.error(`no transcript for ${target} under ${dir}`); process.exit(2); }
  const found = sessionBrowserProblems(file, since);
  console.log(found.length ? `browser: ${found.length} finding(s)` : 'browser: no finding');
  for (const p of found) console.log(`- ${p}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
