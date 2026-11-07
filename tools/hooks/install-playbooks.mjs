#!/usr/bin/env node
// install-playbooks: post-commit and post-merge hook of Core. After a commit on main, installs every playbook from the
// COMMITTED tree (never the working tree, which may hold another session's half-done edit) into the skills folder, through
// install-skill.mjs. Per playbook it checks drift first and writes nothing when the copy is in sync, so a hand install
// running at the same time finds nothing to change. A skill folder this tool did not install (no eos-source-sha256) is
// never touched. Reports on stdout only and always exits 0: the commit already happened, so a failed install only warns.
//   node tools/hooks/install-playbooks.mjs [--from <rev>] [--repo <dir>] [--skills <dir>]
//   --from: skip when no file under playbooks/ changed between <rev> and HEAD (a rev that does not resolve installs all)
//   --skills: default $EOS_SKILLS_DIR, else ~/.claude/skills
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { drift, install } from '../install-skill.mjs';

const BRANCH = 'main';
const ROOT = 'playbooks';
const SHARED = '_shared';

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

function main(argv) {
  const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  try {
    const repo = path.resolve(opt('--repo') ?? git(process.cwd(), 'rev-parse', '--show-toplevel'));
    const skills = path.resolve(opt('--skills') ?? process.env.EOS_SKILLS_DIR ?? path.join(os.homedir(), '.claude', 'skills'));
    const res = syncPlaybooks({ repo, skills, from: opt('--from') });
    if (res.skipped) return 0;
    for (const x of res.installed) console.log(`engineering-os: installed playbook ${x.name} into ${skills} (${x.written.length} written, ${x.removed.length} removed)`);
    for (const n of res.foreign) console.log(`engineering-os: skipped playbook ${n}: ${path.join(skills, n)} was not installed by install-skill`);
  } catch (e) { console.log(`engineering-os: playbook install failed, the commit stands: ${e.message.split('\n')[0]}`); }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
