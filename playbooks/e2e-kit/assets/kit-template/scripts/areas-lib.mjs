// What every script of the kit knows about `areas/<tag>.md` (plan 079): the sections an area file has, the proof line a
// fact ends with, and the one write the kit makes to a file that exists: an insertion of a new fact, never a rewrite.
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

/** The area tags of a kit: the files of `areas/`, without their extension. */
export function areaTags(kit) {
  const dir = path.join(kit, 'areas');
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)).sort() : [];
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
