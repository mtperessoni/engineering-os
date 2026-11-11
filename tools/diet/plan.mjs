// The diet decisions (slice 0.7): what to disable, from usage and installed inventory. Pure. Nothing here writes a setting.
// Rule: a personal entry with no use in any project's history (temp evaluation folders excluded) is disabled at the user level;
// an entry used elsewhere but never in project X is disabled only in X's machine-local settings. Team-owned and harness entries
// are measured and reported, never planned. Node >= 24, no dependencies.
import { median, entityTokens } from './inventory.mjs';

export const HOLD_DAYS = 30; // a skill or agent edited within this many days is held for the owner, not planned

const usedAs = (rows, kinds, name) => rows.filter((r) => kinds.includes(r.kind) && r.name === name);
// The projects are the keys of `samples` (the registry's work projects, plan 045); `temp` (synthetic evaluation
// sessions) is not use, `other` (any other project) is.
function usageOf(rows, kinds, match, ids) {
  const anywhere = [...ids, 'other'];
  const per = Object.fromEntries(anywhere.map((g) => [g, 0])); let last = null; let temp = 0;
  for (const r of rows) {
    if (!kinds.includes(r.kind) || !match(r.name)) continue;
    for (const [g, v] of Object.entries(r.byGroup)) { if (g === 'temp') { temp += v.count; continue; } per[g] = (per[g] || 0) + v.count; if (v.last && (!last || v.last > last)) last = v.last; }
  }
  const total = anywhere.reduce((n, g) => n + (per[g] || 0), 0);
  return { total, per, last, temp };
}

const SKILL_KINDS = ['skill', 'command', 'invoked'];
export const classOfServer = (key, userMcp) => userMcp.includes(key) ? 'user' : key.startsWith('claude_ai_') ? 'claude.ai' : 'project';

/** `ages` maps a personal skill or agent name to the days since its file changed (for the hold rule). */
export function decide({ inv, usage, samples, ages = {} }) {
  const rows = usage.rows; const PROJECTS = Object.keys(samples);
  const skills = inv.personalSkills.map((name) => ({ name, ...usageOf(rows, SKILL_KINDS, (n) => n === name, PROJECTS), ageDays: ages[`skill:${name}`] ?? null }));
  const agents = inv.agents.map((a) => ({ name: a.name, file: a.file, ...usageOf(rows, ['agent'], (n) => n === a.name, PROJECTS), ageDays: ages[`agent:${a.name}`] ?? null }));
  const plugins = [...new Set([...Object.keys(inv.enabledPlugins), ...inv.installedPlugins])].map((id) => {
    const name = id.split('@')[0];
    return { id, name, enabled: inv.enabledPlugins[id] !== false && inv.enabledPlugins[id] !== undefined, ...usageOf(rows, SKILL_KINDS, (n) => n.startsWith(`${name}:`), PROJECTS) };
  });
  const serverKeys = new Set(); const label = {};
  for (const id of PROJECTS) for (const s of samples[id] || []) for (const sv of s.parts.servers) { serverKeys.add(sv.key); label[sv.key] = sv.label; }
  for (const k of inv.userMcp) serverKeys.add(k);
  const mcp = [...serverKeys].sort().map((key) => {
    const u = usageOf(rows, ['mcp'], (n) => n === key, PROJECTS);
    const perProject = Object.fromEntries(PROJECTS.map((id) => {
      const ss = samples[id] || [];
      const loaded = ss.filter((s) => s.parts.servers.some((sv) => sv.key === key) || (s.parts.deferredByKey[key] || 0) > 0).length;
      const tokens = median(ss.map((s) => entityTokens(s.parts, { mcp: new Set([key]) }).mcp));
      return [id, { loaded, of: ss.length, tokens }];
    }));
    return { key, label: label[key] || key, cls: classOfServer(key, inv.userMcp), ...u, perProject };
  });
  const held = (e) => e.ageDays !== null && e.ageDays < HOLD_DAYS;
  const user = {
    skills: skills.filter((s) => s.total === 0 && !held(s)).map((s) => s.name),
    skillsHeld: skills.filter((s) => s.total === 0 && held(s)).map((s) => s.name),
    agents: agents.filter((a) => a.total === 0 && !held(a)).map((a) => a.name),
    agentsHeld: agents.filter((a) => a.total === 0 && held(a)).map((a) => a.name),
    plugins: plugins.filter((p) => p.enabled && p.total === 0).map((p) => p.id),
  };
  const local = Object.fromEntries(PROJECTS.map((id) => [id, {
    skills: skills.filter((s) => s.total > 0 && s.per[id] === 0).map((s) => s.name),
    plugins: plugins.filter((p) => p.enabled && p.total > 0 && p.per[id] === 0).map((p) => p.id),
    mcp: mcp.filter((m) => m.cls !== 'project' && m.perProject[id].loaded > 0 && m.per[id] === 0).map((m) => m.key),
  }]));
  return { skills, agents, plugins, mcp, user, local };
}

/** The plan sets that entityTokens takes, for one project: user-level plus that project's machine-local entries. */
export function planSets(decision, id, worktrees = []) {
  const d = decision;
  return {
    skills: new Set([...d.user.skills, ...d.local[id].skills]),
    agents: new Set(d.user.agents),
    plugins: new Set([...d.user.plugins, ...d.local[id].plugins].map((p) => p.split('@')[0].toLowerCase())),
    mcp: new Set(d.local[id].mcp),
    worktrees: new Set(worktrees.map((w) => w.toLowerCase())),
  };
}

/** Before and projected-after medians per project, and the per-kind difference. Projection: chars/4 of the listing entries removed. */
export function project(samples, decision, id, worktrees = []) {
  const ss = samples[id] || []; const plan = planSets(decision, id, worktrees);
  const per = ss.map((s) => { const t = entityTokens(s.parts, plan); return { measured: s.ft.measured, removed: t, total: Object.values(t).reduce((a, b) => a + b, 0) }; });
  const kinds = ['skills', 'agents', 'plugins', 'mcp', 'workspace'];
  const before = median(per.map((p) => p.measured));
  const after = median(per.map((p) => p.measured - p.total));
  const removed = Object.fromEntries(kinds.map((k) => [k, median(per.map((p) => p.removed[k]))]));
  return { sessions: ss.length, before, after, difference: before - after, removed };
}

export const usedIn = (e, id) => (e.per?.[id] || 0) > 0;
export { usedAs };
