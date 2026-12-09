// The machine-local list of tool and vendor terms, read the way tools/doc-audit/check.mjs reads it: local/tool-terms.txt in the
// Vault (never in Core), words one per line, `allow<TAB><path glob>` rows for adapter files that keep such words by design.
// Core tests name no vendor: a test that wants "this text names no tool" asks this helper and skips when the list is absent.
import fs from 'node:fs';
import path from 'node:path';
import { locateVault } from '../lib/locate.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** { file, words, allow } or null when no machine-local list exists. */
export function loadToolTerms({ core = CORE, env = process.env } = {}) {
  let file = null;
  try { const v = locateVault({ env, core })?.vault; file = v ? path.join(v, 'local', 'tool-terms.txt') : null; } catch { file = null; }
  if (!file || !fs.existsSync(file)) return null;
  return parseToolTerms(fs.readFileSync(file, 'utf8'));
}

/** The words and allowed paths of a list's text. */
export function parseToolTerms(text) {
  const rows = text.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#'));
  const allow = rows.filter((l) => l.startsWith('allow\t')).map((l) => new RegExp(`^${l.split('\t')[1].trim().split('*').map(escapeRe).join('.*')}$`));
  const words = rows.filter((l) => !l.startsWith('allow\t')).map((l) => l.trim().toLowerCase()).filter(Boolean);
  return { words, allow, hit: words.map((w) => new RegExp(`(^|[^a-z0-9])${escapeRe(w)}($|[^a-z0-9])`)) };
}

/** The 1-based lines of `text` that hold a term of the list (the term itself is withheld). An allowed path has none. */
export function toolTermLines(terms, rel, text) {
  if (!terms || terms.allow.some((g) => g.test(rel.split(path.sep).join('/')))) return [];
  return text.split(/\r?\n/).flatMap((l, i) => (terms.hit.some((re) => re.test(l.toLowerCase())) ? [i + 1] : []));
}

/** Skips the running test with a clear message when the list is absent; else returns it. */
export function toolTermsOrSkip(t) {
  const terms = loadToolTerms();
  if (!terms) t.skip('no machine-local tool-term list (local/tool-terms.txt in the Vault): the vendor-name check is skipped here');
  return terms;
}
