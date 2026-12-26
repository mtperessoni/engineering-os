#!/usr/bin/env node
// Plan 107 baseline: where the time, the cost and the context of a real-task trial go. Read-only over the trials of evals/real-tasks.
//   node split.mjs --work <dir> --cases a,b --arms x,y
// Prints counts only, never ticket text. Medians over finished trials. S0 moves this into evals/real-tasks/score.mjs.
// A background task returns at once, so the time the main thread then sits idle until its notification is counted as a wait
// of that task's kind, not as the model's time. The text a slash command injects (SKILL.md) is not in the transcript: not counted.
import fs from 'node:fs';
import path from 'node:path';

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : ''; };
const CORE = path.resolve(import.meta.dirname, '../../..');
const shared = fs.readdirSync(path.join(CORE, 'playbooks/_shared')).filter((f) => f.endsWith('.md') && f !== 'INDEX.md');
// By file name: a tested repository can have a shared/ or skills/ folder of its own.
const SKILL_TEXT = new RegExp(`(^|[\\\\/\\s"'])(${[...shared, 'escapes.md', 'SKILL.md'].map((f) => f.replace('.', '\\.')).join('|')})`);
const T = path.join(arg('work'), 'trials'); const cases = arg('cases').split(','), arms = arg('arms').split(',');
const median = (a) => { const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
// First match wins: a command that edits and then tests counts as the later, dearer kind only when it names a runner.
const kind = (name, i) => {
  const c = `${i.command ?? ''} ${i.file_path ?? ''} ${i.path ?? ''}`;
  if (/^(Task|Agent)$/.test(name)) return 'review';
  if (/ledger\.mjs/.test(c)) return 'records';
  if (SKILL_TEXT.test(c)) return 'skill text';
  if (/jest|vitest|eslint|\btsc\b|prettier/.test(c)) return 'checks';
  if (/^(Read|Glob|Grep)$/.test(name) || /\b(cat|sed -n|grep|head)\b/.test(c)) return 'code read';
  return 'other';
};

const groups = {};
for (const id of fs.readdirSync(T).sort()) {
  const [cse, arm] = id.split('--'); if (!cases.includes(cse) || !arms.includes(arm)) continue;
  const dir = path.join(T, id); let run; try { run = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8')); } catch { continue; }
  if (!run.done) continue;
  const open = new Map(), kinds = new Map(), spans = [], calls = new Set(), kb = {}, r = { min: run.min, first: null, peak: 0, models: {} }; let last = null;
  for (const f of fs.readdirSync(dir).filter((x) => /^round-\d+\.jsonl$/.test(x)).sort()) for (const l of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
    let e; try { e = JSON.parse(l); } catch { continue; }
    if (e.type === 'result') r.models = e.modelUsage ?? r.models; // a resumed session reports its running total: the last one stands
    if (e.parent_tool_use_id) continue;
    const at = Date.parse(e.timestamp ?? e.written_at);
    if (e.subtype === 'task_notification' && kinds.has(e.tool_use_id) && !open.size && last && at > last) spans.push([last, at, kinds.get(e.tool_use_id)]);
    if (e.type === 'assistant' || e.type === 'user' || e.subtype === 'thinking_tokens' || e.subtype === 'task_notification') last = at;
    if (!Array.isArray(e.message?.content)) continue;
    if (e.type === 'assistant') {
      calls.add(e.message.id); const u = e.message.usage; const ctx = u.input_tokens + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
      r.first ??= ctx; r.peak = Math.max(r.peak, ctx);
    }
    for (const c of e.message.content) {
      if (c.type === 'tool_use') { const k = kind(c.name, c.input ?? {}); kinds.set(c.id, k); open.set(c.id, [k, at]); }
      if (c.type === 'tool_result' && open.has(c.tool_use_id)) {
        const [k, from] = open.get(c.tool_use_id); open.delete(c.tool_use_id); kb[k] = (kb[k] ?? 0) + JSON.stringify(c.content ?? '').length / 1e3;
        if (at > from) spans.push([from, at, k]);
      }
    }
  }
  const union = (list) => { let sum = 0, end = 0; for (const [a, b] of [...list].sort((x, y) => x[0] - y[0])) if (b > end) { sum += b - Math.max(a, end); end = b; } return sum / 6e4; };
  const review = union(spans.filter((x) => x[2] === 'review')), checks = union(spans.filter((x) => x[2] === 'checks'));
  const usd = (re) => Object.entries(r.models).filter(([m]) => re.test(m)).reduce((s, [, u]) => s + (u.costUSD ?? 0), 0);
  Object.assign(r, { tool: union(spans), review, checks, calls: calls.size, kb, total: usd(/./), opus: usd(/opus/) }); (groups[`${cse} | ${arm}`] ??= []).push(r);
}
const kinds = ['code read', 'skill text', 'records', 'checks', 'other'];
console.log(`case | arm | n | wall min | model min | waiting min | of it review | of it checks | $ | $ opus | calls | start k | peak k | ${kinds.map((k) => `${k} KB`).join(' | ')}`);
for (const [k, g] of Object.entries(groups)) {
  const m = (f, d = 1) => median(g.map(f)).toFixed(d);
  console.log([k, g.length, m((r) => r.min), m((r) => r.min - r.tool), m((r) => r.tool), m((r) => r.review), m((r) => r.checks), m((r) => r.total, 2), m((r) => r.opus, 2), m((r) => r.calls, 0), m((r) => r.first / 1e3, 0), m((r) => r.peak / 1e3, 0), ...kinds.map((q) => m((r) => r.kb[q] ?? 0, 0))].join(' | '));
}
