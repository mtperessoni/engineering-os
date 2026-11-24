// state.yaml keys written by the tool, not by hand (plan 064 slice 2): `ledger.mjs set <run> <key> <value>`, and the
// `set <key> <json>` line of an `append --batch`. Pure text in, text out; a key is a dotted path of at most three levels.
// Only scalars, flow lists of scalars and (expanded to its leaves) an object are written; the file keeps every other
// byte, a key's trailing comment included. The result is parsed before it is returned, so a bad value writes nothing.
import { parse } from '../lib/yaml-subset.mjs';

/** Keys the ledger writes from its lines (run contract §4): a hand-set value would only lag or fight the ledger. */
export const DERIVED = ['elapsed_min', 'updated', 'next', 'progress', 'handoff.do_not_redo'];
const RESERVED = /^(?:true|false|null|yes|no|on|off)$/i;
const word = (s) => (/^[A-Za-z][\w.-]*$/.test(s) && !RESERVED.test(s) ? s : `"${s.replace(/[\x00-\x1f\x7f]+/g, ' ').replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`);

function scalar(v, key) {
  if (v === null) return '~';
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (typeof v === 'string') return word(v);
  throw new Error(`set ${key}: only a scalar, a list of scalars or an object of them can be written`);
}

/** The value of a `set` as written: JSON when it parses, else the text itself as a string. */
export function parseValue(raw) {
  try { return JSON.parse(raw); } catch { return raw; }
}

/** [{ key, value }] leaves of a value: an object is expanded under its key. */
function leaves(key, v) {
  if (v && typeof v === 'object' && !Array.isArray(v)) return Object.entries(v).flatMap(([k, x]) => leaves(`${key}.${k}`, x));
  return [{ key, v }];
}

const blank = (l) => !l.trim() || l.trim().startsWith('#');
const indentOf = (l) => l.length - l.trimStart().length;

/** Range [from, to) of the lines inside the block that starts at line `at` (indent `ind`), or the whole file when at < 0. */
function block(lines, at, ind) {
  if (at < 0) return [0, lines.length];
  let end = at + 1; let last = at;
  for (; end < lines.length; end++) {
    if (blank(lines[end])) continue;
    if (indentOf(lines[end]) <= ind) break;
    last = end;
  }
  return [at + 1, last + 1];
}

function setLeaf(lines, key, v) {
  const segs = key.split('.');
  if (segs.length > 3) throw new Error(`set ${key}: a key is at most three levels`);
  if (DERIVED.includes(key)) throw new Error(`set ${key}: derived from the ledger by append (run contract §4); write the step or gate line instead`);
  let at = -1;
  let [from, to] = [0, lines.length];
  for (let d = 0; d < segs.length; d++) {
    const re = new RegExp(`^ {${2 * d}}${segs[d].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:(?:[ \\t]|$)`);
    let found = -1;
    for (let i = from; i < to; i++) if (re.test(lines[i])) { found = i; break; }
    if (found < 0) {
      if (d < segs.length - 1) throw new Error(`set ${key}: no such key ${segs.slice(0, d + 1).join('.')}`);
      const text = `${' '.repeat(2 * d)}${segs[d]}: ${render(v, key)}`;
      if (d === 0) { while (lines.length && lines.at(-1) === '') lines.pop(); lines.push(text, ''); } else lines.splice(to, 0, text);
      return;
    }
    at = found;
    if (d < segs.length - 1) [from, to] = block(lines, at, 2 * d);
  }
  const [bf, bt] = block(lines, at, 2 * (segs.length - 1));
  if (bt > bf) throw new Error(`set ${key}: is a map; set its keys (${key}.<name>)`);
  const m = /^( *)([^:\s]+):[ \t]*("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|\[[^\]]*\]|[^#]*?)([ \t]+#.*)?$/.exec(lines[at]);
  if (!m) throw new Error(`set ${key}: cannot read the line ${JSON.stringify(lines[at])}`);
  lines[at] = `${m[1]}${m[2]}: ${render(v, key)}${m[4] ?? ''}`;
}

function render(v, key) {
  if (Array.isArray(v)) return `[${v.map((x) => scalar(x, key)).join(', ')}]`;
  return scalar(v, key);
}

/** The text of state.yaml with every `{ key, value }` applied in order; throws on a derived key, a missing parent, a map, or a result that is no longer the strict subset. `value` is the raw text (JSON or string). */
export function applySets(text, sets) {
  const crlf = text.includes('\r\n');
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  for (const { key, value } of sets) for (const l of leaves(key, parseValue(value))) setLeaf(lines, l.key, l.v);
  let out = lines.join('\n');
  if (crlf) out = out.replace(/\n/g, '\r\n');
  parse(out);
  return out;
}
