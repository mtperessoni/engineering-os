#!/usr/bin/env node
// install-skill: copy a Core playbook (SKILL.md, assets/, references/ and, as shared/, the files of playbooks/_shared/ the skill reaches) to a target skill folder, adding the
// install-time frontmatter keys (design README "Install and frontmatter"): `metadata.eos-source-sha256` always, and
// `disable-model-invocation: true` unless `eos-maturity` is experimental, validated or stable (OD-6: a draft is reached
// by its command only). When the target's SKILL.md was installed by this script (it carries eos-source-sha256), files
// the source no longer has are removed from the managed folders (assets/, references/, shared/). The target is never
// the source or inside it.
// Deterministic and idempotent: a second run writes no byte.
//   node tools/install-skill.mjs --src <core playbook dir> --target <skill folder>
//   node tools/install-skill.mjs --check --src <core playbook dir> --target <skill folder>   exit 1 on drift, lists it
// The source must carry no harness keys; the file still begins with `---` after the install.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const HARNESS_KEYS = ['disable-model-invocation', 'allowed-tools', 'model', 'hooks', 'context', 'agent', 'user-invocable', 'argument-hint'];
// Maturities the model may invoke; any other value (a typo included) is treated as draft.
export const INVOCABLE = ['experimental', 'validated', 'stable'];

function splitFrontmatter(text) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(eol);
  if (lines[0] !== '---') throw new Error('SKILL.md must begin with a --- frontmatter line');
  const end = lines.indexOf('---', 1);
  if (end < 0) throw new Error('SKILL.md frontmatter is not closed');
  return { eol, lines, end };
}

/** Top-level keys of the frontmatter lines (between the fences). */
export function frontmatterKeys(text) {
  const { lines, end } = splitFrontmatter(text);
  return lines.slice(1, end).map((l) => l.match(/^([A-Za-z0-9_-]+):/)?.[1]).filter(Boolean);
}

export function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

/** Return the installed form of a Core SKILL.md text. */
export function transformSkill(text) {
  const { eol, lines, end } = splitFrontmatter(text);
  const keys = frontmatterKeys(text);
  const bad = HARNESS_KEYS.filter((k) => keys.includes(k));
  if (bad.length) throw new Error(`the Core copy must not carry harness keys: ${bad.join(', ')}`);
  if (/^\s+eos-source-sha256:/m.test(lines.slice(1, end).join('\n'))) throw new Error('the Core copy must not carry eos-source-sha256');
  const hash = sha256(Buffer.from(text, 'utf8'));
  const fm = lines.slice(1, end);
  const m = fm.findIndex((l) => /^metadata:\s*$/.test(l));
  const entry = `  eos-source-sha256: "${hash}"`;
  if (m < 0) fm.push('metadata:', entry);
  else {
    let at = m + 1;
    while (at < fm.length && /^\s+\S/.test(fm[at])) at++;
    fm.splice(at, 0, entry);
  }
  const maturity = fm.map((l) => l.match(/^\s+eos-maturity:\s*"?([a-z-]+)"?\s*$/)?.[1]).find(Boolean) ?? 'draft';
  const head = INVOCABLE.includes(maturity) ? ['---'] : ['---', 'disable-model-invocation: true'];
  return [...head, ...fm, '---', ...lines.slice(end + 1)].join(eol);
}

function writeIfChanged(file, buf) {
  if (fs.existsSync(file) && Buffer.compare(fs.readFileSync(file), buf) === 0) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  return true;
}

function* walk(dir, rel = '') {
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const r = path.join(rel, e.name);
    if (e.isDirectory()) yield* walk(dir, r); else if (e.isFile()) yield r;
  }
}

const MANAGED = ['assets', 'references', 'shared'];
/** Output a headless browser leaves in a folder; never part of a skill, so never copied and pruned from a target (plan 086 S1). */
const STRAY = new Set(['debug.log']);
const slash = (p) => p.replace(/\\/g, '/');

/** The names in `names` a text points at as `shared/<name>`; a placeholder (`shared/host-<pr_host>.md`) matches each file it can stand for. */
function pointedAt(text, names) {
  const out = new Set();
  for (const [, ptr] of text.matchAll(/(?<![\w.-])shared\/((?:[\w.-]|<[^<>\s]+>)*(?:\w|>))/g)) {
    const re = new RegExp(`^${ptr.split(/<[^<>]+>/).map((s) => s.replace(/[.\\]/g, '\\$&')).join('[\\w-]+')}$`);
    for (const n of names) if (re.test(n)) out.add(n);
  }
  return out;
}

/** The installed form of a playbook: a Map of target-relative path (forward slashes) to bytes.
 *  From the playbooks' sibling `_shared/` folder, `shared/` gets byte for byte the Markdown files the skill reaches: those its own
 *  files name as `shared/<file>`, and those the files so reached name. A run lists the folder and opens what it sees, so a file the
 *  skill never points at costs tokens (plan 105). A file that is not Markdown (`state.yaml`) is data a tool finds there: always copied. */
export function expected(src) {
  const skill = path.join(src, 'SKILL.md');
  if (!fs.existsSync(skill)) throw new Error(`no SKILL.md in ${src}`);
  const files = new Map([['SKILL.md', Buffer.from(transformSkill(fs.readFileSync(skill, 'utf8')), 'utf8')]]);
  for (const folder of ['assets', 'references']) {
    if (!fs.existsSync(path.join(src, folder))) continue;
    for (const rel of walk(src, folder)) if (!STRAY.has(path.basename(rel))) files.set(slash(rel), fs.readFileSync(path.join(src, rel)));
  }
  const shared = path.join(src, '..', '_shared');
  if (!fs.existsSync(shared)) return files;
  const all = new Map([...walk(shared)].filter((rel) => !STRAY.has(path.basename(rel))).map((rel) => [slash(rel), fs.readFileSync(path.join(shared, rel))]));
  const reached = new Set([...all.keys()].filter((n) => !n.endsWith('.md')));
  const queue = [...files.values()];
  while (queue.length) for (const n of pointedAt(queue.pop().toString('utf8'), [...all.keys()])) if (!reached.has(n)) { reached.add(n); queue.push(all.get(n)); }
  for (const [n, buf] of all) if (reached.has(n)) files.set(`shared/${n}`, buf);
  return files;
}

/** Files under the managed folders of an installed skill (forward slashes), plus SKILL.md when present. */
function installed(target) {
  const out = [];
  if (fs.existsSync(path.join(target, 'SKILL.md'))) out.push('SKILL.md');
  for (const folder of MANAGED) if (fs.existsSync(path.join(target, folder))) for (const rel of walk(target, folder)) out.push(slash(rel));
  return out;
}

/** Differences between the source and an installed copy: missing, changed and stale target paths, each sorted. */
export function drift(src, target) {
  const want = expected(src);
  const have = fs.existsSync(target) ? installed(target) : [];
  const missing = [...want.keys()].filter((p) => !have.includes(p)).sort();
  const changed = [...want.keys()].filter((p) => have.includes(p) && Buffer.compare(fs.readFileSync(path.join(target, p)), want.get(p)) !== 0).sort();
  const stale = have.filter((p) => !want.has(p)).sort();
  return { missing, changed, stale };
}

/** Install src into target; returns { written, removed } (both empty on an unchanged re-run). */
export function install(src, target) {
  const up = path.relative(path.resolve(src), path.resolve(target));
  if (up === '' || !(up === '..' || up.startsWith('..' + path.sep) || path.isAbsolute(up))) throw new Error('the target must not be the source or inside it');
  const want = expected(src);
  const managed = installedByUs(target); // decided before writing: a fresh or hand-made target is never pruned
  const written = [];
  for (const [rel, buf] of want) if (writeIfChanged(path.join(target, rel), buf)) written.push(rel);
  const removed = managed ? installed(target).filter((p) => !want.has(p)).sort() : [];
  for (const rel of removed) fs.rmSync(path.join(target, rel));
  if (managed) for (const folder of MANAGED) pruneEmpty(path.join(target, folder));
  return { written, removed };
}

/** True when target/SKILL.md exists and carries the install-time eos-source-sha256 key. */
function installedByUs(target) {
  const file = path.join(target, 'SKILL.md');
  if (!fs.existsSync(file)) return false;
  try {
    const { lines, end } = splitFrontmatter(fs.readFileSync(file, 'utf8'));
    return lines.slice(1, end).some((l) => /^\s+eos-source-sha256:\s*"?[0-9a-f]{64}"?\s*$/.test(l));
  } catch { return false; }
}

function pruneEmpty(dir) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory()) pruneEmpty(path.join(dir, e.name));
  if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
}

function main(argv) {
  const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const src = opt('--src'); const target = opt('--target');
  if (!src || !target) { console.error('usage: install-skill.mjs [--check] --src <playbook dir> --target <skill folder>'); return 2; }
  try {
    if (argv.includes('--check')) {
      const d = drift(path.resolve(src), path.resolve(target));
      const lines = Object.entries(d).filter(([, v]) => v.length).map(([k, v]) => `${k}: ${v.join(', ')}`);
      console.log(lines.length ? lines.join('\n') : 'in sync');
      return lines.length ? 1 : 0;
    }
    const { written, removed } = install(path.resolve(src), path.resolve(target));
    const out = [];
    if (written.length) out.push(`installed ${written.length} file(s): ${written.join(', ')}`);
    if (removed.length) out.push(`removed ${removed.length} file(s): ${removed.join(', ')}`);
    console.log(out.length ? out.join('; ') : 'unchanged');
    return 0;
  } catch (e) { console.error(`install-skill: ${e.message}`); return 1; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
