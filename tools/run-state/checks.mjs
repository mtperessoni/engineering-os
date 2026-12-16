#!/usr/bin/env node
// checks: mechanical checks a playbook used to describe in prose (plan 003 W2.4). Node, no dependencies; read-only.
//   node checks.mjs render <file>...                                   exit 1 when a body would reach a host unrendered
//   node checks.mjs files --approved <list file> (--changed <list file> | --repo <dir> --base <sha>) [--dirty-before <list file>]
//                                                                     exit 1 on a file outside the list; paths dirty before the edits are left out (plan 078 B18)
//   node checks.mjs labels <file>... --run <run>                         exit 1 on a fact line without its label, or a label citing an ID the ledger lacks
//   node checks.mjs g1 <run>                                           exit 1 when G1's Coverage table misses a ticket item as written (plan 056); records nothing;
//                                                                     an optional fidelity judge's open verdicts print as `note:` lines, never exit 1 (plan 076)
//   node checks.mjs outward <run> --action <a> [--answer <sheet>/<item>]   exit 1 when the outward action lacks the owner's answer (plan 060), or when
//                                                                     hyper's push or PR would ship an AC row not confirmed at HEAD or an open design row (plan 076)
//   node checks.mjs brief <file> [--map <environment.md>]              exit 1 on a brief line naming a cause, an assertion or a ban the map lacks
//   node checks.mjs g4 <run>                                          exit 1 when final.md's verify.mjs block fails (plan 073) or does not show the reproduction of G1 green at HEAD (plan 051); records nothing
//   node checks.mjs budget <run>                                       prints elapsed_min; exit 1 at or past stop_at_min (X-BUDGET)
// Plan 076 slice 5, the proof bars at the shipping SHA (proof.mjs; each exits 1 naming what is missing and how to proceed):
//   node checks.mjs ac <run>        every acceptance criterion maps to a test verify.mjs stamped green at the shipping SHA, or to the owner's manual check
//   node checks.mjs ac <run> --write   first renders verification/ac-matrix.md from the model's mapping (plan 077 slice 6), then runs
//                                   the same check and exits as `ac` does. The tool copies and computes; the model judges which test proves
//                                   which criterion and why, and the tool never infers it. Inputs: the criteria (intake.md, else
//                                   work/test-plan.md), the verify block's green stamps at the shipping SHA (evidence/final.md), the owner's
//                                   manual-check answer lines (`ac: AC-n`) and the model-written file work/ac-map.txt, one line per
//                                   criterion, several lines per criterion allowed, blank lines and `#` comments ignored:
//                                     AC-n <test path or manual> — <why this test proves it>[; proxy: <note>][; not run: <reason>]
//                                     D-n  <parity spec path>    — <what the spec measures for this design row>
//                                   The dash is `—`, `–`, `--` or `-` between spaces; the path is written as the model knows it: a
//                                   suffix of the path verify.mjs ran, on whole path segments (`login.spec.ts` is not `mylogin.spec.ts`);
//                                   a target that fits more than one stamped path or repository is refused as ambiguous (write the longer
//                                   path, or `<repo>:<path>`); a target that is neither a path with an extension nor `manual` is refused
//                                   as malformed. Several paths comma separated without spaces. AC-r<n>, AC-p and D-<n> lines make rows
//                                   beside the criteria; any other ID not in intake.md is refused. One row per ID: its status is the worst
//                                   of its lines: `confirmed` (every mapped test green at the shipping SHA, or the owner's manual check A),
//                                   `probable: manual check pending` or `probable: proxy flow` (a `proxy:` note stays open until the
//                                   owner's answer), `not run: ...` (no line, no stamp, stamped at another SHA, or the line's own
//                                   `; not run: <reason>` note: a test that cannot run, as it fails on a selector or the environment,
//                                   which can only lower a status to not run, never raise it, and never hides another line's red) or
//                                   `unmet: ...` (a test red at the shipping SHA, even when another stamp of it is green, or a manual check B).
//                                   A D-n row the owner accepted (an answer line `ac: D-n`, option A) whose parity spec is not green
//                                   reads `deviation (answer <sheet>/<item>)`, the form hyper's ship check reads; option B reads unmet.
//                                   The matrix is overwritten; with no map file nothing is written. Evidence cell: an ID the run has
//                                   (E-G3.4 feature-development, E-G4 bug-resolution, E-<ID> ticket-tester; any other playbook: none) and
//                                   what it rests on (the stamp's path@sha12, or the owner's answer). Exit 1 also on a malformed,
//                                   ambiguous or unknown map line.
//                                   The design record's parity-spec column is NOT filled: a D-n line names no screen or state, and the tool
//                                   never infers which row of verification/design-parity.md a spec belongs to (gap).
//   node checks.mjs design <run>    every row of the record (each touched screen at the states and breakpoints its bound frames show) maps to a parity spec stamped green there; or no design source, said on a sheet; or no user-facing UI
//   node checks.mjs review <run>    the last review covered the shipping SHA, or only tests changed since
//   node checks.mjs proof <run>     the verify block in the run's mode, ac, design and review together (the gate's refusal)
//   node checks.mjs verdict <run> [--stated <verdict>]   ticket-tester's verdict from its records; exit 1 when --stated differs
// Exit 2 on a usage error.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parse } from '../lib/yaml-subset.mjs';
import { CREDENTIAL, PROOF_GATES, activeMinutes, readLedger } from './ledger.mjs';
import { expandLine, isSnapshotGate } from './expand.mjs';
import { blockProblems, headProblems } from './verify.mjs';
import { acCheck, designCheck, reviewCheck, proofCheck, verdictOf, writeAcMatrix } from './proof.mjs';
import { playbookFile } from '../lib/skills.mjs';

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
  // A waiting gate is its own snapshot (plan 069): the ledger up to that line shows the state the sheet reports.
  for (const e of entries) if (isSnapshotGate(e) && !out.has(`E-${e.id}-snap`)) out.set(`E-${e.id}-snap`, 'confirmed');
  return out;
}

/** Evidence kind of each evidence id (the ledger's `evidence_kind`), for the absence rule of labelProblems. */
export function ledgerKinds(entries) {
  const out = new Map();
  for (const e of entries) if (e.kind === 'evidence' && typeof e.id === 'string' && typeof e.evidence_kind === 'string') out.set(e.id, e.evidence_kind);
  for (const e of entries) if (isSnapshotGate(e) && !out.has(`E-${e.id}-snap`)) out.set(`E-${e.id}-snap`, 'check');
  return out;
}

// A line that states an absence ("Deviation: none") must cite a snapshot (E-...-snap) or a record of kind check or
// measurement; a read record cannot show that nothing happened (shared/sheets.md §5a, plan 051).
// Only the field form counts ("Deviation: none", "**Blocked (X-DEP):** none"); prose holding "not blocked" or "none of" does not.
const ABSENCE = /^[-*+\d.\s]*\**\s*(?:(?:defaults taken and )?deviations?|side[- ]effects?|outward)\b[^:\n]{0,40}:\**\s*none\b/i;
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
      // Reported only when it cites an evidence line of the ledger that is no check or measurement; a label with no ID, an
      // unknown ID, a snapshot, a gate or a step is left to the other rules.
      const cited = [...m[2].matchAll(ID_TOKEN)].map((x) => x[0]).filter((x) => x.startsWith('E-'));
      const isEvidence = (x) => known.has(x) && !['gate', 'step'].includes(known.get(x));
      const shows = (x) => /-snap$/.test(x) || ABSENCE_KINDS.includes(kinds.get(x)) || (known.has(x) && !isEvidence(x));
      const read = cited.filter(isEvidence);
      if (read.length && !cited.some(shows)) fail(`an absence ("none") cites a snapshot or a check or measurement record, not ${[...new Set(read.map((x) => (kinds.get(x) ?? 'a record of no kind')))].join(', ')}`);
    }
    if (m[1].toLowerCase() === 'confirmed' && statuses.length && statuses.every((x) => x === 'probable' || x === 'unverified')) fail(`confirmed over records that are ${[...new Set(statuses)].join(', ')}`);
    // Plan 083 S4: a refuted record backs only a line that says what was shown false (run contract §4); mixed with probable or
    // unverified records, no record holds the claim either.
    const weak = (x) => x === 'probable' || x === 'unverified' || x === 'refuted';
    if (m[1].toLowerCase() === 'confirmed' && statuses.includes('refuted') && statuses.every(weak) && !REFUTE_WORDS.test(t.slice(0, m.index))) fail(`confirmed over records that are ${[...new Set(statuses)].join(', ')}; state what was shown false, or cite the evidence that holds`);
  });
  return out;
}

// Words that say a claim was shown false. A bare "false", "no longer" or "did not reproduce" also reads in a fix's own claim
// ("returns false", "no longer appears", "did not reproduce after the fix"), so none counts (review rounds 1 and 2).
const REFUTE_WORDS = /\b(?:refut\w*|ruled out|rules? out|disprov\w*|(?:shown|proved|proven|found) (?:to be )?(?:false|wrong)|not the cause|was wrong|overturn\w*)\b/i;
const RECORD_DIRS = ['sheets', 'verification', 'evidence', 'ship', 'report.md', 'final-message.md'];
const filesUnder = (p) => (!fs.existsSync(p) ? [] : !fs.statSync(p).isDirectory() ? [p]
  : fs.readdirSync(p, { withFileTypes: true }).flatMap((d) => filesUnder(path.join(p, d.name))));

/** Plan 083 S4 (R-ART-01): each record that cites an evidence ID whose newest ledger line is `refuted` and has not changed
 *  since that line (its mtime is older), so it still states what was shown false. The refuting line's own artifact is
 *  skipped. [{ file, id, refutedAt }], `file` relative to the run with forward slashes; a report, never a refusal. */
export function refutedCitations(run, entries) {
  const newest = new Map();
  for (const e of entries) if (e.kind === 'evidence' && typeof e.id === 'string') newest.set(e.id, e);
  const refuted = [...newest.values()].filter((e) => e.status === 'refuted' && Number.isFinite(Date.parse(e.ts)));
  if (!refuted.length) return [];
  const files = RECORD_DIRS.flatMap((n) => filesUnder(path.join(run, n))).filter((f) => /\.(?:md|txt|json|jsonl|ya?ml)$/i.test(f));
  const out = [];
  const text = new Map(); const read = (f) => { if (!text.has(f)) text.set(f, readIf(f) ?? ''); return text.get(f); }; // each file once
  const mtime = new Map(files.map((f) => [f, fs.statSync(f).mtimeMs]));
  for (const e of refuted) {
    const at = Date.parse(e.ts);
    const own = path.resolve(run, e.artifact ?? '');
    const re = new RegExp(`(^|[^\\w-])${escRe(e.id)}(?![\\w-])`);
    for (const f of files) {
      if (path.resolve(f) === own || mtime.get(f) >= at) continue;
      if (re.test(read(f))) out.push({ file: path.relative(run, f).split(path.sep).join('/'), id: e.id, refutedAt: e.ts });
    }
  }
  return out;
}

// g4 (plan 051 design 2.1): is the reproduction of G1 shown green at HEAD in the final-verification record? Substance, not
// form: only that link is read, from any line of evidence/final.md (a table row or prose) that names the test.
const readIf = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : null);
// Common test file shapes: x.spec.*, x.test.*, x.cy.*, test_x.py, x_test.py, x_test.go, XTest.java, XTests.cs, x.feature.
const SPEC_FILE = /[\w@.\/-]+\.(?:spec|test|cy)\.\w+|[\w@.\/-]*test_[\w.-]*\.py\b|[\w@.\/-]+_test\.(?:py|go)\b|[\w@.\/-]+_spec\.rb\b|[\w@.\/-]*\w+Tests?\.(?:java|cs|php|kt)\b|[\w@.\/-]+\.feature\b/gi;
const baseName = (p) => p.replace(/\\/g, '/').split('/').pop().toLowerCase();
const findLine = (text, re) => text.split('\n').find((l) => re.test(l.replace(/\*/g, '')));
// What a line says about the result at HEAD: words about the base, the baseline or an earlier run do not count.
const BASEWORD = '(?:base|baseline|before the fix|without the fix|earlier|previous(?:ly)?|(?:E-)?G1)';
// Between a red word and a word about the base, nothing may name HEAD: "failed at HEAD and at the base" stays red.
const GAP = '(?:(?!\\bHEAD\\b)[^|;,.)])*';
const RED = /\b(?:red|fail(?:ed|s|ing|ure|ures)?|timed out|timeouts?)\b/i;
const GREEN = /\b(?:green|pass(?:ed|es|ing)?)\b/i;
const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Plan 073: what reads an evidence ID. A sheet, a ship body, the AC matrix, the report, the final message, or a gate line
// (an ID carried on a gate line is read by that gate). Another evidence file citing it does not count: nobody reads it.
const EVIDENCE_READERS = ['sheets', 'ship', 'verification', 'report.md', 'final-message.md'];
const textsUnder = (p) => (!fs.existsSync(p) ? [] : !fs.statSync(p).isDirectory() ? [readIf(p) ?? '']
  : fs.readdirSync(p, { withFileTypes: true }).flatMap((d) => textsUnder(path.join(p, d.name))));

/** The evidence IDs (evidence lines and a step's own evidence) that no reader cites, in ledger order. */
export function uncitedEvidence(run, entries) {
  const ids = [];
  for (const e of entries) for (const id of [e.kind === 'evidence' ? e.id : null, e.evidence?.id]) if (typeof id === 'string' && id && !ids.includes(id)) ids.push(id);
  if (!ids.length) return [];
  const all = [...EVIDENCE_READERS.flatMap((n) => textsUnder(path.join(run, n))), ...entries.filter((e) => e.kind === 'gate').map((e) => JSON.stringify(e))].join('\n');
  return ids.filter((id) => !new RegExp(`(^|[^\\w-])${escRe(id)}(?![\\w-])`).test(all));
}
// The test's own file names come out first (a name can hold "fail" or "pass"); any red word left makes the line red even
// beside a green word, and k/N green|passed with k < N is red.
function resultAtHead(line, names = []) {
  let s0 = line.replace(SPEC_FILE, ' ');
  for (const n of names) if (n) s0 = s0.replace(new RegExp(escRe(n), 'gi'), ' ');
  const s = s0
    .replace(/\b(?:0|no|zero|without)\s+(?:fail\w*|red)\b|\bnot\s+(?:red|failing)\b/gi, '')
    // "red -> green" tells a change, and "the failing assertion" names what G1 found: neither is the result at HEAD.
    .replace(/\b(?:red|fail\w*)\b\s*(?:->|→|=>)\s*(?=(?:green|pass))/gi, '')
    .replace(/\bfailing\s+(?:assertion|test|case|spec|reproduction|check)s?\b/gi, '')
    .replace(new RegExp(`\\b(?:red|fail\\w*|timed out)\\b${GAP}\\b${BASEWORD}\\b|\\b${BASEWORD}\\b${GAP}\\b(?:red|fail\\w*|timed out)\\b`, 'gi'), '');
  const short = [...s.matchAll(/\b(\d+)\s*\/\s*(\d+)\s*(?:runs?\s+)?(?:green|pass(?:ed|es|ing)?)\b/gi)].some((m) => Number(m[1]) < Number(m[2]));
  return { red: RED.test(s) || short, green: GREEN.test(s) };
}

/** A table row whose last cell says its failures are in the baseline (and names no new one). */
function baselineCovered(line) {
  const cells = line.split('|').map((c) => c.trim()).filter(Boolean);
  const last = cells.at(-1) ?? '';
  return cells.length >= 3 && /\bbaseline\b/i.test(last) && !/\bnew\b|\bnot in\b|\boutside\b/i.test(last);
}

/** { problems, note }: problems is one string per problem; note says why a clean check had nothing to look at. */
export function g4Check(run, opts = {}) {
  const g1 = readIf(path.join(run, 'evidence', 'G1.md'));
  const fin = readIf(path.join(run, 'evidence', 'final.md'));
  const missing = [g1 === null && 'evidence/G1.md', fin === null && 'evidence/final.md'].filter(Boolean);
  if (missing.length) return { problems: missing.map((f) => `${f} is missing`) };
  // G4 reads the checks from the block verify.mjs writes (plan 073 slice 3), then the reproduction's line below.
  // One block per repository of state.yaml, each at its tree's real HEAD (`headOf` replaces git in tests).
  const block = [...blockProblems(fin), ...headProblems(run, fin, opts)];
  const status = findLine(g1, /^\s*[-*]?\s*Status\s*:/i);
  if (!status || !/^\s*[-*]?\s*Status\s*:\s*red\b/i.test(status.replace(/\*/g, ''))) return { problems: block, note: 'no red reproduction to rerun' };
  const names = new Set();
  const addNames = (text) => { for (const tok of text.match(SPEC_FILE) ?? []) { const b = baseName(tok); names.add(b); names.add(b.replace(/\.repro(?=\.)/, '')); } };
  const test = findLine(g1, /^\s*[-*]?\s*Test\s*:/i);
  if (test) addNames(test.replace(/^\s*[-*]?\s*Test\s*:/i, '').split(/;\s*command\b|\bcommand as bound\b/i)[0]);
  if (!names.size) return { problems: block, note: 'no test file name in G1.md' }; // a scripted reproduction has no file to find
  const s17 =readIf(path.join(run, 'evidence', 'E-S17.md'));
  for (const l of (s17 ?? '').split('\n')) if (/promot/i.test(l)) addNames(/->|→/.test(l) ? l.split(/->|→/).slice(1).join(' ') : l);
  const list = [...names].filter(Boolean).join(', ');
  const naming = fin.split('\n').filter((l) => [...names].some((n) => n && l.toLowerCase().includes(n)));
  if (!naming.length) return { problems: [...block, `final.md does not show the reproduction of G1 (${list}) at HEAD; add its result`] };
  const problems = [...block];
  const read = naming.map((l) => ({ l, ...resultAtHead(l, [...names]), covered: baselineCovered(l) }));
  // A row of many tests whose failures are all in the baseline is not the reproduction's own result, when another
  // line shows the reproduction green; alone, its failure may be the reproduction's, so it stays red.
  const shownGreen = read.some((r) => r.green && !r.red);
  for (const r of read) if (r.red && !(r.covered && shownGreen)) problems.push(`final.md: the reproduction of G1 reads red at HEAD: ${r.l.trim().slice(0, 160)}`);
  if (problems.length === block.length && !read.some((r) => r.green)) problems.push(`final.md names the reproduction of G1 (${list}) but its result at HEAD is not stated (green or passed)`);
  return { problems };
}

export const g4Problems = (run, opts) => g4Check(run, opts).problems;

// g1 (plan 056 slice 1a): does the reproduction cover every PRE, STEP and OBS item of the ticket as written? Reads the Items
// table of intake.md, the Coverage table of evidence/G1.md, the spec in evidence/repro/, and the owner's answer lines.
const cells = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
/** Rows of the first table whose header holds every name of `cols` (lower case), as objects keyed by the header. */
function mdTable(text, cols) {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length - 1; i++) {
    if (!/^\s*\|/.test(lines[i]) || !/^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1])) continue;
    const head = cells(lines[i]).map((c) => c.replace(/\*/g, '').toLowerCase());
    if (!cols.every((c) => head.includes(c))) continue;
    const rows = [];
    for (let j = i + 2; j < lines.length && /^\s*\|/.test(lines[j]); j++) { const c = cells(lines[j]); rows.push(Object.fromEntries(head.map((h, k) => [h, (c[k] ?? '').replace(/\*/g, '')]))); }
    return rows;
  }
  return null;
}
const unquote = (s) => s.trim().replace(/^["“'`]+|["”'`]+$/g, '');
const STOP = new Set(['the', 'and', 'with', 'for', 'from', 'into', 'onto', 'when', 'then', 'that', 'this', 'its', 'are', 'was', 'were', 'has', 'have', 'had', 'who', 'what', 'which', 'where', 'as', 'an', 'of', 'on', 'in', 'at', 'to', 'by', 'is', 'be', 'or']);
const words = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]+/g) ?? [];
/** A PRE value is the ticket's when it holds every word of the quote (stop words and single letters aside). */
const sameValue = (value, quote) => { const v = new Set(words(value)); const q = words(quote).filter((w) => w.length > 1 && !STOP.has(w)); return q.length > 0 && q.every((w) => v.has(w)); };
/** The mode's trigger phrases, as shared/hyper.md "Read when" lists them (a test keeps the two equal). */
// "hyper mode" alone or "in hyper mode" describes the mode (plans and docs name it so); "run (it) in hyper mode" asks
// for it. "rode em hyper" asks for it unless a "não" or "nunca" stands earlier in the same sentence.
export const HYPER_WORDS = /--hyper\b|\bmodo hyper\b|\brun (?:it )?in hyper mode\b|(?<!\b(?:n[ãa]o|nunca)\b[^.!?\n]{0,40})\brode em hyper\b|\bmodo aut[oô]nomo\b|\brun it autonomously\b/i;
/** The owner's answer lines (plan 056): neither assumed nor hyper's own. A standing answer counts (an evaluation's standing paragraph,
 *  a PR asked in words at the go-ahead) outside hyper mode: in a run with a `sheet: hyper` line every standing line is the mode
 *  passing a gate (shared/hyper.md §2), and so is one with the flag's words; the review of plan 056 found them counted as the owner's. */
export const ownerAnswerLines = (entries) => {
  const hyperRun = entries.some((e) => e.kind === 'answer' && e.sheet === 'hyper');
  return entries.filter((e) => e.kind === 'answer' && e.sheet !== 'hyper' && e.assumed !== true
    && !(e.standing === true && (hyperRun || HYPER_WORDS.test(e.verbatim ?? ''))));
};
/** `sheet/item` of each owner answer (ownerAnswerLines). */
export const ownerAnswers = (entries) => new Set(ownerAnswerLines(entries).map((e) => `${e.sheet}/${e.item}`));

// Outward actions (plan 060 slice 1; [R-OUT-01]). The ledgers name them freely (ticket-comment, pr_create, comment-edit),
// so they are classed by pattern: the push and the PR, its ready flag included, are what hyper's mode line asks for
// (shared/hyper.md §3); every other action that reaches another person needs the owner's own answer; the rest (a
// commit, a local install, a shared-environment job) is not this check's.
const HYPER_OUTWARD = /^(push|(create-|open-)?pr(-?(create|ready|draft))?)$/;
const ANSWER_OUTWARD = /force|comment|repl(y|ies)|resolve|re-?request|description|upload|attachment|verdict|transition|pr-?update|approve|merge/;
const READY = /draft-to-ready|\/ready(-for-review)?$/; // a PR marked ready, recorded by older runs as a description change
/** 'hyper' (push, PR, the PR's ready flag), 'answer' (needs an owner answer even under hyper) or null (not outward). */
export function outwardClass(action, target = '') {
  const a = String(action ?? '').toLowerCase().replace(/_/g, '-');
  if (HYPER_OUTWARD.test(a) || (a === 'description' && READY.test(String(target)))) return 'hyper';
  return ANSWER_OUTWARD.test(a) ? 'answer' : null;
}
/** Whether hyper's mode line covers `session`: the newest hyper line of that session (or of a line naming none) is
 *  the mode. A later session of the run asks the push and the PR at ship as usual (shared/hyper.md §3, GT-03). */
const hyperOn = (entries, session) => {
  const last = entries.filter((e) => e.kind === 'answer' && e.sheet === 'hyper'
    && (!session || !e.session || e.session === session)).at(-1);
  return last?.item === 'mode' && HYPER_WORDS.test(last.verbatim ?? ''); // a mode line with no trigger phrase unlocks nothing (R-OUT-01)
};
/** What stops an outward action, given the ledger lines before it: a push or PR under hyper's mode line of the same
 *  session passes; any other outward action needs `answer` (`<sheet>/<item>`) to be one of the owner's answer lines
 *  (ownerAnswerLines). */
export function outwardProblems(entries, action, answer, { session, target } = {}) {
  const cls = outwardClass(action, target);
  if (!cls || (cls === 'hyper' && hyperOn(entries, session))) return [];
  if (!answer) return [`${action} needs the owner's answer: name it as <sheet>/<item> (shared/outward.md §5)${cls === 'answer' ? '; hyper does not cover it (shared/hyper.md §3)' : ''}`];
  if (!ownerAnswers(entries).has(String(answer))) return [`${action}: ${answer} is not an owner answer line before it (assumed and hyper lines are not the owner's)`];
  return [];
}

// Hyper's ship (plan 076 slice 2, shared/hyper.md §3 and §4): the mode's yes covers the push and the PR only when the
// proof bars hold at the commit that ships. Every acceptance row of verification/ac-matrix.md is `confirmed` at each
// tree's HEAD; every design row is `confirmed`, or a deviation an owner answer accepts; and a design source linked in
// intake.md has at least one design row. Anything else stops at the ship sheet, where the owner decides.
const gitHeadOf = (wt) => execFileSync('git', ['-C', wt, 'rev-parse', 'HEAD'], { encoding: 'utf8', windowsHide: true, timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const DESIGN_ROW = /^(?:AC-p\w*|D-\d+)$/;
/** Whether intake.md links a design source: a URL on a line, or under a heading, that names the design. */
function linksDesign(intake) {
  let heading = '';
  for (const l of (intake ?? '').split('\n')) {
    if (/^\s*#/.test(l)) { heading = l; continue; }
    if (/https?:\/\//.test(l) && /\bdesign\b/i.test(`${heading} ${l}`)) return true;
  }
  return false;
}
/** One string per reason the push or PR of a hyper run must wait for the owner; [] when the proof bars hold. */
export function hyperShipProblems(run, { headOf = gitHeadOf, entries, proof } = {}) {
  const matrix = readIf(path.join(run, 'verification', 'ac-matrix.md'));
  if (matrix === null) return ['verification/ac-matrix.md is missing: no AC row is proven at the shipping SHA; the push and the PR wait at the ship sheet (shared/hyper.md §4)'];
  const out = [];
  // The proof itself at the HEAD that ships, not only the records (plan 076 final review F2), and the items a proof gate
  // passed with `open` left for the owner.
  const playbook = (parse(readIf(path.join(run, 'state.yaml')) ?? '') ?? {}).playbook;
  if (PROOF_GATES[playbook]) {
    out.push(...(proof ?? ((r) => proofCheck(r, { headOf })))(run).problems.map((p) => `proof: ${p}`));
    const gates = (entries ?? readLedger(run).entries).filter((e) => e.kind === 'gate' && PROOF_GATES[playbook].includes(e.id) && e.result === 'pass');
    const last = gates.at(-1);
    const open = [last?.open, last?.repro_open].filter((v) => typeof v === 'string' && v.trim());
    if (open.length) out.push(`gate ${last.id} passed with open items (${open.join('; ')}): the owner decides them at the ship sheet`);
  }
  const title = matrix.split('\n').find((l) => /^#\s*AC matrix\b/i.test(l)) ?? '';
  const named = new Map([...title.slice(title.lastIndexOf(' at ') + 1).matchAll(/([\w.-]+)@([0-9a-f]{7,40})\b/gi)].map((m) => [m[1], m[2].toLowerCase()]));
  const state = parse(readIf(path.join(run, 'state.yaml')) ?? '') ?? {};
  for (const [repo, r] of Object.entries(state.repos ?? {})) {
    if (!r?.worktree) continue;
    const sha = named.get(repo);
    if (!sha) { out.push(`the AC matrix names no commit for ${repo}: write its title as "# AC matrix: <subject> at ${repo}@<HEAD short SHA>" after proving the rows there`); continue; }
    let real;
    try { real = String(headOf(r.worktree)).trim().toLowerCase(); } catch (e) { out.push(`${repo}: cannot read HEAD in ${r.worktree}: ${String(e.message).split('\n')[0]}`); continue; }
    if (!real.startsWith(sha)) out.push(`the AC matrix is proven at ${repo}@${sha}, the tree's HEAD is ${real.slice(0, 12)}: rerun the rows the commits since can reach (shared/ac-verify.md §4)`);
  }
  const rows = mdTable(matrix, ['id', 'status']) ?? [];
  const owner = ownerAnswers(entries ?? readLedger(run).entries);
  const ac = rows.filter((r) => /^AC-/.test(r.id.trim()) && !DESIGN_ROW.test(r.id.trim()));
  if (!ac.length) out.push('the AC matrix has no AC row: nothing proves the ticket\'s criteria');
  for (const r of ac) {
    const status = r.status.trim();
    if (!/^confirmed$/i.test(status)) out.push(`${r.id.trim()} is "${status}", not confirmed at the shipping SHA: the owner decides at the ship sheet`);
  }
  const design = rows.filter((r) => DESIGN_ROW.test(r.id.trim()));
  for (const r of design) {
    const id = r.id.trim(); const status = r.status.trim();
    if (/^confirmed$/i.test(status)) continue;
    const cite = Object.values(r).join(' ').match(/\banswer\s+([\w.-]+)\/([\w.-]+)/i);
    if (/^deviation\b/i.test(status) && cite && owner.has(`${cite[1]}/${cite[2]}`)) continue;
    out.push(/^deviation\b/i.test(status)
      ? `design row ${id} is "${status}" with no owner answer that accepts it (assumed and hyper lines are not the owner's)`
      : `design row ${id} is "${status}": an open design difference waits for the owner`);
  }
  if (!design.length && linksDesign(readIf(path.join(run, 'intake.md')))) out.push('intake.md links a design source and the AC matrix has no design row: prove parity by values (shared/design-parity.md) or name the gap on the ship sheet');
  return out;
}
const field = (text, name) => {
  const re = new RegExp(`^\\s*[-*]?\\s*${name}\\s*:`, 'i');
  const l = text.split('\n').find((x) => re.test(x.replace(/\*/g, '')));
  return l === undefined ? null : l.replace(/\*/g, '').replace(re, '').trim();
};

/** { problems }: one string per item the reproduction does not cover as written. `extra` are ledger lines about to be appended. */
export function g1Check(run, extra = []) {
  const intake = readIf(path.join(run, 'intake.md'));
  const g1 = readIf(path.join(run, 'evidence', 'G1.md'));
  const missing = [intake === null && 'intake.md', g1 === null && 'evidence/G1.md'].filter(Boolean);
  if (missing.length) return { problems: missing.map((f) => `${f} is missing`), notes: [] };
  const items = mdTable(intake, ['id', 'kind', 'quote']);
  if (!items) return { problems: ['intake.md has no Items table (ID, Kind, Quote, Source; p0-start.md step 4)'], notes: [] };
  const rows = new Map((mdTable(g1, ['item', 'covered by']) ?? []).map((r) => [r.item.trim(), r]));
  const lines = ownerAnswerLines([...readLedger(run).entries, ...extra]);
  const answers = new Set(lines.map((e) => `${e.sheet}/${e.item}`));
  const repro = path.join(run, 'evidence', 'repro');
  const problems = [];
  for (const it of items) {
    const id = it.id.trim(); const kind = it.kind.trim().toUpperCase(); const quote = unquote(it.quote);
    if (!['PRE', 'STEP', 'OBS'].includes(kind)) continue;
    const row = rows.get(id);
    if (!row) { problems.push(`${id} (${kind}) has no row in the Coverage table of evidence/G1.md: a fidelity gap`); continue; }
    const by = row['covered by'] ?? ''; const match = row['matches the ticket'] ?? '';
    if (kind === 'PRE') {
      if (sameValue(by, quote)) continue;
      const cite = match.match(/\banswer\s+([\w.-]+)\/([\w.-]+)/i);
      if (!cite || !answers.has(`${cite[1]}/${cite[2]}`)) problems.push(`${id} (PRE): the value used "${by}" differs from the ticket's "${quote}", with no owner answer that accepts it (an answer line without assumed: true)`);
      continue;
    }
    const ref = by.match(/([\w@.\/\\-]+\.\w+):(\d+)\b/);
    if (!ref) problems.push(`${id} (${kind}) cites no spec line (file:line) in evidence/repro/`);
    else {
      const rel = ref[1].replace(/\\/g, '/').replace(/^.*?evidence\/repro\//, '');
      const file = path.join(repro, rel.includes('/') && fs.existsSync(path.join(repro, rel)) ? rel : path.basename(rel));
      const spec = path.resolve(file).startsWith(path.resolve(repro)) ? readIf(file) : null;
      const n = Number(ref[2]); const lines = spec?.split('\n') ?? [];
      if (spec === null) problems.push(`${id} (${kind}) cites ${ref[1]} line ${n}, a file not in evidence/repro/`);
      else if (n < 1 || n > lines.length || !lines[n - 1].trim()) problems.push(`${id} (${kind}) cites ${ref[1]} line ${n}, which the spec does not have (or is blank)`);
    }
    if (kind === 'OBS' && !/^\s*yes\b/i.test(match)) problems.push(`${id} (OBS): the row does not say the assertion matches the ticket's actual: yes`);
  }
  const pre = new Set(items.filter((it) => it.kind.trim().toUpperCase() === 'PRE').map((it) => it.id.trim()));
  const forced = field(g1, 'Forced condition'); const method = (field(g1, 'Method') ?? '').split(';')[0];
  if (forced && !/^none\b/i.test(forced)) {
    if (!(forced.match(/\b[A-Z]+-\d+\b/g) ?? []).some((x) => pre.has(x))) problems.push(`the forced condition "${forced.slice(0, 80)}" is not a PRE item of intake.md (D4): it serves the diagnosis only, and G1 fails to G-REPRO`);
  } else if (/intercept|forced|mock/i.test(method)) problems.push(`the method "${method.slice(0, 60)}" forces a condition the record does not name as a PRE item (Forced condition: none; D4)`);
  // Plan 076 slice 6 (gates-and-evidence GE-01): G1 is graded on coverage above. The fidelity judge (plan 056 slice 1b, plan
  // 065) is an option the playbook may use: its file is never required, and a verdict other than performed that the owner
  // has not accepted (sheet fidelity, option A), or a reason other than yes, is a note for the owner, never a problem. Its
  // field TNR was 0.0 (every owner acceptance flagged), so a refusal on it turned each over-flag into a stop.
  const notes = [];
  const judged = items.filter((it) => ['STEP', 'OBS'].includes(it.kind.trim().toUpperCase())).map((it) => it.id.trim());
  const judge = readIf(path.join(run, 'subagents', 'fidelity-judge.md'));
  if (judge !== null) {
    const verdicts = new Map([...judge.matchAll(/^\s*[-*]?\s*((?:STEP|OBS)-\d+)\b\W{0,4}\s*(performed|not performed|unclear)\b/gim)].map((m) => [m[1].toUpperCase(), m[2].toLowerCase()]));
    for (const id of judged) {
      const v = verdicts.get(id);
      if (v && v !== 'performed' && !lines.some((e) => e.sheet === 'fidelity' && e.item === id && String(e.option ?? '').toUpperCase() === 'A')) notes.push(`fidelity judge: ${id} ${v}, with no owner answer that accepts it (sheet fidelity, item ${id}, option A)`);
    }
    const reason = /^\s*[-*]?\s*reason:\s*(yes|no|unclear)\b/im.exec(judge)?.[1]?.toLowerCase();
    if (reason && reason !== 'yes') notes.push(`fidelity judge: reported reason: ${reason}; the red run may not fail on the reported behaviour (step 9 or 11)`);
  }
  return { problems, notes };
}

// brief (plan 056 slice 1a): the investigation brief holds the template and its slots, never a cause, an assertion or a ban
// the environment map lacks; the investigation finds the cause, and the ticket's actual result is the oracle.
const CAUSE = /\b(?:hypothes[ie]s|suspect(?:ed|s)?|leading (?:theory|candidate)|root cause|(?:likely|probable|expected|suspected) cause|the cause is|caused by|culprit)\b/i;
const ASSERTION = /\bassert(?:s|ion|ions)?\b|\bexpect\(|\bto(?:Contain|Equal|Be|HaveCount)\b|\bshould (?:equal|contain|include)\b/i;
const BAN = /\b(?:do not|don't|never|must not|may not|no (?:data )?writes?|forbidden|not allowed)\b/i;
const normText = (s) => s.toLowerCase().replace(/[`*_"“”']/g, '').replace(/\s+/g, ' ').trim();
/** One string per brief line that names a cause, an assertion, or a ban `map` (the environment map's text) does not state. */
export function briefProblems(text, template, map = '') {
  // A slot may nest another (`{the kit worktree (`{skill}/...`) or none}`): inner slots fold into their outer one first, so a
  // brief that fills the outer slot as a whole still matches its template line (plan 096 F7).
  const SLOT = '\u0000';
  const slots = (l) => { let s = l; for (let prev = null; prev !== s;) { prev = s; s = s.replace(/\{[^{}\n]*\}/g, SLOT); } return s.replace(new RegExp(`(?:${SLOT})+`, 'g'), SLOT); };
  const pats = template.replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim()).map((l) => new RegExp(`^${slots(l.trim()).split(SLOT).map(escRe).join('(.*)')}$`));
  const mapN = normText(map);
  const out = [];
  text.replace(/\r\n/g, '\n').split('\n').forEach((raw, i) => {
    const l = raw.trim();
    if (!l) return;
    const say = (what) => out.push(`line ${i + 1}: ${what}: ${l.slice(0, 120)}`);
    const hit = pats.map((re) => l.match(re)).find(Boolean);
    if (hit) {
      const fills = hit.slice(1).join(' ');
      if (CAUSE.test(fills)) say('a slot names a cause');
      else if (ASSERTION.test(fills)) say('a slot names an assertion');
      return;
    }
    if (CAUSE.test(l)) say('names a cause, which the investigation finds');
    else if (ASSERTION.test(l)) say('names an assertion; the ticket\'s actual result is the oracle');
    else if (BAN.test(l) && !(mapN && mapN.includes(normText(l.replace(/^[-*\d.\s]+/, ''))))) say('a ban the environment map does not state');
  });
  return out;
}

const listFile = (f) => fs.readFileSync(f, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const USAGE = [
  'usage: checks.mjs <command> ... (exit 0 clean, 1 a failing check, 2 a usage error; read-only)',
  '  render <file>...',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" render "$RUN/sheets/plan.md"',
  '  labels <file>... --run <run>',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" labels "$RUN/sheets/plan.md" --run "$RUN"',
  '  g1 <run>',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" g1 "$RUN"',
  '  outward <run> --action <a> [--answer <sheet>/<item>] [--target <t>]',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" outward "$RUN" --action push --answer ship/1',
  '  brief <file> [--map <environment.md>] [--template <file>]',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" brief "$RUN/subagents/investigate-brief.md" --map "$ENV_MAP"',
  '  g4 <run>',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" g4 "$RUN"',
  '  ac <run> [--write]',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" ac "$RUN" --write',
  '  design <run>',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" design "$RUN"',
  '  review <run>',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" review "$RUN"',
  '  proof <run>',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" proof "$RUN"',
  '  verdict <run> [--stated <verdict>]',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" verdict "$RUN" --stated PASS',
  '  files --approved <list> (--changed <list> | --repo <dir> --base <sha>) [--dirty-before <list>]',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" files --approved "$RUN/work/approved.txt" --repo "$TREE" --base "$BASE_SHA"',
  '  budget <run>',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" budget "$RUN"',
].join(String.fromCharCode(10));

const PROOF_CMDS = { ac: acCheck, design: designCheck, review: reviewCheck, proof: proofCheck };

function main(argv) {
  const [cmd, ...rest] = argv;
  if (cmd === '--help' || cmd === '-h' || cmd === 'help') { console.log(USAGE); return 0; }
  const opt = (n) => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : undefined; };
  try {
    if (PROOF_CMDS[cmd]) {
      const run = rest[0];
      if (!run || run.startsWith('--')) { console.error(USAGE); return 2; }
      if (cmd === 'ac' && rest.includes('--write')) {
        const w = writeAcMatrix(run);
        for (const x of w.problems) console.log(`ac: ${x}`);
        if (w.text !== null) console.log('ac: wrote verification/ac-matrix.md');
        else if (w.problems.length) return 1; // no map: nothing was written, and the matrix on disk is not this tool's to judge
        if (w.problems.length) { const r = acCheck(run); for (const x of r.problems) console.log(`ac: ${x}`); return 1; }
      }
      const r = PROOF_CMDS[cmd](run);
      for (const x of r.problems) console.log(`${cmd}: ${x}`);
      for (const x of [...(r.caps ?? []), ...(r.notes ?? [])]) console.log(`${cmd}: note: ${x}`);
      if (cmd === 'ac' && !r.problems.length) console.log(`ac clean: ${r.mapped.size} criteria, each ${[...r.mapped].map(([id, how]) => `${id} by ${how}`).join('; ')}`);
      else if (!r.problems.length) console.log(`${cmd} clean`);
      return r.problems.length ? 1 : 0;
    }
    if (cmd === 'verdict') {
      const run = rest[0];
      if (!run || run.startsWith('--')) { console.error(USAGE); return 2; }
      const { verdict, reasons } = verdictOf(run);
      console.log(`verdict: ${verdict}`);
      for (const x of reasons) console.log(`  ${x.verdict}: ${x.why}`);
      const stated = opt('--stated');
      if (stated && stated.trim().toUpperCase() !== verdict) { console.log(`verdict: the stated verdict ${stated} is not the one the records give (${verdict})`); return 1; }
      return 0;
    }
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
      const entries = fs.existsSync(lf) ? fs.readFileSync(lf, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l)).flatMap(expandLine) : [];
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
      const { problems: p, note } = g4Check(rest[0]);
      for (const x of p) console.log(`g4: ${x}`);
      if (!p.length) console.log(note ? `g4 clean: ${note}` : 'g4 clean');
      return p.length ? 1 : 0;
    }
    if (cmd === 'outward') {
      const run = rest[0];
      if (!run || run.startsWith('--') || !opt('--action')) { console.error(USAGE); return 2; }
      const a = opt('--action'); const target = opt('--target');
      if (!outwardClass(a, target)) { console.log(`outward: ${a} is not an outward action; nothing to check (a typo? push, pr, comment, reply, resolve, re-request, description, upload, verdict)`); return 0; }
      const entries = readLedger(run).entries; const session = process.env.CLAUDE_CODE_SESSION_ID ?? process.env.CLAUDE_SESSION_ID;
      const p = outwardProblems(entries, a, opt('--answer'), { session, target });
      // Hyper's yes covers the push and the PR only while the proof bars hold at HEAD (shared/hyper.md §3, §4).
      // Only the owner's own answer on the ship sheet lifts it; a plan answer is not a decision about what ships (final review F2).
      const shipAnswer = /^(ship|final)\//.test(String(opt('--answer'))) && ownerAnswers(entries).has(String(opt('--answer')));
      if (!p.length && outwardClass(a, target) === 'hyper' && hyperOn(entries, session) && !shipAnswer) p.push(...hyperShipProblems(run, { entries }));
      for (const x of p) console.log(`outward: ${x}`);
      if (!p.length) console.log(`outward clean: ${a}`);
      return p.length ? 1 : 0;
    }
    if (cmd === 'g1') {
      if (!rest[0]) { console.error(USAGE); return 2; }
      const { problems: p, notes } = g1Check(rest[0]);
      for (const x of p) console.log(`g1: ${x}`);
      for (const x of notes ?? []) console.log(`note: g1: ${x}`);
      if (!p.length) console.log('g1 clean');
      return p.length ? 1 : 0;
    }
    if (cmd === 'brief') {
      const file = rest[0];
      if (!file || file.startsWith('--')) { console.error(USAGE); return 2; }
      const template = fs.readFileSync(opt('--template') ?? playbookFile('bug-resolution/assets/investigate-brief.md') ?? path.join(import.meta.dirname, '..', '..', 'playbooks', 'bug-resolution', 'assets', 'investigate-brief.md'), 'utf8');
      const p = briefProblems(fs.readFileSync(file, 'utf8'), template, opt('--map') ? fs.readFileSync(opt('--map'), 'utf8') : '');
      for (const x of p) console.log(`brief: ${x}`);
      if (!p.length) console.log('brief clean');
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
      if (opt('--dirty-before')) {
        // Paths another hand had already changed before the fixes are not the fixes' doing (doc-audit P4, plan 078 B18).
        const slash = (p) => p.replace(/\\/g, '/');
        const before = new Set(listFile(opt('--dirty-before')).map(slash));
        changed = changed.filter((p) => !before.has(slash(p)));
      }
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
