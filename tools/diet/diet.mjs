// Slice 0.7 entry point: usage | proposal | memory | worktrees | harness | all. Read-only except the files it names in the Vault and in changes/001-phase-0/.
// Node >= 24, no dependencies. Nothing here edits ~/.claude, a settings file or a team repository.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '../lib/yaml-subset.mjs';
import { locateVault } from '../lib/locate.mjs';
import { transcriptDirs } from '../baseline/baseline.mjs';
import { spawnSync } from 'node:child_process';
import { diskSkills, firstTurnMedians } from '../baseline/baseline.mjs';
import { scanUsage } from './usage.mjs';
import { diskInventory, sampleFirstTurns } from './inventory.mjs';
import { decide, project } from './plan.mjs';
import { workProjects } from '../lib/projects.mjs';
import { renderProposal } from './proposal.mjs';
import { memoryFacts } from './harness-check.mjs';
import { loadTerms, findHits } from '../lib/terms.mjs';

export const CORE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const loadEnv = (args = {}) => {
  const core = args.core || CORE; const eos = parse(fs.readFileSync(path.join(core, 'eos.yaml'), 'utf8'));
  const vault = args.vault || locateVault({ env: process.env, core }).vault; const home = args.home || path.join(os.homedir(), '.claude');
  const projects = {};
  for (const id of workProjects(vault)) projects[id] = parse(fs.readFileSync(path.join(vault, 'projects', id, 'project.yaml'), 'utf8'));
  return { core, eos, vault, home, claudeProjects: args.transcripts || path.join(home, 'projects'), claudeJson: args.claudeJson || path.join(os.homedir(), '.claude.json'), projects };
};
export const groupsOf = (env) => {
  const names = fs.readdirSync(env.claudeProjects, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  return Object.fromEntries(Object.entries(env.projects).map(([id, p]) => [id, transcriptDirs(p, names)]));
};
// Cross-project data (usage of A, B and C together) is machine-local: never under a project-keyed path, never pushed.
export const dataDir = (env) => path.join(env.vault, 'local', 'diet');

const readJson = (f, dflt) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return dflt; } };
export const mainCheckout = (p) => { for (const r of Object.values(p.repos || {})) { const m = (r.paths || []).find((x) => !x.endsWith('*')); if (m) return m; } return null; };

/** Build everything the proposal needs from the machine; no write except the files named by the caller. */
export async function gather(env, { n = 10 } = {}) {
  const groups = groupsOf(env);
  const usage = readJson(path.join(dataDir(env), 'usage.json'), null) || await scanUsage(env.claudeProjects, groups);
  const inv = diskInventory(env.home, env.claudeJson);
  const cache = new Map();
  const resolve = (cwds) => { const k = cwds.join('|'); if (!cache.has(k)) cache.set(k, diskSkills(env.home, cwds)); return cache.get(k); };
  const PROJECTS = Object.keys(env.projects);
  const worktrees = {}; const memory = {}; const samples = {};
  for (const id of PROJECTS) {
    const wr = readJson(path.join(env.vault, 'projects', id, 'worktree-removal.json'), { rows: [], eligibleNames: [] });
    const rows = wr.rows.filter((r) => !r.error);
    worktrees[id] = { total: rows.length, eligible: rows.filter((r) => r.eligible).length, names: wr.eligibleNames || [], paths: rows.map((r) => r.path) };
    memory[id] = readJson(path.join(env.vault, 'projects', id, 'archive', 'memory', 'archive-manifest.json'), { summary: null }).summary;
    samples[id] = await sampleFirstTurns(env.claudeProjects, groups[id], n, resolve);
  }
  const ages = {};
  const age = (f) => { try { return Math.floor((Date.now() - fs.statSync(f).mtimeMs) / 86400000); } catch { return null; } };
  for (const s of inv.personalSkills) ages['skill:' + s] = age(path.join(env.home, 'skills', s, 'SKILL.md'));
  for (const a of inv.agents) ages['agent:' + a.name] = age(path.join(env.home, 'agents', a.file));
  const decision = decide({ inv, usage, samples, ages });
  const allWt = PROJECTS.flatMap((id) => worktrees[id].names);
  const projection = Object.fromEntries(PROJECTS.map((id) => [id, project(samples, decision, id, worktrees[id].names)]));
  const medians = Object.fromEntries(PROJECTS.map((id) => [id, firstTurnMedians(samples[id].map((x) => x.ft))]));
  const names = fs.readdirSync(env.claudeProjects, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  const facts = Object.fromEntries(PROJECTS.map((id) => [id, memoryFacts({ root: env.claudeProjects, names, mainPath: mainCheckout(env.projects[id]), worktreePaths: worktrees[id].paths })]));
  const ignoredLocal = Object.fromEntries(PROJECTS.map((id) => { const m = mainCheckout(env.projects[id]); const r = spawnSync('git', ['-C', m, 'check-ignore', '-q', '.claude/settings.local.json'], { windowsHide: true }); return [id, r.status === 0]; }));
  return { date: new Date().toISOString().slice(0, 10), evidence: { files: usage.files, sessions: usage.sessions }, inv, decision, projection, medians, memory, worktrees, facts, ignoredLocal, allWt };
}

async function main() {
  const [cmd = 'usage', ...rest] = process.argv.slice(2);
  const args = Object.fromEntries(rest.map((a, i, all) => a.startsWith('--') ? [a.slice(2), all[i + 1]] : null).filter(Boolean));
  const env = loadEnv(args);
  if (cmd === 'usage') {
    const res = await scanUsage(env.claudeProjects, groupsOf(env));
    fs.mkdirSync(dataDir(env), { recursive: true });
    fs.writeFileSync(path.join(dataDir(env), 'usage.json'), JSON.stringify({ generated: new Date().toISOString(), ...res }, null, 1));
    console.log(`usage: ${res.files} transcript files, sessions by group ${JSON.stringify(res.sessions)}, ${res.rows.length} distinct names`);
  } else if (cmd === 'proposal') {
    const ctx = await gather(env);
    fs.mkdirSync(dataDir(env), { recursive: true });
    fs.writeFileSync(path.join(dataDir(env), 'proposal-data.json'), JSON.stringify({ ...ctx, decision: { ...ctx.decision, mcp: ctx.decision.mcp } }, (k, v) => (v instanceof Set ? [...v] : v), 1));
    fs.writeFileSync(path.join(dataDir(env), '0.7-proposal-detail.md'), renderProposal(ctx, { detail: true }));
    const core = renderProposal(ctx, { detail: false });
    // Fail closed: the Core copy is checked against the term list before it is written.
    const terms = loadTerms(env.vault); const hits = findHits('changes/001-phase-0/0.7-proposal.md', core, terms);
    if (hits.length) throw new Error(`Core proposal holds ${hits.length} registered term row(s) (${hits.map((h) => h.kind).join(', ')}); not written`);
    const target = path.join(env.core, 'changes', '001-phase-0', '0.7-proposal.md');
    fs.writeFileSync(target, core);
    for (const [id, p] of Object.entries(ctx.projection)) { console.log(`${id}: before ${p.before}, after ${p.after}, difference ${p.difference}`); }
    console.log('wrote ' + target);
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e.message || e); process.exit(1); });
