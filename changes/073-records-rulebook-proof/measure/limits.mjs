// Plan 073 slice 2a (plan 072 slice 2): what each subagent limit costs and buys, measured from run records and transcripts.
// Read-only over the Vault and the transcripts. Names no project: every path comes from the arguments.
// Usage: node limits.mjs --projects <Vault>/projects --project <id> --since <yyyy-mm-dd> --until <yyyy-mm-dd>
//          [--transcripts <dir>] [--agents <Core>/agents] [--settings <file>[,<file>...]] [--json <file>]
// Prints Markdown sections: 1 ceiling, 2 hand-overs past 2, 3 stall stop, 4 attempts ceiling, 5 hand-over against
// continuation, 6 the reproducer before its first test run, 7 models. Runs are labelled `<playbook> #n` by start time,
// never by subject; --json keeps the run paths for a local check.
//
// Definitions (the numbers in limits.md rest on them):
// - Work item: the `<item>-id[-k].txt` files of a run's subagents/ folder; agent k is the k-th dispatch of that item.
// - Ceiling fired: the agent's last text opens with `ceiling` (after optional markup).
// - Orientation of an agent: its leading calls until its first new step, a call the time map classifies as tests,
//   browser, product-edit, env, wait-bg or shell-other, or an edit of the kit. Reads, records and kit reads are orientation.
// - Context of a turn: input + cache read + cache write tokens of one API message (each message id once).
// - Continuation estimate for a hand-over: had the predecessor gone on, each of the successor's post-orientation turns
//   would have carried the predecessor's last context plus the successor's growth since its orientation ended.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { classifyCall, timeSplit } from '../../../tools/eval/collect.mjs';
import { readLedger } from '../../../tools/run-state/ledger.mjs';
import { messageCost } from '../../../tools/cockpit/prices.mjs';
import { parse } from '../../../tools/lib/yaml-subset.mjs';

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : null; };
const projects = arg('projects'); const project = arg('project');
if (!projects || !project) { console.error('usage: node limits.mjs --projects <Vault>/projects --project <id> --since <d> --until <d> [--transcripts <dir>] [--agents <dir>] [--settings <f,...>] [--json <file>]'); process.exit(2); }
const since = arg('since') ?? '0000'; const until = arg('until') ?? '9999';
const txRoot = arg('transcripts') ?? path.join(os.homedir(), '.claude', 'projects');
const vault = path.dirname(path.resolve(projects));
const ms = (t) => Date.parse(t);
const PAD = 3 * 60000;
const cat = (n, i) => classifyCall(n, i, { vault });
const NEW_STEP = new Set(['tests', 'browser', 'product-edit', 'env', 'wait-bg', 'shell-other']);
const NOT_ACTIVE = new Set(['idle', 'owner', 'wait-subagent', 'wait-bg']);
const dirs = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : []);
const readJsonl = (f) => fs.readFileSync(f, 'utf8').split('\n').flatMap((l) => { if (!l || l[0] !== '{') return []; try { return [JSON.parse(l)]; } catch { return []; } });
const med = (xs) => { const v = xs.filter((x) => typeof x === 'number' && !Number.isNaN(x)).sort((a, b) => a - b); if (!v.length) return null; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
const sum = (xs) => xs.reduce((n, x) => n + (x || 0), 0);
const k = (x) => (x === null || x === undefined ? '—' : x >= 1e6 ? `${Math.round(x / 1e5) / 10}M` : x >= 1e3 ? `${Math.round(x / 100) / 10}k` : String(Math.round(x * 10) / 10));
const usd = (x) => (x === null || x === undefined ? '—' : `$${Math.round(x * 100) / 100}`);
const text = (e) => (Array.isArray(e.message?.content) ? e.message.content.filter((c) => c?.type === 'text').map((c) => c.text).join('\n') : typeof e.message?.content === 'string' ? e.message.content : '');
const isResult = (e) => Array.isArray(e.message?.content) && e.message.content.some((c) => c?.type === 'tool_result');

// ---- transcripts
const tIdx = new Map();
for (const slug of dirs(txRoot)) for (const f of fs.readdirSync(path.join(txRoot, slug))) if (f.endsWith('.jsonl')) tIdx.set(f.slice(0, -6), path.join(txRoot, slug, f));
const agentFiles = (sessionFile) => {
  const out = new Map(); const sub = path.join(sessionFile.slice(0, -6), 'subagents');
  const walk = (d) => { if (!fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { const m = /^agent-(.+)\.jsonl$/.exec(e.name); if (m) out.set(m[1], p); } } };
  walk(sub); return out;
};

/** One agent transcript: its turns (context, output, cost), calls (category, turn) and its last text. */
function agentStats(file) {
  const E = readJsonl(file).filter((e) => e.timestamp && (e.type === 'assistant' || e.type === 'user'));
  let meta = {}; try { meta = JSON.parse(fs.readFileSync(file.replace(/\.jsonl$/, '.meta.json'), 'utf8')); } catch { /* none */ }
  const turns = []; const byId = new Map(); const calls = [];
  for (const e of E) {
    if (e.type !== 'assistant') continue;
    const m = e.message ?? {}; if (m.model === '<synthetic>') continue;
    let t = byId.get(m.id);
    if (!t && m.usage) {
      const u = m.usage;
      t = { i: turns.length, ts: e.timestamp, model: m.model, ctx: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), out: u.output_tokens || 0, write: u.cache_creation_input_tokens || 0, usd: messageCost(m.model, u) ?? 0 };
      turns.push(t); if (m.id) byId.set(m.id, t);
    }
    for (const c of Array.isArray(m.content) ? m.content : []) if (c?.type === 'tool_use') calls.push({ name: c.name, cat: cat(c.name, c.input), input: c.input ?? {}, ts: e.timestamp, turn: t ? t.i : turns.length - 1 });
  }
  // a continuation is a later user turn the dispatching thread sent (SendMessage); harness notes and images are not
  const users = E.filter((e) => e.type === 'user' && !isResult(e) && text(e).trim() && !/^\s*(<system-reminder>|<local-command|<command-|\[Image|Caveat:)/.test(text(e)));
  const lastText = [...E].reverse().find((e) => e.type === 'assistant' && text(e).trim());
  const report = lastText ? text(lastText).trim() : '';
  const split = timeSplit(E, cat);
  const active = Object.entries(split).filter(([kk]) => !NOT_ACTIVE.has(kk)).reduce((n, [, v]) => n + v, 0);
  return {
    type: meta.agentType ?? null, toolUseId: meta.toolUseId ?? null, picked: meta.pickedEffortModel ?? null, defaults: meta.launchedWithDefaults ?? null,
    start: E[0]?.timestamp ?? null, end: E.at(-1)?.timestamp ?? null, turns, calls, continuations: Math.max(0, users.length - 1),
    contSample: users.slice(1, 3).map((e) => text(e).replace(/\s+/g, ' ').slice(0, 90)),
    models: [...new Set(turns.map((t) => t.model))], ceiling: /^[\W_]*ceiling\b/i.test(report), done: /report:\s*done\s*$/i.test(report),
    active_min: Math.round(active * 10) / 10, tokens: sum(turns.map((t) => t.ctx + t.out)), usd: sum(turns.map((t) => t.usd)),
  };
}
const ctxAtCall = (a, n) => { const c = a.calls[n - 1]; return c && a.turns[c.turn] ? a.turns[c.turn].ctx : null; };
/** Leading calls before the first new step, and their turns' tokens, cost and minutes. */
function orientation(a) {
  let n = a.calls.findIndex((c) => NEW_STEP.has(c.cat) || (c.cat === 'kit' && /^(Edit|Write|MultiEdit|NotebookEdit)$/.test(c.name)));
  if (n < 0) n = a.calls.length;
  const lastTurn = n < a.calls.length ? a.calls[n].turn : a.turns.length; // the turn that takes the new step is not orientation
  const T = a.turns.slice(0, Math.max(0, lastTurn));
  const endTs = n < a.calls.length ? a.calls[n].ts : a.end;
  return { calls: n, turns: T.length, tokens: sum(T.map((t) => t.ctx + t.out)), usd: sum(T.map((t) => t.usd)), min: a.start && endTs ? (ms(endTs) - ms(a.start)) / 60000 : null, ctx_end: T.at(-1)?.ctx ?? a.turns[0]?.ctx ?? 0, firstNewTurn: lastTurn };
}

// ---- runs
const lo = ms(`${since}T00:00:00Z`); const hi = ms(`${until}T23:59:59Z`);
const runs = [];
const tickets = path.join(projects, project, 'tickets');
for (const s of dirs(tickets)) for (const name of dirs(path.join(tickets, s, 'runs'))) {
  const dir = path.join(tickets, s, 'runs', name);
  let st; try { st = parse(fs.readFileSync(path.join(dir, 'state.yaml'), 'utf8')); } catch { continue; }
  const t0 = ms(st.started); if (Number.isNaN(t0) || t0 < lo || t0 > hi) continue;
  runs.push({ dir, rel: path.relative(projects, dir).split(path.sep).join('/'), playbook: st.playbook ?? '?', status: st.status ?? null, started: st.started });
}
runs.sort((a, b) => ms(a.started) - ms(b.started));
const nth = {}; for (const r of runs) r.label = `${r.playbook} #${(nth[r.playbook] = (nth[r.playbook] ?? 0) + 1)}`;

const prompts = new Map(); const allAgents = []; const items = []; const dispatches = []; const sessions = []; const modelCmds = [];
for (const r of runs) {
  const entries = readLedger(r.dir).entries; r.entries = entries;
  const win = new Map();
  for (const e of entries) { const t = ms(e.ts); if (!e.session || Number.isNaN(t)) continue; const w = win.get(e.session) ?? [Infinity, -Infinity]; win.set(e.session, [Math.min(w[0], t), Math.max(w[1], t)]); }
  const inWin = (id, ts) => { const [a, b] = win.get(id); const t = ms(ts); return t >= a - PAD && t <= b + PAD; };
  const agentIdx = new Map(); r.tx = 0;
  for (const id of win.keys()) {
    const f = tIdx.get(id); if (!f) continue; r.tx++;
    const E = readJsonl(f).filter((e) => e.timestamp && inWin(id, e.timestamp));
    const mm = {}; const seen = new Set();
    for (const e of E) {
      const m = e.message ?? {};
      if (e.type === 'assistant' && m.model && m.model !== '<synthetic>' && !seen.has(m.id)) { seen.add(m.id); mm[m.model] = (mm[m.model] ?? 0) + 1; }
      if (e.type === 'user' && /<command-name>\/model|Set model to/i.test(text(e))) modelCmds.push({ run: r.label, ts: e.timestamp, text: text(e).replace(/\s+/g, ' ').slice(0, 160) });
      for (const c of e.type === 'assistant' && Array.isArray(m.content) ? m.content : []) {
        if (c?.type !== 'tool_use' || !['Agent', 'Task'].includes(c.name)) continue;
        const i = c.input ?? {};
        prompts.set(c.id, String(i.prompt ?? '').slice(0, 6000));
        dispatches.push({ run: r.label, session: id, ts: e.timestamp, playbook: r.playbook, type: i.subagent_type ?? 'general-purpose', model: i.model ?? null, effort: i.effort ?? null, first: String(i.prompt ?? '').split('\n').find((l) => l.trim())?.slice(0, 60) ?? '', main: m.model });
      }
    }
    sessions.push({ run: r.label, playbook: r.playbook, models: mm });
    for (const [aid, af] of agentFiles(f)) {
      const a = agentStats(af);
      if (!a.start || !inWin(id, a.start)) continue;
      a.id = aid; a.run = r.label; a.playbook = r.playbook; agentIdx.set(aid, a); allAgents.push(a);
    }
  }
  // work items from the run's own records
  const sub = path.join(r.dir, 'subagents');
  const ids = {};
  for (const f of fs.existsSync(sub) ? fs.readdirSync(sub) : []) {
    const m = /^(.+?)-id(?:-(\d+))?\.txt$/.exec(f); if (!m) continue;
    const aid = /a[0-9a-f]{12,}/.exec(fs.readFileSync(path.join(sub, f), 'utf8'))?.[0]; if (!aid) continue;
    (ids[m[1]] ??= []).push({ k: Number(m[2] ?? 1), aid });
  }
  const statesOf = (item) => (fs.existsSync(sub) ? fs.readdirSync(sub).filter((f) => f.startsWith(`${item}-state-`)).length : 0);
  for (const [item, list] of Object.entries(ids)) {
    const agents = list.sort((a, b) => a.k - b.k).map((x) => agentIdx.get(x.aid)).filter(Boolean);
    if (!agents.length) continue;
    items.push({ run: r.label, rel: r.rel, playbook: r.playbook, item, kind: item.replace(/-r?\d+$/, '').replace(/^reproduce$/, 'investigate'), agents, states: statesOf(item), dir: r.dir });
  }
}

// ---- successors: the next agent of the same type in the run whose brief cites a state file (contract §4b)
for (const a of allAgents) a.prompt = prompts.get(a.toolUseId) ?? '';
for (const a of allAgents) {
  if (!a.ceiling) continue;
  a.successor = allAgents.filter((b) => b.run === a.run && b !== a && b.type === a.type && ms(b.start) >= ms(a.end) - 60000 && /-state-\d+\.md/.test(b.prompt)).sort((x, y) => ms(x.start) - ms(y.start))[0] ?? null;
}
const chainOf = (a) => { const c = [a]; while (c.at(-1).successor && c.length < 12) c.push(c.at(-1).successor); return c; };

// ---- 1 ceiling
const out = [];
const P = (s = '') => out.push(s);
P(`# Subagent limits, measured (${runs.length} runs, ${allAgents.length} subagents, ${items.length} work items with id files)`);
P(`\nRuns with transcripts: ${runs.filter((r) => r.tx).length} of ${runs.length}.`);
P('\n## 1. Ceiling of about 60 calls\n');
P('| Work kind | Items | Agents | Ceiling fired (agents) | Items with a fire | Calls at the fire (median) | Context at the fire (median) | Items that ended `report: done` |');
P('|---|---|---|---|---|---|---|---|');
const kinds = [...new Set(items.map((i) => i.kind))].sort();
for (const kd of kinds) {
  const I = items.filter((i) => i.kind === kd); const A = I.flatMap((i) => i.agents); const F = A.filter((a) => a.ceiling);
  P(`| ${kd} | ${I.length} | ${A.length} | ${F.length} | ${I.filter((i) => i.agents.some((a) => a.ceiling)).length} | ${k(med(F.map((a) => a.calls.length)))} | ${k(med(F.map((a) => a.turns.at(-1)?.ctx)))} | ${I.filter((i) => i.agents.at(-1).done).length} |`);
}
const fired = allAgents.filter((a) => a.ceiling);
P(`\nAll subagents: ${allAgents.length}; with a \`ceiling\` report ${fired.length}; past 60 calls ${allAgents.filter((a) => a.calls.length > 60).length} (of them with a ceiling report ${allAgents.filter((a) => a.calls.length > 60 && a.ceiling).length}); past 90 calls ${allAgents.filter((a) => a.calls.length > 90).length}.`);
P(`Calls at a ceiling report: min ${Math.min(...fired.map((a) => a.calls.length))}, median ${med(fired.map((a) => a.calls.length))}, max ${Math.max(...fired.map((a) => a.calls.length))}. Minutes active at the fire: median ${k(med(fired.map((a) => a.active_min)))}.`);
const byType = {}; for (const a of allAgents) { const t = (byType[a.type ?? '?'] ??= { n: 0, fired: 0, calls: [] }); t.n++; if (a.ceiling) t.fired++; t.calls.push(a.calls.length); }
P('\n| Agent type | Agents | Ceiling reports | Calls median | Calls p90 |'); P('|---|---|---|---|---|');
for (const [t, v] of Object.entries(byType).sort()) { const s = [...v.calls].sort((a, b) => a - b); P(`| ${t} | ${v.n} | ${v.fired} | ${med(s)} | ${s[Math.floor(s.length * 0.9)] ?? '—'} |`); }

// ---- 2 more than 2 hand-overs
P('\n## 2. At most 2 hand-overs\n');
const heads = fired.filter((a) => !fired.some((p) => p.successor === a));
const chains = heads.map(chainOf);
const hand = (c) => c.filter((a) => a.ceiling && a.successor).length;
P(`Chains (a ceiling agent and its successors, linked by a brief that cites a state file): ${chains.length}; hand-overs per chain: ${chains.map(hand).sort((x, y) => x - y).join(', ')}.`);
P(`Ceiling reports with no successor found: ${fired.filter((a) => !a.successor).length}; ceiling agents also continued by message: ${fired.filter((a) => a.continuations > 0).length}; chains whose last agent ended \`report: done\`: ${chains.filter((c) => c.at(-1).done).length}.`);
const multi = chains.filter((c) => hand(c) > 2).map((c) => ({ run: c[0].run, item: c[0].type, agents: c }));
P(`Chains with more than 2 hand-overs: ${multi.length} of ${chains.length}.`);
if (multi.length) { P('\n| Run | Item | Agents | Ceiling reports | Agents after the 3rd hand-over: calls | Last agent ended `report: done` | Asked the owner after the 2nd |'); P('|---|---|---|---|---|---|---|'); }
for (const i of multi) {
  const after = i.agents.slice(3);
  const t2 = i.agents[2]?.start; const t3 = i.agents.at(-1)?.end;
  const asked = (runs.find((r) => r.label === i.run)?.entries ?? []).filter((e) => e.kind === 'answer' && ms(e.ts) >= ms(t2) && ms(e.ts) <= ms(t3)).length;
  P(`| ${i.run} | ${i.item} | ${i.agents.length} | ${i.agents.filter((a) => a.ceiling).length} | ${after.map((a) => a.calls.length).join(', ') || '—'} | ${i.agents.at(-1).done ? 'yes' : 'no'} | ${asked ? `${asked} answer line(s)` : 'none'} |`);
}

// ---- 3 stall stop
P('\n## 3. Stall stop (ceiling with G1 not red)\n');
const stall = [];
for (const r of runs) {
  const E = r.entries ?? [];
  E.forEach((e, n) => {
    if (e.kind !== 'gate' || !/^G1$/.test(e.id ?? '') || e.result !== 'fail') return;
    const why = JSON.stringify(e); if (!/ceiling|stall/i.test(why)) return;
    const ans = E.slice(n + 1).find((x) => x.kind === 'answer');
    stall.push({ run: r.label, taken: ans?.taken_as ?? null, assumed: ans?.assumed === true, standing: ans?.standing === true, verbatim: ans ? String(ans.verbatim ?? '').slice(0, 80) : null });
  });
}
P(`G1 fail lines that name the ceiling or a stall: ${stall.length}.`);
for (const s of stall) P(`- ${s.run}: next answer taken_as ${s.taken ?? '—'}${s.assumed ? ' (assumed)' : ''}${s.standing ? ' (standing)' : ''}`);

// ---- 4 attempts ceiling
P('\n## 4. Attempts ceiling (5 attempts or 15 minutes per method)\n');
P('| Run | Numbered attempts | First red at attempt | Attempts past 5 | Ceiling named in attempts.md |'); P('|---|---|---|---|---|');
const att = [];
for (const r of runs) {
  const f = path.join(r.dir, 'evidence', 'repro', 'attempts.md'); if (!fs.existsSync(f)) continue;
  // an attempt is a numbered list line or a table row whose first cell is a number; a forced condition is not an attempt
  const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/).filter((l) => (/^\s*\d+\.\s/.test(l) || /^\|\s*\d+\s*\|/.test(l)) && !/FORCED CONDITION/i.test(l));
  const red = lines.findIndex((l) => /\bred\b/i.test(l.replace(/\b(not|no|without|never|nor|until|before)\s+(a\s+|any\s+|the\s+)?red\b/gi, '').replace(/red-?green|red first/gi, '')));
  const named = /ceiling/i.test(fs.readFileSync(f, 'utf8'));
  att.push({ run: r.label, n: lines.length, red: red >= 0 ? red + 1 : null, named });
  P(`| ${r.label} | ${lines.length} | ${red >= 0 ? red + 1 : '—'} | ${Math.max(0, lines.length - 5)} | ${named ? 'yes' : 'no'} |`);
}
P(`\nRuns with attempts: ${att.length}; first red after attempt 5: ${att.filter((a) => a.red > 5).length}; more than 5 attempts: ${att.filter((a) => a.n > 5).length}; ceiling named: ${att.filter((a) => a.named).length}.`);

// ---- 5 hand-over against continuation
P('\n## 5. Hand-over against continuation\n');
const pairs = [];
for (const a of fired) {
  const b = a.successor; if (!b) continue; const i = { run: a.run, item: a.type, kind: a.type };
  const o = orientation(b); const after = b.turns.slice(o.firstNewTurn);
  const predEnd = a.turns.at(-1)?.ctx ?? 0;
  const rate = (messageCost(b.turns[0]?.model, { cache_read_input_tokens: 1e6 }) ?? 0) / 1e6;
  const contExtraTok = after.length * Math.max(0, predEnd - o.ctx_end);
  pairs.push({ run: i.run, item: i.item, kind: i.kind, pred_calls: a.calls.length, pred_end_ctx: predEnd, succ_calls: b.calls.length, orient_calls: o.calls, orient_turns: o.turns, orient_tokens: o.tokens, orient_usd: o.usd, orient_min: o.min, after_turns: after.length, cont_extra_tokens: contExtraTok, cont_extra_usd: contExtraTok * rate, succ_first_ctx: b.turns[0]?.ctx ?? 0 });
}
P(`Ceiling hand-overs with both transcripts: ${pairs.length}.\n`);
P('| Measure (per hand-over) | Median | Sum |'); P('|---|---|---|');
const row = (lab, f, s = (x) => k(x)) => P(`| ${lab} | ${s(med(pairs.map(f)))} | ${s(sum(pairs.map(f)))} |`);
row('predecessor calls at the fire', (p) => p.pred_calls);
row('predecessor context at its last turn (tokens)', (p) => p.pred_end_ctx);
row('successor context at its first turn (tokens)', (p) => p.succ_first_ctx);
row('successor calls before its first new step', (p) => p.orient_calls);
row('successor tokens before its first new step', (p) => p.orient_tokens);
row('successor cost before its first new step', (p) => p.orient_usd, usd);
row('successor minutes before its first new step', (p) => p.orient_min);
row('successor turns after orientation', (p) => p.after_turns);
row('continuation estimate: extra context tokens over those turns', (p) => p.cont_extra_tokens);
row('continuation estimate: extra cost (cache-read rate)', (p) => p.cont_extra_usd, usd);
const cheaper = pairs.filter((p) => p.cont_extra_usd > p.orient_usd).length;
P(`\nHand-overs where continuing would have cost more than the successor's orientation: ${cheaper} of ${pairs.length}.`);
// continuation past 60 calls without a hand-over
const long = allAgents.filter((a) => a.calls.length > 60 && !a.ceiling);
P(`\nAgents that went past 60 calls and returned without a ceiling report (continuation in fact): ${long.length}.`);
if (long.length) {
  const tpt = (a, lo2, hi2) => { const T = a.turns.filter((t) => { const c = a.calls.filter((x) => x.turn === t.i).length; return c && a.calls.findIndex((x) => x.turn === t.i) + 1 > lo2 && a.calls.findIndex((x) => x.turn === t.i) + 1 <= hi2; }); return T.length ? sum(T.map((t) => t.ctx + t.out)) / T.length : null; };
  P('\n| Measure (per agent past 60 calls) | Median |'); P('|---|---|');
  P(`| calls | ${k(med(long.map((a) => a.calls.length)))} |`);
  P(`| context at call 30 | ${k(med(long.map((a) => ctxAtCall(a, 30))))} |`);
  P(`| context at call 60 | ${k(med(long.map((a) => ctxAtCall(a, 60))))} |`);
  P(`| context at its last call | ${k(med(long.map((a) => ctxAtCall(a, a.calls.length))))} |`);
  P(`| tokens per turn, calls 1 to 60 | ${k(med(long.map((a) => tpt(a, 0, 60))))} |`);
  P(`| tokens per turn, calls past 60 | ${k(med(long.map((a) => tpt(a, 60, Infinity))))} |`);
  P(`| cost per call past 60 | ${usd(med(long.map((a) => { const T = a.turns.filter((t) => a.calls.findIndex((x) => x.turn === t.i) >= 60); const c = a.calls.length - 60; return c > 0 ? sum(T.map((t) => t.usd)) / c : null; })))} |`);
  P(`| ended \`report: done\` | ${long.filter((a) => a.done).length} of ${long.length} |`);
}
// fresh agents' orientation as a control: a first dispatch orients too
const firsts = items.map((i) => i.agents[0]).map(orientation);
P(`\nControl, first agent of each work item: calls before the first new step, median ${k(med(firsts.map((o) => o.calls)))}; tokens ${k(med(firsts.map((o) => o.tokens)))}; cost ${usd(med(firsts.map((o) => o.usd)))}.`);

// ---- 6 reproducer before its first test run
P('\n## 6. The reproducer before its first test run\n');
const SUB = [['probe', /probe|readiness|pre-?flight/i], ['test data', /seed|test-?data|fixture|factory|create[-_ ]?(user|job|data|record)/i], ['identity or login', /identity|login|storage-?state|auth|session/i], ['map', /context-?map|[-_/]map\.md|map-brief/i]];
const sublabel = (c) => { const s = JSON.stringify(c.input).slice(0, 2000); for (const [lab, re] of SUB) if (re.test(s)) return lab; return null; };
const repro = items.filter((i) => i.playbook === 'bug-resolution' && i.kind === 'investigate');
const catsBefore = {}; const subBefore = {}; const per = [];
for (const i of repro) {
  i.agents = [...new Set([...i.agents, ...i.agents.flatMap(chainOf)])].sort((x, y) => ms(x.start) - ms(y.start));
  const calls = i.agents.flatMap((a) => a.calls);
  let n = calls.findIndex((c) => c.cat === 'tests' && /^(Bash|PowerShell)$/.test(c.name));
  const reached = n >= 0; if (n < 0) n = calls.length;
  const before = calls.slice(0, n);
  for (const c of before) { catsBefore[c.cat] = (catsBefore[c.cat] ?? 0) + 1; const s = sublabel(c); if (s) subBefore[s] = (subBefore[s] ?? 0) + 1; }
  const t0 = i.agents[0].start; const t1 = reached ? calls[n].ts : i.agents.at(-1).end;
  per.push({ run: i.run, before: before.length, total: calls.length, reached, min: (ms(t1) - ms(t0)) / 60000, agents: i.agents.length, active: sum(i.agents.map((a) => a.active_min)), handovers: i.agents.filter((a) => a.ceiling && a.successor).length, usd: sum(i.agents.map((a) => a.usd)) });
}
const withH = per.filter((p) => p.handovers > 0); const noH = per.filter((p) => !p.handovers);
P(`Reproduction items with a hand-over: ${withH.length}, active minutes median ${k(med(withH.map((p) => p.active)))}, calls ${k(med(withH.map((p) => p.total)))}, cost ${usd(med(withH.map((p) => p.usd)))}; without: ${noH.length}, active minutes ${k(med(noH.map((p) => p.active)))}, calls ${k(med(noH.map((p) => p.total)))}, cost ${usd(med(noH.map((p) => p.usd)))}.\n`);
P(`Reproduction items: ${repro.length}; reached a test run: ${per.filter((p) => p.reached).length}. Calls before the first test run: median ${k(med(per.map((p) => p.before)))}, of all reproduction calls ${k(med(per.map((p) => (p.total ? p.before / p.total : null)) ) * 100)}% (median); wall minutes to it: median ${k(med(per.map((p) => p.min)))}.\n`);
const totB = sum(Object.values(catsBefore));
P('| Time-map category | Calls before the first test run (all items) | Share |'); P('|---|---|---|');
for (const [c, v] of Object.entries(catsBefore).sort((a, b) => b[1] - a[1])) P(`| ${c} | ${v} | ${Math.round((v / totB) * 100)}% |`);
P('\n| Sub-label (by the call\'s path or command) | Calls |'); P('|---|---|');
for (const [c, v] of Object.entries(subBefore).sort((a, b) => b[1] - a[1])) P(`| ${c} | ${v} |`);
P('\n| Run | Agents | Calls before the first test run | Reached one |'); P('|---|---|---|---|');
for (const p of per) P(`| ${p.run} | ${p.agents} | ${p.before} | ${p.reached ? 'yes' : 'no'} |`);

// ---- 7 models
P('\n## 7. Models\n');
const mainBy = {}; for (const s of sessions) { const top = Object.entries(s.models).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—'; const kk = `${s.playbook} | ${top}`; mainBy[kk] = (mainBy[kk] ?? 0) + 1; }
P('| Playbook | Main thread model (most turns) | Sessions |'); P('|---|---|---|');
for (const [kk, v] of Object.entries(mainBy).sort()) P(`| ${kk} | ${v} |`);
const dBy = {}; for (const d of dispatches) { const kk = `${d.type} | ${d.model ?? '(none)'} | ${d.effort ?? '(none)'} | ${d.main ?? '—'}`; dBy[kk] = (dBy[kk] ?? 0) + 1; }
P('\n| Dispatch type | `model` passed | `effort` passed | Dispatching thread model | Dispatches |'); P('|---|---|---|---|---|');
for (const [kk, v] of Object.entries(dBy).sort()) P(`| ${kk} | ${v} |`);
const aBy = {}; for (const a of allAgents) { const kk = `${a.type ?? '?'} | ${a.models.join(', ') || '—'} | ${a.picked ?? '—'} | ${a.defaults === null ? '—' : a.defaults}`; aBy[kk] = (aBy[kk] ?? 0) + 1; }
P('\n| Agent type | Models it ran on | meta pickedEffortModel | meta launchedWithDefaults | Agents |'); P('|---|---|---|---|---|');
for (const [kk, v] of Object.entries(aBy).sort()) P(`| ${kk} | ${v} |`);
const firstBy = {}; const bySession = new Map();
for (const d of [...dispatches].sort((a, b) => ms(a.ts) - ms(b.ts))) if (!bySession.has(d.session)) bySession.set(d.session, d);
for (const d of bySession.values()) firstBy[d.model ?? '(none)'] = (firstBy[d.model ?? '(none)'] ?? 0) + 1;
P(`\nFirst dispatch of each session, \`model\` passed: ${Object.entries(firstBy).map(([m, n]) => `${m} ${n}`).join(', ')} (of ${bySession.size} sessions with a dispatch). eos-* dispatches that passed \`model\`: ${dispatches.filter((d) => /^eos-/.test(d.type) && d.model).length} of ${dispatches.filter((d) => /^eos-/.test(d.type)).length}.`);
P(`\n\`/model\` commands inside run windows: ${modelCmds.length}.`);
for (const c of modelCmds.slice(0, 10)) P(`- ${c.run} ${c.ts}: ${c.text}`);
if (arg('agents')) {
  P('\nAgent frontmatter:');
  for (const f of fs.readdirSync(arg('agents')).filter((x) => /^eos-.*\.md$/.test(x))) { const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(fs.readFileSync(path.join(arg('agents'), f), 'utf8'))?.[1] ?? ''; P(`- ${f}: model ${/^model:\s*(\S+)/m.exec(fm)?.[1] ?? '(none)'}`); }
}
for (const f of (arg('settings') ?? '').split(',').filter(Boolean)) {
  let j = {}; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { P(`- settings ${f}: unreadable`); continue; }
  const env = j.env ?? {};
  P(`- settings ${path.basename(path.dirname(f))}/${path.basename(f)}: model ${j.model ?? '(none)'}; env ANTHROPIC_MODEL ${env.ANTHROPIC_MODEL ?? '(none)'}; CLAUDE_CODE_SUBAGENT_MODEL ${env.CLAUDE_CODE_SUBAGENT_MODEL ?? '(none)'}; ANTHROPIC_DEFAULT_SONNET_MODEL ${env.ANTHROPIC_DEFAULT_SONNET_MODEL ?? '(none)'}`);
}
P(`\nProcess env: ANTHROPIC_MODEL ${process.env.ANTHROPIC_MODEL ?? '(unset)'}; CLAUDE_CODE_SUBAGENT_MODEL ${process.env.CLAUDE_CODE_SUBAGENT_MODEL ?? '(unset)'}.`);

console.log(out.join('\n'));
if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify({ runs: runs.map((r) => ({ label: r.label, rel: r.rel, status: r.status })), items: items.map((i) => ({ run: i.run, rel: i.rel, item: i.item, kind: i.kind, states: i.states, agents: i.agents.map((a) => ({ id: a.id, type: a.type, calls: a.calls.length, ceiling: a.ceiling, done: a.done, models: a.models, active_min: a.active_min, end_ctx: a.turns.at(-1)?.ctx ?? null, continuations: a.continuations })) })),
  fired: fired.map((a) => ({ run: a.run, type: a.type, calls: a.calls.length, continuations: a.continuations, contSample: a.contSample, successor: a.successor?.id ?? null })), pairs, per, dispatches, modelCmds }, null, 1));
