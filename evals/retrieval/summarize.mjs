#!/usr/bin/env node
// Turns the runner's results.jsonl of the retrieval suite into the tables of evals/retrieval/results/<date>.md:
//   node evals/retrieval/summarize.mjs <results.jsonl>
// A trial's numbers are the JSON line its grader printed (grade.mjs); an infrastructure error (pass null) has none and
// is in neither the medians nor the fails. A trial at its turn or time cap is a fail with the calls and tokens it spent.
import fs from 'node:fs';
import path from 'node:path';

const median = (l) => { if (!l.length) return null; const s = [...l].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };

function numbers(r) {
  const ev = r.graders?.[0]?.evidence ?? '';
  const j = ev.match(/\{.*\}/)?.[0];
  try { return j ? JSON.parse(j) : null; } catch { return null; }
}

export function summarize(rows) {
  const lines = ['| Case | Arm | Found | Calls | Tokens | Index reads | Via |', '|---|---|---|---|---|---|---|'];
  const arms = {};
  for (const r of [...rows].sort((a, b) => (a.case + a.arm).localeCompare(b.case + b.arm))) {
    const a = (arms[r.arm] ??= { trials: 0, found: 0, errors: 0, calls: [], tokens: [], callsFound: [], tokensFound: [] });
    a.trials++;
    if (r.pass === null || r.pass === undefined) { a.errors++; lines.push(`| ${r.case} | ${r.arm} | error (${String(r.error ?? r.notes ?? 'unknown').slice(0, 60)}) | | | | |`); continue; }
    const n = numbers(r) ?? { found: false, calls: r.tool_calls?.total ?? 0, tokens: r.tokens?.total ?? 0, index_reads: 0, via: null };
    // A capped trial has no grader line: its cost is what the runner recorded.
    a.calls.push(n.calls); a.tokens.push(n.tokens);
    if (r.pass === true) { a.found++; a.callsFound.push(n.calls); a.tokensFound.push(n.tokens); }
    const found = r.pass === true ? 'yes' : r.capped ? `no (${r.capped === 'turns' ? 'turn' : r.capped} cap)` : 'no';
    lines.push(`| ${r.case} | ${r.arm} | ${found} | ${n.calls} | ${n.tokens} | ${n.index_reads ?? 0} | ${n.via ?? ''} |`);
  }
  const out = {};
  for (const [name, a] of Object.entries(arms)) {
    out[name] = { trials: a.trials, found: a.found, errors: a.errors, median_calls: median(a.calls), median_tokens: median(a.tokens), median_calls_found: median(a.callsFound), median_tokens_found: median(a.tokensFound) };
  }
  return { arms: out, markdown: lines.join('\n') };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const rows = fs.readFileSync(process.argv[2], 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
  const s = summarize(rows);
  console.log(s.markdown);
  console.log('');
  console.log('| Arm | Trials | Found | Errors | Median calls | Median tokens | Median calls (found) | Median tokens (found) |');
  console.log('|---|---|---|---|---|---|---|---|');
  for (const [k, a] of Object.entries(s.arms)) console.log(`| ${k} | ${a.trials} | ${a.found} | ${a.errors} | ${a.median_calls} | ${a.median_tokens} | ${a.median_calls_found} | ${a.median_tokens_found} |`);
}
