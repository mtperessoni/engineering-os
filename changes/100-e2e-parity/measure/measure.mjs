// Plan 100 S1: the whole measure in one command. Usage: node measure.mjs <from YYYY-MM-DD> <to YYYY-MM-DD> [days=30] [label]
//   from..to: playbook runs (window a) whose ledger starts in it; days: plain sessions (window b) of the last N days.
// Run it from this folder, in a shell that is not holding the memory of another heavy job. Writes baseline-runs.json (committed) and tables.md.
// The raw intermediates (runs.json, sessions.json, results.json, sessions-results.json) hold client text and are git-ignored.
import { spawnSync } from 'child_process'; import fs from 'fs';
import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const [from, to, days = '30', label = ''] = process.argv.slice(2);
if (!from || !to) { console.error('usage: node measure.mjs <from> <to> [days] [label]'); process.exit(2); }
const step = (name, args, outFile) => {
  const r = spawnSync(process.execPath, ['--max-old-space-size=3072', ...args], { cwd: here, encoding: 'utf8', windowsHide: true });
  fs.writeFileSync(path.join(here, outFile), (r.stdout || '') + (r.stderr || ''));
  console.log(name, r.status === 0 ? 'ok' : 'FAILED (see ' + outFile + ')', (r.stdout || '').trim().split('\n')[0]);
  if (r.status !== 0) process.exit(1);
};
step('runs', ['build-runs.mjs', from, to], 'build.out');
step('sessions', ['build-sessions.mjs', days], 'build-sessions.out');
step('analyze runs', ['analyze.mjs', 'runs.json', 'results.json'], 'analyze.out');
step('analyze sessions', ['analyze.mjs', 'sessions.json', 'sessions-results.json'], 'sessions-analyze.out');
step('export', ['export-runs.mjs', label || `${from} to ${to}, sessions of ${days} days`], 'export.out');
const t = spawnSync(process.execPath, ['baseline.mjs'], { cwd: here, encoding: 'utf8', windowsHide: true });
if (t.status !== 0 || !t.stdout.trim()) { fs.writeFileSync(path.join(here, 'baseline.err'), (t.stderr || '') + (t.stdout || '')); console.error('baseline.mjs FAILED (see baseline.err); tables.md left as it was'); process.exit(1); }
fs.writeFileSync(path.join(here, 'tables.md'), t.stdout); console.log('tables.md written,', t.stdout.split(String.fromCharCode(10)).length, 'lines');
