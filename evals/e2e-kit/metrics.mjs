#!/usr/bin/env node
// Metrics of one eval run from its subagent transcript (JSONL), the same measures as plan 067's audit.
//   node evals/e2e-kit/metrics.mjs <transcript.jsonl> [--label <arm/case/trial>] [--since <iso>] [--until <iso>] [--base-port <p>[,<p>]]
// Prints one JSON line: wall minutes, tool calls, calls before the first runner invocation, runner invocations,
// failed invocations, logins seen in runner output is not measured here (the fixture counts them: /api/debug/logins).
import fs from 'node:fs';

/** The fixture app's source files; its README.md is excluded. */
const APP_SOURCE = /fixtures[\\/]desk-app[\\/](?!README\.md)[\w./\\-]+/;

/** `since` and `until` (ISO times) keep only the transcript lines in that window: a run continued for its Kit retro
 * splits at the time the retro message was sent; in a window, a line with no timestamp belongs to neither part.
 * `basePorts`: the ports of the base servers, whose red is the expected one (default 4312, iterations 1 and 2). */
export function metrics(text, { since, until, basePorts = ['4312'] } = {}) {
  const windowed = !!(since || until);
  const from = since ? Date.parse(since) : -Infinity;
  const to = until ? Date.parse(until) : Infinity;
  const lines = text.trim().split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean)
    .filter((l) => { const t = Date.parse(l.timestamp); return Number.isFinite(t) ? t >= from && t < to : !windowed; });
  const times = lines.map((l) => Date.parse(l.timestamp)).filter(Number.isFinite);
  const uses = [];
  const results = new Map();
  const usage = new Map();
  for (const l of lines) {
    const c = l.message?.content;
    if (l.type === 'assistant') {
      if (l.message?.id && l.message.usage) usage.set(l.message.id, l.message.usage);
      for (const b of Array.isArray(c) ? c : []) if (b.type === 'tool_use') uses.push({ id: b.id, name: b.name, cmd: String(b.input?.command ?? ''), target: String(b.input?.file_path ?? b.input?.path ?? b.input?.pattern ?? ''), t: Date.parse(l.timestamp) });
    }
    if (l.type === 'user') for (const b of Array.isArray(c) ? c : []) if (b.type === 'tool_result') {
      const body = Array.isArray(b.content) ? b.content.map((x) => x.text ?? '').join('\n') : String(b.content ?? '');
      results.set(b.tool_use_id, { err: !!b.is_error, body, t: Date.parse(l.timestamp) });
    }
  }
  // Iteration 4: the kit's own runner (`npm run run|smoke|area`) counts too; `npm run session` does not.
  const isRunner = (u) => /playwright(\.cmd)?\s+test\b|playwright[\\/]test[\\/]cli\.js["']?\s+test\b|npm(\.cmd)?\s+run\s+(run|smoke|area)\b/.test(u.cmd);
  const runs = uses.filter(isRunner);
  const failed = runs.filter((u) => {
    const r = results.get(u.id);
    return r && (r.err || /\b[1-9]\d* failed\b|exit(ed with)? code [1-9]|Exit code [1-9]/i.test(r.body));
  });
  const firstRun = uses.findIndex(isRunner);
  const firstGreen = runs.findIndex((u) => !failed.includes(u));
  const browser = uses.filter((u) => /^mcp__(browser|playwright)__/.test(u.name));
  const secs = (list) => list.map((u) => { const r = results.get(u.id); return r && Number.isFinite(r.t) ? (r.t - u.t) / 1000 : null; }).filter((x) => x !== null).sort((a, b) => a - b);
  const median = (xs) => (xs.length ? (xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2) : null);
  let tokens = 0, cacheRead = 0;
  for (const u of usage.values()) { tokens += (u.input_tokens ?? 0) + (u.output_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0); cacheRead += u.cache_read_input_tokens ?? 0; }
  return {
    wall_min: times.length ? +((Math.max(...times) - Math.min(...times)) / 60000).toFixed(1) : 0,
    calls: uses.length,
    calls_before_first_run: firstRun < 0 ? uses.length : firstRun,
    min_before_first_run: firstRun < 0 ? null : +((uses[firstRun].t - Math.min(...times)) / 60000).toFixed(1),
    runner_invocations: runs.length,
    runner_failed: failed.length,
    // A red on a base server is the expected one, every other failure is a loop.
    runner_failed_head: failed.filter((u) => !basePorts.some((p) => new RegExp(`:${p}\\b`).test(u.cmd))).length,
    failures_before_first_green: firstGreen < 0 ? runs.length : firstGreen,
    reads: uses.filter((u) => ['Read', 'Grep', 'Glob'].includes(u.name)).length,
    // Every tool result's characters: what the run put into its context (iteration 2's "context read").
    context_chars: [...results.values()].reduce((s, r) => s + r.body.length, 0),
    // Calls that read the app's own source (its README is the app's doc, not source): what a kit should make needless.
    app_source_reads: uses.filter((u) => APP_SOURCE.test(`${u.target} ${u.cmd}`)).length,
    // Iteration 4: the browser tool (an eos agent's own `browser` server or the user-level `playwright` one).
    browser_calls: browser.length,
    browser_snapshots: browser.filter((u) => /browser_snapshot$/.test(u.name)).length,
    browser_screenshots: browser.filter((u) => /browser_take_screenshot$/.test(u.name)).length,
    browser_run_code: browser.filter((u) => /browser_run_code/.test(u.name)).length,
    // Seconds from a runner call to its result: a red that waits out long timeouts shows here.
    red_s_median: median(secs(failed)),
    green_s_median: median(secs(runs.filter((u) => !failed.includes(u)))),
    new_work_tokens: tokens,
    cache_read_tokens: cacheRead,
  };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('metrics.mjs')) {
  const [file] = process.argv.slice(2);
  if (!file) { console.error('usage: metrics.mjs <transcript.jsonl> [--label x]'); process.exit(2); }
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
  console.log(JSON.stringify({ label: arg('--label') ?? file, ...metrics(fs.readFileSync(file, 'utf8'), { since: arg('--since'), until: arg('--until'), ...(arg('--base-port') ? { basePorts: arg('--base-port').split(',') } : {}) }) }));
}
