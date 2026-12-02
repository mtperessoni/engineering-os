#!/usr/bin/env node
// closeable: the run folders still open whose subject's PRs are all merged or closed (plan 069 slice 5). Node >= 24, no
// dependencies. Manual only and read-only: it lists each run with the reason and never closes, edits or moves anything;
// the owner closes a run through its playbook. /housekeeping offers it on request.
//   node closeable.mjs [--vault <Vault>]
// Open: a `state.yaml` status of active, waiting-human, waiting-review or blocked. A run with no state.yaml (legacy) and a
// subject with no PR in its `remote.yaml` are never listed. Exit 0 listed (or nothing), 1 no Vault.
import fs from 'node:fs';
import path from 'node:path';
import { locateVault } from '../lib/locate.mjs';
import { parseFlowYaml } from '../run-log/flow-yaml.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const OPEN = new Set(['active', 'blocked']);
const isOpen = (s) => OPEN.has(s) || /^waiting-/.test(s ?? '');
const list = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch { return []; } };
const fwd = (p) => p.split(path.sep).join('/');

function statusOf(run) {
  try { return /^status:\s*"?([a-z-]+)/m.exec(fs.readFileSync(path.join(run, 'state.yaml'), 'utf8'))?.[1] ?? null; } catch { return null; }
}

/** The PRs of a subject when every one is merged or closed, else null. */
function finishedPrs(subjectDir) {
  let prs;
  try { prs = parseFlowYaml(fs.readFileSync(path.join(subjectDir, 'remote.yaml'), 'utf8')).prs; } catch { return null; }
  if (!Array.isArray(prs) || !prs.length) return null;
  return prs.every((p) => p.state === 'merged' || p.state === 'closed') ? prs : null;
}

/** Open runs whose subject's PRs are merged or closed: [{ path, status, prs, reason }], path relative to the Vault. */
export function closeable({ vault }) {
  const out = [];
  for (const p of list(path.join(vault, 'projects'))) {
    if (!p.isDirectory()) continue;
    const td = path.join(vault, 'projects', p.name, 'tickets');
    for (const s of list(td)) {
      if (!s.isDirectory()) continue;
      const sd = path.join(td, s.name);
      const prs = finishedPrs(sd);
      if (!prs) continue;
      for (const r of list(path.join(sd, 'runs'))) {
        if (!r.isDirectory()) continue;
        const dir = path.join(sd, 'runs', r.name);
        const status = statusOf(dir);
        if (!status || !isOpen(status)) continue;
        const shown = prs.map((x) => `${x.repo ?? '?'}#${x.number ?? '?'} ${x.state}`);
        out.push({ path: fwd(path.relative(vault, dir)), status, prs: shown, reason: `status ${status} while ${shown.join(', ')}` });
      }
    }
  }
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

function main(argv) {
  const i = argv.indexOf('--vault');
  const vault = i >= 0 ? path.resolve(argv[i + 1] ?? '') : locateVault({ core: CORE }).vault;
  if (!vault || !fs.existsSync(path.join(vault, 'projects'))) { console.error(`closeable: no Vault at ${vault}`); return 1; }
  const r = closeable({ vault });
  for (const x of r) console.log(`${x.path}: ${x.reason}`);
  console.log(`${r.length} closeable run(s): open in state.yaml with every PR merged or closed; nothing was changed, close each through its playbook`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(`closeable: ${e.message}`); process.exitCode = 1; }
}
