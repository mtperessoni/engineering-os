// Harness check for slice 2.7 (slice 0.7, item 5): do two worktrees of one project share one auto-memory folder on the installed
// harness version? Evidence from the folders under ~/.claude/projects: a worktree that has its own transcript folder but no
// `memory` folder next to its main checkout's one, and the transcript folder of the session each note came from.
// Read-only. Node >= 24, no dependencies.
import fs from 'node:fs';
import path from 'node:path';

export const encodeDir = (p) => String(p).replace(/[^A-Za-z0-9]/g, '-');

/** Pure: facts about one project. `mainPath` and `worktreePaths` are checkout paths; `names` are the folder names under projects/. */
export function memoryFacts({ root, names, mainPath, worktreePaths }) {
  const find = (p) => names.find((n) => n.toLowerCase() === encodeDir(p).toLowerCase()) || null;
  const mainFolder = find(mainPath);
  const hasMemory = (f) => !!f && fs.existsSync(path.join(root, f, 'memory'));
  const wts = worktreePaths.map((p) => ({ folder: find(p) })).filter((w) => w.folder);
  const where = new Map();
  for (const n of names) { try { for (const f of fs.readdirSync(path.join(root, n))) if (f.endsWith('.jsonl')) where.set(f.slice(0, -6), n); } catch { /* skip */ } }
  const origin = {};
  if (mainFolder && hasMemory(mainFolder)) {
    const dir = path.join(root, mainFolder, 'memory');
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md'))) {
      const m = fs.readFileSync(path.join(dir, f), 'utf8').match(/originSessionId:\s*(\S+)/);
      const k = !m ? 'no origin recorded' : where.has(m[1]) ? (where.get(m[1]) === mainFolder ? 'main checkout folder' : where.get(m[1])) : 'transcript expired';
      origin[k] = (origin[k] || 0) + 1;
    }
  }
  return {
    mainFolder, mainHasMemory: hasMemory(mainFolder),
    worktreeTranscriptFolders: wts.length, worktreeFoldersWithMemory: wts.filter((w) => hasMemory(w.folder)).length,
    notesByOriginFolder: origin,
  };
}
