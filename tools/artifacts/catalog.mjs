// The run catalogue of an artifacts root (plan 070 D8): one line per run in `INDEX.jsonl`, rebuilt on each machine from
// the runs' own state.yaml and the subject's run notes. Git-ignored, never shared, and it names no actor.
// Usage: node tools/artifacts/catalog.mjs <artifacts root>      (the folder that holds <subject>/runs/<run>/)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '../lib/yaml-subset.mjs';
import { parseFlowYaml } from '../run-log/flow-yaml.mjs';
import { parseRunName } from '../lib/locate.mjs';

export const CATALOG = 'INDEX.jsonl';
const dirs = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.')).map((e) => e.name); } catch { return []; } };

/** The result of each run in a subject's notes.yaml, by run folder name (the newest note of a run wins). */
function resultsOf(file) {
  const out = new Map();
  let rows;
  try { rows = parseFlowYaml(fs.readFileSync(file, 'utf8')); } catch { return out; }
  if (!Array.isArray(rows)) return out;
  for (const r of rows) if (r && typeof r === 'object' && typeof r.run === 'string' && typeof r.result === 'string') out.set(r.run, r.result);
  return out;
}

/** Writes `<root>/INDEX.jsonl` and returns { file, runs }. A run folder that cannot be read is listed as `unreadable`. */
export function buildCatalog(root) {
  root = path.resolve(root);
  const rows = [];
  for (const subject of dirs(root)) {
    const results = resultsOf(path.join(root, subject, 'logs', 'notes.yaml'));
    for (const run of dirs(path.join(root, subject, 'runs'))) {
      let state = null;
      try { state = parse(fs.readFileSync(path.join(root, subject, 'runs', run, 'state.yaml'), 'utf8')); } catch { /* listed as unreadable */ }
      const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
      rows.push({
        subject: typeof state?.subject === 'string' && state.subject ? state.subject : subject,
        playbook: typeof state?.playbook === 'string' && state.playbook ? state.playbook : parseRunName(run)?.playbook ?? null,
        run,
        status: state ? String(state.status ?? 'unknown') : 'unreadable',
        started: state && state.started ? String(state.started) : '',
        elapsed: num(state?.elapsed_min),
        result: results.get(run) ?? null,
      });
    }
  }
  rows.sort((a, b) => a.started.localeCompare(b.started) || a.run.localeCompare(b.run));
  fs.mkdirSync(root, { recursive: true });
  const file = path.join(root, CATALOG);
  fs.writeFileSync(file, rows.map((r) => `${JSON.stringify(r)}\n`).join(''));
  return { file, runs: rows.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = process.argv[2];
  if (!root) { console.error('usage: node catalog.mjs <artifacts root>'); process.exit(2); }
  const r = buildCatalog(root);
  console.log(`catalog: ${r.runs} run(s) -> ${r.file}`);
}
