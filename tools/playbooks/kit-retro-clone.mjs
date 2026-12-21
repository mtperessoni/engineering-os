#!/usr/bin/env node
// The Kit retro's disposable clone (playbooks/e2e-kit/references/retro.md §4, the run's kit worktree and its clean-up), so the clone, the link to
// the kit's node_modules, the unlink and the removal are held by code, not by platform commands typed from prose.
// Plan 078 (A-8): a delete through the link would empty the kit's install for every session that uses it.
//
//   node tools/playbooks/kit-retro-clone.mjs open <kit> <clone>
//       clones the kit and links its node_modules into the clone (a junction on Windows, a symlink elsewhere)
//   node tools/playbooks/kit-retro-clone.mjs close <kit> <clone> [--keep]
//       unlinks the clone's node_modules on its own, checks the kit's is still there, then removes the clone
//       (--keep leaves the clone, as step 4 does when the fast-forward fails for good)
// Exit 0 on success, 1 on a refusal (printed on stderr), 2 on usage.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const fail = (msg) => { console.error(`kit-retro-clone: ${msg}`); return 1; };

/** Outside Windows the link is a symlink, which a `node_modules/` ignore line (directories only) does not match, so a
 *  `git add .` would commit it. The repository's own exclude file keeps it out, for kits made before the template's fix. */
function excludeLink(dir) {
  const r = spawnSync('git', ['-C', dir, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) return;
  const file = path.join(r.stdout.trim(), 'info', 'exclude');
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (text.split(/\r?\n/).includes('/node_modules')) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `${text && !text.endsWith('\n') ? '\n' : ''}/node_modules\n`);
}

export function open(kit, clone) {
  const mods = path.join(kit, 'node_modules');
  if (!fs.existsSync(mods)) return fail(`${mods} not found: install the kit first (build)`);
  if (fs.existsSync(clone)) return fail(`${clone} exists: pick a new clone path`);
  const r = spawnSync('git', ['clone', '-q', kit, clone], { encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) return fail(`git clone failed: ${(r.stderr || '').trim()}`);
  fs.symlinkSync(path.resolve(mods), path.join(clone, 'node_modules'), 'junction');
  excludeLink(clone);
  console.log(`clone ${clone}; node_modules linked to ${mods}`);
  return 0;
}

export function close(kit, clone, { keep = false } = {}) {
  const link = path.join(clone, 'node_modules');
  let st = null;
  try { st = fs.lstatSync(link); } catch { /* no link: nothing to unlink */ }
  if (st && st.isSymbolicLink()) fs.unlinkSync(link);
  const mods = path.join(kit, 'node_modules');
  if (!fs.existsSync(mods)) return fail(`${mods} is gone after the unlink: the clone is kept at ${clone}; report it`);
  if (keep) { console.log(`unlinked; clone kept at ${clone}`); return 0; }
  fs.rmSync(clone, { recursive: true, force: true });
  console.log(`unlinked and removed ${clone}; ${mods} intact`);
  return 0;
}

// Worktree mode (plan 079): a run works in its own worktree of the kit's local repository, on a run branch, so a fact
// `npm run learn` commits there is read by every later agent of the run and the retro merges it once, by rebase.
const git = (cwd, ...args) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', windowsHide: true });
const gitErr = (r) => `${r.stderr || ''}${r.stdout || ''}`.trim();

/** Creates the run's worktree at `wt` on a new branch `branch`, from the kit's current HEAD, and links the kit's node_modules. */
export function openWorktree(kit, wt, branch) {
  const mods = path.join(kit, 'node_modules');
  if (!fs.existsSync(mods)) return fail(`${mods} not found: install the kit first (build)`);
  if (fs.existsSync(wt)) return fail(`${wt} exists: pick a new worktree path`);
  const r = git(kit, 'worktree', 'add', '-q', wt, '-b', branch);
  if (r.status !== 0) return fail(`git worktree add failed: ${gitErr(r)}`);
  fs.symlinkSync(path.resolve(mods), path.join(wt, 'node_modules'), 'junction');
  excludeLink(wt);
  console.log(`worktree ${wt} on ${branch}; node_modules linked to ${mods}`);
  return 0;
}

/**
 * Merges the run's worktree into the kit: rebases `branch` over the kit's current HEAD, fast-forwards the kit, unlinks the
 * worktree's node_modules on its own, then removes the worktree and the branch (`keep` leaves both). A conflict stops with
 * the files named and leaves the worktree, its link, the branch and the kit as they were.
 */
export function closeWorktree(kit, wt, branch, { keep = false } = {}) {
  const dirty = git(wt, 'status', '--porcelain', '--untracked-files=no');
  if (dirty.status !== 0) return fail(`${wt} is not a worktree of ${kit}: ${gitErr(dirty)}`);
  if (dirty.stdout.trim()) return fail(`${wt} has uncommitted changes; commit them first:\n${dirty.stdout.trim()}`);
  const base = git(kit, 'rev-parse', '--abbrev-ref', 'HEAD').stdout.trim();
  const unmerged = () => git(wt, 'diff', '--name-only', '--diff-filter=U').stdout.trim().split(/\r?\n/).filter(Boolean);
  const generator = path.join(wt, 'scripts', 'catalog.mjs');
  // Only a catalog.md in the generated form is regenerated: an old single-table catalog (a kit not migrated yet) is never overwritten.
  const generated = (dir) => {
    try { return fs.readFileSync(path.join(dir, 'catalog.md'), 'utf8').startsWith('<!-- Generated by'); } catch { return false; }
  };
  let rb = git(wt, 'rebase', base);
  // catalog.md is generated from the area files, so a conflict in it alone is resolved by generating it again, never by merging lines.
  for (let n = 0; rb.status !== 0 && n < 200; n += 1) {
    const files = unmerged();
    if (!files.length || !files.every((f) => f === 'catalog.md') || !fs.existsSync(generator) || !generated(kit)) break;
    if (spawnSync(process.execPath, [generator], { cwd: wt, windowsHide: true }).status !== 0) break;
    git(wt, 'add', 'catalog.md');
    rb = git(wt, '-c', 'core.editor=true', 'rebase', git(wt, 'diff', '--cached', '--quiet').status === 0 ? '--skip' : '--continue');
  }
  if (rb.status !== 0) {
    const files = unmerged();
    return fail(`rebase stopped with a conflict in ${files.join(', ') || '(see git status)'}; the rebase is left in progress in ${wt}: resolve the files there and run 'git -C ${wt} rebase --continue', or give it up with 'git -C ${wt} rebase --abort'; the kit has not moved and the worktree and its link stay`);
  }
  // After the rebase the area files hold every run's facts: the catalog is generated from them once more.
  if (fs.existsSync(generator) && generated(wt) && spawnSync(process.execPath, [generator], { cwd: wt, windowsHide: true }).status === 0 && git(wt, 'status', '--porcelain', '--', 'catalog.md').stdout.trim()) {
    const msg = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kit-retro-')), 'message.txt');
    fs.writeFileSync(msg, 'catalog: regenerate from the area files after the merge\n');
    const c = git(wt, 'commit', '-q', '-F', msg, '--only', '--', 'catalog.md');
    fs.rmSync(path.dirname(msg), { recursive: true, force: true });
    if (c.status !== 0) return fail(`could not commit the regenerated catalog.md in ${wt}: ${gitErr(c)}`);
  }
  const ff = git(kit, 'merge', '--ff-only', branch);
  if (ff.status !== 0) return fail(`fast-forward of the kit failed (the kit moved or its tree blocks the merge): ${gitErr(ff)}; the worktree ${wt} is kept`);
  const link = path.join(wt, 'node_modules');
  let st = null;
  try { st = fs.lstatSync(link); } catch { /* no link */ }
  if (st && st.isSymbolicLink()) fs.unlinkSync(link);
  if (!fs.existsSync(path.join(kit, 'node_modules'))) return fail(`${path.join(kit, 'node_modules')} is gone after the unlink: the worktree is kept at ${wt}; report it`);
  if (keep) { console.log(`merged ${branch} into ${base}; unlinked; worktree kept at ${wt}`); return 0; }
  const rm = git(kit, 'worktree', 'remove', '--force', wt);
  if (rm.status !== 0) return fail(`git worktree remove failed: ${gitErr(rm)}`);
  git(kit, 'branch', '-d', branch);
  console.log(`merged ${branch} into ${base}; removed ${wt} and the branch`);
  return 0;
}

function main(argv) {
  const [cmd, kit, clone, ...rest] = argv;
  if (!kit || !clone || !['open', 'close'].includes(cmd)) {
    console.error('usage: kit-retro-clone.mjs open|close <kit> <clone> [--keep] | open|close <kit> <worktree> --worktree <branch> [--keep]');
    return 2;
  }
  const w = rest.indexOf('--worktree');
  if (w >= 0) {
    const branch = rest[w + 1];
    if (!branch) { console.error('--worktree needs the run branch name'); return 2; }
    return cmd === 'open' ? openWorktree(kit, clone, branch) : closeWorktree(kit, clone, branch, { keep: rest.includes('--keep') });
  }
  return cmd === 'open' ? open(kit, clone) : close(kit, clone, { keep: rest.includes('--keep') });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
