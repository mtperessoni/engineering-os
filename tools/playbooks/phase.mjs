#!/usr/bin/env node
// phase: print, in one call, the files a playbook phase reads on entry (plan 051 slice 3b). The list is the "Read on entry"
// column of the playbook's SKILL.md phase table (the one tools/playbooks/budget.test.mjs reads), or, for a skill in the target
// shape of plan 085, its Know-how lines that name a path with a condition (phase id `know-how`); each file comes under a
// header line with its path as the skill names it, in the listed order. A named section (`shared/run-contract.md §1`)
// prints from its `## 1.` heading to the next `## ` heading. Left out: what sits in parentheses (a subagent reads it) and
// what the cell says is read `only when` a branch runs; a file followed by "(its first section; ...)" prints up to its second
// section heading, and its header says so. A whole file covers a section of the same file.
//   node tools/playbooks/phase.mjs <playbook dir or name> <phase id>
// Works from the Core checkout (playbooks/<name>/, shared files in playbooks/_shared/) and from an installed skill folder
// (shared files in <dir>/shared/). Exit 2 on an unknown playbook or phase, one line on stderr.
import fs from 'node:fs';
import path from 'node:path';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const fail = (msg) => { console.error(`phase.mjs: ${msg}`); return 2; };

/** The playbook folder: a path that holds a SKILL.md, else a name under the Core checkout's playbooks/. */
function folderOf(arg) {
  for (const dir of [path.resolve(arg), path.join(CORE, 'playbooks', arg)]) if (fs.existsSync(path.join(dir, 'SKILL.md'))) return dir;
  return null;
}

/** Rows of the phase table that has a "Read on entry" column: [{ id, reads: [{ rel, section }] }]; null when none. */
export function phaseTable(skillText) {
  const lines = skillText.split(/\r?\n/);
  const head = lines.findIndex((l) => /^\|\s*Phase\s*\|.*\|\s*Read on entry\s*\|\s*$/.test(l));
  if (head < 0) return null;
  const readCol = lines[head].split('|').map((c) => c.trim()).indexOf('Read on entry');
  const rows = [];
  for (const line of lines.slice(head + 2)) {
    if (!line.startsWith('|')) break;
    const cells = line.split('|').map((c) => c.trim());
    const raw = cells[readCol];
    const cell = raw.replace(/\([^()]*\)/g, (p) => ' '.repeat(p.length)); // a parenthesis is a note or the subagent's reads
    const reads = [];
    for (const m of cell.matchAll(/`([^`§]+?)(?:\s+§([^`]+?))?`/g)) {
      const end = m.index + m[0].length;
      if (/^\s+only when\b/.test(cell.slice(end))) continue; // read on one branch only
      // "(its first section; ...)" right after a file: only that file's first section is read on entry
      const firstSection = /^\s*\([^()]*\bfirst section\b/i.test(raw.slice(end));
      reads.push({ rel: m[1], section: m[2] ?? null, firstSection });
    }
    // a whole file covers its sections, and a file listed twice is printed once
    const whole = new Set(reads.filter((r) => !r.section).map((r) => r.rel));
    const seen = new Set();
    rows.push({ id: cells[1].split(/\s+/)[0], reads: reads.filter((r) => {
      const key = `${r.rel}§${r.section ?? ''}`;
      if ((r.section && whole.has(r.rel)) || seen.has(key)) return false;
      seen.add(key); return true;
    }) });
  }
  return rows;
}

/** Reads declared as Know-how lines (the target shape of plan 085): a list item under the `## Know-how` heading that names a
 *  `path.md` (an optional ` §section` inside the backticks) and a condition (when, before, after, if, once, until). One row,
 *  id `know-how`; null when the section holds no such line. A path in another section, a line with no condition, or a
 *  path with a placeholder (`<...>`, `{...}`), or a path outside `references/`, `assets/` and `shared/` (a run's own file) declares nothing. */
export function knowHowRows(skillText) {
  const lines = skillText.split(/\r?\n/);
  const start = lines.findIndex((l) => /^##\s+Know-how\s*$/i.test(l));
  if (start < 0) return null;
  const end = lines.findIndex((l, i) => i > start && /^#{1,2}\s/.test(l));
  const reads = []; const seen = new Set();
  for (const line of lines.slice(start + 1, end < 0 ? undefined : end)) {
    if (!/^\s*[-*]\s/.test(line) || !/\b(when|before|after|if|once|until)\b/i.test(line)) continue;
    for (const m of line.matchAll(/`([^`\s§]+\.md)(?:\s+§([^`]+?))?`/g)) {
      const key = `${m[1]}§${m[2] ?? ''}`;
      if (seen.has(key) || /[<{]/.test(m[1]) || !/^(references|assets|shared)\//.test(m[1])) continue; // a placeholder path (`host-<pr_host>.md`) is picked at run time; a run's own file (`evidence/G1.md`) is written, not read
      seen.add(key); reads.push({ rel: m[1], section: m[2] ?? null, firstSection: false, when: line.replace(/^\s*[-*]\s+/, '').trim() });
    }
  }
  return reads.length ? [{ id: 'know-how', reads }] : null;
}

/** The declared reads of a skill in either form: its "Read on entry" phase table, else its Know-how lines; null when neither. */
export const readsTable = (skillText) => phaseTable(skillText) ?? knowHowRows(skillText);

/** The text of one part of a file: `intro` is what precedes its first `## ` heading (the title included); a number is the
 *  `## <n>.` section (a number and a letter, `2a`, the `### 2a.` one) up to the next `## ` heading, its `###` subsections with it; any other name is the heading with that text
 *  (`## Before the first sheet`), up to the next heading of its level or above. No section named: the whole text. */
export function sectionOf(text, section, rel = '') {
  if (!section) return text;
  const lines = text.split(/\r?\n/);
  if (section === 'intro') { const first = lines.findIndex((l) => /^##\s/.test(l)); return lines.slice(0, first < 0 ? undefined : first).join('\n'); }
  const num = /^[\w.]+$/.test(section) && /\d/.test(section);
  const esc = section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const sub = /^\d+[a-z]$/.test(section); // `2a`: the `### 2a.` subsection of a file that has no `## 2.` heading, or a `## 1a.` section of its own
  const re = num ? new RegExp(`^${sub ? '###?' : '##'}\\s+${esc}\\.?\\s`) : new RegExp(`^(#{2,6})\\s+${esc}\\s*$`);
  const start = lines.findIndex((l) => re.test(l));
  if (start < 0) throw new Error(`${rel}: no section §${section}`);
  const level = num ? (sub ? lines[start].match(/^#+/)[0].length : 2) : lines[start].match(/^#+/)[0].length;
  const end = lines.findIndex((l, i) => i > start && new RegExp(`^#{1,${level}}\\s`).test(l));
  return lines.slice(start, end < 0 ? undefined : end).join('\n');
}

/** The file up to its second heading of the top section level it uses (the first section, title and intro included). The
 *  level is the smallest heading level of the file, or the next one when a single heading above it is the title. */
export function firstSectionOf(text) {
  const lines = text.split(/\r?\n/);
  const heads = []; let fenced = false;
  lines.forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) fenced = !fenced;
    const m = !fenced && l.match(/^(#{1,6})\s/);
    if (m) heads.push({ i, level: m[1].length });
  });
  if (!heads.length) return text;
  let level = Math.min(...heads.map((h) => h.level));
  if (heads.length > 1 && heads[0].level === level && heads.filter((h) => h.level === level).length === 1) level = Math.min(...heads.slice(1).map((h) => h.level));
  const tops = heads.filter((h) => h.level === level);
  return tops.length > 1 ? lines.slice(0, tops[1].i).join('\n') : text;
}

/** A playbook path as this layout holds it: `shared/x` is `<dir>/shared/x` once installed, `playbooks/_shared/x` in Core. */
function fileOf(dir, rel) {
  if (!rel.startsWith('shared/')) return path.join(dir, rel);
  const installed = path.join(dir, 'shared');
  return path.join(fs.existsSync(installed) ? installed : path.join(dir, '..', '_shared'), rel.slice(7));
}

const USAGE = [
  'usage: phase.mjs <playbook dir or name> <phase id>   (exit 0 done; 2 an unknown playbook or phase, or no declared reads)',
  '  prints, in one call, the files a phase of the playbook reads on entry, each under a `=== <path> ===` header.',
  '  Two forms declare the reads in a SKILL.md: the "Read on entry" column of a phase table (the id is the phase, e.g. S0, P1),',
  '  or the Know-how lines of the target shape: the id know-how lists each read with its condition and prints no contents, and',
  '  a path from that list (phase.mjs <playbook> <path>) prints that one file, read when its condition fires.',
  '  e.g. node "$EOS_CORE/tools/playbooks/phase.mjs" bug-resolution S0',
  '       node "$EOS_CORE/tools/playbooks/phase.mjs" bug-resolution know-how',
  '       node "$EOS_CORE/tools/playbooks/phase.mjs" bug-resolution references/reproduction.md',
].join('\n');

function main(argv) {
  if (['--help', '-h', 'help'].includes(argv[0])) { console.log(USAGE); return 0; }
  const [arg, id] = argv;
  if (!arg || !id) return fail('usage: phase.mjs <playbook dir or name> <phase id> (--help for the forms)');
  const dir = folderOf(arg);
  if (!dir) return fail(`unknown playbook "${arg}" (no SKILL.md in it or in playbooks/${arg})`);
  const rows = readsTable(fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8'));
  if (!rows) return fail(`${path.basename(dir)} declares no reads: no "Read on entry" column and no Know-how line naming a path with a condition`);
  // The Know-how form is conditional: the id `know-how` lists the reads with their conditions and prints no contents; a path
  // of that list prints that one file (or section), when its condition fires.
  const know = rows.find((r) => r.id === 'know-how');
  if (know && id.toLowerCase() === 'know-how') {
    process.stdout.write(`${know.reads.map((r) => `- ${r.rel}${r.section ? ` §${r.section}` : ''}: ${r.when}`).join('\n')}\n(contents are read one at a time when a condition fires: phase.mjs ${path.basename(dir)} <path>)\n`);
    return 0;
  }
  const asked = know?.reads.filter((r) => r.rel === id.replace(/ §.*$/, '') && (!/ §/.test(id) || r.section === id.replace(/^.* §/, '')));
  const row = asked?.length ? { reads: asked.slice(0, 1) } : rows.find((r) => r.id.toLowerCase() === id.toLowerCase());
  if (!row) return fail(`unknown phase "${id}" for ${path.basename(dir)}; valid: ${rows.map((r) => r.id).join(', ')}${know ? `, or one of its paths: ${know.reads.map((r) => r.rel).join(', ')}` : ''}`);
  const out = [];
  try {
    for (const r of row.reads) {
      const text = fs.readFileSync(fileOf(dir, r.rel), 'utf8');
      const body = r.firstSection && !r.section ? firstSectionOf(text) : sectionOf(text, r.section, r.rel);
      out.push(`=== ${r.rel}${r.section ? ` §${r.section}` : ''}${r.firstSection && !r.section ? ' (first section only)' : ''} ===\n${body}`);
    }
  } catch (e) { console.error(`phase.mjs: ${e.message}`); return 1; }
  if (out.length) process.stdout.write(`${out.join('\n\n')}\n`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
