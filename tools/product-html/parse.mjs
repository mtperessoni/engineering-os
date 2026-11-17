// product-html parser: docs/product/ (Markdown, canonical) read into one model. Tolerant by design: it reads tables by header
// name, never by column position, never throws on content, and reports what it could not read as warnings {file, line, message}
// (file is repository-relative, line is 1-based). Cell text is kept as written (only the "\|" escape is undone, by splitRow).
import fs from 'node:fs';
import path from 'node:path';
import { splitRow, isTableSep } from '../prd/build.mjs';

const REQ_ID = /REQ-\d+\.\d+/g;
const PHASES = ['skeleton', 'next', 'later'];
const DATE = /\d{4}-\d{2}-\d{2}/;
const PRODUCT = 'docs/product';

// ---------- sources: the disk, or a map of repository-relative paths to text (tests) ----------

export const diskSource = (root) => ({
  read: (rel) => { try { return fs.readFileSync(path.join(root, rel), 'utf8'); } catch { return null; } },
  list: (rel) => { try { return fs.readdirSync(path.join(root, rel)).sort(); } catch { return []; } },
});

export const memorySource = (files) => ({
  read: (rel) => (Object.hasOwn(files, rel) ? files[rel] : null),
  list: (rel) => {
    const pre = rel.replace(/\/?$/, '/');
    return [...new Set(Object.keys(files).filter((k) => k.startsWith(pre)).map((k) => k.slice(pre.length).split('/')[0]))].sort();
  },
});

// ---------- lines, sections, tables, blocks ----------

const isComment = (l) => /^\s*<!--.*-->\s*$/.test(l);
const norm = (s) => String(s || '').toLowerCase().replace(/[`*_]/g, '').replace(/^\d+\.\s*/, '').replace(/\s+/g, ' ').trim();
const unlink = (s) => String(s || '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/`/g, '').trim();

/** The H2 sections of a file: {name, line, from, to} with from and to as indexes into the lines. */
export function sections(lines) {
  const out = [];
  lines.forEach((l, i) => {
    const m = /^##\s+(.+?)\s*$/.exec(l);
    if (m) out.push({ name: m[1], line: i + 1, from: i + 1, to: lines.length });
  });
  out.forEach((s, k) => { if (out[k + 1]) s.to = out[k + 1].line - 1; });
  return out;
}

/** A table starting at lines[i] (header, separator, rows), or null. A row of the wrong width is kept, flagged, and warned. */
export function parseTable(lines, i, file, warnings) {
  if (!(lines[i] || '').trim().startsWith('|') || !isTableSep(lines[i + 1])) return null;
  const header = splitRow(lines[i]);
  const rows = [];
  const push = typeof warnings === 'function' ? warnings : (w) => warnings.push(w);
  let j = i + 2;
  while (j < lines.length && lines[j].trim().startsWith('|')) {
    const cells = splitRow(lines[j]);
    const bad = cells.length !== header.length;
    if (bad) push({ file, line: j + 1, message: `row has ${cells.length} cells, the header has ${header.length} (kept, shown as read)` });
    rows.push({ cells, line: j + 1, raw: lines[j], bad });
    j++;
  }
  return { header, rows, line: i + 1, end: j };
}

/** Paragraphs, lists and tables of a line range, comments dropped: [{type:'p'|'ul'|'ol'|'table', ...}]. */
export function blocks(lines, from, to, file, warnings) {
  const out = [];
  let i = from;
  let para = [];
  const flush = () => { if (para.length) out.push({ type: 'p', text: para.join(' ') }); para = []; };
  while (i < to) {
    const l = lines[i];
    if (!l.trim() || isComment(l)) { flush(); i++; continue; }
    const t = parseTable(lines, i, file, warnings);
    if (t) { flush(); out.push({ type: 'table', table: t }); i = t.end; continue; }
    const li = /^\s*([-*]|\d+\.)\s+(.*)$/.exec(l);
    if (li) {
      flush();
      const type = /\d/.test(li[1]) ? 'ol' : 'ul';
      const items = [];
      while (i < to) {
        const m = /^\s*([-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
        if (m) items.push(m[2].trim());
        else if (lines[i].trim() && /^\s{2,}\S/.test(lines[i]) && items.length) items[items.length - 1] += ` ${lines[i].trim()}`;
        else break;
        i++;
      }
      out.push({ type, items });
      continue;
    }
    if (/^#{1,6}\s/.test(l) || /^>/.test(l)) { flush(); i++; continue; }
    para.push(l.trim());
    i++;
  }
  flush();
  return out;
}

const col = (header, re) => header.findIndex((h) => re.test(h.trim()));
const cell = (row, i) => (i >= 0 && i < row.cells.length ? row.cells[i] : '');

/** The `key: value` pairs of the header lines before the first H2, each line split on " · ". */
export function headerFields(lines, until) {
  const out = {};
  for (let i = 0; i < until; i++) {
    const l = lines[i];
    if (!l.trim() || /^(#|>|<!--)/.test(l)) continue;
    for (const part of l.split(' · ')) {
      const m = /^\s*([A-Za-z][A-Za-z ]*?):\s*(.*?)\s*$/.exec(part);
      if (m) out[m[1].toLowerCase()] = m[2];
    }
  }
  return out;
}

/** `Journey: 1. Open the shop 2. List products` into [{n, name}]. */
export function journey(text) {
  const out = [];
  const re = /(\d+)\.\s*(.+?)(?=\s+\d+\.\s|$)/g;
  let m;
  while ((m = re.exec(text || ''))) out.push({ n: Number(m[1]), name: m[2].trim() });
  return out;
}

// ---------- EARS and acceptance ----------

// First index of `needle` outside backtick spans (last one when `last`), or -1.
function outsideCode(s, needle, last = false) {
  let code = false;
  let found = -1;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '`') code = !code;
    if (!code && s.startsWith(needle, i)) { if (!last) return i; found = i; }
  }
  return found;
}
const SHALL = /\sshall\s/;

/**
 * Splits one requirement sentence at its first " shall ". Kinds: when, while, if, where (keyword, trigger, subject), always
 * ("The <x> shall ..."), plain (shown whole). rebuildEars(split) returns the original text exactly.
 */
export function splitEars(text) {
  const t = String(text || '');
  const plain = { kind: 'plain', text: t };
  let at = -1;
  let code = false;
  for (let i = 0; i < t.length && at < 0; i++) {
    if (t[i] === '`') code = !code;
    if (!code && /^\sshall\s/.test(t.slice(i, i + 8))) at = i;
  }
  if (at < 0) return plain;
  const sep = SHALL.exec(t.slice(at))[0];
  const left = t.slice(0, at);
  const response = t.slice(at + sep.length);
  const kw = /^(When|While|If|Where)(\s+)(.*)$/is.exec(left);
  if (kw) {
    const rest = kw[3];
    const cut = outsideCode(rest, ', ', true);
    if (cut < 0) return plain;
    const tail = /^(then\s+)?(.+)$/is.exec(rest.slice(cut + 2));
    if (!tail) return plain;
    return { kind: kw[1].toLowerCase(), keyword: kw[1], lead: kw[1] + kw[2], trigger: rest.slice(0, cut), glue: `, ${tail[1] || ''}`, subject: tail[2], sep, response, text: t };
  }
  if (/^The\s/i.test(left)) return { kind: 'always', keyword: '', lead: '', trigger: '', glue: '', subject: left, sep, response, text: t };
  return plain;
}

export const rebuildEars = (p) => (p.kind === 'plain' ? p.text : `${p.lead}${p.trigger}${p.glue}${p.subject}${p.sep}${p.response}`);

// Splits on `sep` outside backtick spans.
function splitOutside(s, sep) {
  const out = [];
  let cur = '';
  let code = false;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '`') code = !code;
    if (!code && s.startsWith(sep, i)) { out.push(cur); cur = ''; i += sep.length - 1; continue; }
    cur += s[i];
  }
  out.push(cur);
  return out;
}

/** An acceptance cell into scenarios: [{kind: 'gwt'|'test'|'text', given, when, then, test, raw}]. */
export function splitAcceptance(text) {
  const t = String(text || '').trim();
  if (!t) return [];
  return splitOutside(t, '; ').map((raw) => raw.trim()).filter(Boolean).map((raw) => {
    const tm = /^test:\s*(.*)$/is.exec(raw);
    if (tm) return { kind: 'test', given: '', when: '', then: '', test: tm[1], raw };
    const marks = [];
    let code = false;
    for (let i = 0; i < raw.length; i++) {
      if (raw[i] === '`') code = !code;
      if (code) continue;
      const m = /^(Given|When|Then)\b/.exec(raw.slice(i));
      if (m && (i === 0 || /\W/.test(raw[i - 1]))) { marks.push([i, m[1]]); i += m[1].length - 1; }
    }
    if (!marks.length || marks[0][0] !== 0) return { kind: 'text', given: '', when: '', then: '', test: '', raw };
    const out = { kind: 'gwt', given: '', when: '', then: '', test: '', raw };
    marks.forEach(([pos, word], k) => {
      const end = k + 1 < marks.length ? marks[k + 1][0] : raw.length;
      out[word.toLowerCase()] = raw.slice(pos + word.length, end).trim().replace(/[,\s]+$/, '');
    });
    return out;
  });
}

// ---------- the product ----------

const phaseOf = (s) => { const w = String(s || '').trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z]/g, ''); return PHASES.includes(w) ? w : ''; };

function parseIndex(lines) {
  const entries = [];
  let cur = null;
  lines.forEach((l, i) => {
    const p = /^-\s+path:\s*(.+?)\s*$/.exec(l);
    if (p) { cur = { path: p[1], title: '', topics: '', status: '', line: i + 1 }; entries.push(cur); return; }
    const f = /^\s+(title|topics|status):\s*(.*?)\s*$/.exec(l);
    if (f && cur) cur[f[1]] = f[2];
  });
  return entries;
}

export function readProduct(root, opts = {}) {
  const src = opts.source || diskSource(root);
  const warnings = [];
  const sources = [];
  const warn = (file, line, message) => warnings.push({ file, line, message });
  const read = (rel) => { const t = src.read(rel); if (t == null) return null; sources.push(rel); return t.split(/\r?\n/); };

  const indexRel = `${PRODUCT}/INDEX.md`;
  const indexLines = read(indexRel);
  const index = indexLines ? parseIndex(indexLines) : [];
  const out = { hasIndex: !!indexLines, index, vision: null, prds: [], warnings, sources };

  // vision.md
  const visionLines = read(`${PRODUCT}/vision.md`);
  if (visionLines) out.vision = parseVision(visionLines, `${PRODUCT}/vision.md`, warnings);

  // The PRD folders: the INDEX entries first, then any folder on disk that INDEX.md does not list.
  const folders = [];
  for (const e of index) {
    const m = /^prds\/(PRD-\d+-[^/]+)\/README\.md$/.exec(e.path);
    if (m) folders.push({ dir: m[1], entry: e });
  }
  for (const name of src.list(`${PRODUCT}/prds`)) {
    if (/^PRD-\d+-/.test(name) && !folders.some((f) => f.dir === name)) {
      folders.push({ dir: name, entry: null });
      warn(indexRel, 1, `${name} is not listed in INDEX.md (shown anyway)`);
    }
  }
  for (const f of folders) {
    const prd = parsePrd(f, { src, read, warn, warnings, index });
    if (prd) out.prds.push(prd);
  }
  out.sources = [...new Set(sources)];
  return out;
}

function parseVision(lines, file, warnings) {
  const h1 = lines.find((l) => /^#\s/.test(l)) || '';
  const secs = sections(lines);
  const pre = secs.length ? secs[0].line - 1 : lines.length;
  const get = (re) => secs.find((s) => re.test(s.name));
  const bl = (s) => (s ? blocks(lines, s.from, s.to, file, warnings) : []);
  const para = (s) => bl(s).filter((b) => b.type === 'p').map((b) => b.text).join(' ');
  const out = {
    file,
    title: h1.replace(/^#\s+/, '').trim(),
    product: h1.replace(/^#\s+/, '').replace(/^Vision\s*[—–-]\s*/i, '').trim(),
    header: headerFields(lines, pre),
    problem: para(get(/^problem/i)),
    principles: [],
    nonGoals: { items: [], text: '' },
    map: [],
  };
  const pr = bl(get(/^principles/i)).find((b) => b.type === 'ol' || b.type === 'ul');
  out.principles = pr ? pr.items : [];
  const ng = bl(get(/non-?goals/i));
  const list = ng.find((b) => b.type === 'ul' || b.type === 'ol');
  out.nonGoals = { items: list ? list.items : [], text: ng.filter((b) => b.type === 'p').map((b) => b.text).join(' ') };
  const mapSec = get(/^prd map/i);
  const table = bl(mapSec).find((b) => b.type === 'table');
  if (table) {
    const h = table.table.header;
    const [iPrd, iCtx, iPh, iSt] = [col(h, /^prd$/i), col(h, /^context/i), col(h, /phase/i), col(h, /^status$/i)];
    for (const r of table.table.rows) {
      const id = (/PRD-\d+/.exec(cell(r, iPrd)) || [''])[0];
      const ctx = cell(r, iCtx);
      const colon = ctx.indexOf(':');
      const phaseCell = cell(r, iPh);
      const phase = phaseOf(phaseCell);
      out.map.push({
        prd: id,
        planned: !id,
        name: colon > 0 && !id ? ctx.slice(0, colon).trim() : ctx,
        scope: colon > 0 && !id ? ctx.slice(colon + 1).trim() : '',
        phase,
        note: phase ? phaseCell.trim().split(/\s+/).slice(1).join(' ') : phaseCell.trim(),
        status: cell(r, iSt),
        line: r.line,
      });
    }
  }
  return out;
}

function parsePrd({ dir, entry }, { src, read, warn, warnings, index }) {
  const base = `${PRODUCT}/prds/${dir}`;
  const readmeRel = `${base}/README.md`;
  const lines = read(readmeRel);
  if (!lines) { warn(`${PRODUCT}/INDEX.md`, entry ? entry.line : 1, `${readmeRel} not found (skipped)`); return null; }
  const dm = /^PRD-(\d+)-(.+)$/.exec(dir);
  const h1 = lines.find((l) => /^#\s/.test(l)) || '';
  const h1m = /^#\s+(PRD-(\d+))\s*(.*)$/.exec(h1);
  const id = h1m ? h1m[1] : `PRD-${dm[1]}`;
  const secs = sections(lines);
  const pre = secs.length ? secs[0].line - 1 : lines.length;
  const header = headerFields(lines, pre);
  const sub = lines.find((l) => /^>\s/.test(l));
  const trdRaw = header.trd || '';
  const trdId = (/TRD-\d+/.exec(trdRaw) || [''])[0];
  const trdEntry = trdId ? index.find((e) => e.path.includes(trdId)) : null;
  const prd = {
    id, num: Number(dm[1]), dir, slug: dm[2], page: `${dir}.html`, file: readmeRel,
    name: h1m ? h1m[3].trim() : dm[2], subtitle: sub ? sub.replace(/^>\s*/, '').trim() : '',
    header, status: (header.status || '').trim(), indexStatus: entry ? entry.status : '',
    trd: { raw: trdRaw, none: !trdId, id: trdId, status: trdEntry ? trdEntry.status : '' },
    problem: '', evidence: '', users: [], journey: [], goals: [], nonGoals: [], reqs: [], across: [], requirementsNote: '',
    questions: [], decisions: [], risks: [], dependencies: [], other: [], noId: [], steps: [], files: [readmeRel],
  };
  if (entry && prd.indexStatus && prd.status && prd.indexStatus !== prd.status) {
    warn(`${PRODUCT}/INDEX.md`, entry.line, `${id} is ${prd.indexStatus} in INDEX.md and ${prd.status} in its README (the README wins)`);
  }
  let contextRows = [];
  for (const s of secs) {
    const name = s.name.toLowerCase();
    const bl = blocks(lines, s.from, s.to, readmeRel, warnings);
    const table = bl.find((b) => b.type === 'table')?.table;
    const rowsOf = (t, cols) => (t ? t.rows.filter((r) => r.cells.some((c) => c.trim())).map((r) => cols.map((re) => cell(r, col(t.header, re))).concat([r.line])) : []);
    if (/^problem/.test(name)) {
      const text = bl.filter((b) => b.type === 'p').map((b) => b.text).join(' ');
      const e = /\bEvidence:\s*/.exec(text);
      prd.problem = e ? text.slice(0, e.index).trim() : text;
      prd.evidence = e ? text.slice(e.index + e[0].length).trim() : '';
    } else if (/^users/.test(name)) {
      prd.users = rowsOf(table, [/^who/i, /trigger/i, /^gets/i]).map(([who, does, gets]) => ({ who, does, gets }));
      for (let i = s.from; i < s.to; i++) { const m = /^Journey:\s*(.*)$/.exec(lines[i]); if (m) prd.journey = journey(m[1]); }
    } else if (/^goals/.test(name)) {
      prd.goals = rowsOf(table, [/^goal/i, /^metric/i]).map(([goal, metric]) => ({ goal, metric }));
    } else if (/^non-?goals/.test(name)) {
      prd.nonGoals = rowsOf(table, [/^not doing/i, /^why/i]).map(([what, why]) => ({ what, why }));
    } else if (/^requirements/.test(name)) {
      prd.requirementsNote = bl.filter((b) => b.type === 'p').map((b) => b.text).join(' ');
      for (const b of bl) if (b.type === 'table') prd.reqs.push(...reqTable(b.table, readmeRel, 'main', prd, warn));
    } else if (/^across/.test(name)) {
      for (const b of bl) if (b.type === 'table') prd.across.push(...reqTable(b.table, readmeRel, 'across', prd, warn));
    } else if (/^context map/.test(name)) {
      contextRows = table ? table.rows.map((r) => ({ file: unlink(cell(r, col(table.header, /^file/i))), step: cell(r, col(table.header, /step/i)), when: cell(r, col(table.header, /load when/i)), line: r.line })) : [];
    } else if (/^open questions/.test(name)) {
      prd.questions = rowsOf(table, [/^#/, /^question/i, /^req/i, /^owner/i, /^due/i, /^adopted/i]).map(([n, question, reqs, owner, due, def, line]) => ({
        n: n.replace(/\D/g, '') || n, question, reqs: reqs.match(REQ_ID) || [], reqText: reqs, owner, due, default: def, line, file: readmeRel,
      }));
    } else if (/^decision log/.test(name)) {
      prd.decisions = rowsOf(table, [/^date/i, /^decision/i, /^why/i]).map(([date, decision, why]) => ({ date, decision, why }));
    } else if (/^risks/.test(name)) {
      prd.risks = bl.filter((b) => b.type === 'ul' || b.type === 'ol').flatMap((b) => b.items);
    } else if (/^dependencies/.test(name)) {
      prd.dependencies = bl.filter((b) => b.type === 'ul' || b.type === 'ol').flatMap((b) => b.items);
    } else {
      prd.other.push({ heading: s.name, blocks: bl });
    }
  }
  parseSteps(prd, contextRows, { src, read, warn, base, readmeRel });
  prd.files = [readmeRel, ...prd.steps.filter((s) => s.file && !s.missing).map((s) => `${base}/${s.file}`)];
  linkPrd(prd, warn);
  return prd;
}

function reqTable(table, file, where, prd, warn) {
  const h = table.header;
  const [iId, iReq, iAcc, iPh, iEv] = [col(h, /^id$/i), col(h, /^requirement/i), col(h, /^acceptance/i), col(h, /^phase/i), col(h, /^evidence/i)];
  if (iId < 0 || iReq < 0) {
    warn(file, table.line, `table has no ${iId < 0 ? 'ID' : 'Requirement'} column, shown as a plain table`);
    prd.noId.push({ header: h, rows: table.rows, line: table.line, file, where });
    return [];
  }
  const out = [];
  for (const r of table.rows) {
    if (!r.cells.some((c) => c.trim())) continue;
    const id = (/REQ-\d+\.\d+/.exec(cell(r, iId)) || [''])[0];
    if (!id) warn(file, r.line, 'row has no REQ id in its ID cell (kept, shown as read)');
    const text = cell(r, iReq);
    const acc = cell(r, iAcc);
    const phaseRaw = cell(r, iPh).trim();
    const whole = r.cells.join(' ');
    out.push({
      id, anchor: id, text, ears: splitEars(text), acceptanceRaw: acc, acceptance: splitAcceptance(acc),
      phase: phaseOf(phaseRaw), phaseRaw, evidence: cell(r, iEv),
      retired: /\bretired\b/i.test(whole), retiredDate: (DATE.exec(whole) || [''])[0],
      file, line: r.line, raw: r.raw, bad: r.bad || !id, where, step: null, questions: [],
    });
  }
  return out;
}

function parseSteps(prd, contextRows, { src, read, warn, base, readmeRel }) {
  const listed = new Set(contextRows.map((c) => c.file.split('/').pop()));
  const onDisk = src.list(base).filter((f) => /^\d{2}-.+\.md$/.test(f));
  const rows = [...contextRows];
  for (const f of onDisk) {
    if (!listed.has(f)) { rows.push({ file: f, step: '', when: '', line: 0 }); warn(readmeRel, 1, `${f} is not in the context map (shown anyway)`); }
  }
  if (!rows.length) {
    prd.steps = prd.journey.map((j) => ({ n: j.n, name: j.name, file: '', scenario: '', loadWhen: '', reqs: [], missing: false }));
    return;
  }
  const steps = prd.journey.map((j) => ({ n: j.n, name: j.name, file: '', scenario: '', loadWhen: '', reqs: [], missing: false }));
  for (const row of rows) {
    const file = row.file.split('/').pop();
    if (!file) continue;
    const nn = Number((/^(\d{2})-/.exec(file) || [0, 0])[1]);
    const want = norm(row.step);
    let step = steps.find((s) => !s.file && want && norm(s.name) === want)
      || steps.find((s) => !s.file && want && (norm(s.name).includes(want) || want.includes(norm(s.name))))
      || steps.find((s) => !s.file && s.n === nn);
    if (!step) { step = { n: steps.length ? Math.max(...steps.map((s) => s.n)) + 1 : 1, name: row.step ? row.step.replace(/^\d+\.\s*/, '') : file.replace(/^\d+-|\.md$/g, '').replace(/-/g, ' '), file: '', scenario: '', loadWhen: '', reqs: [], missing: false }; steps.push(step); }
    step.file = file;
    step.loadWhen = row.when;
    const rel = `${base}/${file}`;
    const lines = read(rel);
    if (!lines) { step.missing = true; warn(readmeRel, row.line || 1, `${file} is named in the context map but was not found`); continue; }
    const sc = lines.find((l) => /^Scenario:/.test(l));
    step.scenario = sc ? sc.replace(/^Scenario:\s*/, '').trim() : '';
    const h1 = (lines.find((l) => /^#\s/.test(l)) || '').split(' · ');
    if (h1.length > 1 && !step.name) step.name = h1[h1.length - 1].replace(/^\d+\s*/, '');
    for (let i = 0; i < lines.length; i++) {
      const t = parseTable(lines, i, rel, (w) => warn(w.file, w.line, w.message));
      if (t) { step.reqs.push(...reqTable(t, rel, 'step', prd, warn)); i = t.end - 1; }
    }
    for (const r of step.reqs) { r.step = step.n; r.stepName = step.name; }
  }
  steps.sort((a, b) => a.n - b.n);
  prd.steps = steps;
}

// Anchors (a duplicate id gets -2), the questions of each rule, and the checks on each question.
function linkPrd(prd, warn) {
  const seen = new Map();
  const all = [...prd.reqs, ...prd.across, ...prd.steps.flatMap((s) => s.reqs)];
  for (const r of all) {
    if (!r.id) { r.anchor = ''; continue; }
    const n = (seen.get(r.id) || 0) + 1;
    seen.set(r.id, n);
    if (n > 1) { r.anchor = `${r.id}-${n}`; warn(r.file, r.line, `${r.id} appears twice in ${prd.id} (kept both, the second anchor is ${r.anchor})`); }
  }
  for (const q of prd.questions) {
    q.missingReqs = q.reqs.filter((id) => !seen.has(id));
    q.blocksSkeleton = q.reqs.some((id) => all.some((r) => r.id === id && r.phase === 'skeleton'));
    for (const id of q.reqs) for (const r of all) if (r.id === id && !r.questions.includes(q.n)) r.questions.push(q.n);
  }
  prd.all = all;
}
