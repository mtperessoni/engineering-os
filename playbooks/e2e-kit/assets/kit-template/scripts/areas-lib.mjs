// What every script of the kit knows about `areas/<tag>.md` (plan 079): the sections an area file has, the proof line a
// fact ends with, the one write the kit makes to a file that exists (an insertion of a new fact, never a rewrite), and how
// the brief, the catalog and the checks read an area.
//
// An area file is Markdown. A fact is an entry: a line that starts with `- ` (or a table row, in a migrated file),
// followed by its proof line, indented, directly below it:
//   - the status select opens in a portal: scope the locator to the page, not the row
//     proved: 2026-12-10 run by specs/tickets/K-1/a.spec.ts
// A proof line is `proved: <date> <run|harvest> by <spec or command>` (something ran it) or `observed: <date> <run>`
// (nothing ran it yet). Any other line (prose, a heading) is not a fact and is never read as one.
import fs from 'node:fs';
import path from 'node:path';

/** The kinds of fact `learn` writes, and the section each one belongs to. */
export const KINDS = {
  route: 'Routes',
  'code-path': 'Code paths',
  capability: 'Capabilities',
  identity: 'Identities',
  'page-object': 'Page objects',
  spec: 'Regression specs',
  recipe: 'Recipes',
  map: 'Product map',
  data: 'Data',
  trap: 'Traps',
};

const PROVED = /^proved: (\d{4}-\d{2}-\d{2}) (run|harvest) by (\S.*)$/;
const OBSERVED = /^observed: (\d{4}-\d{2}-\d{2}) (\S.*)$/;

const realDate = (s) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

/** The parsed proof line, or null when the text is not one. */
export function parseProof(line) {
  const text = String(line ?? '').trim();
  const p = PROVED.exec(text);
  if (p && realDate(p[1])) return { kind: 'proved', date: p[1], by: p[3], source: p[2] };
  const o = OBSERVED.exec(text);
  if (o && realDate(o[1])) return { kind: 'observed', date: o[1], run: o[2] };
  return null;
}

/** An area tag: one word, or words joined by a slash (`jobs/board` is `areas/jobs/board.md`). Each part starts with a letter or a
 * digit, so a tag never leaves `areas/`. */
export const TAG = /^[A-Za-z0-9][\w.-]*(\/[A-Za-z0-9][\w.-]*)*$/;

/** The area tags of a kit: the files under `areas/`, without their extension. */
export function areaTags(kit) {
  const dir = path.join(kit, 'areas');
  return fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.md') && fs.statSync(path.join(dir, f)).isFile()).map((f) => f.slice(0, -3).replace(/\\/g, '/')).sort() : [];
}

const isHeading = (line) => /^##\s+\S/.test(line);
const headingName = (line) => line.replace(/^##\s+/, '').trim().toLowerCase();

/**
 * Text of an area file with one fact and its proof line added at the end of the fact's section. The section is created
 * before `## Retired` (or at the end) when the file has none. No existing line changes. Returns null when the fact is
 * already there (a NOOP, not a second line).
 */
export function addFact(text, kind, fact, proof) {
  const heading = KINDS[kind];
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const entry = fact.startsWith('|') || fact.startsWith('- ') ? fact : `- ${fact}`;
  if (lines.includes(entry)) return null;
  const block = [entry, `  ${proof}`];
  const at = lines.findIndex((l) => isHeading(l) && headingName(l) === heading.toLowerCase());
  if (at < 0) {
    const retired = lines.findIndex((l) => isHeading(l) && headingName(l) === 'retired');
    if (retired >= 0) lines.splice(retired, 0, `## ${heading}`, ...block, '');
    else {
      while (lines.length && lines[lines.length - 1] === '') lines.pop();
      lines.push('', `## ${heading}`, ...block, '');
    }
    return lines.join(eol);
  }
  let end = lines.findIndex((l, i) => i > at && isHeading(l));
  if (end < 0) end = lines.length;
  let last = at;
  for (let i = at + 1; i < end; i += 1) if (lines[i].trim() !== '') last = i;
  lines.splice(last + 1, 0, ...block);
  return lines.join(eol);
}

// ---- reading an area file (plan 079 slice 2b) ----------------------------------------------------------------------------

const cells = (line) => line.split('|').slice(1, -1).map((c) => c.trim());
const isSeparator = (line) => /^\|[\s:|-]+$/.test(line) && line.includes('-');

/**
 * An area file as sections of entries. A section is `{ name, heading, lines, entries, header }`; an entry is
 * `{ text, raw, proof }` (`proof` is the parsed proof line below it, or null). `header` is the cells of a table header
 * in the section.
 */
export function parseArea(text) {
  const lines = text.split(/\r?\n/);
  const sections = {};
  let cur = null;
  for (const [i, line] of lines.entries()) {
    if (isHeading(line)) {
      cur = { name: headingName(line), heading: line.replace(/^##\s+/, '').trim(), lines: [], entries: [], header: null };
      sections[cur.name] = cur;
    } else if (cur) {
      cur.lines.push(line);
      const last = cur.entries[cur.entries.length - 1];
      if (line.startsWith('- ')) cur.entries.push({ text: line.slice(2).trim(), raw: line, proof: null });
      else if (line.startsWith('|') && !isSeparator(line)) {
        if (isSeparator(lines[i + 1] ?? '')) cur.header = cells(line);
        else cur.entries.push({ text: line, raw: line, proof: null });
      } else if (/^\s+(proved|observed):/.test(line) && last && !last.proof) last.proof = parseProof(line);
    }
  }
  return { title: (lines.find((l) => /^# /.test(l)) ?? '').replace(/^#\s*(Area:\s*)?/, '').trim(), sections };
}
export const entriesOf = (area, heading) => area.sections[heading.toLowerCase()]?.entries ?? [];
export const tableCells = cells;

/** The backticked tokens of a text. */
export const ticks = (s) => [...String(s).matchAll(/`([^`]+)`/g)].map((m) => m[1]);

export const ageDays = (date, today) => Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86400000);

/**
 * Why a fact reaches the agent as a lead, not as a fact: nothing ran it (`observed`), it is older than the freshness window,
 * it has no proof line, or it cites a spec that no longer exists. An empty list means a proved, fresh fact.
 */
export function leadReasons(entry, { kit, today, freshDays }) {
  const out = [];
  const p = entry.proof;
  if (!p) out.push('no proof line');
  else {
    if (p.kind === 'observed') out.push('observed only');
    const age = ageDays(p.date, today);
    if (age > freshDays) out.push(`${age}d old, window ${freshDays}d`);
  }
  const cited = [...ticks(entry.text), ...(p?.by ? [p.by.split(/\s+/)[0]] : [])];
  for (const c of new Set(cited)) if (/\.spec\.[jt]s$/.test(c) && !fs.existsSync(path.join(kit, c))) out.push(`missing spec ${c}`);
  return out;
}

/** The titles of the tests of a spec file, in order: `test('title'`, `test.only(`, `it(`; not `test.describe`. */
export function testTitles(file) {
  if (!fs.existsSync(file)) return null;
  const re = /\b(?:test|it)(?:\.(?:only|skip|fixme|fail|slow))?\(\s*(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g;
  return [...fs.readFileSync(file, 'utf8').matchAll(re)].map((m) => m[2]);
}

/** A glob of `Code paths` as a regular expression over slash-separated paths: `**` crosses folders, `*` and `?` do not. */
export function globToRegExp(glob) {
  let re = '';
  const g = glob.replace(/\\/g, '/').replace(/^\.\//, '');
  for (let i = 0; i < g.length; i += 1) {
    const c = g[i];
    if (c === '*' && g[i + 1] === '*') {
      if (g[i + 2] === '/') {
        re += '(?:.*/)?';
        i += 2;
      } else {
        re += '.*';
        i += 1;
      }
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

/** Every area of the kit, parsed: `{ tag, area }`, in tag order. */
export function readAreas(kit) {
  return areaTags(kit).map((tag) => ({ tag, area: parseArea(fs.readFileSync(path.join(kit, 'areas', `${tag}.md`), 'utf8')) }));
}

/** The spec paths of a `Regression specs` entry: its backticked tokens, else its first word (the shape tools read). */
export const specPaths = (e) => (e.raw.startsWith('|') || e.text.includes('`') ? ticks(e.text) : [e.text.split(/\s+/)[0]]);

/** The globs an area claims, from its `Code paths`: the first backticked token of each entry, else its first word. */
export const codePaths = (area) => entriesOf(area, 'Code paths').map((e) => ticks(e.text)[0] ?? e.text.split(/\s+/)[0]);

/**
 * `catalog.md`, generated: one line per area, then what is shared by every area (`areas/all.md`). Nothing in it depends on
 * the date, so `npm run check` can compare it with the file and fail when the file is stale.
 */
export function generateCatalog(kit) {
  const out = [
    '<!-- Generated by `npm run catalog` from areas/*.md. Do not edit: edit the area file, then run it again. -->',
    '# Kit catalog',
    '',
    "One file per area in `areas/`: its routes, code paths, identities, capabilities, page objects, regression specs, recipes, product map, data and traps, each fact with its proof line. `npm run brief -- <area>` prints one area in at most 3k characters; `npm run brief -- --from-diff <base>` prints the areas a change touches. Identities, environments, the health probe and permissions are in the project's map, `environment.md`; env-var names only, never a value.",
    '',
    '## Areas',
    '',
  ];
  const areas = readAreas(kit);
  const strip = (s) => s.replace(/^(`@[^`]*`\s*)+/, '').trim();
  const own = areas.filter((a) => a.tag !== 'all');
  for (const { tag, area } of own) {
    const routes = entriesOf(area, 'Routes').map((e) => ticks(e.text)[0] ?? e.text).slice(0, 3);
    const facts = Object.values(area.sections).filter((s) => s.name !== 'retired' && s.name !== 'catalog row').reduce((n, s) => n + s.entries.length, 0);
    const specs = new Set(entriesOf(area, 'Regression specs').flatMap(specPaths)).size;
    out.push(`- \`${tag}\` (areas/${tag}.md): ${routes.join(', ') || 'no route yet'}; ${specs} regression spec(s); ${facts} fact(s)`);
  }
  if (!own.length) out.push('- none yet: add `areas/<tag>.md`');
  const shared = areas.find((a) => a.tag === 'all');
  out.push('', '## Shared by every area (areas/all.md)', '');
  const parts = shared ? Object.values(shared.area.sections).filter((s) => s.name !== 'retired' && s.entries.length) : [];
  if (!parts.length) out.push('Nothing yet.');
  for (const s of parts) {
    out.push(`### ${s.heading}`, '');
    for (const e of s.entries) out.push(e.raw.startsWith('|') ? e.raw : `- ${strip(e.text)}`);
    out.push('');
  }
  return `${out.join('\n').replace(/\n+$/, '')}\n`;
}
