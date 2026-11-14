#!/usr/bin/env node
// checks: mechanical checks a playbook used to describe in prose (plan 003 W2.4). Node, no dependencies; read-only.
//   node checks.mjs render <file>...                                   exit 1 when a body would reach a host unrendered
//   node checks.mjs files --approved <list file> (--changed <list file> | --repo <dir> --base <sha>)   exit 1 on a file outside the list
//   node checks.mjs labels <file>... --run <run>                         exit 1 on a fact line without its label, or a label citing an ID the ledger lacks
//   node checks.mjs g4 <run>                                           exit 1 per problem of the final-verification record of a bug-resolution run (plan 051); records nothing
//   node checks.mjs budget <run>                                       prints elapsed_min; exit 1 at or past stop_at_min (X-BUDGET)
// Exit 2 on a usage error.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parse } from '../lib/yaml-subset.mjs';
import { CREDENTIAL, activeMinutes, readLedger } from './ledger.mjs';

const LABEL = /^\s*(?:[-*]\s+)?\*{0,2}[A-Za-z][\w /()-]{0,40}:\*{0,2}\s*$/;
const NOTHING = /^\s*(?:null|undefined|None|NaN|~)\s*$/;

/** Problems of a rendered body (run contract §9, "final body seen"): one string per problem, `line <n>: <what>`. */
export function renderProblems(text) {
  const out = [];
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  let fenced = false;
  lines.forEach((raw, i) => {
    const n = i + 1;
    const secret = CREDENTIAL.some((re) => re.test(raw)) || /\b(?:Bearer|Basic)\s+[A-Za-z0-9+/_.=-]{12,}/.test(raw);
    if (/^\s*(```|~~~)/.test(raw)) { fenced = !fenced; return; }
    if (fenced) { if (secret) out.push(`line ${n}: credential-shaped value`); return; } // code is quoted, secrets still leak
    const prose = raw.replace(/`[^`]*`/g, '``'); // inline code is quoted code, not template residue
    for (const m of prose.matchAll(/\{[^{}\n]{0,60}\}/g)) out.push(`line ${n}: unfilled placeholder ${m[0]}`);
    if (/\bundefined\b/.test(prose)) out.push(`line ${n}: undefined`);
    if (/\\n/.test(prose)) out.push(`line ${n}: literal \\n`);
    if (NOTHING.test(prose) && !/undefined/.test(prose)) out.push(`line ${n}: ${prose.trim()}`);
    if (LABEL.test(prose)) {
      const next = lines.slice(i + 1).find((l) => l.trim() !== '');
      if (next === undefined || LABEL.test(next) || NOTHING.test(next) || lines[i + 1]?.trim() === '' && next === undefined) out.push(`line ${n}: empty label ${prose.trim()}`);
    }
    if (secret) out.push(`line ${n}: credential-shaped value`);
  });
  return out;
}

const globRe = (g) => new RegExp('^' + g.replace(/\\/g, '/').split('**').map((part) => part.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*') + '$');

/** Changed paths that match no entry of the approved list (exact paths or globs with * and **). */
export function outsideList(changed, approved) {
  const res = approved.map(globRe);
  return changed.map((p) => p.replace(/\\/g, '/')).filter((p) => !res.some((re) => re.test(p)));
}

/** Minutes on the run's clock and whether `stop_at_min` is reached (run contract §6, X-BUDGET). */
export function budget(state, now = new Date(), { entries = [], session } = {}) {
  const started = Date.parse(String(state.started));
  if (Number.isNaN(started)) throw new Error('state.yaml: started is not a timestamp');
  const elapsed_min = activeMinutes(entries, state.started, now.getTime(), session);
  const stop = Number.isFinite(state.stop_at_min) ? state.stop_at_min : null;
  return { elapsed_min, stop_at_min: stop, exceeded: stop !== null && elapsed_min >= stop };
}

// Labels (run contract §7): a line that states something ends with "(confirmed, E-...)" or "(probable, E-...)" whose IDs the
// run's ledger holds. Exempt: blank lines, headings, fenced code, quoted text, table separators, choice lines (an item
// number such as 1., 2.1, 1.* or 0.{n}, with the drafted body indented under it), and lines that only introduce sub-lines
// (ending in ":", or a bold-only line, carrying no digit, path or state word).
const LABEL_AT_END = /\((confirmed|probable)\s*[,;]\s*([^()]*)\)[\s.;,:*|]*$/i;
const LABEL_ANY = /\((?:confirmed|probable)\s*[,;][^()]*\)/i;
const CHOICE = /^(\s*)(?:[-*]\s+)?\**\d+(?:\.(?:\d+|\*|\{n\}))*[.)]?\**(?:\s|$)/;
const STATE_WORDS = /\b(?:done|fixed|ruled out|pass(?:ed|es)?|fail(?:ed|s)?|green|red|posted|pushed|merged|committed|open|closed|blocked|ready|verified|reproduced|confirmed|refuted|met|unmet|none|nothing|clean|changed|unchanged|removed|running|stopped|approved|declined|not run)\b/i;
const PATHISH = /[\w.-]+\/[\w.-]+|\b[\w-]+\.(?:md|mjs|js|ts|tsx|jsx|json|ya?ml|txt|cs|py|java|go|sh|html|css)\b/i;
const SLOT_NAMES = /^\**(?:not done|ruled out)\b/i; // a slot's own name opening the line is no state ("Not done:" introduces its items)
const factless = (s) => { const t = s.replace(/"[^"]*"/g, '""').replace(/\[R-[A-Z]+-\d+\]/g, '').replace(SLOT_NAMES, ''); return !/\d/.test(t) && !PATHISH.test(t) && !STATE_WORDS.test(t); };
const ID_TOKEN = /\bE-[A-Za-z0-9][A-Za-z0-9.-]*[A-Za-z0-9]|\b(?:AC-[\w.]+|[FQA]\d+)\b/g;

/** Citable IDs of a run's ledger entries: evidence ids (with their status), `E-<gate id>` of gate lines, and step ids (deviations). */
export function ledgerIds(entries) {
  const out = new Map();
  for (const e of entries) {
    if (e.kind === 'evidence' && typeof e.id === 'string') out.set(e.id, e.status);
    else if (e.kind === 'gate' && typeof e.id === 'string') out.set(`E-${e.id}`, 'gate');
    else if (e.kind === 'step' && typeof e.id === 'string') out.set(e.id, 'step');
  }
  return out;
}

/** Evidence kind of each evidence id (the ledger's `evidence_kind`), for the absence rule of labelProblems. */
export function ledgerKinds(entries) {
  const out = new Map();
  for (const e of entries) if (e.kind === 'evidence' && typeof e.id === 'string' && typeof e.evidence_kind === 'string') out.set(e.id, e.evidence_kind);
  return out;
}

// A line that states an absence ("Deviation: none") must cite a snapshot (E-...-snap) or a record of kind check or
// measurement; a read record cannot show that nothing happened (shared/sheets.md §5a, plan 051).
const ABSENCE = /\b(?:deviations?|x-dep|blocked|side[- ]effects?|outward)\b[^.()\n]*?\bnone\b/i;
const ABSENCE_KINDS = ['check', 'measurement'];

function idProblems(inner, known) {
  const toks = [...inner.matchAll(ID_TOKEN)].flatMap((m) => m[0].split(/\.\.(?=E-)/)); // a range E-X..E-Y needs both ends
  if (!toks.length) return { errors: ['label cites no ID'], statuses: [] };
  const errors = []; const statuses = [];
  for (const tok of toks) {
    if (!tok.startsWith('E-')) continue; // AC-n, F<n>, Q<n>, A<n> are sheet records, checked by their own gates
    if (known.has(tok)) { statuses.push(known.get(tok)); continue; }
    if ([...known.keys()].some((k) => k.startsWith(tok + '-'))) { statuses.push('family'); continue; }
    errors.push(`${tok} is neither an evidence, gate nor step line of the ledger`);
  }
  return { errors, statuses };
}

// A sheet (a file with a Facts block) is checked over that block and its answer lines ("Answers (G5): ..."); the rest of a
// sheet is items, drafted bodies and choices. A message without a Facts block is checked whole.
const FACTS_OPEN = /^(?:#{1,6}\s+)?\**Facts\b/;
const ANSWERS = /^\**Answers\b/;
function sheetScope(lines) {
  const open = lines.findIndex((l) => FACTS_OPEN.test(l.trim()));
  if (open < 0) return null;
  const scope = new Set();
  let fenced = false;
  for (let i = open + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*(```|~~~)/.test(l)) fenced = !fenced;
    const ends = !fenced && l.trim() !== '' && (/^#{1,6}\s/.test(l) || /^\|/.test(l) || (!/^\s/.test(l) && !/^[-*+]\s/.test(l)));
    if (ends && !(i === open + 2 && lines[open + 1].trim() === '' && !/^[#|]/.test(l) && /^#/.test(lines[open].trim()))) break;
    if (!ends) scope.add(i); // the instruction paragraph right under a "## Facts" heading is skipped, not checked
  }
  lines.forEach((l, i) => { if (ANSWERS.test(l.trim())) scope.add(i); });
  return scope;
}

/** Problems of a sheet or final message (run contract §7, Labels): [{ line, why, text }]. `known` is ledgerIds(...). */
export function labelProblems(text, known, kinds = new Map()) {
  const out = [];
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const scope = sheetScope(lines);
  let fenced = false; let choiceIndent = -1;
  lines.forEach((raw, i) => {
    const n = i + 1;
    if (scope && !scope.has(i)) return;
    const fail = (why) => out.push({ line: n, why, text: raw.trim().slice(0, 120) });
    if (/^\s*(```|~~~)/.test(raw)) { fenced = !fenced; return; }
    if (fenced || raw.trim() === '') return;
    const indent = raw.match(/^\s*/)[0].length;
    if (choiceIndent >= 0 && indent > choiceIndent) return; // drafted body or detail of a choice
    const choice = raw.match(CHOICE);
    if (choice) { choiceIndent = choice[1].length; return; }
    choiceIndent = -1;
    const t = raw.trim();
    if (/^#{1,6}\s/.test(t) || /^>/.test(t) || /^<!--.*-->$/.test(t) || /^\|?[\s:|-]+\|[\s:|-]*$/.test(t)) return;
    const body = t.replace(/^[-*+]\s+/, '');
    const bold = body.match(/^\*\*([^*]+)\*\*$/);
    if (bold && factless(bold[1]) && !/[.!]\s*$/.test(bold[1])) return; // a bold sentence is a headline verdict, not a heading
    if (/:\**$/.test(body) && factless(body)) return;
    const next = lines.slice(i + 1).find((l) => l.trim() !== '');
    // A block header: a factless line, not a sentence, that opens bullets or choices ("Facts (no answer needed)", "Choices").
    if (next !== undefined && (CHOICE.test(next) || /^\s*[-*+]\s/.test(next)) && factless(body) && !/[.!]\**$/.test(body)) return;
    if (/^\|/.test(t) && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1] ?? '')) return; // a table's header row
    const m = t.match(LABEL_AT_END);
    if (!m) { fail(LABEL_ANY.test(t) ? 'the label is not last on the line' : 'states something with no label'); return; }
    const { errors, statuses } = idProblems(m[2], known);
    if (errors.length) { errors.forEach(fail); return; }
    if (ABSENCE.test(t.slice(0, m.index))) {
      const cited = [...m[2].matchAll(ID_TOKEN)].map((x) => x[0]).filter((x) => x.startsWith('E-'));
      if (!cited.some((x) => /-snap$/.test(x) || ABSENCE_KINDS.includes(kinds.get(x)))) fail(`an absence ("none") cites a snapshot or a check or measurement record, not ${[...new Set(cited.map((x) => (kinds.get(x) ?? 'a record of no kind')))].join(', ')}`);
    }
    if (m[1].toLowerCase() === 'confirmed' && statuses.length && statuses.every((x) => x === 'probable' || x === 'unverified')) fail(`confirmed over records that are ${[...new Set(statuses)].join(', ')}`);
  });
  return out;
}

// g4 (plan 051 design 2.1): the record of the final-verification gate, read from the files evidence-records.md §1, §3 and §4
// define. Tolerant of case and spacing, never of a missing row. One string per problem; [] when the record holds.
const readIf = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : null);
const cells = (row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim());
const SPEC = /[\w@.\/-]+\.(?:spec|test|e2e)\.[cm]?[jt]sx?\b/gi;
const FILE_TOKEN = /[\w@.\/-]+\.[A-Za-z0-9]{1,5}\b/g;
const base = (p) => p.replace(/\\/g, '/').split('/').pop().toLowerCase();
const stem = (p) => base(p).replace(/\.[^.]+$/, '');
const findLine = (text, re) => text.split('\n').find((l) => re.test(l.replace(/\*/g, '')));
const filled = (l) => Boolean(l) && /:\s*\S/.test(l) && !/^\W*[^:]*:\s*\{[^}]*\}\s*$/.test(l);

export function g4Problems(run) {
  const out = [];
  const g1 = readIf(path.join(run, 'evidence', 'G1.md'));
  const s17 = readIf(path.join(run, 'evidence', 'E-S17.md'));
  const fin = readIf(path.join(run, 'evidence', 'final.md'));
  // The regression test: the Test: file of G1 (before its command) and the Promoted: target of E-S17.
  const tests = new Set();
  if (g1 === null) out.push('evidence/G1.md is missing');
  else {
    const t = findLine(g1, /^\s*[-*]?\s*Test\s*:/i);
    const named = t ? t.replace(/^\s*[-*]?\s*Test\s*:/i, '').split(/;\s*command\b/i)[0] : '';
    for (const tok of named.match(FILE_TOKEN) ?? []) tests.add(base(tok));
    if (!tests.size) out.push('evidence/G1.md: the Test: line names no test file');
  }
  if (s17 === null) out.push('evidence/E-S17.md is missing');
  else {
    const p = findLine(s17, /^\s*[-*]?\s*Promoted\s*:/i);
    if (!filled(p)) out.push('evidence/E-S17.md: the Promoted: line is missing or empty');
    else {
      const target = p.split(/->|→/)[1]?.replace(/\(.*$/, '') ?? '';
      const tok = target.match(FILE_TOKEN);
      if (!tok) out.push('evidence/E-S17.md: the Promoted: line has no "-> <tracked path>"');
      else tests.add(base(tok[0]));
    }
    if (!filled(findLine(s17, /^\s*[-*]?\s*Red at the base\b/i))) out.push('evidence/E-S17.md: the "Red at the base" line is missing or empty');
  }
  if (fin === null) { out.push('evidence/final.md is missing'); return out; }
  if (!filled(findLine(fin, /^\s*Last review round read\s*:/i))) out.push('evidence/final.md: the "Last review round read:" line is missing or empty');
  const rows = fin.split('\n');
  const hi = rows.findIndex((l, i) => /^\s*\|/.test(l) && /\bcheck\b/i.test(l) && /\bresult\b/i.test(l) && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(rows[i + 1] ?? ''));
  if (hi < 0) { out.push('evidence/final.md: no table of evidence-records.md §4 (header Check | Command | Result | Output | vs baseline)'); return out; }
  const header = cells(rows[hi]).map((c) => c.toLowerCase());
  const col = (re) => header.findIndex((c) => re.test(c));
  const [cCmd, cRes, cBase] = [col(/^command/), col(/^result/), col(/baseline/)];
  const body = [];
  for (let i = hi + 2; i < rows.length && /^\s*\|/.test(rows[i]); i++) body.push(cells(rows[i]));
  const cell = (r, c) => (c >= 0 ? r[c] ?? '' : '');
  const reg = body.find((r) => /^regression test\b/i.test((r[0] ?? '').replace(/[*\s]+/g, ' ').trim()));
  if (!reg) out.push('evidence/final.md: the Regression test row is missing');
  else {
    const m = cell(reg, cRes).match(/(\d+)\s*\/\s*(\d+)\s*green\b/i);
    if (!m || m[1] !== m[2] || m[1] === '0') out.push(`evidence/final.md: the Regression test row's Result is not N/N green (${cell(reg, cRes) || 'empty'})`);
    const cmd = cell(reg, cCmd).toLowerCase();
    if (tests.size && ![...tests].some((b) => cmd.includes(b) || cmd.includes(stem(b)))) {
      out.push(`evidence/final.md: the Regression test row names ${cell(reg, cCmd) || 'no test'}, not the test of G1 or E-S17 (${[...tests].join(', ')})`);
    }
  }
  for (const r of body) {
    if (r === reg) continue;
    const res = cell(r, cRes).replace(/\b(?:0|no|zero)\s+(?:fail\w*|red)\b/gi, '');
    if (/\b(?:red|fail(?:ed|s|ing|ure|ures)?)\b/i.test(res)) {
      const b = cell(r, cBase);
      if (!/\bin (?:the )?baseline\b/i.test(b) || /\bnew\b/i.test(b)) out.push(`evidence/final.md: ${r[0]}: Result says red or failed (${cell(r, cRes)}) and vs baseline does not say it is in the baseline (${b || 'empty'})`);
    }
  }
  // An e2e spec that is not the one of G1 needs a red run at the base on record somewhere in evidence/.
  const dir = path.join(run, 'evidence');
  const records = [fin, ...(fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => /\.md$/i.test(n)).map((n) => readIf(path.join(dir, n)) ?? '') : [])].join('\n').split('\n');
  for (const r of body.filter((x) => /e2e/i.test(x[0] ?? ''))) {
    for (const spec of new Set((cell(r, cCmd).match(SPEC) ?? []).map(base))) {
      if (tests.has(spec)) continue;
      const redAtBase = records.some((l) => l.toLowerCase().includes(spec) && /\bred\b/i.test(l) && /\bbase\b/i.test(l));
      if (!redAtBase) out.push(`evidence/final.md: the e2e spec ${spec} is not the one of G1 and no red run at the base is recorded for it`);
    }
  }
  return out;
}

const listFile = (f) => fs.readFileSync(f, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const USAGE = 'usage: checks.mjs render <file>... | labels <file>... --run <run> | g4 <run> | files --approved <list> (--changed <list> | --repo <dir> --base <sha>) | budget <run>';

function main(argv) {
  const [cmd, ...rest] = argv;
  const opt = (n) => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : undefined; };
  try {
    if (cmd === 'render') {
      if (!rest.length) { console.error(USAGE); return 2; }
      let bad = 0;
      for (const f of rest) {
        const p = renderProblems(fs.readFileSync(f, 'utf8'));
        bad += p.length;
        for (const line of p) console.log(`${path.basename(f)} ${line}`);
      }
      if (!bad) console.log(`render clean: ${rest.length} file(s)`);
      return bad ? 1 : 0;
    }
    if (cmd === 'labels') {
      const run = opt('--run');
      const files = rest.filter((a, i) => a !== '--run' && rest[i - 1] !== '--run');
      if (!run || !files.length) { console.error(USAGE); return 2; }
      const lf = path.join(run, 'ledger.jsonl');
      const entries = fs.existsSync(lf) ? fs.readFileSync(lf, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l)) : [];
      const known = ledgerIds(entries);
      let bad = 0;
      for (const f of files) {
        const p = labelProblems(fs.readFileSync(f, 'utf8'), known, ledgerKinds(entries));
        bad += p.length;
        for (const x of p) console.log(`${path.basename(f)} line ${x.line}: ${x.why}: ${x.text}`);
      }
      if (!bad) console.log(`labels clean: ${files.length} file(s)`);
      return bad ? 1 : 0;
    }
    if (cmd === 'g4') {
      if (!rest[0]) { console.error(USAGE); return 2; }
      const p = g4Problems(rest[0]);
      for (const x of p) console.log(`g4: ${x}`);
      if (!p.length) console.log('g4 clean');
      return p.length ? 1 : 0;
    }
    if (cmd === 'files') {
      const approved = opt('--approved');
      if (!approved) { console.error(USAGE); return 2; }
      let changed;
      if (opt('--changed')) changed = listFile(opt('--changed'));
      else if (opt('--repo') && opt('--base')) {
        // Committed since the base, plus staged and unstaged changes, plus untracked files: the check runs before a commit too.
        const g = (...a) => execFileSync('git', ['-C', opt('--repo'), ...a], { encoding: 'utf8', windowsHide: true }).split(/\r?\n/).filter(Boolean);
        changed = [...new Set([...g('diff', '--name-only', `${opt('--base')}...HEAD`), ...g('diff', '--name-only', 'HEAD'), ...g('ls-files', '--others', '--exclude-standard')])];
      }
      else { console.error(USAGE); return 2; }
      const out = outsideList(changed, listFile(approved));
      console.log(out.length ? `outside the approved list: ${out.join(', ')}` : `all ${changed.length} changed file(s) are in the approved list`);
      return out.length ? 1 : 0;
    }
    if (cmd === 'budget') {
      const run = rest[0];
      if (!run) { console.error(USAGE); return 2; }
      const b = budget(parse(fs.readFileSync(path.join(run, 'state.yaml'), 'utf8')), new Date(), { entries: readLedger(run).entries, session: process.env.CLAUDE_CODE_SESSION_ID ?? process.env.CLAUDE_SESSION_ID });
      console.log(`elapsed_min ${b.elapsed_min} · stop_at_min ${b.stop_at_min ?? '~'}${b.exceeded ? ' · X-BUDGET: stop and report' : ''}`);
      return b.exceeded ? 1 : 0;
    }
    console.error(USAGE);
    return 2;
  } catch (e) { console.error(`checks: ${e.message}`); return 2; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
