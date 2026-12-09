#!/usr/bin/env node
// The Kit retro's disposable clone (playbooks/e2e-kit/references/retro.md §4, steps 1 and 5), so the clone, the link to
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
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const fail = (msg) => { console.error(`kit-retro-clone: ${msg}`); return 1; };

export function open(kit, clone) {
  const mods = path.join(kit, 'node_modules');
  if (!fs.existsSync(mods)) return fail(`${mods} not found: install the kit first (build)`);
  if (fs.existsSync(clone)) return fail(`${clone} exists: pick a new clone path`);
  const r = spawnSync('git', ['clone', '-q', kit, clone], { encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) return fail(`git clone failed: ${(r.stderr || '').trim()}`);
  fs.symlinkSync(path.resolve(mods), path.join(clone, 'node_modules'), 'junction');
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

function main(argv) {
  const [cmd, kit, clone, ...rest] = argv;
  if (!kit || !clone || !['open', 'close'].includes(cmd)) {
    console.error('usage: kit-retro-clone.mjs open|close <kit> <clone> [--keep]');
    return 2;
  }
  return cmd === 'open' ? open(kit, clone) : close(kit, clone, { keep: rest.includes('--keep') });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
