// EFF-23 classification: each API message's whole cost goes to the class of the tool calls it issues (split evenly).
// Classes: records (ledger/log/checks/state), run-docs (evidence, sheets, report... under the run folder), playbook-docs
// (skill, shared contract, rules, vault maps), tracker (Jira/Confluence MCP), dispatch (Agent/SendMessage/handback),
// work (repo reads, searches, edits, tests), talk (no tool call: a reply or a question to the owner).
import fs from 'node:fs';
import path from 'node:path';
import { RUN_FILE } from './run-path.mjs';
const { messageCost } = await import(new URL('../../tools/cockpit/prices.mjs', import.meta.url).href);
// Usage: node measure.mjs <transcript folder> <session id prefix>[@<ISO start>] ...   (reads transcripts only)
const [base, ...args] = process.argv.slice(2);
if (!base || !args.length) { console.error('usage: node measure.mjs <transcript folder> <session id prefix>[@<ISO start>] ...'); process.exit(2); }
const runs = args.map((a) => { const [sid, from = ''] = a.split('@'); return [a, sid, from]; });
const fwd = (s) => String(s ?? '').replace(/\\/g, '/');
function cls(c) {
  const i = c.input ?? {}; const f = fwd(i.file_path ?? ''); const cmd = fwd(i.command ?? '');
  if (/^mcp__atlassian/.test(c.name)) return 'tracker';
  if (['Agent', 'Task', 'SendMessage', 'SubagentHandback', 'TaskStop'].includes(c.name)) return 'dispatch';
  if (c.name === 'Bash' || c.name === 'PowerShell') {
    if (/playbooks\/phase\.mjs/.test(cmd)) return 'playbook-docs'; // a phase's files in one call (plan 051), even beside a ledger command
    if (/(ledger|log|checks)\.mjs|state\.yaml|run-state\//.test(cmd)) return 'records';
    if (/eos-vault\/projects\/[^ ]*\/runs\//.test(cmd) && !/(playwright|vitest|jest|npm|npx|pnpm|yarn|git )/.test(cmd)) return 'run-docs';
    return 'work';
  }
  if (f) {
    if (RUN_FILE.test(f)) return /state\.yaml|ledger/.test(f) ? 'records' : 'run-docs';
    if (/\.claude\/skills\/|engineering-os\/(playbooks|rules|docs)\/|eos-vault\/projects\/[^/]+\/(environment|conventions|INDEX|inbox|project)|\.claude\/agents\//.test(f)) return 'playbook-docs';
    return 'work';
  }
  if (c.name === 'Skill' || c.name === 'ToolSearch') return 'playbook-docs';
  return 'work';
}
function scan(file, from) {
  const seen = new Map(); const order = [];
  for (const l of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!l || l[0] !== '{') continue; let e; try { e = JSON.parse(l); } catch { continue; }
    const m = e.message; if (e.type !== 'assistant' || !m?.usage || !m.id) continue;
    let r = seen.get(m.id);
    if (!r) { if (!e.timestamp || e.timestamp < from) continue; r = { u: m.usage, model: m.model, calls: [], ids: new Set() }; seen.set(m.id, r); order.push(r); }
    for (const c of m.content ?? []) if (c.type === 'tool_use' && !r.ids.has(c.id)) { r.ids.add(c.id); r.calls.push(cls(c)); }
  }
  return order;
}
const fmt = (n) => ('$' + n.toFixed(2)).padStart(7);
const CL = ['work', 'records', 'run-docs', 'playbook-docs', 'tracker', 'dispatch', 'talk'];
const grand = {};
for (const [t, sid, from] of runs) {
  const main = fs.readdirSync(base).find((f) => f.startsWith(sid) && f.endsWith('.jsonl'));
  if (!main) { console.error(`no transcript for ${sid} in ${base}`); continue; }
  const dir = path.join(base, main.slice(0, -6), 'subagents');
  const files = [[path.join(base, main), 'main'], ...(fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^agent-.*\.jsonl$/.test(f)).map((f) => [path.join(dir, f), 'sub']) : [])];
  const acc = { main: {}, sub: {} }; const calls = { main: {}, sub: {} }; const out = { main: {}, sub: {} };
  for (const [f, who] of files) for (const r of scan(f, from)) {
    const cost = messageCost(r.model, r.u) ?? 0; const ks = r.calls.length ? r.calls : ['talk'];
    for (const k of ks) { acc[who][k] = (acc[who][k] ?? 0) + cost / ks.length; out[who][k] = (out[who][k] ?? 0) + r.u.output_tokens / ks.length; calls[who][k] = (calls[who][k] ?? 0) + (k === 'talk' ? 0 : 1); grand[k] = (grand[k] ?? 0) + cost / ks.length; }
  }
  const tot = Object.values(acc.main).reduce((a, b) => a + b, 0) + Object.values(acc.sub).reduce((a, b) => a + b, 0);
  console.log(`\n== ${t} total ${fmt(tot)}`);
  console.log('class'.padEnd(14), '  main$ calls  outTok |   sub$ calls  outTok | share');
  for (const k of CL) { const a = acc.main[k] ?? 0, b = acc.sub[k] ?? 0; if (!a && !b) continue; console.log(k.padEnd(14), fmt(a), String(calls.main[k] ?? 0).padStart(5), String(Math.round(out.main[k] ?? 0)).padStart(7), '|', fmt(b), String(calls.sub[k] ?? 0).padStart(5), String(Math.round(out.sub[k] ?? 0)).padStart(7), '|', ((a + b) / tot * 100).toFixed(0).padStart(3) + '%'); }
}
const G = Object.values(grand).reduce((a, b) => a + b, 0);
console.log('\n== all sessions', fmt(G)); for (const k of CL) if (grand[k]) console.log(k.padEnd(14), fmt(grand[k]), (grand[k] / G * 100).toFixed(0) + '%');
