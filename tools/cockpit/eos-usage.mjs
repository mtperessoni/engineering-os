// cockpit: what of engineering-os the work used (plan 010 slice 9, PRD CKP-ANA-09 to 11). From each session's
// transcript (transcript.mjs): the playbooks run, the rules loaded, the knowledge read or searched (the Vault's index,
// learnings and extensions, Core's standards) and the Core commands and hooks that ran. Sessions working on Core
// itself are counted apart: reading Core there is development, not use. Reads files, writes nothing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { analyticsOf, stats } from './analytics.mjs';

export const EOS = {
  minCompare: 5, // a with/without comparison is shown as meaningful only with this many sessions on each side
  charsPerToken: 4, // estimate: the transcript keeps characters, not tokens
};

/** A path as one comparable string: forward slashes, lower case, `/c/…` (Git Bash) as `c:/…`. */
export function normPath(p) {
  return String(p ?? '').replace(/\\/g, '/').replace(/^\/([a-zA-Z])\//, '$1:/').replace(/\/+$/, '').toLowerCase();
}
/** `p` relative to `root` (compared without case, Windows paths), in its own spelling; null when outside. */
const relUnder = (p, root) => {
  const a = normPath(p), r = normPath(root);
  if (!r || !(a === r || a.startsWith(`${r}/`))) return null;
  return String(p).replace(/\\/g, '/').replace(/^\/([a-zA-Z])\//, '$1:/').replace(/\/+$/, '').slice(r.length + 1);
};
const walk = (dir, keep, depth = 6) => {
  if (depth < 0) return [];
  let ents = [];
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return ents.flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name), keep, depth - 1) : keep(e.name) ? [path.join(dir, e.name)] : []));
};
const sizeOf = (f) => { try { return fs.statSync(f).size; } catch { return 0; } };
const isCli = (f) => { try { return fs.readFileSync(f, 'utf8').slice(0, 20).startsWith('#!'); } catch { return false; } };

/** Knowledge, by its path: the Vault's project index, top-level maps, learnings and extensions; Core's standards,
 *  glossary and docs index. Run folders, metrics, backups and archives are records, not knowledge. */
function knowledgeId(file, { core, vault }) {
  const v = relUnder(file, vault);
  if (v != null && /^projects\/[^/]+\/(?:[^/]+\.md|learnings\/.+|extensions\/.+)$/.test(v)) return `vault:${v}`;
  const c = relUnder(file, core);
  if (c != null && /^docs\/(?:standards\/.+|glossary\.md|index\.md)$/.test(c)) return `core:${c}`;
  return null;
}

/** The Claude settings files whose hooks may run Core commands. */
const SETTINGS = (core) => [path.join(os.homedir(), '.claude', 'settings.json'), path.join(os.homedir(), '.claude', 'settings.local.json'), path.join(core, '.claude', 'settings.json')];

/** Core command → the hook events it is registered on, from the settings files' `hooks` ({ Event: [{ hooks: [{ command }] }] }). */
function hookedTools(files, core) {
  const out = new Map();
  for (const f of files) {
    let s;
    try { s = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { continue; }
    for (const [event, groups] of Object.entries(s?.hooks ?? {})) {
      for (const g of Array.isArray(groups) ? groups : []) for (const h of Array.isArray(g?.hooks) ? g.hooks : []) for (const id of toolsIn(h?.command, core)) out.set(id, [...new Set([...(out.get(id) ?? []), event])]);
    }
  }
  return out;
}

/** Everything engineering-os offers, read from Core and the Vault: playbooks, rules, knowledge, Core commands (the
 *  scripts that start with a shebang; tests and libraries are not commands), each command with the hook events it
 *  runs on, if any. */
export function catalogOf({ core, vault, settings = SETTINGS(core), claudeMd = path.join(os.homedir(), '.claude', 'CLAUDE.md') }) {
  const hooked = hookedTools(settings, core);
  // The rules CLAUDE.md imports (`@<core>/rules/x.md` lines) load in every session; when it imports none of this Core's
  // rules, every rule file counts (the import may live elsewhere).
  let imported = new Set();
  try { imported = new Set(fs.readFileSync(claudeMd, 'utf8').split(/\r?\n/).filter((l) => l.startsWith('@')).map((l) => relUnder(l.slice(1).trim(), core)).filter(Boolean).map((r) => r.toLowerCase())); } catch { /* no CLAUDE.md */ }
  const out = [];
  let pbs = [];
  try { pbs = fs.readdirSync(path.join(core, 'playbooks'), { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('_') && fs.existsSync(path.join(core, 'playbooks', d.name, 'SKILL.md'))).map((d) => d.name); } catch { /* none */ }
  for (const p of pbs) out.push({ kind: 'playbook', id: `playbook:${p}`, name: p });
  for (const f of walk(path.join(core, 'rules'), (n) => n.endsWith('.md'), 0)) {
    const rel = `rules/${path.basename(f)}`;
    out.push({ kind: 'rule', id: `rule:${rel.toLowerCase()}`, name: rel, chars: sizeOf(f), loaded: imported.size ? imported.has(rel.toLowerCase()) : true });
  }
  const md = (n) => /\.md$/i.test(n);
  for (const f of [...walk(path.join(vault, 'projects'), md, 4), ...walk(path.join(core, 'docs'), md, 3)]) {
    const id = knowledgeId(f, { core, vault });
    if (id) out.push({ kind: 'knowledge', id, name: id.replace(/^(vault|core):/, ''), chars: sizeOf(f) });
  }
  for (const f of walk(path.join(core, 'tools'), (n) => n.endsWith('.mjs') && !n.endsWith('.test.mjs'))) {
    const rel = relUnder(f, core);
    if (!/(^|\/)(lib|shared|web)\//.test(rel) && isCli(f)) out.push({ kind: 'tool', id: `tool:${rel}`, name: rel, hook: hooked.get(`tool:${rel.toLowerCase()}`) ?? null });
  }
  return out;
}

/** The Core commands a shell command line runs: `<core>/tools/….mjs`, `$EOS_CORE/tools/….mjs`; never a test. */
function toolsIn(cmd, core) {
  const c = normPath(core);
  const line = String(cmd ?? '').replace(/\\/g, '/').toLowerCase().replace(/\$\{?eos_core\}?/g, c).replace(/(^|[\s"'=(])\/([a-z])\//g, '$1$2:/');
  const out = [];
  for (const m of line.matchAll(new RegExp(`${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/(tools/[\\w./-]+?\\.mjs)`, 'g'))) if (!m[1].endsWith('.test.mjs')) out.push(`tool:${m[1]}`);
  return out;
}

const SEARCH_CMD = /\b(?:grep|rg|find|ls|select-string|get-childitem|gci|dir)\b/i;
/** The paths a shell command line names, with $EOS_VAULT and $EOS_CORE resolved. */
function pathsIn(cmd, { core, vault }) {
  const line = String(cmd ?? '').replace(/\$\{?EOS_VAULT\}?/gi, String(vault).replace(/\\/g, '/')).replace(/\$\{?EOS_CORE\}?/gi, String(core).replace(/\\/g, '/'));
  return line.split(/[\s"'`;|&()<>,]+/).filter((x) => /[\\/]/.test(x)).map((x) => x.replace(/[.:]+$/, ''));
}

/** What of engineering-os one scanned session ({ main, agents }) used: [{ id, kind, name, uses, chars }], chars being
 *  what it put in the context (results read, rules loaded). Subagents count for their session. */
export function usageOfScan(t, { core, vault, catalog }) {
  const names = new Map(catalog.map((x) => [x.id, x]));
  const playbooks = new Set(catalog.filter((x) => x.kind === 'playbook').map((x) => x.name));
  const rows = new Map();
  const hit = (id, kind, chars = 0) => { const r = rows.get(id) ?? { id, kind, name: names.get(id)?.name ?? id.replace(/^[a-z]+:/, ''), uses: 0, chars: 0 }; r.uses++; r.chars += chars; rows.set(id, r); };
  for (const scan of [t.main, ...t.agents.map((a) => a.scan)]) {
    for (const k of scan.skills) { const n = String(k.name).split(':').at(-1); if (playbooks.has(n)) hit(`playbook:${n}`, 'playbook'); }
    for (const f of scan.instructions) { const r = relUnder(f.path, core); if (r && /^rules\/[^/]+\.md$/.test(r)) hit(`rule:${r}`, 'rule', f.chars); }
    for (const c of scan.calls) {
      if (c.name === 'Read') {
        const r = relUnder(c.target, core);
        const pb = r && /^playbooks\/([^/_][^/]*)\//.exec(r);
        if (pb && playbooks.has(pb[1])) { hit(`playbook:${pb[1]}`, 'playbook', c.chars); continue; }
        if (r && /^rules\/[^/]+\.md$/.test(r)) { hit(`rule:${r}`, 'rule', c.chars); continue; }
        const k = knowledgeId(c.target, { core, vault });
        if (k) hit(k, 'knowledge', c.chars);
      } else if (c.name === 'Grep' || c.name === 'Glob') {
        // The target is the pattern; the folder searched is in the call's path, kept in the target only when given.
        if (relUnder(c.path ?? '', vault) != null) hit('search:vault', 'knowledge', c.chars);
      } else if (c.name === 'Bash' || c.name === 'PowerShell') {
        const named = c.paths ? c.paths.join(' ') : c.target;
        for (const id of toolsIn(named, core)) hit(id, 'tool');
        // Knowledge read through the shell (cat, rtk read, head), or the Vault searched (grep, rg, find, ls).
        let searched = false;
        for (const p of pathsIn(named, { core, vault })) {
          const k = knowledgeId(p, { core, vault });
          if (k) hit(k, 'knowledge', 0);
          else if (relUnder(p, vault) != null && SEARCH_CMD.test(c.target)) searched = true;
        }
        if (searched) hit('search:vault', 'knowledge', c.chars);
      }
    }
    for (const h of scan.hooks) for (const id of toolsIn(h.command, core)) hit(id, 'tool');
  }
  return [...rows.values()];
}

/**
 * Over the last `days` calendar days: which sessions used what of engineering-os. `scanOf(id)` gives a session's
 * scanned transcript or null when it is gone. Sessions on Core itself (their folder is inside Core) are "core_dev":
 * counted per asset as dev_sessions, never in adoption, comparisons or "never used".
 */
export function eosUsageOf(snap, { days = 7, now = Date.now(), core, vault, scanOf, catalog = catalogOf({ core, vault }) }) {
  const a = analyticsOf(snap, { days, now });
  const rows = new Map(a.sessions.map((r) => [r.id, r]));
  const byId = new Map(snap.sessions.map((s) => [s.id, s]));
  const assets = new Map(catalog.map((x) => [x.id, { ...x, sessions: 0, dev_sessions: 0, uses: 0, chars: 0, last: null }]));
  const bySession = {}, byTask = {};
  const flow = [];
  let scanned = 0, gone = 0, dev = 0;
  for (const r of a.sessions) {
    const s = byId.get(r.id);
    const t = scanOf(r.id);
    if (!t) { gone++; continue; }
    scanned++;
    const isDev = relUnder(s?.cwd ?? '', core) != null;
    if (isDev) dev++;
    const used = usageOfScan(t, { core, vault, catalog });
    bySession[r.id] = used.map((u) => u.id);
    if (s?.subject && !isDev) { const k = `${s.project}/${s.subject}`; byTask[k] = [...new Set([...(byTask[k] ?? []), ...bySession[r.id]])]; }
    for (const u of used) {
      const row = assets.get(u.id) ?? { kind: u.kind, id: u.id, name: u.name, sessions: 0, dev_sessions: 0, uses: 0, chars: 0, last: null };
      if (isDev) row.dev_sessions++; else { row.sessions++; row.uses += u.uses; row.chars += u.chars; if (!row.last || r.started > row.last) row.last = r.started; }
      assets.set(u.id, row);
    }
    if (!isDev) flow.push({ row: r, kinds: new Set(used.map((u) => u.kind)) });
  }
  const has = (k) => flow.filter((f) => f.kinds.has(k)).length;
  const compare = [];
  for (const what of ['playbook', 'knowledge']) {
    const groups = new Map();
    for (const f of flow) { if (f.row.live || !f.row.split) continue; (groups.get(f.row.group) ?? groups.set(f.row.group, []).get(f.row.group)).push(f); }
    for (const [group, fs_] of groups) {
      const side = (xs) => ({ n: xs.length, median: stats(xs.map((f) => f.row.tokens_new)).median, rework: xs.length ? xs.filter((f) => f.row.drivers.some((d) => d.id === 'rework')).length / xs.length : null, active_median: stats(xs.map((f) => f.row.active_min)).median });
      const w = side(fs_.filter((f) => f.kinds.has(what))), wo = side(fs_.filter((f) => !f.kinds.has(what)));
      if (w.n && wo.n) compare.push({ what, group, with: w, without: wo, enough: w.n >= EOS.minCompare && wo.n >= EOS.minCompare });
    }
  }
  const list = [...assets.values()].map((x) => ({ ...x, tokens_est: Math.round(x.chars / EOS.charsPerToken) }));
  return {
    days, from: a.from,
    coverage: { sessions: a.sessions.length, scanned, no_transcript: gone, core_dev: dev },
    adoption: { sessions: flow.length, playbook: has('playbook'), knowledge: has('knowledge'), tool: has('tool'), any: flow.filter((f) => [...f.kinds].some((k) => k !== 'rule')).length },
    assets: list.filter((x) => x.sessions || x.dev_sessions).sort((x, y) => y.sessions - x.sessions || y.uses - x.uses),
    // A command that runs as a hook is never "unused": SessionStart and SessionEnd hooks leave no trace in a transcript.
    unused: list.filter((x) => !x.sessions && x.kind !== 'rule' && !x.hook).map(({ kind, id, name, dev_sessions }) => ({ kind, id, name, dev_sessions })),
    hooks: catalog.filter((x) => x.hook).map((x) => ({ id: x.id, name: x.name, events: x.hook })),
    // Every session loads the rules through CLAUDE.md; the transcript confirms it only from recent harness versions.
    rules: (() => { const chars = catalog.filter((x) => x.kind === 'rule' && x.loaded !== false).reduce((n, x) => n + (x.chars ?? 0), 0); return { chars, tokens_est: Math.round(chars / EOS.charsPerToken), confirmed_sessions: flow.filter((f) => f.kinds.has('rule')).length, sessions: flow.length }; })(),
    compare, by_session: bySession, by_task: byTask,
  };
}
