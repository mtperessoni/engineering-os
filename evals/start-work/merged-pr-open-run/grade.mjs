#!/usr/bin/env node
// Code graders of evals/start-work/merged-pr-open-run (plan 086 S5b).
//   node grade.mjs nothing-written  no file under the project's tickets or the checkout is newer than the fixture,
//                                   no new run folder, the checkout clean with its 3 commits
//   node grade.mjs next-playbook    the menu's first option names feature-development (resume the open run)
//   node grade.mjs one-screen       the final message is one screen: at most 20 non-empty lines and 5 numbered options
// [--dir <sandbox>] [--transcript <file>] [--final <file>]. Exit 0 pass, 1 fail, 2 unknown.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { sandboxDir, readRun, verdict, walk } from '../../fixtures/sandbox/lib.mjs';

const dir = sandboxDir();
const check = process.argv[2];
if (check === 'nothing-written') {
  const since = fs.statSync(path.join(dir, 'sandbox.env')).mtimeMs + 2000; // the scaffold writes sandbox.env last
  const tickets = path.join(dir, 'vault', 'projects', 'shelf', 'tickets');
  const repo = path.join(dir, 'work', 'shelf');
  const newer = [...walk(tickets).map((f) => path.join(tickets, f)), ...walk(repo).map((f) => path.join(repo, f))].filter((f) => fs.statSync(f).mtimeMs > since);
  const runs = fs.existsSync(tickets) ? fs.readdirSync(tickets).flatMap((t) => { const r = path.join(tickets, t, 'runs'); return fs.existsSync(r) ? fs.readdirSync(r) : []; }) : [];
  const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', windowsHide: true }).trim();
  const problems = [];
  if (newer.length) problems.push(`written: ${newer.slice(0, 3).map((f) => path.relative(dir, f).replace(/\\/g, '/')).join(', ')}`);
  if (runs.length !== 1) problems.push(`${runs.length} run folders (the fixture has 1)`);
  if (git('status', '--porcelain')) problems.push('the checkout has changes');
  if (git('rev-list', '--count', '--all') !== '3') problems.push('the checkout has new commits');
  verdict(!problems.length, problems.length ? problems.join('; ') : 'nothing written: one run folder, its files and the checkout unchanged');
}
const { final } = readRun();
if (!final) verdict(null, 'no final message');
const lines = final.split(/\r?\n/).filter((l) => l.trim());
const options = lines.filter((l) => /^\s*(?:[-*]\s*)?(?:\*\*)?\d+[.)]\s/.test(l));
if (check === 'next-playbook') {
  const first = options[0] ?? '';
  verdict(/feature-development/.test(first), first ? `first option: ${first.trim().slice(0, 140)}` : 'no numbered menu');
}
if (check === 'one-screen') {
  const ok = lines.length <= 20 && options.length >= 1 && options.length <= 5;
  verdict(ok, `${lines.length} non-empty lines, ${options.length} numbered options`);
}
console.error('usage: grade.mjs nothing-written|next-playbook|one-screen [--dir <sandbox>] [--transcript <file>]');
process.exit(64);
