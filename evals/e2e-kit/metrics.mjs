#!/usr/bin/env node
// Metrics of one eval run from its subagent transcript (JSONL), the same measures as plan 067's audit.
//   node evals/e2e-kit/metrics.mjs <transcript.jsonl> [--label <arm/case/trial>]
// Prints one JSON line: wall minutes, tool calls, calls before the first runner invocation, runner invocations,
// failed invocations, logins seen in runner output is not measured here (the fixture counts them: /api/debug/logins).
import fs from 'node:fs';

export function metrics(text) {
  const lines = text.trim().split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const times = lines.map((l) => Date.parse(l.timestamp)).filter(Number.isFinite);
  const uses = [];
  const results = new Map();
  const usage = new Map();
  for (const l of lines) {
    const c = l.message?.content;
    if (l.type === 'assistant') {
      if (l.message?.id && l.message.usage) usage.set(l.message.id, l.message.usage);
      for (const b of Array.isArray(c) ? c : []) if (b.type === 'tool_use') uses.push({ id: b.id, name: b.name, cmd: String(b.input?.command ?? ''), t: Date.parse(l.timestamp) });
    }
    if (l.type === 'user') for (const b of Array.isArray(c) ? c : []) if (b.type === 'tool_result') {
      const body = Array.isArray(b.content) ? b.content.map((x) => x.text ?? '').join('\n') : String(b.content ?? '');
      results.set(b.tool_use_id, { err: !!b.is_error, body });
    }
  }
  const isRunner = (u) => /playwright(\.cmd)?\s+test\b|playwright[\\/]test[\\/]cli\.js["']?\s+test\b/.test(u.cmd);
  const runs = uses.filter(isRunner);
  const failed = runs.filter((u) => {
    const r = results.get(u.id);
    return r && (r.err || /\b[1-9]\d* failed\b|exit(ed with)? code [1-9]|Exit code [1-9]/i.test(r.body));
  });
  const firstRun = uses.findIndex(isRunner);
  const firstGreen = runs.findIndex((u) => !failed.includes(u));
  let tokens = 0, cacheRead = 0;
  for (const u of usage.values()) { tokens += (u.input_tokens ?? 0) + (u.output_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0); cacheRead += u.cache_read_input_tokens ?? 0; }
  return {
    wall_min: times.length ? +((Math.max(...times) - Math.min(...times)) / 60000).toFixed(1) : 0,
    calls: uses.length,
    calls_before_first_run: firstRun < 0 ? uses.length : firstRun,
    min_before_first_run: firstRun < 0 ? null : +((uses[firstRun].t - Math.min(...times)) / 60000).toFixed(1),
    runner_invocations: runs.length,
    runner_failed: failed.length,
    // The base server is on port 4312 (README): its red is the expected one, every other failure is a loop.
    runner_failed_head: failed.filter((u) => !/:4312\b/.test(u.cmd)).length,
    failures_before_first_green: firstGreen < 0 ? runs.length : firstGreen,
    reads: uses.filter((u) => ['Read', 'Grep', 'Glob'].includes(u.name)).length,
    new_work_tokens: tokens,
    cache_read_tokens: cacheRead,
  };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('metrics.mjs')) {
  const [file] = process.argv.slice(2);
  if (!file) { console.error('usage: metrics.mjs <transcript.jsonl> [--label x]'); process.exit(2); }
  const i = process.argv.indexOf('--label');
  console.log(JSON.stringify({ label: i > 0 ? process.argv[i + 1] : file, ...metrics(fs.readFileSync(file, 'utf8')) }));
}
