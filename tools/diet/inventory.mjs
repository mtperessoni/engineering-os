// What a first turn loads, entry by entry, and what is installed on disk (slice 0.7). Read-only.
// Reuses the first-turn reader of tools/baseline so the "before" figures are the baseline's. Node >= 24, no dependencies.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { firstTurn, diskSkills, tokensOf } from '../baseline/baseline.mjs';
import { serverKey } from './usage.mjs';

const lineChars = (l) => String(l).length + 1;

/** Pure: the per-entry parts of a first turn: skill entries, agent entries, MCP instruction blocks and deferred tool names. */
export function firstTurnParts(lines) {
  let listing = null; let agents = null; let mcp = null; let deferred = null; let env = null;
  for (const line of lines) {
    let rec; try { rec = JSON.parse(line); } catch { continue; }
    if (rec.type === 'assistant') break;
    const a = rec.type === 'attachment' ? rec.attachment : null; if (!a) continue;
    if (a.type === 'skill_listing') listing ??= a; else if (a.type === 'agent_listing_delta') agents ??= a;
    else if (a.type === 'mcp_instructions_delta') mcp ??= a; else if (a.type === 'deferred_tools_delta') deferred ??= a; else if (a.type === 'environment') env ??= a;
  }
  const skills = [];
  for (const l of String(listing?.content ?? '').split('\n')) {
    if (!l) continue; const m = l.match(/^- (\S+)/);
    if (m) skills.push({ name: m[1].replace(/:$/, ''), chars: lineChars(l) }); else if (skills.length) skills.at(-1).chars += lineChars(l);
  }
  const agentEntries = [];
  for (const l of agents?.addedLines || []) { const m = String(l).match(/^- (\S+?):/); agentEntries.push({ type: m ? m[1] : String(l).slice(0, 40), chars: lineChars(l) }); }
  const builtIn = new Set([...(agents?.builtInTypes || []), ...(agents?.builtInPluginTypes || [])]);
  const servers = (mcp?.addedNames || []).map((label, i) => ({ label, key: serverKey(label), instrChars: lineChars(mcp.addedBlocks?.[i] ?? '') }));
  const deferredByKey = {};
  for (const n of deferred?.addedLines || []) { const m = String(n).match(/^mcp__(.+?)__/); if (m) deferredByKey[m[1]] = (deferredByKey[m[1]] || 0) + lineChars(n); }
  const worktreeNames = new Set(((env?.snapshot?.additionalWorkingDirectories) || []).map((d) => String(d).split(/[\\/]/).pop().toLowerCase()));
  return { skills, agents: agentEntries, builtIn, servers, deferredByKey, worktreeNames };
}

async function readHead(file) {
  const out = []; const rl = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
  for await (const l of rl) { out.push(l); if (l.startsWith('{"parentUuid"') && l.includes('"type":"assistant"') && l.includes('"usage"')) break; }
  rl.close(); return out;
}

/** The last `n` sessions of a project's folders with a recoverable first turn (same rule as the baseline), with per-entry parts. */
export async function sampleFirstTurns(root, dirNames, n, resolveSkills, until = Date.now()) {
  const all = [];
  for (const d of dirNames) {
    const dir = path.join(root, d); let files = [];
    try { files = fs.readdirSync(dir).filter((x) => x.endsWith('.jsonl')); } catch { continue; }
    for (const f of files) {
      const lines = await readHead(path.join(dir, f));
      const stamps = lines.map((l) => { try { return Date.parse(JSON.parse(l).timestamp); } catch { return NaN; } }).filter((x) => !Number.isNaN(x));
      if (!stamps.length) continue; const startMs = Math.min(...stamps);
      if (startMs > until) continue;
      const ft = firstTurn(lines, resolveSkills); if (!ft) continue;
      all.push({ id: path.basename(f, '.jsonl'), startMs, ft, parts: firstTurnParts(lines) });
    }
  }
  all.sort((a, b) => a.startMs - b.startMs || (a.id < b.id ? -1 : 1));
  return all.slice(-n);
}

const frontName = (text) => { const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/); const n = m && m[1].match(/^name:\s*["']?([^\r\n"']+)/m); return n ? n[1].trim() : null; };

/** What is installed at the user level. Reads names only: never MCP arguments, environments or tokens. */
export function diskInventory(home, claudeJsonPath) {
  const sk = diskSkills(home, []);
  const agentsDir = path.join(home, 'agents'); const agents = [];
  try { for (const f of fs.readdirSync(agentsDir, { withFileTypes: true })) if (f.isFile() && f.name.endsWith('.md')) agents.push({ file: f.name, name: frontName(fs.readFileSync(path.join(agentsDir, f.name), 'utf8')) || f.name.slice(0, -3) }); } catch { /* none */ }
  let settings = {}; try { settings = JSON.parse(fs.readFileSync(path.join(home, 'settings.json'), 'utf8')); } catch { /* none */ }
  let installed = {}; try { installed = JSON.parse(fs.readFileSync(path.join(home, 'plugins', 'installed_plugins.json'), 'utf8')).plugins || {}; } catch { /* none */ }
  let userMcp = []; try { userMcp = Object.keys(JSON.parse(fs.readFileSync(claudeJsonPath, 'utf8')).mcpServers || {}); } catch { /* none */ }
  return {
    personalSkills: [...sk.personal].filter((n) => n !== 'synced').sort(), // `synced` holds the account's synced skills, not a skill of its own
    osSkills: [...sk.os].sort(), agents,
    enabledPlugins: settings.enabledPlugins || {}, installedPlugins: Object.keys(installed).sort(), userMcp,
    skillOverrides: settings.skillOverrides || {},
  };
}

export const median = (xs) => { const s = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b); if (!s.length) return 0; const m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };

/** Per-entry tokens a session spends on a set of entities, by kind. Pure. */
export function entityTokens(parts, plan) {
  const t = { skills: 0, agents: 0, mcp: 0, plugins: 0, workspace: 0 };
  for (const s of parts.skills) {
    const pre = s.name.includes(':') ? s.name.split(':')[0].toLowerCase() : null;
    if (pre && parts.worktreeNames.has(pre)) { if (plan.worktrees?.has(pre)) t.workspace += s.chars; }
    else if (pre && plan.plugins?.has(pre)) t.plugins += s.chars;
    else if (!pre && plan.skills?.has(s.name)) t.skills += s.chars;
  }
  for (const a of parts.agents) if (plan.agents?.has(a.type)) t.agents += a.chars;
  for (const sv of parts.servers) if (plan.mcp?.has(sv.key)) t.mcp += sv.instrChars + (parts.deferredByKey[sv.key] || 0);
  for (const k of plan.mcp || []) if (!parts.servers.some((sv) => sv.key === k)) t.mcp += parts.deferredByKey[k] || 0;
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, tokensOf(v)]));
}
