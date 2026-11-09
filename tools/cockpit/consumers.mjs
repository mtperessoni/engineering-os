// cockpit: what ran and what consumes, ours or not, from the transcripts. Every new token (input + output + cache write)
// has one owner: the skill whose turn it is, else the playbook whose run is open, else none. A subagent's tokens are
// measured; they count for whoever launched it. A skill's own tokens are an attribution by time, not a measure: a skill
// holds from its call until the next skill or the owner's next typed message, a playbook for its whole run.
// `consumersOf` adds it up over a range (Insights, "Skills & agents"); `ticketFlowOf` keeps it in time for one ticket
// (the "How it ran" card). Pure but for `skillCatalog`, which lists folders; writes nothing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { confirmed, countsAsRun, resultTokens, runWindow } from './playbooks.mjs';
import { ms } from './shared/time.mjs';

export const CONSUMER_LIMITS = {
  gapMin: 10, // a block of a lane breaks at a pause longer than this
  loadMin: 10, // a playbook's call belongs to a run of it that starts within this long
  top: 5, // sessions and subagents named under a row
};
// What runs as a slash command but is no skill: it owns no tokens, and typing it ends the turn like any message.
const BUILTIN_COMMANDS = new Set(['add-dir', 'agents', 'artifacts', 'btw', 'bug', 'clear', 'color', 'compact', 'config', 'context', 'copy', 'cost', 'desktop', 'doctor', 'effort', 'exit', 'export', 'extra-usage', 'fast', 'feedback', 'focus', 'help', 'hooks', 'ide', 'install-github-app', 'login', 'logout', 'mcp', 'memory', 'mobile', 'model', 'output-style', 'permissions', 'plan', 'plugin', 'privacy-settings', 'quit', 'release-notes', 'remote-control', 'rename', 'resume', 'rewind', 'sandbox', 'stats', 'status', 'statusline', 'tasks', 'terminal-setup', 'theme', 'todos', 'upgrade', 'usage', 'vim', 'voice', 'workflows']);
const BUILT_IN_AGENTS = new Set(['agent', 'claude-code-guide', 'Explore', 'general-purpose', 'Plan', 'statusline-setup', 'web-fetch', 'workflow-subagent']);
const WORK_KEY = /[A-Z][A-Z0-9]*-\d+/;
const fresh = (m) => m.in + m.out + m.cw;
const at = (t) => { const v = ms(t); return Number.isFinite(v) && v > 0 ? v : null; };
const DAY = 86400000;
const NONE = { kind: 'none', name: '' };
const keyOf = (o) => (o.kind === 'none' ? 'none' : `${o.kind}:${o.name}`);
const bump = (map, key, n) => map.set(key, (map.get(key) ?? 0) + n);

/** A skill's own name: a directory scope (a worktree, a folder) is the same skill; a plugin's prefix stays. */
export function skillName(raw, cwd = '') {
  const m = /^([^:]+):(.+)$/.exec(String(raw));
  if (!m) return { name: String(raw), scoped: false };
  const folder = String(cwd).replace(/\\/g, '/').split('/').filter(Boolean).at(-1);
  const scoped = m[1].includes('/') || WORK_KEY.test(m[1]) || (Boolean(folder) && folder === m[1]);
  return scoped ? { name: m[2], scoped: true } : { name: String(raw), scoped: false };
}

/** The names on disk: our playbooks, the owner's own (`~/.claude`), each session's project (`<cwd>/.claude`). */
export function skillCatalog({ core, cwds = [], home = os.homedir() }) {
  const list = (dir) => { try { return fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; } };
  const named = (root) => [...list(path.join(root, 'skills')).filter((d) => d.isDirectory()).map((d) => `skills/${d.name}`),
    ...list(path.join(root, 'agents')).filter((d) => d.name.endsWith('.md')).map((d) => `agents/${d.name.slice(0, -3)}`)];
  return {
    ours: new Set(list(path.join(core, 'playbooks')).filter((d) => d.isDirectory() && !d.name.startsWith('_')).map((d) => d.name)),
    personal: new Set(named(path.join(home, '.claude'))),
    project: new Set([...new Set(cwds.filter(Boolean))].flatMap((c) => named(path.join(c, '.claude')))),
    scoped: new Set(),
  };
}

/** Where a skill or a subagent comes from: ours, the project, personal, a plugin, built-in, or other when no file says. */
export function originOf(kind, name, catalog) {
  if (kind === 'playbook' || (kind === 'skill' && catalog.ours.has(name))) return 'ours';
  if (String(name).includes(':')) return 'plugin';
  if (kind === 'agent' && BUILT_IN_AGENTS.has(name)) return 'built-in';
  const local = `${kind === 'agent' ? 'agents' : 'skills'}/${name}`;
  if (catalog.project.has(local) || (kind === 'skill' && catalog.scoped.has(name))) return 'project';
  return catalog.personal.has(local) ? 'personal' : 'other';
}

/** A session's scan in owners: each main message and each subagent with who owned it, each skill call with its name. */
function walk(session, scan, { runs, catalog, now }) {
  const windows = runs.filter((r) => countsAsRun(r) && confirmed(r).includes(session.id)).map((run) => ({ run, ...runWindow(run, now) })).filter((w) => w.from != null);
  const raw = (scan.main.skills ?? []).map((k) => ({ ...skillName(k.name, session.cwd), via: k.via, t: at(k.ts) })).filter((k) => k.t != null).sort((a, b) => a.t - b.t);
  const typedCommand = (k) => k.via === 'command' && BUILTIN_COMMANDS.has(k.name);
  const typed = [...(scan.main.prompts ?? []).map(at), ...raw.filter(typedCommand).map((k) => k.t)].filter((t) => t != null).sort((a, b) => a - b);
  // The run a call of a playbook belongs to: one open at the call, or one that starts soon after it, while it loads.
  const runOfCall = (name, t) => windows.filter((x) => x.run.playbook === name && x.from - t <= CONSUMER_LIMITS.loadMin * 60000 && x.to >= t).sort((a, b) => a.from - b.from)[0] ?? null;
  const marks = raw.filter((k) => !typedCommand(k)).map((k) => ({ ...k, ours: catalog.ours.has(k.name), end: typed.find((p) => p > k.t) ?? Infinity, own: catalog.ours.has(k.name) ? runOfCall(k.name, k.t) : null }));
  const windowAt = (t) => windows.filter((w) => w.from <= t && t <= w.to).reduce((best, w) => (!best || w.from > best.from ? w : best), null);
  const ownerAt = (t) => {
    const w = windowAt(t);
    const run = w?.run.id ?? null;
    const k = marks.filter((m) => m.t <= t).at(-1);
    // A skill owns its turn, inside a run too; so does a playbook called inside another's run.
    const guest = k?.ours && w && w.run.playbook !== k.name && k.t >= w.from;
    if (k && t < k.end && (!k.ours || guest)) return { kind: k.ours ? 'playbook' : 'skill', name: k.name, run };
    if (w) return { kind: 'playbook', name: w.run.playbook, run };
    if (k?.ours) {
      if (!k.own) return { kind: 'playbook', name: k.name, run: null }; // it ran with no run recorded
      if (t < k.own.from) return { kind: 'playbook', name: k.name, run: k.own.run.id }; // it is still loading
    }
    return { ...NONE, run };
  };
  const stamped = (messages) => (messages ?? []).map((m) => ({ t: at(m.ts), m })).filter((x) => x.t != null);
  const agents = (scan.agents ?? []).map((a) => {
    const msgs = stamped(a.scan?.messages);
    return {
      type: a.type, desc: a.desc ?? null, model: a.model ?? null, owner: msgs.length ? ownerAt(msgs[0].t) : { ...NONE, run: null },
      from: msgs[0]?.t ?? null, to: msgs.at(-1)?.t ?? null, msgs: msgs.map(({ t, m }) => ({ t, new: fresh(m) })),
      skills: [...new Set((a.scan?.skills ?? []).map((k) => skillName(k.name, session.cwd).name).filter((n) => !BUILTIN_COMMANDS.has(n)))],
      calls: a.scan?.calls ?? [],
    };
  });
  return { marks, agents, main: stamped(scan.main.messages).map(({ t, m }) => ({ t, new: fresh(m), owner: ownerAt(t) })), calls: scan.main.calls ?? [] };
}

/** The names a directory scope shows to be the project's, added to the catalog's. */
function withScoped(catalog, read) {
  const scoped = new Set(catalog.scoped);
  for (const { s, scan } of read) {
    for (const stream of [scan.main, ...(scan.agents ?? []).map((a) => a.scan)]) {
      for (const k of stream?.skills ?? []) { const n = skillName(k.name, s.cwd); if (n.scoped) scoped.add(n.name); }
    }
  }
  return { ...catalog, scoped };
}

/** What adds up: owners, subagent types, MCP servers, who launched what. Nothing here is a ranking until `result`. */
function tally(catalog) {
  const owners = new Map(), types = new Map(), mcp = new Map(), flows = new Map();
  const totals = { new: 0, main: 0, agents: 0 };
  const ownerRow = (kind, name) => {
    const key = keyOf({ kind, name });
    if (!owners.has(key)) owners.set(key, { key, kind, name, origin: kind === 'none' ? null : originOf(kind, name, catalog), uses: 0, nested: 0, main: 0, agents: 0, sessions: new Set(), by_agent: new Map(), bySession: new Map() });
    return owners.get(key);
  };
  const addCalls = (calls, id, inRange) => {
    for (const c of calls) {
      if (!String(c.name).startsWith('mcp__') || !inRange(at(c.ts))) continue;
      const server = String(c.name).split('__')[1];
      const row = mcp.get(server) ?? { server, uses: 0, tokens_est: 0, sessions: new Set() };
      row.uses += 1; row.tokens_est += resultTokens(c); row.sessions.add(id);
      mcp.set(server, row);
    }
  };
  return {
    total: () => totals.new,
    add(s, walked, inRange = () => true) {
      for (const k of walked.marks) if (inRange(k.t)) { const row = ownerRow(k.ours ? 'playbook' : 'skill', k.name); row.uses += 1; row.sessions.add(s.id); }
      for (const m of walked.main) {
        if (!inRange(m.t)) continue;
        const row = ownerRow(m.owner.kind, m.owner.name);
        row.main += m.new; row.sessions.add(s.id); bump(row.bySession, s.id, m.new);
        totals.new += m.new; totals.main += m.new;
        bump(flows, `${row.key}\n`, m.new);
      }
      addCalls(walked.calls, s.id, inRange);
      for (const a of walked.agents) {
        const here = a.msgs.filter((m) => inRange(m.t));
        addCalls(a.calls, s.id, inRange);
        if (!here.length) continue;
        const f = here.reduce((n, m) => n + m.new, 0);
        const row = ownerRow(a.owner.kind, a.owner.name);
        row.agents += f; row.sessions.add(s.id); bump(row.by_agent, a.type, f); bump(row.bySession, s.id, f);
        totals.new += f; totals.agents += f;
        bump(flows, `${row.key}\n${a.type}`, f);
        const type = types.get(a.type) ?? { type: a.type, origin: originOf('agent', a.type, catalog), runs: 0, new: 0, sessions: new Set(), list: [] };
        type.runs += 1; type.new += f; type.sessions.add(s.id); type.list.push({ desc: a.desc, session: s.id, new: f });
        types.set(a.type, type);
        for (const n of a.skills) { const nested = ownerRow(catalog.ours.has(n) ? 'playbook' : 'skill', n); nested.nested += 1; nested.sessions.add(s.id); }
      }
    },
    result() {
      const byNew = (a, b) => b.new - a.new;
      return {
        totals,
        owners: [...owners.values()].map(({ sessions, by_agent, bySession, ...o }) => ({
          ...o, new: o.main + o.agents, sessions: sessions.size,
          by_agent: [...by_agent].map(([type, n]) => ({ type, new: n })).sort(byNew),
          top: [...bySession].map(([id, n]) => ({ id, new: n })).sort(byNew).slice(0, CONSUMER_LIMITS.top),
        })).sort((a, b) => byNew(a, b) || a.key.localeCompare(b.key)),
        agents: [...types.values()].map(({ sessions, list, ...t }) => ({ ...t, sessions: sessions.size, top: list.sort(byNew).slice(0, CONSUMER_LIMITS.top) })).sort((a, b) => byNew(a, b) || a.type.localeCompare(b.type)),
        mcp: [...mcp.values()].map(({ sessions, ...m }) => ({ server: m.server, uses: m.uses, sessions: sessions.size, tokens_est: m.tokens_est })).sort((a, b) => b.uses - a.uses || a.server.localeCompare(b.server)),
        flows: [...flows].map(([k, n]) => { const [from, to] = k.split('\n'); return { from, to: to || 'main', new: n }; }).sort(byNew),
      };
    },
  };
}

/** Where a range starts: the start of the day, `days - 1` days back, as Analytics counts it. */
const rangeFrom = (days, now) => { const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime() - (days - 1) * DAY; };

/** The sessions a range and a project have to read: no eval, and active since the range started. */
export function consumerSessions(snap, { days, project = null, now = Date.now() }) {
  const from = rangeFrom(days, now);
  return (snap?.sessions ?? []).filter((s) => !s.eval && (!project || s.project === project) && (at(s.last ?? s.ended ?? s.started) ?? 0) >= from);
}

/**
 * What consumes most over a range, of every project or of one. opts: scanOf(id) → a scan or null, catalog, days, project, now.
 * Each message counts by its own time, so a session across the range's start splits.
 */
export function consumersOf(snap, { scanOf, catalog, days = 7, project = null, now = Date.now() }) {
  const from = rangeFrom(days, now);
  const inRange = (t) => t != null && t >= from && t <= now;
  const list = consumerSessions(snap, { days, project, now });
  const read = list.map((s) => ({ s, scan: scanOf(s.id) })).filter((x) => x.scan);
  const known = withScoped(catalog, read);
  const sum = tally(known);
  const perProject = new Map();
  for (const { s, scan } of read) {
    const before = sum.total();
    sum.add(s, walk(s, scan, { runs: snap.runs ?? [], catalog: known, now }), inRange);
    bump(perProject, s.project, sum.total() - before);
  }
  return {
    generated: new Date(now).toISOString(), days, project, from: new Date(from).toISOString(), ...sum.result(),
    by_project: [...perProject].filter(([, n]) => n).map(([id, n]) => ({ project: id, new: n })).sort((a, b) => b.new - a.new || String(a.project).localeCompare(String(b.project))),
    coverage: { sessions: list.length, read: read.length, missing: list.length - read.length },
  };
}

/** A lane's main thread in blocks: the same owner and run with no long pause. */
function blocksOf(main, catalog) {
  const out = [];
  for (const m of main) {
    const last = out.at(-1);
    if (last && last.key === keyOf(m.owner) && last.run === m.owner.run && m.t - last.to <= CONSUMER_LIMITS.gapMin * 60000) {
      last.to = m.t; last.new += m.new; last.calls += 1;
    } else {
      out.push({ key: keyOf(m.owner), kind: m.owner.kind, name: m.owner.name, origin: m.owner.kind === 'none' ? null : originOf(m.owner.kind, m.owner.name, catalog), run: m.owner.run, from: m.t, to: m.t, new: m.new, calls: 1 });
    }
  }
  return out;
}

/**
 * One ticket in time: a lane per session, oldest first, with its blocks, its subagents and its marks; what ran, added up.
 * params: sessions and runs of the ticket; allRuns, every run, since a session can also work on another ticket's; scanOf(id)
 * → a scan or null, catalog, now.
 */
export function ticketFlowOf({ sessions, runs, allRuns = runs, scanOf, catalog, now = Date.now() }) {
  const ordered = [...sessions].sort((a, b) => (at(a.started) ?? 0) - (at(b.started) ?? 0));
  const read = ordered.map((s) => ({ s, scan: scanOf(s.id) }));
  const known = withScoped(catalog, read.filter((x) => x.scan));
  const sum = tally(known);
  const walked = new Map();
  for (const { s, scan } of read) {
    if (!scan) continue;
    const w = walk(s, scan, { runs: allRuns, catalog: known, now });
    walked.set(s.id, w);
    sum.add(s, w);
  }
  // A gate goes to the session working nearest its time, among those that ran it.
  const gates = new Map();
  for (const r of runs) {
    if (!countsAsRun(r)) continue;
    for (const g of (r.timeline?.marks ?? []).filter((m) => m.kind === 'gate')) {
      const t = at(g.ts);
      if (t == null) continue;
      let best = null, gap = Infinity;
      for (const id of confirmed(r)) for (const m of walked.get(id)?.main ?? []) if (Math.abs(m.t - t) < gap) { gap = Math.abs(m.t - t); best = id; }
      if (best) (gates.get(best) ?? gates.set(best, []).get(best)).push({ kind: 'gate', t, label: g.label ?? 'gate', result: g.result ?? null, run: r.id });
    }
  }
  const lanes = read.map(({ s, scan }) => {
    const w = walked.get(s.id);
    if (!scan || !w) return { id: s.id, started: s.started ?? null, missing: true, new: 0, segments: [], agents: [], marks: [] };
    const agents = w.agents.filter((a) => a.from != null).sort((a, b) => a.from - b.from).map((a) => ({
      type: a.type, origin: originOf('agent', a.type, known), desc: a.desc, model: a.model, owner: keyOf(a.owner), run: a.owner.run, from: a.from, to: a.to,
      new: a.msgs.reduce((n, m) => n + m.new, 0), calls: a.msgs.length, skills: a.skills,
    }));
    const segments = blocksOf(w.main, known);
    const marks = [
      ...(scan.main.compactions ?? []).map((c) => ({ kind: 'compaction', t: at(c.ts), label: 'context compacted' })),
      ...(s.commits ?? []).map((c) => ({ kind: 'commit', t: at(c.ts), label: [String(c.sha ?? '').slice(0, 7), c.subject].filter(Boolean).join(' ') })),
      ...(gates.get(s.id) ?? []),
    ].filter((m) => m.t != null).sort((a, b) => a.t - b.t);
    return { id: s.id, started: s.started ?? null, new: segments.reduce((n, x) => n + x.new, 0) + agents.reduce((n, a) => n + a.new, 0), segments, agents, marks };
  });
  const { totals, owners, agents, mcp } = sum.result();
  return { generated: new Date(now).toISOString(), lanes, totals, used: { owners, agents, mcp }, read: { sessions: ordered.length, with_transcript: walked.size } };
}
