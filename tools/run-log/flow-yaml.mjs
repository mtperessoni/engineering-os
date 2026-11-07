// Reader of the YAML the run log writes (log.mjs toYaml): block keys, flow maps and lists. Beside its writer, so the
// format has one owner. Pure; throws on anything else.


export function splitTop(s) {
  const out = [];
  let depth = 0, q = false, cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { cur += c; if (c === '\\') { cur += s[++i] ?? ''; } else if (c === '"') q = false; continue; }
    if (c === '"') { q = true; cur += c; continue; }
    if (c === '{' || c === '[') depth++;
    if (c === '}' || c === ']') depth--;
    if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (q || depth !== 0) throw new Error(`unbalanced flow value: ${s.slice(0, 60)}`);
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export function flowValue(raw) {
  const s = raw.trim();
  if (s === '' || s === '~' || s === 'null') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s.startsWith('"')) return JSON.parse(s);
  if (s.startsWith('[')) { if (!s.endsWith(']')) throw new Error(`bad list: ${s.slice(0, 60)}`); return splitTop(s.slice(1, -1)).map(flowValue); }
  if (s.startsWith('{')) {
    if (!s.endsWith('}')) throw new Error(`bad map: ${s.slice(0, 60)}`);
    const o = {};
    for (const part of splitTop(s.slice(1, -1))) {
      const i = part.indexOf(':');
      if (i < 1) throw new Error(`bad map entry: ${part.slice(0, 60)}`);
      o[part.slice(0, i).trim()] = flowValue(part.slice(i + 1));
    }
    return o;
  }
  if (/^-?\d+(?:\.\d+)?$/.test(s)) return Number(s);
  return s;
}

/** Parse the YAML the run log writes: top-level `key: flow`, `key:` with `  k2: flow` or `  - flow` lines, or a
 *  document that is only `- flow` lines (notes.yaml, returned as a list). Throws on anything else. */
export function parseFlowYaml(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.trimStart().startsWith('#'));
  if (lines.length && lines.every((l) => l.startsWith('- '))) return lines.map((l) => flowValue(l.slice(2)));
  const out = {};
  let open = null;
  for (const l of lines) {
    let m;
    if ((m = /^([A-Za-z0-9_][\w.-]*):(?: (.*))?$/.exec(l))) {
      if (m[2] === undefined || m[2] === '') { open = m[1]; out[open] = undefined; } else { open = null; out[m[1]] = flowValue(m[2]); }
    } else if (open && (m = /^ {2}- (.*)$/.exec(l))) {
      if (out[open] === undefined) out[open] = [];
      if (!Array.isArray(out[open])) throw new Error(`mixed block under ${open}`);
      out[open].push(flowValue(m[1]));
    } else if (open && (m = /^ {2}([A-Za-z0-9_][\w.-]*): (.*)$/.exec(l))) {
      if (out[open] === undefined) out[open] = {};
      if (Array.isArray(out[open])) throw new Error(`mixed block under ${open}`);
      out[open][m[1]] = flowValue(m[2]);
    } else throw new Error(`unexpected line: ${l.slice(0, 60)}`);
  }
  for (const [k, v] of Object.entries(out)) if (v === undefined) out[k] = null;
  return out;
}
