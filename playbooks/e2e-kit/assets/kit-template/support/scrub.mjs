// Keeps a typed password out of what a run leaves behind. Two places hold one after a failed sign-in: the text files
// (Playwright's `error-context.md` snapshots the sign-in form; the console log repeats its error) and the trace, a zip
// that records every `fill`. Text files are redacted in place; the trace of a test that signed in is removed (field
// kit, 2026-12-02: runs deleted whole output folders by hand). Pure and dependency-free, so a Node test runs it.
import fs from 'node:fs';
import path from 'node:path';

export const MARK = '[redacted by e2e-kit]';
const TEXT = /\.(md|json|txt|log|html|xml)$/i;

/** Every env var that names a password (`PASS`, `PASSWORD` or `PWD` as a whole `_`-separated word:
 * `E2E_PASS`, `E2E_PASS_ADMIN`, `QA_ADMIN_PWD`), so a new identity is covered without touching this file.
 * `PWD` alone is the shell's working directory. */
export const passwordEnvs = (env) => Object.keys(env).filter((k) => k !== 'PWD' && /(^|_)(PASS(WORD)?|PWD)(_|$)/i.test(k));

/** The secrets worth redacting: the values of the given env-var names. Shorter than 4 characters, a boolean word or a
 * number of up to 5 digits is skipped, so a flag under such a name never turns a whole file (or results.json) into marks. */
export function secretsOf(env, names) {
  const secret = (v) => typeof v === 'string' && v.length >= 4 && !/^(true|false|\d{1,5})$/i.test(v);
  return [...new Set(names.map((n) => env[n]).filter(secret))];
}

/** The trace files of a test that typed a password: any `login` or `login:<identity>` annotation that is not
 * `reused` means a sign-in ran inside it. */
export function tracesToDrop(annotations, attachments) {
  const signedIn = annotations.some((a) => /^login(:|$)/.test(a.type) && a.description !== 'reused');
  return signedIn ? attachments.filter((a) => a.name === 'trace' && a.path).map((a) => a.path) : [];
}

/** Redacts one file (any extension); true when it changed. */
export function scrubFile(file, secrets) {
  if (!secrets.length || !fs.existsSync(file)) return false;
  const text = fs.readFileSync(file, 'utf8');
  let next = text;
  // The raw value, then its JSON-escaped form (a `"` or `\` in a password is escaped in results.json).
  for (const s of secrets) for (const form of new Set([s, JSON.stringify(s).slice(1, -1)])) next = next.split(form).join(MARK);
  if (next === text) return false;
  fs.writeFileSync(file, next, 'utf8');
  return true;
}

/** Redacts every text file under `dir`; returns the files it changed. */
export function scrubDir(dir, secrets) {
  const changed = [];
  if (!secrets.length || !fs.existsSync(dir)) return changed;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (!entry.isFile() || !TEXT.test(entry.name)) continue;
    const file = path.join(entry.parentPath ?? entry.path, entry.name);
    if (scrubFile(file, secrets)) changed.push(file);
  }
  return changed;
}
