// Usage over every transcript (slice 0.7): which personal skills, agents, plugins and MCP servers were used,
// with counts, sessions and the last-used date. Read-only; the output holds names, counts and dates, never prompt text.
// Node >= 24, no dependencies.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

/** The key a server has inside a tool name: every character outside [A-Za-z0-9_-] becomes `_`. */
export const serverKey = (label) => String(label).replace(/[^A-Za-z0-9_-]/g, '_');

const CMD_RE = /<command-name>\s*\/?([^<\s]+)\s*<\/command-name>/g;
const textOf = (c) => typeof c === 'string' ? c : Array.isArray(c) ? c.filter((b) => b?.type === 'text').map((b) => b.text).join('\n') : '';

/** Pure: every use found in a transcript's lines. kind: skill (Skill tool), command (typed /name), invoked (harness record of an invoked skill), agent, mcp. */
export function extractUses(lines) {
  const out = []; const seen = new Set();
  for (const line of lines) {
    if (!line.startsWith('{"parentUuid"') && !line.startsWith('{"type":"user"') && !line.startsWith('{"type":"assistant"')) continue;
    const tool = line.includes('"tool_use"'); const cmd = line.includes('<command-name>'); const inv = line.includes('"invoked_skills"');
    if (!tool && !cmd && !inv) continue;
    let rec; try { rec = JSON.parse(line); } catch { continue; }
    const ts = rec.timestamp || null;
    if (inv && rec.attachment?.type === 'invoked_skills') {
      // The harness re-attaches the invoked skills on later turns: one use per name and transcript file.
      for (const sk of rec.attachment.skills || []) if (sk?.name && !seen.has(`inv:${sk.name}`)) { seen.add(`inv:${sk.name}`); out.push({ kind: 'invoked', name: String(sk.name), ts }); }
    } else if (rec.type === 'assistant' && Array.isArray(rec.message?.content)) {
      for (const b of rec.message.content) {
        if (b?.type !== 'tool_use' || !b.name) continue;
        if (b.id) { if (seen.has(b.id)) continue; seen.add(b.id); }
        if (b.name === 'Skill' && b.input?.skill) out.push({ kind: 'skill', name: String(b.input.skill).replace(/^\//, ''), ts });
        else if ((b.name === 'Agent' || b.name === 'Task')) out.push({ kind: 'agent', name: String(b.input?.subagent_type || 'general-purpose'), ts });
        else if (b.name.startsWith('mcp__')) { const m = b.name.match(/^mcp__(.+?)__(.+)$/); if (m) out.push({ kind: 'mcp', name: m[1], tool: m[2], ts }); }
      }
    } else if (rec.type === 'user' && cmd && !rec.isMeta) {
      const key = rec.uuid; if (key) { if (seen.has(key)) continue; seen.add(key); }
      for (const m of textOf(rec.message?.content).matchAll(CMD_RE)) out.push({ kind: 'command', name: m[1], ts });
    }
  }
  return out;
}

export const newAcc = () => new Map();

/** Add uses to the accumulator. `group` is a project letter or `other`/`temp`; `session` a session id. */
export function addUses(acc, uses, { group, session }) {
  for (const u of uses) {
    const key = `${u.kind}\t${u.name}`;
    const e = acc.get(key) || { kind: u.kind, name: u.name, count: 0, sessions: new Set(), last: null, byGroup: {}, tools: {} };
    e.count++; e.sessions.add(`${group}/${session}`);
    if (u.ts && (!e.last || u.ts > e.last)) e.last = u.ts;
    const g = e.byGroup[group] ||= { count: 0, sessions: new Set(), last: null };
    g.count++; g.sessions.add(session); if (u.ts && (!g.last || u.ts > g.last)) g.last = u.ts;
    if (u.tool) e.tools[u.tool] = (e.tools[u.tool] || 0) + 1;
    acc.set(key, e);
  }
}

const day = (ts) => (ts ? String(ts).slice(0, 10) : null);

/** Plain rows (sorted by kind, then count) from the accumulator. */
export function finalizeUsage(acc) {
  return [...acc.values()].map((e) => ({
    kind: e.kind, name: e.name, count: e.count, sessions: e.sessions.size, last: day(e.last),
    byGroup: Object.fromEntries(Object.entries(e.byGroup).map(([g, v]) => [g, { count: v.count, sessions: v.sessions.size, last: day(v.last) }])),
    ...(e.kind === 'mcp' ? { tools: Object.keys(e.tools).length } : {}),
  })).sort((a, b) => a.kind.localeCompare(b.kind) || b.count - a.count || a.name.localeCompare(b.name));
}

/** The harness folder name of a transcript folder, mapped to a group (project letter, `temp` or `other`). */
export function groupOfFolder(folder, groups) {
  for (const [g, names] of Object.entries(groups)) if (names.includes(folder)) return g;
  return /-Temp(-|$)/i.test(folder) ? 'temp' : 'other';
}

/** All .jsonl files under a folder (sessions and their subagent transcripts), with the session id they belong to. */
export function sessionFiles(dir) {
  const out = [];
  const walk = (d, session) => {
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name === 'memory') continue; walk(p, session || e.name.split('_')[0]); }
      else if (e.name.endsWith('.jsonl')) out.push({ file: p, session: session || e.name.slice(0, -6) });
    }
  };
  walk(dir, null);
  return out;
}

async function readLines(file) {
  const out = []; const rl = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
  for await (const l of rl) if (l.length < 4_000_000) out.push(l);
  return out;
}

/** Scan every transcript under `root`. Returns { rows, sessions: {group: n}, files }. */
export async function scanUsage(root, groups) {
  const acc = newAcc(); const sessions = {}; let files = 0; const seenSessions = new Set();
  for (const folder of fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()) {
    const group = groupOfFolder(folder, groups);
    for (const { file, session } of sessionFiles(path.join(root, folder))) {
      files++;
      const sid = `${folder}/${session}`;
      if (!seenSessions.has(sid)) { seenSessions.add(sid); sessions[group] = (sessions[group] || 0) + 1; }
      addUses(acc, extractUses(await readLines(file)), { group, session: sid });
    }
  }
  return { rows: finalizeUsage(acc), sessions, files };
}
