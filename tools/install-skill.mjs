#!/usr/bin/env node
// install-skill: copy a Core playbook (SKILL.md, assets/, references/ and the shared playbooks/_shared/ as shared/) to a target skill folder, adding the two
// install-time frontmatter keys (design README "Install and frontmatter"): `disable-model-invocation: true`
// and `metadata.eos-source-sha256`. Deterministic and idempotent: a second run writes no byte.
//   node tools/install-skill.mjs --src <core playbook dir> --target <skill folder>
// The source must carry no harness keys; the file still begins with `---` after the install.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const HARNESS_KEYS = ['disable-model-invocation', 'allowed-tools', 'model', 'hooks', 'context', 'agent', 'user-invocable', 'argument-hint'];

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
  return ['---', 'disable-model-invocation: true', ...fm, '---', ...lines.slice(end + 1)].join(eol);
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

/** Install src into target; returns the list of files written (empty on an unchanged re-run).
 *  The playbooks' sibling `_shared/` folder (the run contract) is copied byte for byte into `shared/`. */
export function install(src, target) {
  const skill = path.join(src, 'SKILL.md');
  if (!fs.existsSync(skill)) throw new Error(`no SKILL.md in ${src}`);
  const written = [];
  if (writeIfChanged(path.join(target, 'SKILL.md'), Buffer.from(transformSkill(fs.readFileSync(skill, 'utf8')), 'utf8'))) written.push('SKILL.md');
  for (const folder of ['assets', 'references']) {
    if (!fs.existsSync(path.join(src, folder))) continue;
    for (const rel of walk(src, folder)) if (writeIfChanged(path.join(target, rel), fs.readFileSync(path.join(src, rel)))) written.push(rel.replace(/\\/g, '/'));
  }
  const shared = path.join(src, '..', '_shared');
  if (fs.existsSync(shared)) {
    for (const rel of walk(shared)) {
      const out = path.join('shared', rel);
      if (writeIfChanged(path.join(target, out), fs.readFileSync(path.join(shared, rel)))) written.push(out.replace(/\\/g, '/'));
    }
  }
  return written;
}

function main(argv) {
  const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const src = opt('--src'); const target = opt('--target');
  if (!src || !target) { console.error('usage: install-skill.mjs --src <playbook dir> --target <skill folder>'); return 2; }
  try {
    const written = install(path.resolve(src), path.resolve(target));
    console.log(written.length ? `installed ${written.length} file(s): ${written.join(', ')}` : 'unchanged');
    return 0;
  } catch (e) { console.error(`install-skill: ${e.message}`); return 1; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
