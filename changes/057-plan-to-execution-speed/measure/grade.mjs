// Plan 057 slice 5, the pilot's grader. Read-only and offline: grades bug-resolution and feature-development runs from
// their ledgers and session transcripts, per run and as medians per playbook, for goals G1 to G5 of plan 057.
// Usage: node grade.mjs --tickets <Vault tickets folder> --transcripts <~/.claude/projects folder>
//          [--since <ISO date>] [--until <ISO date>] [--runs <file: one run folder per line, relative to --tickets>]
//          [--assume-price <model>=<in>,<out>,<cache read>  (USD per M tokens; repeatable)] [--json <out file>]
// Prices come from tools/cockpit/prices.mjs. A model with no row there is reported as unpriced and left out of the
// cost; --assume-price adds a separate "assumed" cost for it, labelled probable, never mixed into the priced one.
// Started from the one-off analyze.mjs and summarize.mjs that produced the plan's baseline (measure-report.md).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { messageCost } = await import(new URL('../../../tools/cockpit/prices.mjs', import.meta.url).href);
const ms = (t) => Date.parse(t);
const fwd = (s) => String(s ?? '').replace(/\\/g, '/');
let txDirs = []; let TX = '';
let ROOTS = []; // the run's repository roots (state.yaml repos.*.worktree), lower case, forward slashes

function findTx(sid) { for (const d of txDirs) { const f = path.join(TX, d, sid + '.jsonl'); if (fs.existsSync(f)) return f; } return null; }

// ---------- transcript parse ----------
function parse(file) {
  const msgs = new Map(); const order = []; const lines = []; const tools = new Map();
  for (const l of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!l || l[0] !== '{') continue; let e; try { e = JSON.parse(l); } catch { continue; }
    if (!e.timestamp) continue; const t = ms(e.timestamp);
    if (e.type === 'assistant' && e.message?.id) {
      const m = e.message; let r = msgs.get(m.id);
      if (!r) { r = { id: m.id, t, tEnd: t, model: m.model, u: m.usage, calls: [] }; msgs.set(m.id, r); order.push(r); lines.push({ t, kind: 'assistant', r }); }
      r.tEnd = Math.max(r.tEnd, t); if (m.usage) r.u = m.usage;
      for (const c of m.content ?? []) if (c.type === 'tool_use' && !tools.has(c.id)) { const call = { id: c.id, name: c.name, input: c.input ?? {}, t, msg: r }; tools.set(c.id, call); r.calls.push(call); }
    } else if (e.type === 'user') {
      const c = e.message?.content;
      if (Array.isArray(c) && c.some((x) => x.type === 'tool_result')) {
        for (const x of c) if (x.type === 'tool_result') { const call = tools.get(x.tool_use_id); const size = JSON.stringify(x.content ?? '').length; if (call) { call.tr = t; call.size = size; } lines.push({ t, kind: 'result', call }); }
      } else {
        const s = typeof c === 'string' ? c : Array.isArray(c) ? c.map((x) => x.text ?? '').join(' ') : '';
        const ok = e.origin?.kind;
        if (ok === 'peer' || /<task-notification>|\[Subagent hand-back\]/.test(s)) { lines.push({ t, kind: 'notify' }); continue; }
        if (ok && ok !== 'human') continue;
        if (e.isMeta || /^\s*<(local-command|system-reminder)/.test(s)) continue;
        lines.push({ t, kind: 'human' });
      }
    }
  }
  lines.sort((a, b) => a.t - b.t);
  return { msgs: order, lines, tools: [...tools.values()] };
}

// ---------- classification ----------
const EXCL = /eos-vault|engineering-os|\/\.claude\/|\/temp\/|scratchpad|appdata/i;
function docClass(c) {
  const i = c.input; const f = fwd(i.file_path ?? i.path ?? ''); const cmd = fwd(i.command ?? '');
  if (/^mcp__atlassian/.test(c.name)) return 'tracker';
  if (['Agent', 'Task', 'SendMessage', 'TaskStop'].includes(c.name)) return 'dispatch';
  if (c.name === 'Bash' || c.name === 'PowerShell') {
    if (/playbooks\/phase\.mjs/.test(cmd)) return 'playbook-docs';
    if (/(ledger|log|checks)\.mjs|state\.yaml|run-state\//.test(cmd)) return 'records';
    if (/eos-vault\/projects\/[^ ]*\/runs\//.test(cmd) && !/(playwright|vitest|jest|npm|npx|pnpm|yarn|git )/.test(cmd)) return 'run-docs';
    return null;
  }
  if (f && (c.name === 'Read' || c.name === 'Write' || c.name === 'Edit')) {
    if (/\/runs\/[^/]+-r\d+\//.test(f)) return /state\.yaml|ledger/.test(f) ? 'records' : 'run-docs';
    if (/\.claude\/skills\/|engineering-os\/(playbooks|rules|docs)\/|eos-vault\/|\.claude\/agents\//.test(f)) return 'playbook-docs';
  }
  if (c.name === 'Skill' || c.name === 'ToolSearch') return 'playbook-docs';
  return null;
}
function cmdCat(cmd) {
  const s = fwd(cmd).toLowerCase();
  if (/playwright|cypress|\be2e\b|\.spec\.ts/.test(s)) return 'e2e';
  if (/vitest|jest|\b(npm|pnpm|yarn)( run)? test|nx (run-many[^|;]*)?test|test:unit|dotnet test|pytest|\.test\.tsx?/.test(s)) return 'unit';
  if (/\btsc\b|eslint|\blint\b|nx build|run build|typecheck|type-check/.test(s)) return 'build';
  if (/(npm|pnpm|yarn)( run)? (dev|start|serve)|nx serve|\bvite\b|start-process|docker|netstat|get-nettcpconnection|curl|invoke-webrequest|invoke-restmethod|localhost|127\.0\.0\.1|health|graphql|stop-process|taskkill|wait-on/.test(s)) return 'server';
  if (/start-sleep|\bsleep\b|until /.test(s)) return 'wait';
  if (/\bgit\s+grep|\bgrep\b|\brg\b|select-string|\bfind\b|get-childitem|\bls\b/.test(s)) return 'search';
  if (/\bgit\b/.test(s)) return 'git';
  if (/\bcat\b|\bhead\b|\btail\b|sed -n|get-content|rtk read|\bnl\b|\bawk\b/.test(s)) return 'read';
  return 'shell-other';
}
// time/cost category of one tool call
function toolCat(c) {
  const d = docClass(c); if (d) return d === 'dispatch' ? 'subagent' : 'docs:' + d;
  if (c.name === 'Bash' || c.name === 'PowerShell') return cmdCat(c.input.command);
  if (c.name === 'Monitor' || c.name === 'TaskOutput' || c.name === 'BashOutput') { const k = cmdCat(JSON.stringify(c.input)); return ['e2e', 'unit', 'build', 'server'].includes(k) ? k : 'wait'; }
  if (c.name === 'Read') return 'read'; if (c.name === 'Grep' || c.name === 'Glob') return 'search';
  if (c.name === 'Edit' || c.name === 'Write' || c.name === 'MultiEdit') return 'edit';
  if (/^mcp__playwright/.test(c.name)) return 'e2e';
  return 'tool-other';
}
function normRepo(p) {
  let s = fwd(p).replace(/^["']|["']$/g, '').toLowerCase();
  if (!s || EXCL.test(s)) return null;
  s = s.replace(/^[0-9a-f]{6,40}:|^(head|origin\/[\w-]+|[\w-]+\/[\w-]+)~?\d*:/, '');
  const m = s.match(/(?:^|\/)((?:apps|libs|packages|src|e2e|tests?|server|client|projects)\/.*)$/);
  if (m) return m[1];
  const o = ROOTS.find((r) => s.startsWith(r + '/')); if (o) return s.slice(o.length + 1);
  if (/^[a-z]:\//.test(s)) return null;
  return s.replace(/^\.\//, '');
}
const FILE_TOK = /[\w.~:/\\@-]+\.(?:tsx?|jsx?|mjs|cjs|json|graphql|gql|scss|css|html|ya?ml|cs|py|sql)\b/g;
function readsOf(c) {
  if (c.name === 'Read') { const r = normRepo(c.input.file_path); return r ? [r] : []; }
  if (c.name === 'Bash' || c.name === 'PowerShell') {
    const cmd = c.input.command ?? ''; if (!/\bcat\b|\bhead\b|\btail\b|sed -n|get-content|rtk read|git show|\bnl\b/i.test(cmd)) return [];
    return [...new Set((cmd.match(FILE_TOK) ?? []).map(normRepo).filter(Boolean))];
  }
  return [];
}
const isSearch = (c) => c.name === 'Grep' || c.name === 'Glob' || ((c.name === 'Bash' || c.name === 'PowerShell') && cmdCat(c.input.command) === 'search');
const BASH_EDIT = /sed -i|python3? -|python3? -c|node -e[^|]*writefile|git apply|set-content|out-file|\bcp\b|\bmv\b|cat >|tee /i;
function editTargets(c) {
  if (['Edit', 'Write', 'MultiEdit'].includes(c.name)) { const r = normRepo(c.input.file_path); return r ? [r] : []; }
  if ((c.name === 'Bash' || c.name === 'PowerShell') && BASH_EDIT.test(c.input.command ?? '') && !/^\s*cd [^;&]*eos-vault/i.test(c.input.command ?? '')) { if (docClass(c)) return []; return [...new Set(((c.input.command ?? '').match(FILE_TOK) ?? []).map(normRepo).filter((f) => f && /^(apps|libs|src|packages|e2e|tests?)\//.test(f) && !/node_modules|evidence|jest\.config|tsconfig|\.json$/.test(f)))]; }
  return [];
}
const isRepoEdit = (c) => editTargets(c).length > 0;
const tokOf = (u) => (u?.input_tokens ?? 0) + (u?.cache_read_input_tokens ?? 0) + (u?.cache_creation_input_tokens ?? 0) + (u?.output_tokens ?? 0);
const tier = (m) => /fable/i.test(m) ? 'fable' : /opus/i.test(m) ? 'opus' : /sonnet/i.test(m) ? 'sonnet' : /haiku/i.test(m) ? 'haiku' : 'other';
// Per run: the models with no price, and the cost at the prices the caller assumed for them (--assume-price).
let CUR = { unpriced: {}, assumed: 0 }; let ASSUME = [];
const assumedCost = (model, u) => { const a = ASSUME.find(([m]) => m === model); if (!a) return null; const p = a[1]; const write = u.cache_creation_input_tokens || 0, w1h = u.cache_creation?.ephemeral_1h_input_tokens || 0;
  return ((u.input_tokens || 0) * p.in + (u.output_tokens || 0) * p.out + (u.cache_read_input_tokens || 0) * p.read + (write - w1h) * p.in * 1.25 + w1h * p.in * 2) / 1e6; };
// Priced cost of one message; counts it once per run (count) into CUR.
const costOf = (r, count = true) => { if (r.model === '<synthetic>' || !r.u) return 0; const c = messageCost(r.model, r.u); if (c != null) { if (count) CUR.assumed += c; return c; }
  if (count) { const x = CUR.unpriced[r.model] ??= { msgs: 0, tokens: 0 }; x.msgs++; x.tokens += tokOf(r.u); CUR.assumed += assumedCost(r.model, r.u) ?? 0; }
  return 0; };

function overlap(spans, a, b) { const iv = spans.map(([s, e]) => [Math.max(s, a), Math.min(e, b)]).filter(([s, e]) => e > s).sort((x, y) => x[0] - y[0]); let tot = 0, cs = -Infinity, ce = -Infinity; for (const [s, e] of iv) { if (s > ce) { if (ce > cs) tot += ce - cs; cs = s; ce = e; } else ce = Math.max(ce, e); } if (ce > cs) tot += ce - cs; return tot; }
// interval timeline of one thread: each gap goes to what ended it
function timeline(px, from, to, subSpans) {
  const acc = {}; const add = (k, v) => { acc[k] = (acc[k] ?? 0) + v; };
  const L = px.lines.filter((x) => x.t >= from && x.t <= to);
  const events = []; // for phase assignment
  for (let i = 1; i < L.length; i++) {
    const a = L[i - 1], b = L[i]; let d = (b.t - a.t) / 60000; if (d <= 0) continue;
    let k;
    if (d > 120) k = 'idle';
    else if (b.kind === 'human') k = 'owner_wait';
    else if (b.kind === 'assistant') k = 'model';
    else if (b.kind === 'notify') k = subSpans.some(([s, e]) => s < b.t && e > a.t) ? 'subagent' : 'wait';
    else if (b.kind === 'result') k = b.call ? toolCat(b.call) : 'tool-other';
    else k = 'other';
    // the part of a model/wait gap during which a subagent ran is the subagent's (the main thread was waiting on it)
    if (k === 'model' || k === 'wait') { const ov = overlap(subSpans, a.t, b.t) / 60000; if (ov > 0.2) { add('subagent', ov); events.push({ t: b.t, k: 'subagent', d: ov }); d -= ov; } }
    if (d > 0) { add(k, d); events.push({ t: b.t, k, d }); }
  }
  return { acc, events };
}

function readLedger(dir) { return fs.readFileSync(path.join(dir, 'ledger.jsonl'), 'utf8').split('\n').map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((e) => e && e.ts); }
const first = (L, f, after = -Infinity) => { const e = L.find((x) => ms(x.ts) >= after && f(x)); return e ? ms(e.ts) : null; };
function role(desc, pb) {
  const d = (desc ?? '').toLowerCase();
  if (/review/.test(d)) return 'review'; // before "build": "review the build" is a review
  if (/\bbuild\b/.test(d)) return 'build'; // before "test": a build subagent writes failing tests first
  if (/\bmap\b/.test(d)) return 'map';
  if (/\bfix\b|implement/.test(d)) return 'fix';
  if (/reproduc|diagnos|investigat|repro|round/.test(d)) return 'investigate';
  if (/e2e|test|verif|proof/.test(d)) return 'tests';
  return 'other';
}

// Grades one run folder; L is its ledger. Returns the per-run record, or one with `skip` set.
function gradeRun(dir, rel, pb, L) {
  CUR = { unpriced: {}, assumed: 0 }; ROOTS = worktrees(dir);
  const sids = [...new Set(L.map((e) => e.session).filter(Boolean))];
  const R = { run: rel, pb, sessions: sids.length, missing: [] };
  const mains = []; const subs = [];
  for (const sid of sids) {
    const f = findTx(sid); if (!f) { R.missing.push(sid.slice(0, 8)); continue; }
    const px = parse(f);
    // window start: last human turn at or before the first ledger line of this session
    const sFirst = ms(L.find((e) => e.session === sid).ts); const sLast = ms([...L].reverse().find((e) => e.session === sid).ts) + 120000;
    const hum = px.lines.filter((x) => x.kind === 'human' && x.t <= sFirst); const from = hum.length ? hum[hum.length - 1].t : sFirst;
    mains.push({ sid, px, from, to: sLast });
    const sd = f.slice(0, -6) + '/subagents';
    if (fs.existsSync(sd)) for (const a of fs.readdirSync(sd).filter((x) => /^agent-.*\.jsonl$/.test(x))) {
      const meta = (() => { try { return JSON.parse(fs.readFileSync(path.join(sd, a.replace('.jsonl', '.meta.json')), 'utf8')); } catch { return {}; } })();
      const spx = parse(path.join(sd, a)); if (!spx.lines.length) continue;
      const s = spx.lines[0].t, e = spx.lines[spx.lines.length - 1].t;
      if (e < from || s > sLast) continue;
      subs.push({ id: a.slice(6, -6), desc: meta.description, role: role(meta.description, pb), px: spx, s, e });
    }
  }
  if (!mains.length) { R.skip = 'no transcript'; return R; }
  const W0 = Math.min(...mains.map((m) => m.from)), W1 = Math.max(...mains.map((m) => m.to));
  // ---------- phase markers: the phase is set by the latest marker at or before t (a second delivery may go back) ----------
  const gate = (id, res, after) => first(L, (e) => e.kind === 'gate' && e.id === id && (!res || e.result === res), after);
  const M = []; const mk = (t, p) => { if (p && t != null && !Number.isNaN(t)) M.push([t, p]); };
  let phases, planEnd, buildFrom, buildTo;
  if (pb === 'bug') {
    phases = ['P0 start', 'P1+P2 investigate', 'P3 go-ahead', 'P4 fix', 'P5 review', 'P6 verify', 'P7 ship'];
    for (const e of L) { const t = ms(e.ts);
      if (e.kind === 'gate' && e.id === 'G-PRE' && e.result === 'pass') mk(t, 'P1+P2 investigate');
      if (e.kind === 'gate' && e.id === 'G2' && e.result === 'waiting') mk(t, 'P3 go-ahead');
      if (e.kind === 'gate' && e.id === 'G2' && e.result === 'pass') mk(t, 'P4 fix');
      if (e.kind === 'step' && /^S19/.test(e.step ?? '')) mk(t, 'P6 verify');
      if (e.kind === 'gate' && e.id === 'G4') mk(t, 'P7 ship'); }
    for (const sb of subs) mk(sb.s, { investigate: 'P1+P2 investigate', fix: 'P4 fix', review: 'P5 review', tests: 'P6 verify' }[sb.role]);
    planEnd = gate('G2', 'pass') ?? W1;
  } else {
    phases = ['Read+Map', 'Plan (G1.9)', 'Build', 'Review', 'Validate', 'Tests', 'Ship'];
    for (const e of L) { const t = ms(e.ts);
      if (e.kind === 'gate' && e.id === 'G1.9') mk(t, e.result === 'pass' ? 'Build' : 'Plan (G1.9)');
      if (e.kind === 'gate' && e.id === 'G-VALIDATE') mk(t, e.result === 'pass' ? 'Tests' : 'Validate');
      if (e.kind === 'gate' && (e.id === 'G3.4' || e.id === 'G4.4')) mk(t, 'Ship'); }
    for (const sb of subs) mk(sb.s, { map: 'Read+Map', build: 'Build', review: 'Review', tests: 'Tests' }[sb.role]);
    planEnd = gate('G1.9', 'pass') ?? W1;
    buildFrom = planEnd; const nx = M.filter(([t, p]) => t > buildFrom && p !== 'Build').map(([t]) => t); buildTo = nx.length ? Math.min(...nx) : W1;
  }
  M.sort((x, y) => x[0] - y[0]);
  const phaseAt = (t) => { let p = phases[0]; for (const [mt, mp] of M) { if (mt <= t) p = mp; else break; } return p; };
  const B = phases.map((p) => [p]);
  // ---------- minutes per phase: active and owner wait (confirmed: transcript timestamps; phase borders from ledger markers) ----------
  const subSpans = subs.map((s) => [s.s, s.e]);
  const P = {}; for (const [n] of B) P[n] = {};
  for (const m of mains) { const tl = timeline(m.px, m.from, m.to, subSpans); for (const ev of tl.events) { const p = phaseAt(ev.t); P[p][ev.k] = (P[p][ev.k] ?? 0) + ev.d; } }
  R.phases = Object.fromEntries(B.map(([n]) => { const o = P[n]; const tot = Object.values(o).reduce((a, b) => a + b, 0); return [n, { active: tot - (o.owner_wait ?? 0) - (o.idle ?? 0), owner: o.owner_wait ?? 0 }]; }));
  R.activeMin = Object.values(R.phases).reduce((n, p) => n + p.active, 0); R.ownerMin = Object.values(R.phases).reduce((n, p) => n + p.owner, 0);
  R.subagents = subs.length;
  // ---------- cost by tier (confirmed for priced models); unpriced models listed; assumed cost only on request ----------
  const byTier = {}; let total = 0;
  const addCost = (r) => { const c = costOf(r); total += c; if (c) byTier[tier(r.model)] = (byTier[tier(r.model)] ?? 0) + c; };
  for (const m of mains) for (const r of m.px.msgs) if (r.t >= m.from && r.t <= m.to) addCost(r);
  for (const s of subs) for (const r of s.px.msgs) addCost(r);
  R.cost = total; R.costByTier = byTier; R.unpriced = CUR.unpriced; R.assumedCost = ASSUME.length ? CUR.assumed : null;
  const allCalls = [...mains.flatMap((m) => m.px.tools.filter((c) => c.t >= m.from && c.t <= m.to)), ...subs.flatMap((s) => s.px.tools)].sort((a, b) => a.t - b.t);
  // ---------- e2e runner commands before and in the verification window (probable: command pattern) ----------
  // The window opens at the P6 verify marker (bug) or the first G-VALIDATE pass (feature; else the first test subagent).
  // "In minus final" leaves out the window's last runner command, taken as the final all-green pass that the budget exempts.
  const verifyAt = pb === 'bug' ? (M.find(([, p]) => p === 'P6 verify') ?? [null])[0] : (gate('G-VALIDATE', 'pass') ?? (M.find(([, p]) => p === 'Tests') ?? [null])[0]);
  const runner = allCalls.filter((c) => /^(Bash|PowerShell)$/.test(c.name) && E2E_RUN.test(c.input.command ?? '') && !E2E_NOT.test(c.input.command ?? ''));
  const inWin = runner.filter((c) => verifyAt != null && c.t >= verifyAt).length;
  R.e2e = { total: runner.length, before: runner.length - inWin, inWindow: inWin, inMinusFinal: Math.max(0, inWin - 1), verifyFrom: verifyAt == null ? null : new Date(verifyAt).toISOString() };
  // ---------- owner questions after the plan passed (confirmed: ledger gates) ----------
  const planGate = pb === 'bug' ? 'G2' : 'G1.9'; const planPass = gate(planGate, 'pass');
  R.planPassed = planPass != null;
  R.postPlanQuestions = planPass == null ? [] : L.filter((g) => g.kind === 'gate' && ms(g.ts) > planPass && g.result === 'waiting' && !SHIP_GATES.test(g.id)).map((g) => g.id);
  R.planReopened = planPass == null ? 0 : L.filter((g) => g.kind === 'gate' && g.id === planGate && g.result === 'pass' && ms(g.ts) > planPass).length;
  // ---------- feature: Build's reads before its first edit that the map did not name (probable: path match) ----------
  if (pb === 'feature') {
    const named = new Set();
    for (const s of subs.filter((x) => x.role === 'map')) for (const c of s.px.tools) readsOf(c).forEach((f) => named.add(f));
    for (const m of mains) for (const c of m.px.tools) if (c.t >= m.from && c.t <= planEnd) readsOf(c).forEach((f) => named.add(f));
    const mapFile = path.join(dir, 'work', 'impact-map.txt');
    if (fs.existsSync(mapFile)) for (const t of fs.readFileSync(mapFile, 'utf8').match(FILE_TOK) ?? []) { const f = normRepo(t); if (f) named.add(f); }
    const isNamed = (f) => named.has(f) || [...named].some((n) => f.endsWith('/' + n) || n.endsWith('/' + f));
    // the main thread's calls in the Build window, and every call of a subagent that starts in it (Build runs in one since plan 057)
    const calls = [...mains.flatMap((m) => m.px.tools.filter((c) => c.t > buildFrom && c.t <= buildTo)),
      ...subs.filter((s) => s.s > buildFrom && s.s < buildTo).flatMap((s) => s.px.tools)].sort((a, b) => a.t - b.t);
    const files = new Set(); let readCalls = 0, edited = false;
    for (const c of calls) { if (isRepoEdit(c)) { edited = true; break; } if (docClass(c)) continue; const rd = readsOf(c).filter((f) => !isNamed(f)); if (rd.length) { readCalls++; rd.forEach((f) => files.add(f)); } }
    R.unmappedReads = calls.length ? { files: [...files], calls: readCalls, edited } : null;
  }
  // ---------- bug: investigation subagents dispatched before a red G1 (G1 pass) and before the owner's first G-REPRO answer,
  // after which a further one is the owner's call; role from the subagent's description, probable ----------
  if (pb === 'bug') {
    const red = gate('G1', 'pass'); R.redG1 = red == null ? null : new Date(red).toISOString();
    const ans = L.find((e) => e.kind === 'answer' && /repro/i.test(`${e.sheet ?? ''} ${e.gate ?? ''}`)); const until = Math.min(red ?? Infinity, ans ? ms(ans.ts) : Infinity);
    R.investigatorsBeforeRed = subs.filter((s) => s.role === 'investigate' && s.s < until).length;
  }
  // ---------- review rounds and Critical or High findings (confirmed: ledger review lines) ----------
  const rv = L.filter((e) => e.kind === 'review');
  R.review = { rounds: rv.length, criticalHigh: rv.reduce((n, e) => n + (Number(e.critical) || 0) + (Number(e.high) || 0), 0) };
  // ---------- acceptance items confirmed (verification/ac-matrix.md) ----------
  R.ac = acRows(path.join(dir, 'verification', 'ac-matrix.md'));
  R.window = [new Date(W0).toISOString(), new Date(W1).toISOString()];
  return R;
}

const E2E_RUN = /\bplaywright(?:\.cmd)?\s+test\b|\bcypress\s+run\b|\bwdio\s+run\b|\bnx\s+(?:run\s+\S+:)?e2e\b|\b(?:npm|pnpm|yarn)(?:\s+run)?\s+[\w:-]*e2e\b/i;
const E2E_NOT = /\bplaywright\s+(?:install|show-report|codegen)\b/i;
const SHIP_GATES = /^(G5|G4\.4|G4|G-VALIDATE)$/; // ship and validate waits are expected owner turns, not questions

// Acceptance rows of verification/ac-matrix.md: table rows whose ID starts with AC (the Status, Verdict or Result cell),
// or "## AC-n" headings with a "Status:" line. A row is confirmed when it says so, or (older matrices) when it says
// a bare pass or met with no qualifier; the share is then labelled probable.
function acRows(file) {
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, 'utf8'); const lines = text.split(/\r?\n/); const st = []; let head = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    if (!l.startsWith('|')) {
      head = null;
      if (/^#{2,4}\s+AC\b/i.test(l)) for (let j = i + 1; j < lines.length && !/^#/.test(lines[j]); j++) { const m = lines[j].match(/^\s*\**(?:status|verdict|result)\**\s*:\s*(.*)$/i); if (m) { st.push(m[1]); break; } }
      continue;
    }
    const cells = l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
    if (!head) { head = cells; continue; }
    if (!/^(ac|item|id|#|criteri)/i.test(head[0] ?? '')) continue;
    // only acceptance items: an ID that starts with AC (AC-r and AC-p rows included, they are approved items), or a number under a column headed AC
    if (!/^[*_`]*AC\b/i.test(cells[0] ?? '') && !(/^AC\b/i.test(head[0]) && /^\d/.test(cells[0] ?? ''))) continue;
    const si = head.findIndex((h) => /^(status|verdict|result)$/i.test(h.replace(/\*/g, '')));
    st.push(si >= 0 ? cells[si] ?? '' : cells.join(' | '));
  }
  const said = (v) => /^confirmed\b/i.test(v) || (/\bconfirmed\b/i.test(v) && !/probable/i.test(v));
  const bare = (v) => /^(pass|met|green|done|ok)\b/i.test(v) && !/probable|unit only|no live|partial|waiv|\bnot\b/i.test(v);
  const vs = st.map((s) => s.replace(/[*_`]/g, '').trim());
  const confirmed = vs.filter((v) => said(v) || bare(v)).length; const inferred = vs.some((v) => !said(v) && bare(v));
  return { rows: st.length, confirmed, share: st.length ? confirmed / st.length : null, label: inferred ? 'probable' : 'confirmed' };
}

function worktrees(dir) {
  const f = path.join(dir, 'state.yaml'); if (!fs.existsSync(f)) return [];
  return [...fs.readFileSync(f, 'utf8').matchAll(/^\s+worktree:\s*"?([^"\r\n]+?)"?\s*$/gm)].map((m) => fwd(m[1]).toLowerCase().replace(/\/$/, '')).filter((x) => x && x !== '~');
}
const stateField = (text, k) => (text.match(new RegExp(`^${k}:\\s*"?([^"\\r\\n]+?)"?\\s*$`, 'm')) ?? [])[1] ?? null;
const PLAYBOOKS = { 'bug-resolution': 'bug', 'feature-development': 'feature' };

// Selects the run folders (by state.yaml `updated`, and an optional list), grades each, and takes medians per playbook.
export async function grade({ tickets, transcripts, since, until, runs, assume = [] }) {
  TX = transcripts; txDirs = fs.readdirSync(TX).filter((d) => fs.statSync(path.join(TX, d)).isDirectory());
  ASSUME = assume.map((a) => { const [m, p] = a.split('='); const [i, o, r] = (p ?? '').split(',').map(Number); if (!m || [i, o, r].some((x) => !Number.isFinite(x))) throw new Error(`--assume-price wants <model>=<in>,<out>,<cache read>, got ${a}`); return [m, { in: i, out: o, read: r }]; });
  const only = runs ? new Set(runs.map((r) => fwd(r).trim().replace(/\/$/, '')).filter(Boolean)) : null;
  const lo = since ? ms(since) : -Infinity, hi = until ? ms(until) : Infinity;
  const out = { runs: [], skipped: [], medians: {}, assume: ASSUME.map(([m, p]) => `${m}=${p.in},${p.out},${p.read}`) };
  const seen = new Map(); // ticket -> sessions already graded, so a later run of the same session is not counted twice
  for (const t of fs.readdirSync(tickets).sort()) {
    const rd = path.join(tickets, t, 'runs'); if (!fs.existsSync(rd)) continue;
    for (const r of fs.readdirSync(rd).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
      const dir = path.join(rd, r); const rel = `${t}/runs/${r}`; const sf = path.join(dir, 'state.yaml');
      if (!fs.existsSync(sf)) continue;
      const st = fs.readFileSync(sf, 'utf8'); const pb = PLAYBOOKS[stateField(st, 'playbook') ?? r.replace(/-r\d+$/, '')];
      if (!pb) continue;
      if (only && !only.has(rel)) continue;
      const up = ms(stateField(st, 'updated') ?? ''); if (!(up >= lo && up <= hi)) continue;
      if (!fs.existsSync(path.join(dir, 'ledger.jsonl'))) { out.skipped.push({ run: rel, why: 'no ledger' }); continue; }
      const L = readLedger(dir); if (!L.length) { out.skipped.push({ run: rel, why: 'empty ledger' }); continue; }
      const sids = [...new Set(L.map((e) => e.session).filter(Boolean))]; const prev = seen.get(t) ?? new Set();
      if (sids.length && sids.every((s) => prev.has(s))) { out.skipped.push({ run: rel, why: 'its sessions belong to an earlier run of the same ticket (counted there)' }); continue; }
      sids.forEach((s) => prev.add(s)); seen.set(t, prev);
      const R = gradeRun(dir, rel, pb, L);
      if (R.skip) out.skipped.push({ run: rel, why: R.skip }); else out.runs.push(R);
    }
  }
  for (const pb of ['bug', 'feature']) {
    const rs = out.runs.filter((r) => r.pb === pb); if (!rs.length) continue;
    const ph = Object.keys(rs[0].phases);
    out.medians[pb] = {
      runs: rs.length, activeMin: med(rs.map((r) => r.activeMin)), ownerMin: med(rs.map((r) => r.ownerMin)),
      cost: rs.some((r) => Object.keys(r.unpriced).length) && !ASSUME.length ? null : med(rs.map((r) => r.cost)),
      assumedCost: ASSUME.length ? med(rs.map((r) => r.assumedCost)) : null, unpricedRuns: rs.filter((r) => Object.keys(r.unpriced).length).length,
      phases: Object.fromEntries(ph.map((p) => [p, { active: med(rs.map((r) => r.phases[p].active)), owner: med(rs.map((r) => r.phases[p].owner)) }])),
      e2e: { total: med(rs.map((r) => r.e2e.total)), before: med(rs.map((r) => r.e2e.before)), inWindow: med(rs.map((r) => r.e2e.inWindow)), inMinusFinal: med(rs.map((r) => r.e2e.inMinusFinal)), max: Math.max(...rs.map((r) => r.e2e.total)) },
      postPlan: { runs: rs.filter((r) => r.planPassed).length, withQuestion: rs.filter((r) => r.planPassed && (r.postPlanQuestions.length || r.planReopened)).length, median: med(rs.filter((r) => r.planPassed).map((r) => r.postPlanQuestions.length)) },
      review: { rounds: med(rs.map((r) => r.review.rounds)), criticalHigh: med(rs.map((r) => r.review.criticalHigh)) },
      acShare: med(rs.map((r) => r.ac?.share)), acRuns: rs.filter((r) => r.ac?.rows).length,
    };
    if (pb === 'feature') { const b = rs.filter((r) => r.unmappedReads?.edited); out.medians[pb].unmappedReads = { runs: b.length, files: med(b.map((r) => r.unmappedReads.files.length)), calls: med(b.map((r) => r.unmappedReads.calls)) }; }
    if (pb === 'bug') out.medians[pb].investigators = { median: med(rs.map((r) => r.investigatorsBeforeRed)), runsWithSecond: rs.filter((r) => r.investigatorsBeforeRed >= 2).length };
  }
  return out;
}
const med = (xs) => { const v = xs.filter((x) => typeof x === 'number' && !Number.isNaN(x)).sort((a, b) => a - b); if (!v.length) return null; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };

// ---------- text report ----------
const f0 = (x) => (x == null ? '-' : String(Math.round(x)));
const f1 = (x) => (x == null ? '-' : String(Math.round(x * 10) / 10));
const usd = (x) => (x == null ? '-' : '$' + x.toFixed(2));
const pct = (x) => (x == null ? '-' : Math.round(x * 100) + '%');
const NAMES = { bug: 'bug-resolution', feature: 'feature-development' };
export function format(g) {
  const o = []; const P = (s) => o.push(s);
  P('Plan 057 grader. Labels: [confirmed] computed from the records; [probable] a heuristic, named beside it.');
  P('Cost: compare a pilot with the baseline only by the cost with assumed prices, run under the same --assume-price as the baseline; a priced-only median leaves unpriced messages out.');
  if (g.assume.length) P(`Assumed prices for unpriced models (USD per M in,out,cache read; [probable]): ${g.assume.join('; ')}`);
  for (const R of g.runs) {
    P(`\n== ${NAMES[R.pb]}  ${R.run}  (sessions ${R.sessions}, subagents ${R.subagents}${R.missing.length ? ', transcripts missing: ' + R.missing.join(' ') : ''})`);
    P(`  minutes [confirmed]: active ${f0(R.activeMin)} + owner wait ${f0(R.ownerMin)} | ${Object.entries(R.phases).map(([p, v]) => `${p} ${f0(v.active)}/${f0(v.owner)}`).join(', ')}`);
    const up = Object.entries(R.unpriced);
    P(`  cost [confirmed, list price]: ${usd(R.cost)} (${Object.entries(R.costByTier).map(([t, v]) => `${t} ${usd(v)}`).join(', ') || 'none priced'})${up.length ? `; unpriced: ${up.map(([m, v]) => `${m} ${v.msgs} msgs ${Math.round(v.tokens / 1000)}k tokens`).join(', ')}` : ''}${R.assumedCost != null ? `; with assumed prices ${usd(R.assumedCost)} [probable]` : ''}`);
    P(`  e2e runner commands [probable: command pattern]: ${R.e2e.total} = ${R.e2e.before} before + ${R.e2e.inWindow} in the verification window (${R.e2e.inMinusFinal} without its final pass)${R.e2e.verifyFrom ? '' : ' (no verification marker)'}`);
    if (R.pb === 'feature') P(`  Build reads before its first edit not named by the map [probable: path match]: ${R.unmappedReads ? `${R.unmappedReads.files.length} files in ${R.unmappedReads.calls} calls${R.unmappedReads.edited ? '' : ' (no edit in Build)'}` : 'no Build phase'}`);
    if (R.pb === 'bug') P(`  investigation subagents before a red G1 [probable: role from description]: ${R.investigatorsBeforeRed}${R.redG1 ? '' : ' (G1 never red)'}`);
    P(`  owner questions after the plan passed [confirmed]: ${R.planPassed ? `${R.postPlanQuestions.length}${R.postPlanQuestions.length ? ' (' + R.postPlanQuestions.join(' ') + ')' : ''}${R.planReopened ? `, plan gate passed again ${R.planReopened}x` : ''}` : 'plan never passed'}`);
    P(`  review [confirmed]: ${R.review.rounds} rounds, ${R.review.criticalHigh} Critical or High`);
    P(`  AC rows confirmed [${R.ac?.label ?? 'confirmed'}]: ${R.ac ? `${R.ac.confirmed}/${R.ac.rows} (${pct(R.ac.share)})` : 'no ac-matrix.md'}`);
  }
  if (g.skipped.length) P(`\nSkipped: ${g.skipped.map((s) => `${s.run} (${s.why})`).join('; ')}`);
  for (const [pb, M] of Object.entries(g.medians)) {
    P(`\n## Medians, ${NAMES[pb]} (${M.runs} runs)`);
    P(`  active min ${f0(M.activeMin)}, owner wait ${f0(M.ownerMin)} [confirmed]`);
    P(`  per phase, active/owner [confirmed]: ${Object.entries(M.phases).map(([p, v]) => `${p} ${f0(v.active)}/${f0(v.owner)}`).join(', ')}`);
    P(M.cost == null ? `  cost: no priced median: ${M.unpricedRuns} runs hold unpriced messages; rerun with --assume-price`
      : `  cost ${usd(M.cost)} priced [confirmed]${M.unpricedRuns ? ` (leaves out the unpriced messages of ${M.unpricedRuns} runs: not comparable)` : ''}${M.assumedCost != null ? `; with assumed prices ${usd(M.assumedCost)} [probable]` : ''}`);
    P(`  e2e runner commands ${f1(M.e2e.total)}: before the verification window ${f1(M.e2e.before)}, in it ${f1(M.e2e.inWindow)}, in it without the final pass ${f1(M.e2e.inMinusFinal)}; max total ${M.e2e.max} [probable]`);
    if (M.unmappedReads) P(`  Build unmapped pre-edit reads: ${f1(M.unmappedReads.files)} files, ${f1(M.unmappedReads.calls)} calls (${M.unmappedReads.runs} runs whose Build reached an edit) [probable]`);
    if (M.investigators) P(`  investigators before a red G1: median ${f1(M.investigators.median)}, ${M.investigators.runsWithSecond} of ${M.runs} runs dispatched a second [probable]`);
    P(`  owner questions after the plan: ${M.postPlan.withQuestion} of ${M.postPlan.runs} runs that passed the plan, median ${f1(M.postPlan.median)} [confirmed]`);
    P(`  review rounds ${f1(M.review.rounds)}, Critical or High ${f1(M.review.criticalHigh)} per run [confirmed]`);
    P(`  AC rows confirmed: median share ${pct(M.acShare)} over ${M.acRuns} runs with a matrix [confirmed where the matrix labels rows, else probable]`);
  }
  return o.join('\n');
}

// ---------- command line ----------
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2); const opt = { assume: [] };
  for (let i = 0; i < a.length; i++) {
    const k = a[i], v = a[i + 1];
    if (k === '--tickets') opt.tickets = v; else if (k === '--transcripts') opt.transcripts = v; else if (k === '--since') opt.since = v; else if (k === '--until') opt.until = v;
    else if (k === '--runs') opt.runs = fs.readFileSync(v, 'utf8').split(/\r?\n/); else if (k === '--assume-price') opt.assume.push(v); else if (k === '--json') opt.json = v;
    else { console.error(`unknown argument ${k}`); process.exit(2); }
    i++;
  }
  if (!opt.tickets || !opt.transcripts) { console.error('usage: node grade.mjs --tickets <folder> --transcripts <folder> [--since <ISO>] [--until <ISO>] [--runs <file>] [--assume-price <model>=<in>,<out>,<read>] [--json <file>]'); process.exit(2); }
  const g = await grade(opt);
  console.log(format(g));
  if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(g, null, 1));
}
