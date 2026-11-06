// Strict parser for the project.yaml / eos.yaml subset (plan 0.0 D2). Node, no dependencies.
// Supported: block maps nested at most three levels (two-space indent), plain or quoted scalars,
// flow lists of scalars, flow maps whose values are scalars or flow lists of scalars, and full-line or
// trailing `#` comments. Anything else throws YamlSubsetError, so every caller fails closed: a parser
// that skipped a line it did not understand could silently drop a confidential term.

export class YamlSubsetError extends Error {
  constructor(message, line) { super(`line ${line}: ${message}`); this.name = 'YamlSubsetError'; this.line = line; }
}

const MAX_LEVEL = 2; // levels 0, 1, 2 = three levels of block maps
const KEY_RE = /^([A-Za-z0-9_][A-Za-z0-9_.-]*):(?:[ ]+(.*))?$/;

function stripComment(s, line) {
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (q === '"' && c === '\\') { i++; continue; }
      if (c === q) { if (q === "'" && s[i + 1] === "'") { i++; continue; } q = null; }
      continue;
    }
    if (c === '"' || c === "'") { if (i === 0 || /[\s[{,:]/.test(s[i - 1])) q = c; continue; }
    if (c === '#' && (i === 0 || /\s/.test(s[i - 1]))) return s.slice(0, i).trimEnd();
  }
  if (q) throw new YamlSubsetError('unterminated quoted string', line);
  return s.trimEnd();
}

/** Split a flow collection's inner text on top-level commas. */
function splitFlow(inner, line) {
  const out = []; let depth = 0; let q = null; let cur = '';
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if (q) { cur += c; if (q === '"' && c === '\\') { cur += inner[++i] ?? ''; continue; } if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === '[' || c === '{') depth++;
    if (c === ']' || c === '}') depth--;
    if (depth < 0) throw new YamlSubsetError('unbalanced brackets', line);
    if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (q) throw new YamlSubsetError('unterminated quoted string', line);
  if (depth !== 0) throw new YamlSubsetError('unbalanced brackets', line);
  if (cur.trim() !== '') out.push(cur.trim());
  else if (out.length) throw new YamlSubsetError('trailing comma in a flow collection', line);
  return out;
}

function scalar(s, line) {
  if (s === '') throw new YamlSubsetError('empty value', line);
  const c = s[0];
  if (c === '&' || c === '*') throw new YamlSubsetError('anchors and aliases are not supported', line);
  if (c === '!') throw new YamlSubsetError('tags are not supported', line);
  if (c === '|' || c === '>') throw new YamlSubsetError('block strings are not supported', line);
  if (c === '[' || c === '{') throw new YamlSubsetError('nested flow collections are not supported', line);
  if (c === '@' || c === '`' || c === '%') throw new YamlSubsetError(`a plain value may not start with ${c}`, line);
  if (c === '"') {
    if (s.length < 2 || s.at(-1) !== '"') throw new YamlSubsetError('unterminated or trailing text after a quoted string', line);
    const body = s.slice(1, -1);
    if (/(^|[^\\])"/.test(body.replace(/\\\\/g, ''))) throw new YamlSubsetError('text after a quoted string', line);
    return body.replace(/\\(["\\])/g, '$1');
  }
  if (c === "'") {
    if (s.length < 2 || s.at(-1) !== "'") throw new YamlSubsetError('unterminated or trailing text after a quoted string', line);
    const body = s.slice(1, -1);
    if (/'/.test(body.replace(/''/g, ''))) throw new YamlSubsetError('text after a quoted string', line);
    return body.replace(/''/g, "'");
  }
  if (/:\s/.test(s) || /\s#/.test(s)) throw new YamlSubsetError('ambiguous plain value (quote it)', line);
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s === 'null' || s === '~') return null;
  if (/^-?\d+$/.test(s)) return Number(s);
  return s;
}

function flowList(s, line, allowNested) {
  if (s.at(-1) !== ']') throw new YamlSubsetError('unclosed flow list', line);
  return splitFlow(s.slice(1, -1), line).map((item) => {
    if (item[0] === '[' || item[0] === '{') {
      if (!allowNested) throw new YamlSubsetError('nested flow collections are not supported', line);
    }
    return scalar(item, line);
  });
}

function flowMap(s, line) {
  if (s.at(-1) !== '}') throw new YamlSubsetError('unclosed flow map', line);
  const out = {};
  for (const item of splitFlow(s.slice(1, -1), line)) {
    const m = item.match(/^([A-Za-z0-9_][A-Za-z0-9_.-]*):[ ]+(.*)$/);
    if (!m) throw new YamlSubsetError('flow map item is not `key: value`', line);
    if (Object.hasOwn(out, m[1])) throw new YamlSubsetError(`duplicate key ${m[1]}`, line);
    const v = m[2].trim();
    if (v[0] === '{') throw new YamlSubsetError('nested flow maps are not supported', line);
    out[m[1]] = v[0] === '[' ? flowList(v, line, false) : scalar(v, line);
  }
  return out;
}

function value(s, line) {
  if (s[0] === '[') return flowList(s, line, false);
  if (s[0] === '{') return flowMap(s, line);
  return scalar(s, line);
}

/** Parse text in the supported subset into a plain object. Throws YamlSubsetError on anything else. */
export function parse(text) {
  const root = {};
  const stack = [{ level: 0, obj: root }];
  let pending = null; // { level, key, line }: a key whose block map must start on the next content line
  const lines = String(text).split('\n');
  for (let i = 0; i < lines.length; i++) {
    const n = i + 1;
    const raw = lines[i].replace(/\r$/, '');
    if (/^\s*$/.test(raw) || /^\s*#/.test(raw)) continue;
    const lead = raw.match(/^[ \t]*/)[0];
    if (lead.includes('\t')) throw new YamlSubsetError('tab in indentation', n);
    if (lead.length % 2) throw new YamlSubsetError('indentation is not a multiple of two spaces', n);
    const level = lead.length / 2;
    const body = stripComment(raw.slice(lead.length), n);
    if (body === '') continue;
    if (body.startsWith('---') || body.startsWith('...')) throw new YamlSubsetError('document markers are not supported', n);
    if (body === '-' || body.startsWith('- ')) throw new YamlSubsetError('block sequences are not supported (use a flow list)', n);
    if (level > MAX_LEVEL) throw new YamlSubsetError(`more than ${MAX_LEVEL + 1} levels of nesting`, n);
    if (pending) {
      if (level !== pending.level + 1) throw new YamlSubsetError(`key ${pending.key} has no value`, pending.line);
      const child = {}; stack.at(-1).obj[pending.key] = child; stack.push({ level, obj: child }); pending = null;
    }
    while (stack.length && stack.at(-1).level > level) stack.pop();
    if (!stack.length || stack.at(-1).level !== level) throw new YamlSubsetError('unexpected indentation', n);
    const m = body.match(KEY_RE);
    if (!m) throw new YamlSubsetError('expected `key: value`', n);
    const [, key, rest] = m;
    const obj = stack.at(-1).obj;
    if (Object.hasOwn(obj, key)) throw new YamlSubsetError(`duplicate key ${key}`, n);
    if (rest === undefined || rest.trim() === '') {
      if (level === MAX_LEVEL) throw new YamlSubsetError(`more than ${MAX_LEVEL + 1} levels of nesting`, n);
      obj[key] = undefined; // placeholder keeps duplicate detection; replaced when the block opens
      pending = { level, key, line: n };
      continue;
    }
    obj[key] = value(rest.trim(), n);
  }
  if (pending) throw new YamlSubsetError(`key ${pending.key} has no value`, pending.line);
  return root;
}
