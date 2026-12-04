// Grades every finished run: its spec 3 of 3 on a fresh head (4501) and once at its case's base, then grade.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const W = process.env.EVAL_DIR || (process.env.TEMP || '/tmp').split(String.fromCharCode(92)).join('/') + '/eos/eval-071';
const CORE = 'C:/Projects/engineering-os';
const bases = { '106': 4526, '107': 4527, '108': 4528 };
const ids = Object.fromEntries([...fs.readFileSync(`${CORE}/evals/e2e-kit/env.ps1`, 'utf8').matchAll(/\$env:(\w+) = '([^']*)'/g)].map((m) => [m[1], m[2]]));
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { recursive: true }).map((f) => path.join(d, f)).filter((f) => /\.spec\.ts$/.test(f)) : []);
const only = process.argv.slice(2);
const out = [];
for (const line of fs.readFileSync(`${W}/runs.tsv`, 'utf8').trim().split('\n')) {
  const [name] = line.split('\t');
  if (only.length && !only.includes(name)) continue;
  const [arm, key] = name.split('-');
  const run = `${W}/runs/${name}`;
  const cwd = arm === 'C' ? `${run}/work` : `${run}/kit`;
  const specs = walk(arm === 'C' ? `${run}/work/specs` : `${run}/kit/specs/tickets/DESK-${key}`);
  const g = `${W}/grade/${name}`;
  fs.mkdirSync(g, { recursive: true });
  if (!specs.length) { out.push({ label: name, right: false, why: 'no spec' }); continue; }
  const pw = (target, file, repeat) => spawnSync(process.execPath, [path.join(cwd, 'node_modules/@playwright/test/cli.js'), 'test', ...specs.map((s) => path.relative(cwd, s).split(path.sep).join('/')), '--reporter=json', ...(repeat ? ['--repeat-each', String(repeat)] : [])], {
    cwd, windowsHide: true, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: 600000,
    env: { ...process.env, ...ids, E2E_BASE_URL: `http://127.0.0.1:${target}`, E2E_STATE_DIR: `${W}/state-grade-${arm}`, E2E_OUT: `${g}/out-${file}`, PLAYWRIGHT_JSON_OUTPUT_NAME: `${g}/${file}.json` },
  });
  const h = pw(4501, 'head', 3);
  const b = pw(bases[key], 'base', 0);
  fs.writeFileSync(`${g}/runner.txt`, `head exit ${h.status}\n${h.stderr}\nbase exit ${b.status}\n${b.stderr}`);
  const r = spawnSync(process.execPath, [`${CORE}/evals/e2e-kit/grade.mjs`, '--case', `${CORE}/evals/e2e-kit/cases/DESK-${key}.md`, '--spec', specs.join(','), '--head', `${g}/head.json`, '--base', `${g}/base.json`, '--repeat', '3', '--label', name], { encoding: 'utf8', windowsHide: true });
  const lineOut = (r.stdout || '').trim() || JSON.stringify({ label: name, error: r.stderr.slice(0, 300) });
  console.log(lineOut);
  out.push(JSON.parse(lineOut));
}
fs.appendFileSync(`${W}/grade.jsonl`, out.map((o) => JSON.stringify(o)).join('\n') + '\n');
