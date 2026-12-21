// Backup and restore of the user-level CLAUDE.md (slice 0.4). No dependencies.
// Bytes in, bytes out: nothing is decoded, so CRLF, a BOM and binary bytes survive. A manifest holds the hash.
// Usage: node bootstrap.mjs backup|restore|apply --file <CLAUDE.md> [--dir <backups>] [--from <backup>] [--new <file>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { parse } from '../lib/yaml-subset.mjs';
import { locateVault } from '../lib/locate.mjs';

export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

const stamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

export function backup(file, dir, now = new Date()) {
  if (!fs.existsSync(file)) throw new Error(`not found: ${file}`);
  const bytes = fs.readFileSync(file);
  fs.mkdirSync(dir, { recursive: true });
  let target = path.join(dir, `CLAUDE.md.${stamp(now)}.bak`);
  for (let i = 1; fs.existsSync(target); i++) target = path.join(dir, `CLAUDE.md.${stamp(now)}-${i}.bak`);
  fs.writeFileSync(target, bytes);
  fs.writeFileSync(`${target}.json`, JSON.stringify({ source: file, sha256: sha256(bytes), bytes: bytes.length, at: now.toISOString() }, null, 2) + '\n');
  return { file: target, sha256: sha256(bytes), bytes: bytes.length };
}

export function latestBackup(dir) {
  if (!fs.existsSync(dir)) return null;
  const names = fs.readdirSync(dir).filter((n) => n.endsWith('.bak')).sort();
  return names.length ? path.join(dir, names[names.length - 1]) : null;
}

export function restore(file, dir, from) {
  const bak = from || latestBackup(dir);
  if (!bak || !fs.existsSync(bak)) throw new Error(`no backup in ${dir}`);
  const bytes = fs.readFileSync(bak);
  const manifest = JSON.parse(fs.readFileSync(`${bak}.json`, 'utf8'));
  if (sha256(bytes) !== manifest.sha256) throw new Error(`hash mismatch: ${bak} no longer matches its manifest`);
  writeBytes(file, bytes);
  return { from: bak, sha256: manifest.sha256 };
}

export function apply(file, next, dir, now = new Date()) {
  const bytes = fs.readFileSync(next);
  const b = fs.existsSync(file) ? backup(file, dir, now) : null;
  writeBytes(file, bytes);
  return { backup: b && b.file };
}

// Write through a temp file in the same folder, then rename, then verify what landed.
function writeBytes(file, bytes) {
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.tmp`);
  fs.writeFileSync(tmp, bytes);
  fs.renameSync(tmp, file);
  if (sha256(fs.readFileSync(file)) !== sha256(bytes)) throw new Error(`verify failed: ${file}`);
}

function defaultDir() {
  const { vault } = locateVault({ env: process.env, core: path.resolve(import.meta.dirname, '..', '..') });
  if (!vault) throw new Error('no Vault: set EOS_VAULT, write local/vault.path, or pass --dir');
  return path.join(vault, 'local', 'backups', 'claude-md');
}

function main(argv) {
  const [cmd, ...rest] = argv;
  const a = {};
  for (let i = 0; i < rest.length; i += 2) a[rest[i].replace(/^--/, '')] = rest[i + 1];
  const file = a.file || path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'CLAUDE.md');
  const dir = a.dir || defaultDir();
  try {
    if (cmd === 'backup') { const b = backup(file, dir); console.log(`backup: ${b.file} (${b.bytes} bytes, sha256 ${b.sha256})`); }
    else if (cmd === 'restore') { const r = restore(file, dir, a.from); console.log(`restored: ${file} from ${r.from}`); }
    else if (cmd === 'apply') { if (!a.new) throw new Error('apply needs --new <file>'); const r = apply(file, a.new, dir); console.log(`applied: ${file}; backup ${r.backup}`); }
    else throw new Error('usage: bootstrap.mjs backup|restore|apply --file <CLAUDE.md> [--dir <backups>] [--from <backup>] [--new <file>]');
  } catch (e) { console.error(`bootstrap: ${e.message}`); process.exit(1); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) main(process.argv.slice(2));
