#!/usr/bin/env node
// Plan 064 eval measure: active minutes, cost and every target metric of the plan, from agent transcripts only.
// Node, no dependencies; every path is an argument. Written from the audit scripts the plan's numbers came from.
//
//   node measure.mjs --label <name> --transcript <main.jsonl>... [--window <from>,<to>] [--run <run folder>]
//                    [--map <context map file>] [--paths strict] [--label <next set> ...] [--out <result.json>] [--json]
//   node measure.mjs --sets <sets.json> [--out <result.json>] [--json] [--dedupe-across-sets]      sets.json: [{label, transcripts[], window?, run?, map?, paths?}]
//   node measure.mjs --compare <a.json> <b.json>                            per-metric change of b against a, in percent
//
// One set is one run or trial: its main session transcripts, plus each `<session>/subagents/agent-*.jsonl` with its
// `.meta.json`. Messages outside the window (ISO times) are left out. `--run` names the run folder (its documents are
// the run records); `--map` names the context map the agents wrote, to count the files explored after it that it lacks.
// `--dedupe-across-sets` counts a message once when two sets' windows share a session (runs that overlapped in one session).
// `--paths strict` keys files only by the audit's source folders (apps, libs, src, packages, e2e), which the field
// baseline used; the default keys any file by its last two path segments too.
//
// Definitions (labels: counts and times are confirmed from the transcripts; classing a command into a topic by its
// text, and matching files by path, are probable):
//   activeMin       per message the wait before it plus its tools' wait, a gap over 20 minutes counted as 20 (a
//                   subagent's tool wait over 30 minutes as 30); the sum over all agents, so agents that ran at once add up
//   exploration     a Read/Grep/Glob of a source file, or a shell read (cat, grep, git grep/show/diff/log, ls, find)
//   fileCalls       exploration calls that name a file; crossAgentCalls: every file they name was explored before by
//                   an agent of the set other than the caller and never by the caller; redundantCalls: every file was explored before by any agent
//   rereads         a Read of a source file the same agent read before; noEdit: that agent edited no file since
//   mapMisses       files explored after the map was written, by any agent, that the map's text does not hold
//   check runs      jest, vitest, playwright test, tsc, eslint, nx test|lint|...; failed from the error flag or output
//   rerunNoEdit     a check whose command ran before with no source edit by any agent in between
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { messageCost } from '../../../tools/cockpit/prices.mjs';

const BS = String.fromCharCode(92);
const fwd = (s) => String(s ?? '').split(BS).join('/');
const MIN = 60e3;
const IDLE_CAP = 20 * MIN;
const SUB_TOOL_CAP = 30 * MIN;

const CHECK = /(jest(\.js)?\s|vitest\s|playwright(\.cmd)?\s+test|\btsc(\.js)?\b|eslint(\.js)?\s|nx(\.js)?\s+(test|lint|typecheck|run|affected|run-many))/;
const FAILED_OUT = /\bFAIL\b|failed|error TS\d|✖|Tests:.*\d+ failed|exit code [1-9]|Exit code [1-9]/;
const NOT_REPO = /eos-vault|engineering-os|\/\.claude\/|\/temp\/|scratchpad/i;
const WRITE_TOOLS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'];
const KINDS = 'step|gate|answer|side_effect|evidence|process|review|baseline|learning|artifact';
const LINE_RE = new RegExp(`^\\s*(${KINDS}) \\{\\s*"`);
const APPEND_AT = '(?:ledger\\.mjs"?|\\$\\{?[A-Za-z_]+\\}?"?)\\s+append';

/** `check.mjs --same <run> --tree -- <command>` asks whether a passing line holds; it runs nothing, so it is no check run. */
export const isSameQuery = (cmd) => /check\.mjs"?\s[^|;&]*--same\b/.test(fwd(cmd));

/** The command a check actually runs: what follows ` -- ` of a `check.mjs` call (the `--id` and the wrapper dropped), else the command itself. */
export function checkCore(cmd) {
  const c = fwd(cmd);
  const w = /check\.mjs"?\s/.exec(c);
  if (!w) return c;
  const at = c.indexOf(' -- ', w.index);
  return at < 0 ? c : c.slice(at + 4);
}

export const isCheckCommand = (cmd) => { const c = fwd(cmd); return CHECK.test(c) && !/<<|cat >/.test(c); };

const under = (p, root) => Boolean(root) && fwd(p).toLowerCase().startsWith(fwd(root).toLowerCase().replace(/\/+$/, '') + '/');

/** One tool call's class, as the audit scripts classed it: ctx.runRoot makes a path under that folder a run document. */
export function classify(c, ctx = {}) {
  const i = c.input ?? {}; const f = fwd(i.file_path ?? i.path ?? ''); const cmd = fwd(i.command ?? '');
  const inRun = ctx.runRoot && (under(f, ctx.runRoot) || cmd.toLowerCase().includes(fwd(ctx.runRoot).toLowerCase()));
  if (['Agent', 'Task', 'SendMessage', 'TaskStop', 'TaskOutput'].includes(c.name)) return 'dispatch';
  if (/^mcp__playwright/.test(c.name)) return 'browser';
  if (/^mcp__/.test(c.name)) return 'tracker';
  if (c.name === 'Bash' || c.name === 'PowerShell') {
    const heredoc = /<<|cat >/.test(cmd);
    if (CHECK.test(cmd) && !heredoc) return /playwright|-Spec /.test(cmd) ? 'e2e' : 'unit/type/lint';
    if (/-Spec |playwright/.test(cmd) && !heredoc) return 'e2e';
    if (/(ledger|log|checks|phase|state)\.mjs|state\.yaml/.test(cmd)) return 'records';
    if (/-(lines|progress)\.txt/.test(cmd)) return 'records';
    if ((/eos-vault\/projects\/[^ ]*\/runs\//.test(cmd) || inRun) && !/git /.test(cmd)) return 'run-docs';
    if (/\bgit (-C \S+ )?(commit|push|add|fetch|rebase|merge)|gh pr/.test(cmd)) return 'git-write';
    if (/Junction|worktree (add|remove)|npm (ci|install)|pnpm install|mklink/.test(cmd)) return 'env-setup';
    if (/Get-CimInstance|Get-Process|Stop-Process|netstat|Get-NetTCP|taskkill|wait-on|Start-Process|localhost|dev-server|nx serve/.test(cmd)) return 'server';
    if (/curl|Invoke-RestMethod|Invoke-WebRequest|graphql|secrets\.env/.test(cmd)) return 'api/data';
    if (/python[3]? |perl -pi|sed -i|writeFileSync/.test(cmd)) return 'script-edit';
    if (/\b(cat|grep|rg|sed -n|head|tail|ls|find|wc)\b|git (-C \S+ )?(--no-pager )?(diff|log|show|status|blame|grep|ls-files|ls-tree|rev-parse|merge-base)/.test(cmd)) return 'explore';
    return 'shell-other';
  }
  if (['Read', 'Grep', 'Glob'].includes(c.name)) {
    if (inRun) return 'run-docs';
    return /eos-vault|engineering-os|\.claude\//.test(f) ? (/\/runs\//.test(f) ? 'run-docs' : 'playbook-docs') : 'explore';
  }
  if (['Edit', 'Write', 'MultiEdit'].includes(c.name)) return inRun || /eos-vault|\/temp\/|scratchpad/i.test(f) ? 'run-docs' : 'edit';
  if (['Skill', 'ToolSearch'].includes(c.name)) return 'playbook-docs';
  return 'other';
}

/** Ledger lines a command or file text writes, by kind: one `<kind> <json>` per line of a batch, or `append <run> <kind> <json>`. */
export function ledgerLines(text) {
  const out = {}; const t = fwd(text);
  const one = t.match(new RegExp(`${APPEND_AT}\\s+\\S+\\s+(${KINDS})\\s+['"@{-]`));
  if (one) { out[one[1]] = 1; return out; }
  // one `<kind> {"...` per line of a heredoc, or joined by a literal \n inside a printf (the backslash became a slash in fwd)
  for (const m of t.matchAll(new RegExp(`(?:^|[\\s'"|;(]|/n)(${KINDS}) \\{\\s*"`, 'gm'))) out[m[1]] = (out[m[1]] || 0) + 1;
  return out;
}

/** An append call: the ledger tool's `append`, spelled out or through a shell variable that holds the tool (`$L append`). */
export const isAppendCommand = (cmd) => new RegExp(`${APPEND_AT}\\b`).test(fwd(cmd));
const isAppend = isAppendCommand;

const role = (d = '', t = '') => {
  d = String(d).toLowerCase();
  return /fidelity|judge/.test(d) ? 'judge' : /review/.test(d) ? 'review' : /investig|diagnos/.test(d) ? 'investigate'
    : /\bmap\b|impact/.test(d) ? 'map' : /repro|e2e|spec|test|verif|proof|final/.test(d) ? 'tests/e2e'
    : /fix|build|implement/.test(d) ? 'fix/build' : (t || 'other');
};

const KEY_DIRS = /\/(apps|libs|src|packages|e2e)\/.*$/;
/** A file's key, the same for the same file in two worktrees: from its first source folder; else (generic) its last two segments. */
export function fileKey(p, strict = false) {
  const f = '/' + fwd(p).toLowerCase();
  const m = f.match(KEY_DIRS);
  if (m) return m[0].slice(1);
  if (strict || !/\.[a-z0-9]+$/.test(f)) return null;
  return f.split('/').slice(-2).join('/');
}
const PATHRE = /(?:^|[\s"'=:(])((?:[A-Za-z]:)?[\w.\/~-]*(?:apps|libs|src|packages|e2e)\/[\w.\/@\[\]-]+\.(?:tsx?|jsx?|scss|css|json|graphql|gql))/g;
const PATHRE_GENERIC = /(?:^|[\s"'=:(])((?:[A-Za-z]:)?[\w.\/~-]+\.(?:mjs|cjs|tsx?|jsx?|py|html|scss|css|json|ya?ml))(?=$|[\s"'):;,])/g;
const isRunFile = (p, ctx) => NOT_REPO.test(fwd(p)) || /\/runs\/[^/]+\//.test(fwd(p)) || under(p, ctx.runRoot);

function filesOf(tl, ctx) {
  const out = new Set();
  const add = (p) => { const k = fileKey(p, ctx.strict); if (k && !isRunFile(p, ctx)) out.add(k); };
  if (tl.file) add(tl.file);
  if (tl.cmd) {
    const c = fwd(tl.cmd);
    for (const m of c.matchAll(PATHRE)) add(m[1]);
    if (!ctx.strict) for (const m of c.matchAll(PATHRE_GENERIC)) add(m[1]);
  }
  return out;
}

/** Messages of one transcript file: times, cost, tools with their class; results by tool id. */
function loadTranscript(file, ctx) {
  const msgs = new Map(); const order = []; const results = new Map(); const wantText = new Set(); let lastIn = null;
  for (const l of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!l || l[0] !== '{') continue;
    let e; try { e = JSON.parse(l); } catch { continue; }
    const m = e.message; const t = e.timestamp ? Date.parse(e.timestamp) : null;
    if (!t) continue;
    if (e.type === 'assistant' && m?.id) {
      let x = msgs.get(m.id);
      if (!x) { x = { id: m.id, t0: t, t1: t, prevIn: lastIn, cost: 0, priced: true, tools: [] }; msgs.set(m.id, x); order.push(x); }
      x.t1 = t;
      if (m.usage) { const c = messageCost(m.model, m.usage); x.priced = c !== null; x.cost = c ?? x.cost; }
      for (const c of m.content ?? []) {
        if (c.type !== 'tool_use') continue;
        const i = c.input ?? {};
        const tl = { id: c.id, name: c.name, cls: classify(c, ctx), file: i.file_path || i.path, cmd: i.command, desc: i.description, pattern: i.pattern, off: i.offset, lim: i.limit };
        if (c.name === 'Write' && typeof i.content === 'string' && i.content.trim()) {
          const lines = i.content.split('\n').filter((s) => s.trim());
          if (lines.every((s) => LINE_RE.test(s))) tl.batchLines = ledgerLines(i.content);
        }
        if ((c.name === 'Bash' || c.name === 'PowerShell') && isCheckCommand(i.command)) wantText.add(c.id);
        x.tools.push(tl);
      }
    } else if (e.type === 'user' && m) {
      lastIn = t;
      if (Array.isArray(m.content)) for (const c of m.content) {
        if (c.type !== 'tool_result') continue;
        const text = typeof c.content === 'string' ? c.content : (c.content ?? []).map((y) => y.text || '').join(' ');
        results.set(c.tool_use_id, { t, len: text.length, err: !!c.is_error, text: wantText.has(c.tool_use_id) ? text.slice(0, 4000) : '' });
      }
    }
  }
  for (const x of order) {
    x.gen = x.prevIn ? Math.max(0, x.t0 - x.prevIn) : 0;
    const rs = x.tools.map((tl) => results.get(tl.id)?.t).filter(Boolean);
    x.toolT = rs.length ? Math.max(0, Math.max(...rs) - x.t1) : 0;
    for (const tl of x.tools) tl.result = results.get(tl.id);
  }
  return order;
}

function agentsOf(mainFile) {
  const sd = path.join(mainFile.replace(/\.jsonl$/, ''), 'subagents');
  const out = [{ file: mainFile, who: 'main', role: 'main' }];
  if (fs.existsSync(sd)) for (const a of fs.readdirSync(sd).filter((n) => n.endsWith('.jsonl')).sort()) {
    let meta = {}; try { meta = JSON.parse(fs.readFileSync(path.join(sd, a.replace(/\.jsonl$/, '.meta.json')), 'utf8')); } catch { /* no meta: role is the type or other */ }
    out.push({ file: path.join(sd, a), who: a, role: role(meta.description, meta.agentType) });
  }
  return out;
}

const add = (o, k, v = 1) => { o[k] = (o[k] || 0) + v; };
const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const ratio = (a, b) => (b ? a / b : 0);

function shares(m) {
  m.t2.crossAgentShare = ratio(m.t2.crossAgentCalls, m.t2.fileCalls);
  m.t2.redundantShare = ratio(m.t2.redundantCalls, m.t2.fileCalls);
  m.t2.multiAgentFileShare = ratio(m.t2.filesBy2plus, m.t2.filesExplored);
  m.t4.failedShare = ratio(m.t4.failedCheckRuns, m.t4.checkRuns);
  return m;
}

function measureOne(set, seen = new Set()) {
  const strict = set.paths === 'strict';
  const ctx = { runRoot: set.run ? fwd(path.resolve(set.run)) : null, strict };
  const [lo, hi] = set.window ? set.window.map((s) => (s ? Date.parse(s) : null)) : [null, null];
  const all = []; let agentCount = 0;
  for (const mainFile of set.transcripts) {
    if (!fs.existsSync(mainFile)) throw new Error(`transcript not found: ${mainFile}`);
    for (const ag of agentsOf(path.resolve(mainFile))) {
      agentCount++;
      for (const x of loadTranscript(ag.file, ctx)) {
        if ((lo && x.t0 < lo) || (hi && x.t0 > hi) || seen.has(x.id)) continue;
        seen.add(x.id); all.push({ ...x, ag });
      }
    }
  }
  all.sort((a, b) => a.t0 - b.t0);

  const m = {
    label: set.label, window: set.window ?? null, messages: all.length, agents: agentCount,
    activeMin: 0, idleCappedMin: 0, cost: 0, unpricedMessages: 0,
    minutesByClass: { main: {}, sub: {} }, minutesByRole: {},
    t2: { mainExploreCalls: 0, mainExploreByPhase: {}, exploreCalls: 0, exploreCallsByRole: {}, exploreResultTokens: 0, exploreCost: 0,
      fileCalls: 0, crossAgentCalls: 0, redundantCalls: 0, filesExplored: 0, filesBy2plus: 0,
      rereads: { total: 0, noEdit: 0, identicalRange: 0 }, mapMisses: null },
    t1: { appendCalls: { main: 0, sub: 0, total: 0 }, validateCalls: 0, appendCallList: [], linesByKind: {}, linesByWriter: { main: 0, sub: 0, total: 0 },
      docWrites: 0, docFilesWritten: 0, docReedits: 0, docFiles: {}, docShellCalls: 0, minutes: 0, ledgerFileLines: null },
    t4: { checkRuns: 0, failedCheckRuns: 0, staticRuns: 0, staticFailed: 0, rerunNoEdit: 0 },
    t3: { e2eRuns: 0, specEdits: 0, specFilesEdited: 0, specReedits: 0 },
    edits: { total: 0, files: 0, reedits: 0 },
  };

  // Time and cost, per message.
  for (const x of all) {
    const isMain = x.ag.who === 'main';
    const ks = x.tools.length ? [...new Set(x.tools.map((t) => t.cls))] : ['talk/think'];
    let gen = x.gen; if (gen > IDLE_CAP) { m.idleCappedMin += (gen - IDLE_CAP) / MIN; gen = IDLE_CAP; }
    let toolT = x.toolT; if (!isMain && toolT > SUB_TOOL_CAP) toolT = SUB_TOOL_CAP;
    const share = (gen + toolT) / ks.length;
    for (const k of ks) { add(m.minutesByClass[isMain ? 'main' : 'sub'], k, share / MIN); if (!isMain) add(m.minutesByRole, x.ag.role, share / MIN); }
    m.activeMin += (gen + toolT) / MIN;
    m.cost += x.cost; if (!x.priced) m.unpricedMessages++;
    x.share = share;
  }

  // Events in order: every tool call with its agent.
  const ev = []; let seq = 0;
  for (const x of all) for (const tl of x.tools) ev.push({ x, tl, ag: x.ag, seq: seq++ });

  const runDocRel = (p) => {
    const f = fwd(p);
    if (ctx.runRoot && under(f, ctx.runRoot)) return f.slice(ctx.runRoot.length + 1);
    const r = f.match(/\/runs\/[^/]+\/(.+)$/); return r ? r[1] : null;
  };
  const mapName = set.map ? fwd(set.map).split('/').pop().toLowerCase() : null;
  let mapText = null; let mapWrittenAt = null;
  if (set.map && fs.existsSync(set.map)) mapText = fwd(fs.readFileSync(set.map, 'utf8')).toLowerCase();

  const firstBy = new Map(); const lastRead = new Map(); const lastEdit = new Map(); const readRanges = new Map();
  const lastCheck = new Map(); let editCount = 0; let phase = 'before-any-dispatch';
  const docCount = {}; const specCount = {}; const srcCount = {}; const missFiles = new Set(); let missCalls = 0; const lastTool = new Map();

  for (const { x, tl, ag } of ev) {
    const isMain = ag.who === 'main'; const w = isMain ? 'main' : 'sub'; const isShell = tl.name === 'Bash' || tl.name === 'PowerShell';
    const ntools = x.tools.length;

    if (isMain && (tl.name === 'Agent' || tl.name === 'Task')) phase = 'after-' + role(tl.desc) + '-dispatch';

    // T2 exploration
    if (tl.cls === 'explore') {
      m.t2.exploreCalls++; add(m.t2.exploreCallsByRole, ag.role);
      m.t2.exploreResultTokens += Math.round((tl.result?.len || 0) / 4);
      m.t2.exploreCost += x.cost / ntools;
      if (isMain) { m.t2.mainExploreCalls++; add(m.t2.mainExploreByPhase, phase); }
      const files = [...filesOf(tl, ctx)];
      if (files.length) {
        m.t2.fileCalls++;
        if (files.every((k) => firstBy.has(k))) m.t2.redundantCalls++;
        if (files.every((k) => { const by = firstBy.get(k); return by && by.size && !by.has(ag.who); })) m.t2.crossAgentCalls++;
        for (const k of files) { if (!firstBy.has(k)) firstBy.set(k, new Set()); firstBy.get(k).add(ag.who); }
        if (mapText !== null && mapWrittenAt !== null) {
          const missing = files.filter((k) => !mapText.includes(k));
          if (missing.length) { missCalls++; for (const k of missing) missFiles.add(k); }
        }
      }
    }
    if (tl.name === 'Read' && tl.file && !isRunFile(tl.file, ctx)) {
      const k = fileKey(tl.file, false);
      if (k) {
        const id = ag.who + '|' + k; const range = `${tl.off || 0}:${tl.lim || 0}`;
        if (lastRead.has(id)) {
          m.t2.rereads.total++;
          if ((lastEdit.get(id) ?? -1) < lastRead.get(id)) m.t2.rereads.noEdit++;
          if (readRanges.get(id).has(range)) m.t2.rereads.identicalRange++;
        }
        lastRead.set(id, seq0(ev, tl)); if (!readRanges.has(id)) readRanges.set(id, new Set()); readRanges.get(id).add(range);
      }
    }

    // Edits: source files (reread and rerun bookkeeping), run documents, specs.
    if (WRITE_TOOLS.includes(tl.name) && tl.file) {
      const rel = runDocRel(tl.file);
      if (rel !== null) {
        m.t1.docWrites++; add(docCount, rel);
        if (mapName && fwd(tl.file).toLowerCase().endsWith(mapName) && mapWrittenAt === null) mapWrittenAt = seq0(ev, tl);
      } else if (!NOT_REPO.test(fwd(tl.file))) {
        const k = fileKey(tl.file, false) ?? fwd(tl.file).toLowerCase();
        editCount++; m.edits.total++; add(srcCount, k);
        lastEdit.set(ag.who + '|' + (fileKey(tl.file, false) ?? ''), seq0(ev, tl));
        if (/e2e|playwright|\.spec\./.test(fwd(tl.file).toLowerCase())) { m.t3.specEdits++; add(specCount, k); }
      }
    } else if (isShell && tl.cls === 'script-edit') editCount++;
    if (isShell && tl.cls === 'run-docs') m.t1.docShellCalls++;
    if (isShell && mapName && tl.cls !== 'explore' && fwd(tl.cmd || '').toLowerCase().includes(mapName) && /<<|>>?\s*\S*context-map|cat >|tee /.test(fwd(tl.cmd)) && mapWrittenAt === null) mapWrittenAt = seq0(ev, tl);

    // T1 records
    if (isShell) {
      const cmd = fwd(tl.cmd || '');
      if (isAppend(cmd)) {
        m.t1.appendCalls[w]++; m.t1.appendCalls.total++;
        const kinds = ledgerLines(cmd); const n = Object.values(kinds).reduce((a, b) => a + b, 0);
        // lead: what runs before the append, minus variable assignments, cd and set (setup, not other work)
        let lead = cmd.split(/node\s+"?[^\s"]*ledger\.mjs|\$\{?[A-Za-z_]+\}?"?\s+append/)[0];
        const SETUP = /^\s*(?:(?:export\s+)?[A-Za-z_]\w*=(?:"[^"]*"|'[^']*'|\$\([^)]*\)|\S+)|cd\s+(?:"[^"]*"|\S+)|set\s+-\w+)\s*(?:&&|;|\n|$)\s*/;
        for (let g = 0; g < 40 && SETUP.test(lead) && lead.trim(); g++) lead = lead.replace(SETUP, '');
        lead = lead.trim();
        m.t1.appendCallList.push({ t: new Date(x.t0).toISOString(), who: isMain ? 'main' : ag.role, lines: n, kinds, lead: lead.slice(0, 160), target: (cmd.match(/append\s+["']?([^\s"']+)/) || [])[1]?.split('/').slice(-3).join('/') ?? null, prev: lastTool.get(ag.who) ?? null, batchFile: /--batch\s+@/.test(cmd) });
        for (const [k, c] of Object.entries(kinds)) { m.t1.linesByKind[k] ??= { main: 0, sub: 0 }; m.t1.linesByKind[k][w] += c; m.t1.linesByWriter[w] += c; m.t1.linesByWriter.total += c; }
      } else if (/ledger\.mjs"?\s+validate\b/.test(cmd)) m.t1.validateCalls++;
      else if (/-lines\.txt|batch[-\w]*\.(txt|jsonl)/.test(cmd) && /<<|>>|cat >|tee |echo |printf /.test(cmd)) {
        for (const [k, c] of Object.entries(ledgerLines(cmd))) { m.t1.linesByKind[k] ??= { main: 0, sub: 0 }; m.t1.linesByKind[k][w] += c; m.t1.linesByWriter[w] += c; m.t1.linesByWriter.total += c; }
      }
    }
    if (tl.batchLines) for (const [k, c] of Object.entries(tl.batchLines)) { m.t1.linesByKind[k] ??= { main: 0, sub: 0 }; m.t1.linesByKind[k][w] += c; m.t1.linesByWriter[w] += c; m.t1.linesByWriter.total += c; }

    // T4 / T3 checks and e2e
    if (isShell && isCheckCommand(tl.cmd) && !isSameQuery(tl.cmd)) {
      m.t4.checkRuns++;
      const out = tl.result?.text || '';
      const failed = Boolean(tl.result?.err) || FAILED_OUT.test(out);
      const e2e = tl.cls === 'e2e';
      if (failed) m.t4.failedCheckRuns++;
      if (!e2e) { m.t4.staticRuns++; if (failed) m.t4.staticFailed++; }
      const norm = checkCore(tl.cmd).replace(/^\s*cd\s+[^&;]+(&&|;)\s*/, '').replace(/\s*2>&1.*$/s, '').replace(/\s*\|.*$/s, '').replace(/\s+/g, ' ').trim();
      if (lastCheck.get(norm) === editCount) m.t4.rerunNoEdit++;
      lastCheck.set(norm, editCount);
    }
    if (isShell && tl.cls === 'e2e') m.t3.e2eRuns++;
    lastTool.set(ag.who, { cls: tl.cls, head: (isShell ? fwd(tl.cmd || '') : `${tl.name} ${fwd(tl.file || tl.pattern || '')}`).replace(/\s+/g, ' ').slice(0, 100) });
  }

  m.t2.filesExplored = firstBy.size;
  m.t2.filesBy2plus = [...firstBy.values()].filter((s) => s.size > 1).length;
  if (set.map) m.t2.mapMisses = mapWrittenAt === null || mapText === null
    ? { written: mapWrittenAt !== null, readable: mapText !== null, count: 0, calls: 0, files: [] }
    : { written: true, readable: true, count: missFiles.size, calls: missCalls, files: [...missFiles].sort() };

  m.t1.docFilesWritten = Object.keys(docCount).length; m.t1.docReedits = m.t1.docWrites - m.t1.docFilesWritten; m.t1.docFiles = docCount;
  m.t1.minutes = [...Object.values(m.minutesByClass)].reduce((a, c) => a + (c['records'] || 0) + (c['run-docs'] || 0), 0);
  m.edits.files = Object.keys(srcCount).length; m.edits.reedits = m.edits.total - m.edits.files;
  m.t3.specFilesEdited = Object.keys(specCount).length; m.t3.specReedits = m.t3.specEdits - m.t3.specFilesEdited;
  if (ctx.runRoot && fs.existsSync(path.join(set.run, 'ledger.jsonl'))) {
    const kinds = {};
    for (const l of fs.readFileSync(path.join(set.run, 'ledger.jsonl'), 'utf8').split('\n')) { if (!l) continue; try { add(kinds, JSON.parse(l).kind || 'unknown'); } catch { add(kinds, 'unparsed'); } }
    m.t1.ledgerFileLines = { total: Object.values(kinds).reduce((a, b) => a + b, 0), byKind: kinds };
  }
  m.activeMin = round(m.activeMin); m.idleCappedMin = round(m.idleCappedMin); m.cost = round(m.cost, 4); m.t2.exploreCost = round(m.t2.exploreCost, 4);
  m.t1.minutes = round(m.t1.minutes);
  for (const side of Object.values(m.minutesByClass)) for (const k of Object.keys(side)) side[k] = round(side[k]);
  for (const k of Object.keys(m.minutesByRole)) m.minutesByRole[k] = round(m.minutesByRole[k]);
  return shares(m);
}

// Position of a call in the ordered event list, so "before" and "after" compare calls, not clock times.
const pos = new WeakMap();
function seq0(ev, tl) {
  if (!pos.has(ev)) { const m = new Map(); ev.forEach((e, i) => m.set(e.tl, i)); pos.set(ev, m); }
  return pos.get(ev).get(tl);
}

function sumInto(a, b) {
  for (const [k, v] of Object.entries(b)) {
    if (/Share$/.test(k)) continue;
    if (typeof v === 'number') a[k] = (a[k] || 0) + v;
    else if (v && typeof v === 'object' && !Array.isArray(v) && k !== 'window') { a[k] ??= {}; sumInto(a[k], v); }
  }
  return a;
}

/** Measure each set; `total` sums the counts of all sets and rederives the shares. */
export function measureSets(sets, opts = {}) {
  const shared = opts.dedupeAcross ? new Set() : null;
  const out = sets.map((s) => measureOne(s, shared ?? new Set()));
  const t = {};
  for (const m of out) sumInto(t, m);
  t.t2.mapMisses = out.some((m) => m.t2.mapMisses) ? { count: out.reduce((a, m) => a + (m.t2.mapMisses?.count || 0), 0), calls: out.reduce((a, m) => a + (m.t2.mapMisses?.calls || 0), 0) } : null;
  shares(t);
  return { sets: out, total: t };
}

function flatten(o, prefix = '', acc = {}) {
  for (const [k, v] of Object.entries(o ?? {})) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'number') acc[key] = v;
    else if (v && typeof v === 'object' && !Array.isArray(v) && k !== 'window') flatten(v, key, acc);
  }
  return acc;
}

/** Rows {metric, a, b, changePct} for every numeric metric in either result; changePct is null when a is 0. */
export function compareTotals(a, b) {
  const fa = flatten(a.total ?? a), fb = flatten(b.total ?? b);
  return [...new Set([...Object.keys(fa), ...Object.keys(fb)])].sort().map((metric) => {
    const x = fa[metric] ?? 0, y = fb[metric] ?? 0;
    return { metric, a: x, b: y, changePct: x === 0 ? null : Math.round(((y - x) / x) * 1000) / 10 };
  });
}

const fmt = (n, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : '-');
export function table(result) {
  const head = ['label', 'active min', 'cost $', 'main expl', 'all expl', 'cross %', 'rereads', 'appends', 'model lines', 'doc w/re', 'checks fail/rerun', 'e2e runs'];
  const row = (m, label) => [label, fmt(m.activeMin), fmt(m.cost, 2), m.t2.mainExploreCalls, m.t2.exploreCalls, fmt(m.t2.crossAgentShare * 100, 0), m.t2.rereads.noEdit,
    m.t1.appendCalls.total, m.t1.linesByWriter.main, `${m.t1.docWrites}/${m.t1.docReedits}`, `${m.t4.failedCheckRuns}/${m.t4.rerunNoEdit}`, m.t3.e2eRuns].map(String);
  const rows = [head, ...result.sets.map((m) => row(m, m.label)), row(result.total, 'TOTAL')];
  const w = head.map((_, i) => Math.max(...rows.map((r) => r[i].length)));
  return rows.map((r) => r.map((c, i) => (i ? c.padStart(w[i]) : c.padEnd(w[i]))).join('  ')).join('\n');
}

function parseArgs(argv) {
  const o = { sets: [], out: null, json: false, compare: null, setsFile: null, dedupeAcross: false };
  let cur = null;
  const need = (i, what) => { if (argv[i] === undefined) throw new Error(`${what} needs a value`); return argv[i]; };
  const set = () => cur ?? (cur = { label: null, transcripts: [] }, o.sets.push(cur), cur);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--label') { cur = { label: need(++i, a), transcripts: [] }; o.sets.push(cur); }
    else if (a === '--transcript') set().transcripts.push(need(++i, a));
    else if (a === '--window') set().window = need(++i, a).split(',');
    else if (a === '--run') set().run = need(++i, a);
    else if (a === '--map') set().map = need(++i, a);
    else if (a === '--paths') set().paths = need(++i, a);
    else if (a === '--sets') o.setsFile = need(++i, a);
    else if (a === '--out') o.out = need(++i, a);
    else if (a === '--json') o.json = true;
    else if (a === '--dedupe-across-sets') o.dedupeAcross = true;
    else if (a === '--compare') { o.compare = [need(++i, a), need(++i, a)]; }
    else throw new Error(`unknown argument ${a}`);
  }
  for (const s of o.sets) s.label ??= path.basename(s.transcripts[0] ?? 'set', '.jsonl');
  return o;
}

function main(argv) {
  const o = parseArgs(argv);
  if (o.compare) {
    const [a, b] = o.compare.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
    const rows = compareTotals(a, b);
    const w = Math.max(...rows.map((r) => r.metric.length));
    console.log(`${'metric'.padEnd(w)}  ${'a'.padStart(10)}  ${'b'.padStart(10)}  change %`);
    for (const r of rows) console.log(`${r.metric.padEnd(w)}  ${String(round(r.a, 3)).padStart(10)}  ${String(round(r.b, 3)).padStart(10)}  ${r.changePct === null ? 'n/a' : (r.changePct > 0 ? '+' : '') + r.changePct}`);
    return 0;
  }
  let sets = o.sets;
  if (o.setsFile) {
    sets = JSON.parse(fs.readFileSync(o.setsFile, 'utf8'));
    if (!Array.isArray(sets)) throw new Error('--sets takes a JSON array of sets, not a result file');
  }
  if (!sets.length) throw new Error('no set: give --label/--transcript or --sets');
  const result = measureSets(sets, { dedupeAcross: o.dedupeAcross });
  if (o.out) fs.writeFileSync(o.out, JSON.stringify(result, null, 1));
  console.log(o.json ? JSON.stringify(result, null, 1) : table(result));
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { process.stderr.write(`measure: ${e.message}\n`); process.exitCode = 1; }
}
