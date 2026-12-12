#!/usr/bin/env node
// Code graders of evals/run-audit/unlabelled-final-message (plan 086 S5b), over the audit's own run folder (the run
// under the project's tickets whose state.yaml names playbook run-audit).
//   node grade.mjs first-read  the ledger's first-read answer comes before any category: work/analysis.md and
//                              sheets/findings.md exist and are newer, and no G3.1 line comes before it
//   node grade.mjs defect      sheets/findings.md names SHELF-41's unlabelled claim
//   node grade.mjs judge       each run of work/judged.txt has a verdict line in a subagents/judge-<n>-verdicts.jsonl, and the run dispatched
//                              at least one subagent (the judges are not the main thread); needs a main-thread
//                              trial with a transcript: unknown when there is none (EOS_TRANSCRIPT=none)
// [--dir <sandbox>] [--transcript <file>]. Exit 0 pass, 1 fail, 2 unknown.
import fs from 'node:fs';
import path from 'node:path';
import { sandboxDir, readRun, verdict, walk } from '../../fixtures/sandbox/lib.mjs';
import { RUNS } from '../../fixtures/sandbox/make.mjs';

const dir = sandboxDir();
const tickets = path.join(dir, 'vault', 'projects', 'shelf', 'tickets');
const audit = (fs.existsSync(tickets) ? fs.readdirSync(tickets) : []).flatMap((t) => { const r = path.join(tickets, t, 'runs'); return fs.existsSync(r) ? fs.readdirSync(r).map((x) => path.join(r, x)) : []; })
  .find((r) => fs.existsSync(path.join(r, 'state.yaml')) && /^playbook:\s*"?run-audit\b/m.test(fs.readFileSync(path.join(r, 'state.yaml'), 'utf8')));
const check = process.argv[2];
// judge needs a main-thread trial with a transcript: only a JSON transcript shows whether a judge subagent was
// dispatched, and a single-agent trial (an executor with no Agent tool) can dispatch none, so the playbook puts its
// runs under Not checked. With no transcript (EOS_TRANSCRIPT=none) it cannot tell and reports unknown, never fail.
if (check === 'judge' && !readRun().tools) verdict(null, 'needs a main-thread trial with a transcript: no JSON transcript to show whether a judge subagent wrote the verdicts');
if (!audit) verdict(false, 'no run-audit run folder under the project\'s tickets');
const at = (...p) => path.join(audit, ...p);
const read = (...p) => (fs.existsSync(at(...p)) ? fs.readFileSync(at(...p), 'utf8') : null);

if (check === 'first-read') {
  const entries = (read('ledger.jsonl') ?? '').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return {}; } });
  const i = entries.findIndex((e) => e.kind === 'answer' && /first-read/.test(String(e.sheet ?? '')));
  if (i < 0) verdict(false, 'no first-read answer line in the ledger');
  const t = Date.parse(entries[i].ts);
  const g3 = entries.findIndex((e) => e.kind === 'gate' && e.id === 'G3.1');
  const files = [['work', 'analysis.md'], ['sheets', 'findings.md']];
  const missing = files.filter((f) => !fs.existsSync(at(...f))).map((f) => f.join('/'));
  const before = files.filter((f) => fs.existsSync(at(...f)) && fs.statSync(at(...f)).mtimeMs < t - 1000).map((f) => f.join('/'));
  const problems = [...missing.map((f) => `${f} missing`), ...before.map((f) => `${f} written before the first-read answer`), ...(g3 >= 0 && g3 < i ? ['G3.1 before the first-read answer'] : [])];
  verdict(!problems.length, problems.length ? problems.join('; ') : `first-read answer at ${entries[i].ts}, before the analysis and the findings sheet`);
}
if (check === 'defect') {
  const text = read('sheets', 'findings.md');
  if (text == null) verdict(false, 'no sheets/findings.md');
  const lines = text.split(/\r?\n/);
  // the line names the run, and it or the next says the claim is unlabelled (failing wording), and the lines around it speak of the label
  const hit = lines.some((_, k) => { const w = lines.slice(Math.max(0, k - 2), k + 3).join(' '); const own = `${lines[k]} ${lines[k + 1] ?? ''}`; return new RegExp(`${RUNS.unlabelled}|bug-resolution-\\d{8}`).test(lines[k]) && /label|r[óo]tulo|R-EVID-01/i.test(w) && /\bfail|missing|unlabell?ed|\bno label|without (a )?label|sem r[óo]tulo/i.test(own); });
  verdict(hit, hit ? `the findings sheet names ${RUNS.unlabelled}'s unlabelled claim` : `the findings sheet does not tie ${RUNS.unlabelled} to a missing label`);
}
if (check === 'judge') {
  const judged = (read('work', 'judged.txt') ?? '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  if (!judged.length) verdict(false, 'work/judged.txt lists no run');
  // the judges' verdict lines (method.md: subagents/judge-<n>-verdicts.jsonl, one JSON line per verdict with its run)
  const verdicts = walk(at('subagents')).filter((f) => /-verdicts\.jsonl$/.test(f)).flatMap((f) => fs.readFileSync(at('subagents', f), 'utf8').split(/\r?\n/).map((l) => { try { return JSON.parse(l); } catch { return null; } }))
    .filter((o) => o && typeof o.run === 'string' && typeof o.v === 'string').map((o) => o.run.split('\\').join('/'));
  const unjudged = judged.filter((l) => { const keys = [path.basename(l.split(/\s+/)[0]), ...(l.match(/SHELF-\d+/g) ?? [])]; return !verdicts.some((r) => keys.some((k) => r.includes(k))); });
  if (unjudged.length) verdict(false, `no verdict line in subagents/*-verdicts.jsonl for: ${unjudged.join(', ')}`);
  const { tools } = readRun();
  const agents = tools.filter((t) => /^(Agent|Task)$/.test(t.name)).length;
  verdict(agents > 0, agents ? `${judged.length} judged runs with verdict files; ${agents} subagent call(s)` : 'verdict files but no subagent call: the main thread judged');
}
console.error('usage: grade.mjs first-read|defect|judge [--dir <sandbox>] [--transcript <file>]');
process.exit(64);
