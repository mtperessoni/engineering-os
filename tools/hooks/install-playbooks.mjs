#!/usr/bin/env node
// install-playbooks: post-commit and post-merge hook of Core. After a commit on main, installs every playbook from the
// COMMITTED tree (never the working tree, which may hold another session's half-done edit) into the skills folder, through
// install-skill.mjs. Per playbook it checks drift first and writes nothing when the copy is in sync, so a hand install
// running at the same time finds nothing to change. A skill folder this tool did not install (no eos-source-sha256) is
// never touched. The agent types of agents/ go to the `agents` folder beside the skills folder. Reports on stdout only
// and always exits 0: the commit already happened, so a failed install only warns.
//   node tools/hooks/install-playbooks.mjs [--from <rev>] [--repo <dir>] [--skills <dir>]
//   --from: skip when no file under playbooks/ (agents/ for the types) changed between <rev> and HEAD (a rev that does not resolve installs all)
//   --skills: default $EOS_SKILLS_DIR, else ~/.claude/skills
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { drift, install } from '../install-skill.mjs';

const BRANCH = 'main';
const ROOT = 'playbooks';
const SHARED = '_shared';
const AGENTS = 'agents';

function git(repo, ...args) {
  return execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 15000, windowsHide: true }).trim();
}
const ok = (repo, ...args) => spawnSync('git', args, { cwd: repo, stdio: 'ignore', timeout: 15000, windowsHide: true }).status === 0;

/** Write the files under playbooks/ at HEAD into dir, byte for byte, with one `git cat-file --batch`. */
function exportCommitted(repo, dir) {
  const listing = execFileSync('git', ['ls-tree', '-r', '-z', 'HEAD', '--', ROOT], { cwd: repo, encoding: 'utf8', timeout: 15000, windowsHide: true });
  const blobs = listing.split('\0').filter(Boolean).map((l) => { const [meta, file] = l.split('\t'); const [, type, sha] = meta.split(' '); return { type, sha, file }; }).filter((b) => b.type === 'blob');
  if (!blobs.length) return;
  const out = execFileSync('git', ['cat-file', '--batch'], { cwd: repo, input: blobs.map((b) => b.sha).join('\n') + '\n', maxBuffer: 256 * 1024 * 1024, timeout: 15000, windowsHide: true });
  let at = 0;
  for (const b of blobs) {
    const nl = out.indexOf(0x0a, at);
    const size = Number(out.subarray(at, nl).toString('utf8').split(' ')[2]);
    const file = path.join(dir, ...b.file.split('/'));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, out.subarray(nl + 1, nl + 1 + size));
    at = nl + 1 + size + 1;
  }
}

/** True when the skill folder holds a SKILL.md that install-skill did not write. */
function foreign(target) {
  const file = path.join(target, 'SKILL.md');
  return fs.existsSync(file) && !/^\s+eos-source-sha256:\s*"?[0-9a-f]{64}"?\s*$/m.test(fs.readFileSync(file, 'utf8'));
}

/** { skipped } or { installed: [{ name, written, removed }], foreign: [names] }. */
export function syncPlaybooks({ repo, skills, from }) {
  if (!ok(repo, 'symbolic-ref', '--quiet', 'HEAD')) return { skipped: 'detached HEAD' };
  const branch = git(repo, 'symbolic-ref', '--short', 'HEAD');
  if (branch !== BRANCH) return { skipped: `branch ${branch} is not ${BRANCH}` };
  if (from && ok(repo, 'rev-parse', '--verify', '--quiet', `${from}^{commit}`) && ok(repo, 'diff', '--quiet', from, 'HEAD', '--', ROOT)) return { skipped: 'no playbook changed' };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-playbooks-'));
  try {
    exportCommitted(repo, tmp);
    const root = path.join(tmp, ROOT);
    const names = fs.existsSync(root) ? fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== SHARED && fs.existsSync(path.join(root, d.name, 'SKILL.md'))).map((d) => d.name).sort() : [];
    const installed = []; const skippedForeign = [];
    for (const name of names) {
      const src = path.join(root, name); const target = path.join(skills, name);
      if (foreign(target)) { skippedForeign.push(name); continue; }
      const d = drift(src, target);
      if (!d.missing.length && !d.changed.length && !d.stale.length) continue;
      installed.push({ name, ...install(src, target) });
    }
    return { installed, foreign: skippedForeign };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

/** True when the agent file's frontmatter carries `eos-version`, the mark of a file this tool installed. */
const ourAgent = (text) => /^eos-version:/m.test(text.split(/\r?\n---/)[0]);

/** The agent types of agents/ at HEAD, copied as they are into the agents folder (a file there without `eos-version` is
 *  not ours and stays). { skipped } or { installed: [names], removed: [names], foreign: [names] }. Same guards as syncPlaybooks. */
export function syncAgents({ repo, agents, from }) {
  if (!ok(repo, 'symbolic-ref', '--quiet', 'HEAD')) return { skipped: 'detached HEAD' };
  if (git(repo, 'symbolic-ref', '--short', 'HEAD') !== BRANCH) return { skipped: 'not main' };
  if (from && ok(repo, 'rev-parse', '--verify', '--quiet', `${from}^{commit}`) && ok(repo, 'diff', '--quiet', from, 'HEAD', '--', AGENTS)) return { skipped: 'no agent changed' };
  const files = git(repo, 'ls-tree', '-r', '--name-only', 'HEAD', '--', `${AGENTS}/`).split('\n').filter((f) => /^agents\/eos-[^/]+\.md$/.test(f));
  const installed = []; const foreignNames = [];
  for (const file of files) {
    const name = path.basename(file, '.md'); const target = path.join(agents, `${name}.md`);
    const text = execFileSync('git', ['show', `HEAD:${file}`], { cwd: repo, encoding: 'utf8', timeout: 15000, windowsHide: true });
    const have = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : null;
    if (have === text) continue;
    if (have !== null && !ourAgent(have)) { foreignNames.push(name); continue; }
    fs.mkdirSync(agents, { recursive: true });
    fs.writeFileSync(target, text);
    installed.push(name);
  }
  // A retired type goes too, but a repository with no types at all says nothing about what is installed.
  const removed = [];
  if (files.length && fs.existsSync(agents)) {
    const kept = new Set(files.map((f) => path.basename(f)));
    for (const f of fs.readdirSync(agents)) {
      const target = path.join(agents, f);
      if (!/^eos-[^/]+\.md$/.test(f) || kept.has(f) || !fs.statSync(target).isFile() || !ourAgent(fs.readFileSync(target, 'utf8'))) continue;
      fs.rmSync(target);
      removed.push(path.basename(f, '.md'));
    }
  }
  return { installed, removed, foreign: foreignNames };
}

function main(argv) {
  const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  try {
    const repo = path.resolve(opt('--repo') ?? git(process.cwd(), 'rev-parse', '--show-toplevel'));
    const skills = path.resolve(opt('--skills') ?? process.env.EOS_SKILLS_DIR ?? path.join(os.homedir(), '.claude', 'skills'));
    const res = syncPlaybooks({ repo, skills, from: opt('--from') });
    for (const x of res.installed ?? []) console.log(`engineering-os: installed playbook ${x.name} into ${skills} (${x.written.length} written, ${x.removed.length} removed)`);
    for (const n of res.foreign ?? []) console.log(`engineering-os: skipped playbook ${n}: ${path.join(skills, n)} was not installed by install-skill`);
    try {
      const agents = path.join(path.dirname(skills), AGENTS);
      const types = syncAgents({ repo, agents, from: opt('--from') });
      for (const n of types.installed ?? []) console.log(`engineering-os: installed agent type ${n} into ${agents}`);
      for (const n of types.removed ?? []) console.log(`engineering-os: removed retired agent type ${n} from ${agents}`);
      for (const n of types.foreign ?? []) console.log(`engineering-os: skipped agent type ${n}: ${path.join(agents, n)}.md was not installed by this tool`);
    } catch (e) { console.log(`engineering-os: agent type install failed, the commit stands: ${e.message.split('\n')[0]}`); }
  } catch (e) { console.log(`engineering-os: playbook install failed, the commit stands: ${e.message.split('\n')[0]}`); }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
