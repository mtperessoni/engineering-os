#!/usr/bin/env node
// Code grader of the retrieval suite (plan 070 slice 3): passes when the trial Read the expected file (or an alternate)
// and records how much the search cost up to that Read. A code grader of tools/eval/runner.mjs:
//   node "{repo}/evals/retrieval/grade.mjs" --expect <path> [--alt <path>]...    (env: EOS_TRANSCRIPT, EOS_TRIAL_DIR)
// Paths are relative to the Core root. A Read matches by its path's tail from any root (the trial copy, or Core itself).
// calls = Read, Grep and Glob calls up to and including the matching Read (all of them when not found); bash = Bash and
// PowerShell calls apart; tokens = input + output + cache read + cache creation of the assistant messages up to that
// one, each message id once with its last usage; index_reads = Reads of an INDEX.md before the match.
// Exit 0 found, 1 not found, 2 no transcript. The last stdout line is one JSON object under 280 characters.
import fs from 'node:fs';
import path from 'node:path';

const slash = (p) => String(p).replace(/\\/g, '/').toLowerCase();
const SEARCH = new Set(['Read', 'Grep', 'Glob']);
const SHELL = new Set(['Bash', 'PowerShell']);

function matches(file, rel) {
  const f = slash(file); const r = slash(rel).replace(/^\.?\//, '');
  return f === r || f.endsWith(`/${r}`);
}

export function gradeTranscript(text, { expect, alt = [], trialDir = '' }) {
  const usage = new Map(); // message id -> last usage; insertion order is first appearance
  let calls = 0; let bash = 0; let indexReads = 0; let via = null; let firstRead = null;
  let cutoff = null; // the id of the message holding the matching Read
  let n = 0;
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.trim()) continue;
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (e.type !== 'assistant' || !e.message) continue;
    const id = e.message.id ?? `anon-${n++}`;
    if (e.message.usage) usage.set(id, e.message.usage); else if (!usage.has(id)) usage.set(id, {});
    if (via) continue; // the cost is fixed at the matching Read; later messages only add nothing
    for (const b of Array.isArray(e.message.content) ? e.message.content : []) {
      if (b.type !== 'tool_use') continue;
      if (SHELL.has(b.name)) { bash++; continue; }
      if (!SEARCH.has(b.name)) continue;
      calls++;
      if (b.name !== 'Read') continue;
      const f = String(b.input?.file_path ?? '');
      if (/(^|[\\/])INDEX\.md$/i.test(f)) indexReads++;
      const hit = matches(f, expect) ? 'expected' : alt.some((a) => matches(f, a)) ? 'alternate' : null;
      if (hit) { via = hit; firstRead = f; cutoff = id; break; }
    }
  }
  let tokens = 0;
  for (const [id, u] of usage) {
    tokens += (u.input_tokens ?? 0) + (u.output_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
    if (id === cutoff) break;
  }
  const rel = (f) => (f ? slash(f).replace(slash(trialDir).replace(/\/$/, '') + '/', '') : null);
  return { found: via !== null, via, calls, bash, tokens, index_reads: indexReads, first_read: rel(firstRead) };
}

function main(argv) {
  const expect = []; const alt = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--expect') expect.push(argv[++i]);
    else if (argv[i] === '--alt') alt.push(argv[++i]);
  }
  const file = process.env.EOS_TRANSCRIPT;
  if (expect.length !== 1) { console.error('usage: grade.mjs --expect <path> [--alt <path>]...'); return 2; }
  if (!file || !fs.existsSync(file)) { console.error('grade: no transcript (EOS_TRANSCRIPT)'); return 2; }
  const r = gradeTranscript(fs.readFileSync(file, 'utf8'), { expect: expect[0], alt, trialDir: process.env.EOS_TRIAL_DIR ?? '' });
  console.log(JSON.stringify({ found: r.found, via: r.via, calls: r.calls, bash: r.bash, tokens: r.tokens, index_reads: r.index_reads }));
  return r.found ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
