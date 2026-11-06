// Backup and one-command restore for the 0.7 diet (slice 0.7). Byte-for-byte (CRLF-safe): files are copied as buffers.
// A file that did not exist at backup time is removed again on restore; a moved agent file is moved back.
// Settings only: it never copies ~/.claude.json (tokens). Node >= 24, no dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MANIFEST = 'manifest.json';

export function backup({ files = [], moves = [], dir }) {
  if (fs.existsSync(path.join(dir, MANIFEST))) throw new Error(`backup folder already holds a manifest: ${dir}`);
  fs.mkdirSync(path.join(dir, 'files'), { recursive: true });
  const entries = files.map((p, i) => {
    if (!fs.existsSync(p)) return { path: p, backup: null };
    const b = path.join('files', `${i}-${path.basename(p)}`); fs.copyFileSync(p, path.join(dir, b)); return { path: p, backup: b };
  });
  fs.writeFileSync(path.join(dir, MANIFEST), JSON.stringify({ created: new Date().toISOString(), files: entries, moves }, null, 1));
  return entries;
}

export function restore(dir) {
  const m = JSON.parse(fs.readFileSync(path.join(dir, MANIFEST), 'utf8')); const done = [];
  for (const e of m.files) {
    if (e.backup) { fs.mkdirSync(path.dirname(e.path), { recursive: true }); fs.copyFileSync(path.join(dir, e.backup), e.path); done.push(`restored ${e.path}`); }
    else if (fs.existsSync(e.path)) { fs.rmSync(e.path); done.push(`removed ${e.path} (did not exist before)`); }
  }
  for (const mv of m.moves || []) {
    if (fs.existsSync(mv.to) && !fs.existsSync(mv.from)) { fs.renameSync(mv.to, mv.from); done.push(`moved back ${mv.from}`); }
  }
  return done;
}

function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const a = Object.fromEntries(rest.map((x, i, all) => x.startsWith('--') ? [x.slice(2), all[i + 1]] : null).filter(Boolean));
  if (cmd === 'backup') { const e = backup({ dir: a.dir, files: (a.files || '').split(';').filter(Boolean), moves: (a.moves || '').split(';').filter(Boolean).map((s) => { const [from, to] = s.split('>'); return { from, to }; }) }); console.log(`backed up ${e.filter((x) => x.backup).length} files to ${a.dir}`); }
  else if (cmd === 'restore') console.log(restore(a.dir).join('\n') || 'nothing to restore');
  else { console.error('usage: backup.mjs backup --dir D --files "f1;f2" --moves "from>to;..." | restore --dir D'); process.exit(2); }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
