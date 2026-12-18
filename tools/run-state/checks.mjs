#!/usr/bin/env node
// checks: mechanical checks a playbook used to describe in prose (plan 003 W2.4). Node, no dependencies; read-only.
//   node checks.mjs render <file>...                                   exit 1 when a body would reach a host unrendered
//   node checks.mjs files --approved <list file> (--changed <list file> | --repo <dir> --base <sha>) [--dirty-before <list file>]
//                                                                     exit 1 on a file outside the list; paths dirty before the edits are left out (plan 078 B18)
//   node checks.mjs labels <file>... --run <run>                         exit 1 on a fact line without its label, or a label citing an ID the ledger lacks
//   node checks.mjs outward <run> --action <a> [--answer <sheet>/<item>]   exit 1 when the outward action lacks the owner's answer (plan 060)
//   node checks.mjs budget <run>                                       prints elapsed_min; exit 1 at or past stop_at_min (X-BUDGET)
// Plan 099: the proof, G1, G4, AC, design, review, verdict and brief checks are gone with verify.mjs and proof.mjs; the delivery playbooks judge those themselves.
// Exit 2 on a usage error.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parse } from '../lib/yaml-subset.mjs';
import { CREDENTIAL, activeMinutes, readLedger } from './ledger.mjs';
import { expandLine, isSnapshotGate } from './expand.mjs';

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
const LABEL_AT_END = /\((confirmed|probable)(?:\s*[,;]\s*([^()]*))?\)[\s.;,:*|]*$/i;
const LABEL_ANY = /\((?:confirmed|probable)(?:\s*[,;][^()]*)?\)/i;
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
  if (inner === undefined) return { errors: [], statuses: [] }; // plan 103: a word label, "(confirmed)", cites no ID
  const toks = [...inner.matchAll(ID_TOKEN)].flatMap((m) => m[0].split(/\.\.(?=E-)/)); // a range E-X..E-Y needs both ends
  if (!toks.length) return { errors: [], statuses: [] }; // plan 103 (review): the ID is optional (sheets.md Labels), so `(confirmed, the log)` is a word label too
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
      // Reported only when it cites an evidence line of the ledger that is no check or measurement; a word label with no
      // ID is reported too (plan 103: it shows no check); an unknown ID, a snapshot, a gate or a step is left to the other rules.
      const cited = [...(m[2] ?? '').matchAll(ID_TOKEN)].map((x) => x[0]).filter((x) => x.startsWith('E-'));
      const isEvidence = (x) => known.has(x) && !['gate', 'step'].includes(known.get(x));
      const shows = (x) => /-snap$/.test(x) || ABSENCE_KINDS.includes(kinds.get(x)) || (known.has(x) && !isEvidence(x));
      const read = cited.filter(isEvidence);
      if (m[2] === undefined) fail('an absence ("none") cites a snapshot or a check or measurement record, and the label names none');
      else if (read.length && !cited.some(shows)) fail(`an absence ("none") cites a snapshot or a check or measurement record, not ${[...new Set(read.map((x) => (kinds.get(x) ?? 'a record of no kind')))].join(', ')}`);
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

const readIf = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : null);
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
// The mode's trigger phrases, as shared/hyper.md "Read when" lists them (a test keeps the two equal).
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

const listFile = (f) => fs.readFileSync(f, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const USAGE = [
  'usage: checks.mjs <command> ... (exit 0 clean, 1 a failing check, 2 a usage error; read-only)',
  '  render <file>...',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" render "$RUN/sheets/plan.md"',
  '  labels <file>... --run <run>',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" labels "$RUN/sheets/plan.md" --run "$RUN"',
  '  outward <run> --action <a> [--answer <sheet>/<item>] [--target <t>]',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" outward "$RUN" --action push --answer ship/1',
  '  files --approved <list> (--changed <list> | --repo <dir> --base <sha>) [--dirty-before <list>]',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" files --approved "$RUN/work/approved.txt" --repo "$TREE" --base "$BASE_SHA"',
  '  budget <run>',
  '    e.g. node "$EOS_CORE/tools/run-state/checks.mjs" budget "$RUN"',
].join(String.fromCharCode(10));

function main(argv) {
  const [cmd, ...rest] = argv;
  if (cmd === '--help' || cmd === '-h' || cmd === 'help') { console.log(USAGE); return 0; }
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
    if (cmd === 'outward') {
      const run = rest[0];
      if (!run || run.startsWith('--') || !opt('--action')) { console.error(USAGE); return 2; }
      const a = opt('--action'); const target = opt('--target');
      if (!outwardClass(a, target)) { console.log(`outward: ${a} is not an outward action; nothing to check (a typo? push, pr, comment, reply, resolve, re-request, description, upload, verdict)`); return 0; }
      const entries = readLedger(run).entries; const session = process.env.CLAUDE_CODE_SESSION_ID ?? process.env.CLAUDE_SESSION_ID;
      const p = outwardProblems(entries, a, opt('--answer'), { session, target });
      for (const x of p) console.log(`outward: ${x}`);
      if (!p.length) console.log(`outward clean: ${a}`);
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
