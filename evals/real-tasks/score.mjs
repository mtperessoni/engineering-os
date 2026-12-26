#!/usr/bin/env node
// Real-task A/B: one table from the trials' run.json, grade.json and transcripts.
//   node evals/real-tasks/score.mjs --work <dir> [--cases a,b] [--arms x,y]
// `active` is the wall time with every single tool call counted at 2 minutes at most: a command that hangs is noise of the
// machine or the runner, not work of an arm. The rule is the same for every arm; `wall` is shown beside it.
import fs from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(/\s+/); return [k, v.join(' ')]; }));
const T = path.join(path.resolve(args.work ?? '.'), 'trials'); const CAP = 120e3;
const json = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const median = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** Milliseconds above the cap, over the main thread's tool calls. A subagent dispatch and a wait on one are work, never capped; calls that stall at the same time count once. */
export function stalled(lines) {
  const open = new Map(); const spans = [];
  for (const l of lines) {
    let e; try { e = JSON.parse(l); } catch { continue; }
    if (e.parent_tool_use_id || !e.timestamp || !Array.isArray(e.message?.content)) continue;
    const at = Date.parse(e.timestamp);
    for (const c of e.message.content) {
      if (c.type === 'tool_use' && !/^(Task|Agent|Monitor|TaskOutput|AgentOutput)$/.test(c.name)) open.set(c.id, at);
      if (c.type === 'tool_result' && open.has(c.tool_use_id)) { const from = open.get(c.tool_use_id) + CAP; if (at > from) spans.push([from, at]); open.delete(c.tool_use_id); }
    }
  }
  let over = 0, end = 0; for (const [a, b] of spans.sort((x, y) => x[0] - y[0])) { over += Math.max(0, b - Math.max(a, end)); end = Math.max(end, b); }
  return over;
}

/** Defects a trial let through, from its grade.json; '?' when it was not graded, never 0. */
export const escaped = (grade) => (Array.isArray(grade?.escaped) ? grade.escaped.length : '?');

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const rows = fs.readdirSync(T).map((id) => ({ id, dir: path.join(T, id), run: json(path.join(T, id, 'run.json')), grade: json(path.join(T, id, 'grade.json')) })).filter((r) => r.run)
    .filter((r) => (!args.cases || args.cases.split(',').includes(r.run.case)) && (!args.arms || args.arms.split(',').includes(r.run.arm)));
  for (const r of rows) {
    const lines = fs.readdirSync(r.dir).filter((f) => /^round-\d+\.jsonl$/.test(f)).flatMap((f) => fs.readFileSync(path.join(r.dir, f), 'utf8').split('\n'));
    r.active = r.run.min - stalled(lines) / 60e3;
    // A resumed session reports its running total, so the last round holds the whole cost of the trial.
    const last = r.run.detail.filter((d) => d.cost != null).at(-1); r.cost = last?.cost; r.fresh = last?.usage.reduce((n, u) => n + u.in + u.cw + u.out, 0);
  }
  for (const r of rows.filter((x) => !x.run.done || x.run.detail.some((d) => d.error))) console.log(`UNFINISHED ${r.id}: left out, run it again`);
  const groups = Map.groupBy(rows.filter((x) => x.run.done && !x.run.detail.some((d) => d.error)), (r) => `${r.run.case}|${r.run.arm}`);
  console.log('case | arm | n | result | escaped | active min | wall min | $ | fresh k | fails');
  for (const [k, g] of [...groups].sort()) {
    const s = g.map((r) => (r.grade ? 10 * r.grade.score / r.grade.of : null)); const mean = s.some((x) => x == null) ? '?' : (s.reduce((a, b) => a + b, 0) / s.length).toFixed(1);
    const failed = (r) => (r.grade ? Object.entries(r.grade.checks).filter(([, ok]) => !ok).map(([c]) => c) : ['?']);
    const f = g.map((r) => failed(r).join(',') || '-');
    const esc = g.map((r) => escaped(r.grade)).join('/');
    console.log([k.replace('|', ' | '), g.length, mean, esc, median(g.map((r) => r.active)).toFixed(1), median(g.map((r) => r.run.min)).toFixed(1), median(g.map((r) => r.cost)).toFixed(2), Math.round(median(g.map((r) => r.fresh)) / 1e3), f.join(' ; ')].join(' | '));
  }
}
