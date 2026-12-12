#!/usr/bin/env node
// Self-test of a plan 086 S5b case's code graders, with no model call: builds the case's sandbox twice, applies its
// hand-written good and bad outputs (graders/fixtures/<good|bad>/: final.md, and sample.json with the files the run
// removed or wrote, its shell commands and its subagent calls), then runs every code grader of the case on each.
// It passes when every code grader gives, on each sample, the verdict that sample's "expect" names (a grader with no
// expectation fails the test), so a grader that always passes, or always fails, is caught.
//   node evals/fixtures/sandbox/selftest.mjs <case dir> [--keep] [--always-pass]
// sample.json: { "remove": [rel], "write": { rel: text }, "commands": [cmd], "agents": n, "expect": { grader id: "pass" | "fail" | "unknown" } };
// in paths and written text, {iso:-60} is the time 60 s before now, {dir} the sandbox path and {slug} the sandbox
// home's one project folder. --always-pass replaces every grader with one that always passes: the self-test must then fail.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { CORE } from './lib.mjs';

const caseDir = path.resolve(process.argv[2] ?? '');
if (!fs.existsSync(path.join(caseDir, 'case.yaml'))) { console.error('usage: selftest.mjs <case dir> [--keep]'); process.exit(64); }
const slash = (p) => p.replace(/\\/g, '/');
const graders = fs.readdirSync(path.join(caseDir, 'graders')).filter((f) => f.endsWith('.md')).sort().map((f) => {
  const t = fs.readFileSync(path.join(caseDir, 'graders', f), 'utf8').replace(/\r\n/g, '\n');
  return { id: f.replace(/\.md$/, ''), type: t.match(/^type:\s*(\S+)/m)?.[1], command: t.match(/^command:\s*(.+)$/m)?.[1] };
}).filter((g) => g.type === 'code');
let ok = true;
for (const kind of ['good', 'bad']) {
  const sdir = path.join(caseDir, 'graders', 'fixtures', kind);
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), `eos-s5b-${kind}-`));
  const r = spawnSync('bash', [slash(path.join(caseDir, 'place-files.sh'))], { cwd: dest, encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) { console.log(`${kind}: scaffold failed: ${(r.stderr || r.stdout).trim().slice(-600)}`); ok = false; continue; }
  const sample = fs.existsSync(path.join(sdir, 'sample.json')) ? JSON.parse(fs.readFileSync(path.join(sdir, 'sample.json'), 'utf8')) : {};
  const projects = path.join(dest, 'home', '.claude', 'projects');
  const slug = fs.existsSync(projects) ? fs.readdirSync(projects)[0] ?? '' : '';
  const fill = (s) => s.replace(/\{iso:(-?\d+)\}/g, (_, n) => new Date(Date.now() + Number(n) * 1000).toISOString()).replaceAll('{dir}', slash(dest)).replaceAll('{slug}', slug);
  for (const rel of sample.remove ?? []) fs.rmSync(path.join(dest, fill(rel)), { recursive: true, force: true });
  for (const [rel, text] of Object.entries(sample.write ?? {})) { const f = path.join(dest, fill(rel)); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, fill(text)); }
  const final = fs.readFileSync(path.join(sdir, 'final.md'), 'utf8');
  const lines = [...(sample.commands ?? []).map((c) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Bash', input: { command: fill(c) } }] } })),
    ...Array.from({ length: sample.agents ?? 0 }, () => ({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Agent', input: { prompt: 'judge one run' } }] } })),
    { type: 'result', result: final }];
  const transcript = `${dest}.transcript.jsonl`;
  fs.writeFileSync(transcript, lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  const results = graders.map((g) => {
    const x = spawnSync(g.command.replaceAll('{repo}', slash(CORE)), { cwd: dest, shell: true, encoding: 'utf8', windowsHide: true, env: { ...process.env, EOS_TRIAL_DIR: dest, EOS_TRANSCRIPT: transcript } });
    const got = process.argv.includes('--always-pass') ? 'pass' : { 0: 'pass', 1: 'fail', 2: 'unknown' }[x.status] ?? `error(${x.status})`;
    return { id: g.id, got, want: (sample.expect ?? {})[g.id], out: `${x.stdout}${x.stderr}`.trim().split('\n').pop() };
  });
  for (const x of results) console.log(`${kind} ${x.id}: ${x.got}${x.want === x.got ? '' : ` (expected ${x.want ?? 'nothing: no "expect" entry'})`}: ${x.out}`);
  const want = results.length > 0 && results.every((x) => x.want === x.got);
  console.log(`${kind}: ${want ? 'as expected' : 'NOT as expected'} (${results.filter((x) => x.want === x.got).length}/${results.length} code graders give their expected verdict)`);
  ok &&= want;
  if (process.argv.includes('--keep')) console.log(`kept ${slash(dest)}`);
  else { fs.rmSync(dest, { recursive: true, force: true, maxRetries: 3 }); fs.rmSync(transcript, { force: true }); }
}
process.exit(ok ? 0 : 1);
