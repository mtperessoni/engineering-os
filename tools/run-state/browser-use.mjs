// browser-use: whether a screen phase reached its screen through the browser tool, read from the session's transcripts
// (plan 071, [R-TEST-05]). Facts are derived, never self-reported ([R-ART-02]): a `browser: used` line counts only when
// the tool's own result shows a page. Read-only; Node built-ins only.
//   browserFacts(records)                      pages reached, specs written, spec runs, browser tool calls, the label
//   browserProblems(facts, who, {ownerAllowed}) what refuses a gate pass, as sentences
//   sessionBrowserProblems(sessionFile, since, {ownerAllowed})  the main thread and each subagent touched since `since`
import fs from 'node:fs';
import path from 'node:path';

const BROWSER_TOOL = /^mcp__(browser|playwright)__browser_/;
const PAGE = /Page URL: (\S+)/g;
const REAL_PAGE = /^https?:\/\//;
// A browser spec drives a page; an API-only spec, a backend's unit test or supertest e2e named `.spec.ts`, does not.
// Read from the test callback's fixtures (`async ({ page })`, the kit's `async ({ user, app })`); a fragment that shows
// no fixture list counts by a page call, or by living in a browser spec folder.
const SPEC = /\.spec\.[cm]?[jt]sx?$/i;
const SPEC_DIR = /(^|[\\/])(e2e-kit|specs|playwright|browser-tests?)[\\/]/i;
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
// does not. Quoted text is blanked first, so a pattern inside a script (`/playwright test/`) is no command.
const SPEC_RUN = /^(?:rtk\s+)?(?:\w+=\S*\s+)*(?:(?:npx\s+(?:--no\s+)?|pnpm\s+(?:exec\s+)?|yarn\s+(?:exec\s+)?|bunx\s+)?playwright(?:\.cmd)?\s+test\b|npm\s+run\s+run\b)/;
const runsSpec = (cmd) => String(cmd).replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, '""').split(/[;&|\n]+/).some((seg) => SPEC_RUN.test(seg.trim()));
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

/** The sentences that refuse a gate pass for one agent (`who`: "agent <id>" or "the main thread"). A spec written
 *  without a page reached is allowed when the agent's label names the recipe it followed (method §1) or the owner allowed
 *  specs (an answer on sheet `browser`). The main thread's label summarizes its subagents, whose pages are in their own
 *  transcripts, so only its spec writing is checked. */
export function browserProblems(facts, who, { ownerAllowed = false } = {}) {
  const out = [];
  const isAgent = who !== 'the main thread';
  if (isAgent && facts.label?.used && !facts.pages) out.push(`${who} says browser: used, but the browser tool reached no page (no tool result shows a page URL)`);
  const recipe = facts.label && !facts.label.used && RECIPE.test(facts.label.reason);
  if (facts.specs.length && !facts.pages && !recipe && !ownerAllowed) {
    out.push(`${who} wrote ${facts.specs.join(', ')} without the browser tool reaching the screen first: explore, then write the spec from the code the tool printed (shared/browser-testing.md §2, §3); a tool that cannot reach the screen is a blocker for the owner (§6), never a spec-only fallback`);
  }
  if (isAgent && !facts.label && (facts.specs.length || facts.runs || facts.calls)) out.push(`${who} did browser work, but its return has no browser: line (shared/browser-testing.md §4)`);
  return out;
}

/** A transcript's records; null when it cannot be read (gone, or past the string limit): no transcript means no check. */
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
 *  continued agent keeps the pages it reached before the previous gate. */
export function sessionBrowserProblems(sessionFile, since = -Infinity, opts = {}) {
  const main = readRecords(sessionFile);
  const problems = main ? browserProblems(browserFacts(main.filter((r) => !r.isSidechain && !(Date.parse(r?.timestamp) < since))), 'the main thread', opts) : [];
  const dir = path.join(path.dirname(sessionFile), path.basename(sessionFile, '.jsonl'), 'subagents');
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => /^agent-.+\.jsonl$/.test(f)); } catch { /* no subagents */ }
  for (const f of files.sort()) {
    const file = path.join(dir, f);
    try { if (fs.statSync(file).mtimeMs < since) continue; } catch { continue; } // untouched since the previous gate, or gone
    const recs = readRecords(file);
    if (recs && touchedSince(recs, since)) problems.push(...browserProblems(browserFacts(recs), `agent ${f.slice(6, -6)}`, opts));
  }
  return problems;
}
