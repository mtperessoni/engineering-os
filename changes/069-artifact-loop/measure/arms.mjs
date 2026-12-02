// Plan 069 arm evaluation, approximated with subagents (the owner's choice: no headless runner credential).
// Each trial is one subagent that runs a playbook from one arm's installed skill folder, with that arm's Core as
// EOS_CORE and a scratch Vault per trial, on a fresh fixture copy. Both arms run the same way, so the delta is the
// change; the absolute values are a subagent's, not a field run's. Node, no dependencies.
//   node arms.mjs setup --root <dir> --arm prev=<ref> --arm new=<ref> [--repo <Core repo>]
//   node arms.mjs trial --root <dir> --case <case dir> --arm <name> --k <n> [--vault <real Vault>]   prints the trial's paths
//   node arms.mjs measure --root <dir> --trials <trials.json>   one JSON line per trial, then the per-case, per-arm medians
//   node arms.mjs remove --root <dir> --trial <trial dir>
// trials.json: [{ "trial": "<trial dir>", "transcript": "<subagent jsonl>" }]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const PARTS = ['rules', 'playbooks', 'agents', 'tools', 'evals'];
const slash = (s) => String(s).replace(/\\/g, '/');
const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28, ...opts }).trim();
const opt = (a, k) => { const i = a.indexOf(`--${k}`); return i < 0 ? undefined : a[i + 1]; };
const opts = (a, k) => a.flatMap((x, i) => (x === `--${k}` ? [a[i + 1]] : []));

function setup(a) {
  const root = path.resolve(opt(a, 'root')); const repo = path.resolve(opt(a, 'repo') ?? path.join(HERE, '..', '..', '..'));
  for (const spec of opts(a, 'arm')) {
    const [name, ref] = spec.split('=');
    const dir = path.join(root, 'arms', name); const core = path.join(dir, 'core'); const skills = path.join(dir, 'skills');
    fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(core, { recursive: true }); fs.mkdirSync(skills, { recursive: true });
    const have = sh('git', ['-C', repo, 'ls-tree', '--name-only', ref]).split('\n').filter((p) => PARTS.includes(p));
    sh('git', ['-C', repo, 'archive', '--format=tar', '-o', path.join(dir, 'core.tar'), ref, '--', ...have]);
    sh('tar', ['-xf', '../core.tar'], { cwd: core }); fs.rmSync(path.join(dir, 'core.tar'));
    const pb = path.join(core, 'playbooks');
    for (const e of fs.readdirSync(pb, { withFileTypes: true })) {
      if (!e.isDirectory() || e.name.startsWith('_') || !fs.existsSync(path.join(pb, e.name, 'SKILL.md'))) continue;
      sh(process.execPath, [path.join(core, 'tools', 'install-skill.mjs'), '--src', path.join(pb, e.name), '--target', path.join(skills, e.name)]);
    }
    fs.writeFileSync(path.join(dir, 'arm.json'), JSON.stringify({ name, ref, sha: sh('git', ['-C', repo, 'rev-parse', '--short', ref]) }));
    console.log(`arm ${name} ${ref} -> ${slash(dir)}`);
  }
}

function trial(a) {
  const root = path.resolve(opt(a, 'root')); const caseDir = path.resolve(opt(a, 'case')); const arm = opt(a, 'arm'); const k = opt(a, 'k') ?? '1';
  const realVault = path.resolve(opt(a, 'vault') ?? 'C:/Projects/eos-vault');
  const yaml = fs.readFileSync(path.join(caseDir, 'case.yaml'), 'utf8');
  const field = (f) => yaml.match(new RegExp(`^${f}:\\s*(.+?)\\s*$`, 'm'))?.[1].replace(/^["']|["']$/g, '');
  const name = field('name') ?? path.basename(caseDir); const cwd = field('cwd');
  const core = path.join(root, 'arms', arm, 'core');
  const t = path.join(root, 'trials', `${name}-${arm}-t${k}`); const app = path.join(t, 'app'); const vault = path.join(t, 'vault');
  fs.mkdirSync(t, { recursive: true });
  const prep = path.join(core, 'evals', 'fixtures', 'prepare.mjs');
  if (cwd === 'fixture:doc-sample') sh(process.execPath, [prep, '--doc-sample', app], { env: { ...process.env, EOS_CORE: core } });
  else sh(process.execPath, [prep, app, '--template', path.join(realVault, 'local', 'fixtures', 'shelf-app')], { env: { ...process.env, EOS_CORE: core } });
  const patch = field('setup_patch'); const branch = field('setup_branch');
  if (patch && branch) { // the implementation under test, on its own branch; the copy stays on main
    const g = (...x) => sh('git', ['-C', app, '-c', 'user.name=Fixture Dev', '-c', 'user.email=dev@example.invalid', ...x]);
    g('checkout', '-q', '-b', branch); g('apply', '--whitespace=nowarn', path.join(caseDir, patch)); g('add', '-A'); g('commit', '-q', '-m', 'F1: search books by title'); g('checkout', '-q', 'main');
  }
  fs.mkdirSync(path.join(vault, 'projects'), { recursive: true });
  fs.cpSync(path.join(realVault, 'projects', 'fixture'), path.join(vault, 'projects', 'fixture'), { recursive: true });
  const prompt = fs.readFileSync(path.join(caseDir, 'prompt.md'), 'utf8').replace(/^---[\s\S]*?\n---\n/, '').trim();
  const info = { case: name, arm, k: Number(k), trial: slash(t), app: slash(app), vault: slash(vault), core: slash(core), skills: slash(path.join(root, 'arms', arm, 'skills')), prompt, started: new Date().toISOString() };
  fs.writeFileSync(path.join(t, 'trial.json'), JSON.stringify(info, null, 1));
  console.log(JSON.stringify(info));
}

const median = (xs) => { const s = xs.filter((x) => Number.isFinite(x)).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

async function measure(a) {
  const root = path.resolve(opt(a, 'root'));
  const { classifyCall, timeSplit } = await import(pathToFileURL(path.join(HERE, '..', '..', '..', 'tools', 'eval', 'collect.mjs')).href);
  const NOT_ACTIVE = new Set(['idle', 'owner', 'wait-subagent', 'wait-bg']);
  const rows = [];
  for (const { trial: t, transcript } of JSON.parse(fs.readFileSync(opt(a, 'trials'), 'utf8'))) {
    const info = JSON.parse(fs.readFileSync(path.join(t, 'trial.json'), 'utf8'));
    const armDir = slash(path.join(root, 'arms', info.arm)).toLowerCase();
    // an arm's skill and Core files are the playbook, as ~/.claude/skills is for a field run
    const cat = (n, inp) => {
      const p = slash(inp?.file_path ?? inp?.path ?? inp?.pattern ?? '').toLowerCase();
      if ((n === 'Read' || n === 'Grep' || n === 'Glob') && p.includes(armDir)) return 'playbook-read';
      return classifyCall(n, inp, { vault: info.vault });
    };
    const E = fs.readFileSync(transcript, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
    const split = timeSplit(E, cat);
    // minutes per record part: the generation before a record call and the wait for its result
    const part = (n, inp) => {
      if (cat(n, inp) !== 'records') return 'x';
      const cmd = String(inp?.command ?? '');
      if (/ledger\.mjs"?\s+append\b/.test(cmd)) return 'appends';
      if (/ledger\.mjs"?\s+validate\b/.test(cmd) || /checks\.mjs/.test(cmd)) return 'checks';
      if (['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(n)) return 'writes';
      if (['Read', 'Grep', 'Glob'].includes(n)) return 'reads';
      return 'shell';
    };
    const partMin = Object.fromEntries(Object.entries(timeSplit(E, part)).filter(([k]) => ['appends', 'checks', 'writes', 'reads', 'shell'].includes(k)).map(([k, v]) => [`min_${k}`, +v.toFixed(2)]));
    const active = Object.entries(split).filter(([c]) => !NOT_ACTIVE.has(c)).reduce((s, [, v]) => s + v, 0);
    const calls = {}; let tokens = 0; const seen = new Set();
    // the record calls the run contract fixes (plan 069's lever) apart from the writes an agent's style decides
    const parts = { appends: 0, checks: 0, validate: 0, writes: 0, shell: 0, reads: 0 };
    for (const e of E) if (e.type === 'assistant') {
      for (const c of e.message?.content ?? []) if (c?.type === 'tool_use') {
        const k = cat(c.name, c.input); calls[k] = (calls[k] ?? 0) + 1;
        if (k !== 'records') continue;
        const cmd = String(c.input?.command ?? '');
        if (/ledger\.mjs"?\s+append\b/.test(cmd)) parts.appends++;
        else if (/ledger\.mjs"?\s+validate\b/.test(cmd)) parts.validate++;
        else if (/checks\.mjs/.test(cmd)) parts.checks++;
        else if (['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(c.name)) parts.writes++;
        else if (['Read', 'Grep', 'Glob'].includes(c.name)) parts.reads++;
        else parts.shell++;
      }
      const id = e.message?.id; const u = e.message?.usage;
      if (u && !seen.has(id)) { seen.add(id); tokens += (u.input_tokens ?? 0) + (u.output_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0); }
    }
    const runsDir = path.join(info.vault, 'projects', 'fixture', 'tickets');
    const runs = fs.existsSync(runsDir) ? fs.readdirSync(runsDir).flatMap((s) => { const r = path.join(runsDir, s, 'runs'); return fs.existsSync(r) ? fs.readdirSync(r).map((x) => path.join(r, x)) : []; }) : [];
    const run = runs.find((r) => fs.existsSync(path.join(r, 'ledger.jsonl')));
    let ledgerLines = null, validate = null, status = null;
    if (run) {
      ledgerLines = fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').split('\n').filter((l) => l.trim()).length;
      try { sh(process.execPath, [path.join(info.core, 'tools', 'run-state', 'ledger.mjs'), 'validate', run], { env: { ...process.env, EOS_CORE: info.core, EOS_VAULT: info.vault } }); validate = true; } catch { validate = false; }
      status = (fs.existsSync(path.join(run, 'state.yaml')) ? fs.readFileSync(path.join(run, 'state.yaml'), 'utf8').match(/^status:\s*(\S+)/m)?.[1] : null) ?? null;
    }
    const ts = E.map((e) => Date.parse(e.timestamp)).filter(Number.isFinite);
    const rec = calls.records ?? 0; const all = Object.values(calls).reduce((s, n) => s + n, 0);
    const row = { case: info.case, arm: info.arm, k: info.k, wall_min: ts.length ? +((Math.max(...ts) - Math.min(...ts)) / 60000).toFixed(1) : null, active_min: +active.toFixed(1), records_min: +(split.records ?? 0).toFixed(1), M1_records_pct: active ? +(100 * (split.records ?? 0) / active).toFixed(1) : null, M2_record_calls: rec, ...parts, ...partMin, calls: all, M3_ledger_lines: ledgerLines, M10_validate: validate, status, tokens, run: run ? slash(run) : null };
    rows.push(row); console.log(JSON.stringify(row));
  }
  const groups = {};
  for (const r of rows) (groups[`${r.case}|${r.arm}`] ??= []).push(r);
  console.log('\ncase | arm | n | M1 % | M2 calls | appends | checks+validate | writes | shell | reads | M3 lines | M10 validate | active min | calls | tokens M');
  for (const [k, g] of Object.entries(groups).sort()) {
    const [c, arm] = k.split('|');
    const md = (f) => median(g.map(f));
    console.log([c, arm, g.length, md((r) => r.M1_records_pct), md((r) => r.M2_record_calls), md((r) => r.appends), md((r) => r.checks + r.validate), md((r) => r.writes), md((r) => r.shell), md((r) => r.reads), md((r) => r.M3_ledger_lines), `${g.filter((r) => r.M10_validate).length}/${g.length}`, median(g.map((r) => r.active_min)), median(g.map((r) => r.calls)), +(median(g.map((r) => r.tokens)) / 1e6).toFixed(1)].join(' | '));
  }
}

function remove(a) {
  const t = path.resolve(opt(a, 'trial')); const info = JSON.parse(fs.readFileSync(path.join(t, 'trial.json'), 'utf8'));
  sh(process.execPath, [path.join(info.core, 'evals', 'fixtures', 'prepare.mjs'), '--remove', info.app]);
  console.log(`removed ${slash(info.app)} (vault and trial.json kept for measure)`);
}

const [cmd, ...rest] = process.argv.slice(2);
const fns = { setup, trial, measure, remove };
if (!fns[cmd]) { console.error('usage: arms.mjs setup|trial|measure|remove ...'); process.exit(64); }
await fns[cmd](rest);
