// Per run: metrics.mjs over its transcript, its logins (the arm head's counter before and after), and a best-practice
// audit of its spec and its browser-tool calls. Writes metrics.jsonl and practices.jsonl.
import fs from 'node:fs';
import path from 'node:path';
import { metrics } from 'file:///C:/Projects/engineering-os/evals/e2e-kit/metrics.mjs';
const W = process.env.EVAL_DIR || (process.env.TEMP || '/tmp').split(String.fromCharCode(92)).join('/') + '/eos/eval-071';
const CFG = (process.env.CLAUDE_CONFIG_DIR || (process.env.USERPROFILE || process.env.HOME) + '/.claude').split(String.fromCharCode(92)).join('/');
const bases = { '106': '4526', '107': '4527', '108': '4528' };
const transcripts = new Map();
for (const d of fs.readdirSync(`${CFG}/projects`)) {
  const dir = `${CFG}/projects/${d}`;
  try { for (const f of fs.readdirSync(dir)) if (f.endsWith('.jsonl')) transcripts.set(f.slice(0, -6), `${dir}/${f}`); } catch {}
}
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { recursive: true }).map((f) => path.join(d, f)).filter((f) => /\.(spec|setup)\.ts$|config\.ts$/.test(f)) : []);
const M = [], P = [];
for (const line of fs.readFileSync(`${W}/runs.tsv`, 'utf8').trim().split('\n')) {
  const [name, arm, session, t0, t1, code, before, after] = line.split('\t');
  const key = name.split('-')[1];
  const file = transcripts.get(session);
  if (!file) { M.push({ label: name, error: 'no transcript' }); continue; }
  const text = fs.readFileSync(file, 'utf8');
  const lg = (s) => { try { return JSON.parse(s).logins; } catch { return null; } };
  M.push({ label: name, arm, exit: +code, logins: lg(after) - lg(before), wall_min_driver: +((Date.parse(t1) - Date.parse(t0)) / 60000).toFixed(1), ...metrics(text, { basePorts: [bases[key]] }) });
  // Spec practices: only the files the run wrote (ticket folder, or the docs arm's work folder).
  const run = `${W}/runs/${name}`;
  const files = arm === 'C' ? walk(`${run}/work`).filter((f) => !f.includes('node_modules')) : walk(`${run}/kit/specs/tickets/DESK-${key}`);
  const src = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const count = (re) => (src.match(re) || []).length;
  // Browser-tool inputs: what the run did in the browser.
  const inputs = [];
  for (const l of text.split('\n')) { try { const j = JSON.parse(l); for (const b of j.message?.content ?? []) if (b.type === 'tool_use' && /^mcp__/.test(b.name)) inputs.push({ name: b.name, input: JSON.stringify(b.input) }); } catch {} }
  const bashCmds = [];
  for (const l of text.split('\n')) { try { const j = JSON.parse(l); for (const b of j.message?.content ?? []) if (b.type === 'tool_use' && ['Bash', 'PowerShell'].includes(b.name)) bashCmds.push(String(b.input?.command ?? '')); } catch {} }
  P.push({
    label: name, arm, files: files.map((f) => path.relative(run, f)),
    role_label_text_locators: count(/getBy(Role|Label|Text|Placeholder|TestId)\(/g),
    css_locators: count(/\.locator\(\s*['"`][^'"`]*[.#\[>]/g),
    kit_helper_calls: count(/\b(user|admin|agent|app|asIdentity)\.[a-z]\w*(\.\w+)*\(/g),
    fixed_sleeps: count(/waitForTimeout\(/g), network_idle: count(/networkidle/g), element_refs: count(/aria-ref=|\be\d{1,4}\b['"`]/g),
    ac_messages: count(/expect(\.soft|\.poll)?\([^;]{0,300}?,\s*['"`]AC-\d/g),
    api_data_setup: count(/request\.(post|delete|patch)\(|\.records\.create\(|newContext\(/g),
    browser_calls: inputs.length,
    browser_reads_secrets: inputs.filter((i) => /cookie|localStorage|sessionStorage|authorization|document\.cookie|storageState\(\)/i.test(i.input) && !/setStorageState|addInitScript/.test(i.input)).length,
    browser_typed_password: inputs.filter((i) => /pw|pass/i.test(i.input) && /browser_(type|fill)/.test(i.name)).length,
    headed: bashCmds.filter((c) => /--headed|--ui\b|--debug\b|EOS_BROWSER_HEADED/.test(c)).length,
    discovery_specs: bashCmds.filter((c) => /discover|probe|explore/i.test(c) && /playwright|npm run run/.test(c)).length,
    trace_cli: bashCmds.filter((c) => /playwright trace\b/.test(c)).length,
    evidence_read: bashCmds.filter((c) => /evidence\.json|error-context/.test(c)).length + (text.match(/evidence\.json|error-context\.md/g) || []).length > 0,
  });
}
fs.writeFileSync(`${W}/metrics.jsonl`, M.map((m) => JSON.stringify(m)).join('\n') + '\n');
fs.writeFileSync(`${W}/practices.jsonl`, P.map((m) => JSON.stringify(m)).join('\n') + '\n');
console.log(M.length, 'runs measured');
