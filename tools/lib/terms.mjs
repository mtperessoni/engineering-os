// The machine-local term list (plan 0.0 D4-D7): load, normalise, fail closed, match, allowlist.
// Node, no dependencies. Never prints a term's value.
import fs from 'node:fs';
import path from 'node:path';

export class FailClosed extends Error {
  constructor(message) { super(message); this.name = 'FailClosed'; }
}

const KINDS = new Set(['term', 'key', 'entry', 'selftest']);
const WORD = /[a-z0-9_]/;
export const LONG = 6; // values this long also match inside compounds (substring pass)
export const DERIVE_HINT = 'run: node <core>/tools/terms-derive.mjs';

export const termsFile = (vault) => path.join(vault, 'local', 'terms.txt');
const allowFile = (vault) => path.join(vault, 'local', 'terms-allow.txt');

function projectFiles(vault) {
  const dir = path.join(vault, 'projects');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory())
    .map((d) => path.join(dir, d.name, 'project.yaml')).filter((f) => fs.existsSync(f));
}

const normalisedLines = (text) => text.split('\n').map((l) => l.replace(/\r$/, '').trim()).filter(Boolean);

export function globToRegex(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') { re += '.*'; i++; if (glob[i + 1] === '/') i++; continue; }
    if (c === '*') { re += '[^/]*'; continue; }
    if (c === '?') { re += '[^/]'; continue; }
    re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`, 'i');
}

/** Load and check the list. Throws FailClosed when it is missing, malformed, empty, stale or without its self-test row. */
export function loadTerms(vault) {
  const f = termsFile(vault);
  if (!fs.existsSync(f)) throw new FailClosed(`term list missing (${f}); ${DERIVE_HINT}`);
  const rows = normalisedLines(fs.readFileSync(f, 'utf8')).map((l, i) => {
    const parts = l.split('\t');
    if (parts.length !== 3 || !KINDS.has(parts[1]) || !parts[0] || !parts[2]) throw new FailClosed(`term list row ${i + 1} is malformed; ${DERIVE_HINT}`);
    return { id: parts[0], kind: parts[1], value: parts[2] };
  });
  if (!rows.some((r) => r.kind === 'term')) throw new FailClosed(`term list is empty; ${DERIVE_HINT}`);
  const self = rows.find((r) => r.kind === 'selftest');
  if (!self) throw new FailClosed(`term list has no self-test row; ${DERIVE_HINT}`);
  const listTime = fs.statSync(f).mtimeMs;
  for (const p of projectFiles(vault)) {
    if (fs.statSync(p).mtimeMs > listTime) throw new FailClosed(`term list is older than ${path.relative(vault, p)}; ${DERIVE_HINT}`);
  }
  const allow = [];
  if (fs.existsSync(allowFile(vault))) {
    normalisedLines(fs.readFileSync(allowFile(vault), 'utf8')).forEach((l, i) => {
      const parts = l.split('\t');
      if (parts.length !== 2 || !parts[0] || !parts[1]) throw new FailClosed(`terms-allow.txt row ${i + 1} is not <path-glob><TAB><value>`);
      if (parts[1].toLowerCase() === self.value.toLowerCase()) throw new FailClosed('terms-allow.txt allows the self-test row, which cannot be allowed');
      allow.push({ re: globToRegex(parts[0]), value: parts[1].toLowerCase() });
    });
  }
  return { rows, selftest: self.value, allow, file: f };
}

function matches(lower, v) {
  let i = lower.indexOf(v);
  while (i !== -1) {
    const before = lower[i - 1]; const after = lower[i + v.length];
    const whole = (!before || !WORD.test(before)) && (!after || !WORD.test(after));
    if (whole || v.length >= LONG) return true;
    i = lower.indexOf(v, i + 1);
  }
  return false;
}

/** Whether `value` occurs in `text` as the matcher counts it (a whole word, or anywhere when LONG). */
export const occurs = (text, value) => matches(String(text).toLowerCase(), String(value).toLowerCase());

/** `text` with every span the matcher counts replaced by ***; overlapping spans merge, so no part of a value shows. */
export function maskTerms(text, terms) {
  const s = String(text); const lower = s.toLowerCase(); const spans = [];
  for (const r of terms.rows) {
    const v = r.value.toLowerCase(); if (!v) continue;
    for (let i = lower.indexOf(v); i !== -1; i = lower.indexOf(v, i + 1)) {
      const before = lower[i - 1]; const after = lower[i + v.length];
      if (v.length >= LONG || ((!before || !WORD.test(before)) && (!after || !WORD.test(after)))) spans.push([i, i + v.length]);
    }
  }
  spans.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [a, b] of spans) { const last = merged.at(-1); if (last && a <= last[1]) last[1] = Math.max(last[1], b); else merged.push([a, b]); }
  let out = ''; let at = 0;
  for (const [a, b] of merged) { out += s.slice(at, a) + '***'; at = b; }
  return out + s.slice(at);
}

/** Rows whose value occurs in `text` (word pass, or substring pass for long values), minus allowlisted ones. */
export function findHits(file, text, terms) {
  const lower = String(text).toLowerCase(); const out = []; const seen = new Set();
  for (const r of terms.rows) {
    const v = r.value.toLowerCase();
    if (!matches(lower, v)) continue;
    if (r.kind !== 'selftest' && terms.allow.some((a) => a.value === v && a.re.test(file))) continue;
    const k = `${r.id}\t${r.kind}`;
    if (!seen.has(k)) { seen.add(k); out.push({ id: r.id, kind: r.kind }); }
  }
  return out;
}
