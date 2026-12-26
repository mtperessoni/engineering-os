#!/usr/bin/env node
// Frees a finished trial's disk: keeps run.json, grade.json and the messages, drops the clone. The node_modules link is unlinked
// first, so the shared dependencies it points to are never deleted.   node evals/real-tasks/clean.mjs --work <dir> <trial id>... [--all-files]
import fs from 'node:fs';
import path from 'node:path';
const a = process.argv.slice(2); const W = path.resolve(a[a.indexOf('--work') + 1]); const all = a.includes('--all-files');
function unlinkJunctions(dir, depth = 0) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isSymbolicLink()) fs.rmdirSync(p); else if (e.isDirectory() && e.name !== '.git' && depth < 4) unlinkJunctions(p, depth + 1); }
}
for (const id of a.filter((x, i) => !x.startsWith('--') && a[i - 1] !== '--work')) {
  const dir = path.join(W, 'trials', id); if (!path.resolve(dir).startsWith(path.join(W, 'trials') + path.sep) || !fs.existsSync(dir)) continue;
  unlinkJunctions(dir); for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (all || e.isDirectory()) fs.rmSync(path.join(dir, e.name), { recursive: true, force: true, maxRetries: 3 });
  if (all) fs.rmdirSync(dir); console.log(`cleaned ${id}`);
}
