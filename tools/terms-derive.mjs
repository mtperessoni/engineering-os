// Writes the Vault's machine-local term list, local/terms.txt, from every projects/<id>/project.yaml
// (plan 0.0 D4-D6). Rows: <id>\t<kind>\t<value>, kinds term | key | entry | selftest. LF, no header.
// Usage: node tools/terms-derive.mjs [--vault <path>]   (default: vault_path in Core's eos.yaml)
// Fails closed on any registry it cannot read exactly. Never prints a value.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parse } from './lib/yaml-subset.mjs';

const SENSITIVITY = ['public', 'internal', 'confidential', 'restricted'];
const REMOTE = ['allowed', 'local-only'];
const ID_RE = /^[a-z][a-z0-9-]{0,15}$/;

function validate(id, o) {
  const where = `projects/${id}/project.yaml`;
  if (o.id !== id) throw new Error(`${where}: id "${o.id}" does not match its folder`);
  if (!ID_RE.test(id)) throw new Error(`${where}: id must be short, lowercase and opaque`);
  if (!SENSITIVITY.includes(o.sensitivity)) throw new Error(`${where}: sensitivity must be one of ${SENSITIVITY.join(', ')}`);
  if (!REMOTE.includes(o.remote)) throw new Error(`${where}: remote must be one of ${REMOTE.join(', ')}`);
  if (o.sensitivity === 'restricted' && o.remote !== 'local-only') throw new Error(`${where}: a restricted project must be remote: local-only`);
  if (!Array.isArray(o.confidential_terms)) throw new Error(`${where}: confidential_terms must be a flow list`);
  for (const t of o.confidential_terms) if (typeof t !== 'string' || !t.trim() || /[\t\n]/.test(t)) throw new Error(`${where}: every confidential term must be a non-empty single-line string`);
}

function trackerKeys(o) {
  const k = o.bindings?.tracker?.key;
  if (k === undefined || k === null) return [];
  return (typeof k === 'object' ? Object.values(k) : [k]).map(String).filter(Boolean);
}

function entryIds(dir) {
  const out = []; if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...entryIds(p));
    else if (e.name.endsWith('.md') && e.name !== 'INDEX.md') out.push(e.name.slice(0, -3));
  }
  return out;
}

/** Derive (and by default write) the list. Returns { rows, file }. Throws on any registry problem. */
export function derive({ vault, write = true }) {
  const dir = path.join(vault, 'projects');
  if (!fs.existsSync(dir)) throw new Error(`no projects/ folder in the Vault (${vault})`);
  // The run log files unresolved sessions under projects/_unregistered and _ambiguous (log.mjs projectOf): buckets, not
  // projects, with no registry. A _ folder that has a project.yaml is read like any project, so no term is dropped.
  const bucket = (name) => name.startsWith('_') && !fs.existsSync(path.join(dir, name, 'project.yaml'));
  const ids = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && !bucket(d.name)).map((d) => d.name).sort();
  if (!ids.length) throw new Error('no registered project in the Vault');
  const regs = ids.map((id) => {
    const f = path.join(dir, id, 'project.yaml');
    if (!fs.existsSync(f)) throw new Error(`projects/${id}/ has no project.yaml`);
    let o;
    try { o = parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error(`projects/${id}/project.yaml ${e.message}`); }
    validate(id, o);
    return o;
  });
  const terms = new Set(regs.flatMap((o) => o.confidential_terms.map((t) => t.toLowerCase())));
  for (const id of ids) if (terms.has(id)) throw new Error(`project id "${id}" is a registered term; ids must be opaque (plan 0.0 D3)`);
  const rows = [];
  for (const o of regs) {
    for (const t of o.confidential_terms) rows.push({ id: o.id, kind: 'term', value: t.trim() });
    for (const k of trackerKeys(o)) rows.push({ id: o.id, kind: 'key', value: k });
    for (const e of entryIds(path.join(dir, o.id, 'learnings'))) rows.push({ id: o.id, kind: 'entry', value: e });
  }
  rows.push({ id: '*', kind: 'selftest', value: `eosst${crypto.randomBytes(8).toString('hex')}` });
  const file = path.join(vault, 'local', 'terms.txt');
  if (write) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, rows.map((r) => `${r.id}\t${r.kind}\t${r.value}`).join('\n') + '\n');
    fs.renameSync(tmp, file);
  }
  return { rows, file };
}

export function vaultFromCore(coreDir) {
  const f = path.join(coreDir, 'eos.yaml');
  if (!fs.existsSync(f)) throw new Error(`no eos.yaml in ${coreDir}`);
  const v = parse(fs.readFileSync(f, 'utf8')).vault_path;
  if (!v) throw new Error('eos.yaml has no vault_path');
  return v;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const i = process.argv.indexOf('--vault');
    const vault = i > 0 ? process.argv[i + 1] : vaultFromCore(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
    const { rows, file } = derive({ vault });
    const projects = new Set(rows.filter((r) => r.id !== '*').map((r) => r.id)).size;
    console.log(`terms-derive: ${rows.length} rows from ${projects} projects -> ${file}`);
  } catch (e) { console.error(`terms-derive: ${e.message}`); process.exit(2); }
}
