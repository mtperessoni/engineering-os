// layout: what a run folder holds (plan 012; docs/prd/_shared/run-artifacts.md RUN-ART-01..12). Node, no dependencies.
// The one list of run folder names: the ledger tool, the audit, the cockpit and the graders read these constants and keep
// none of their own; layout.test.mjs checks them against the Layout block of the PRD page.
import fs from 'node:fs';
import path from 'node:path';

export const LAYOUT_VERSION = 2; // state.yaml `layout:`; a run without it is pre-contract and its layout is not checked
export const CORE_FILES = ['state.yaml', 'ledger.jsonl', 'intake.md', 'report.md', 'final-message.md'];
export const ROLE_DIRS = ['sheets', 'ship', 'evidence', 'verification', 'subagents'];
export const ROLE_FILES = ['approved-files.txt', 'learning-inbox.md', 'refusals.jsonl'];
export const WORK_DIR = 'work';
// Pre-contract runs (layout 1) also cite these by name; frozen, never extended: a new name goes under a layout folder.
export const LEGACY_DIRS = ['review', 'repro', 'diagnosis'];
export const LEGACY_FILES = ['plan.md', 'review-sheet.md', 'feedback-sheet.md', 'replies.md', 'handoff-sheet.md', 'context-map.md', 'impact-map.md', 'acceptance.md', 'hypotheses.md', 'design-inventory.md'];

const EXCEPTION = /^X-[A-Z]+$/;
export const CLOSED = ['done', 'partial', 'abandoned']; // re-entry starts a new run after any of these (run contract §4); ledger.mjs re-exports it
const KIND = /^[a-z0-9][a-z0-9.-]*$/i;

export const isLayout = (state) => Number(state?.layout) === LAYOUT_VERSION;

/** sheets/<kind>.md for a sheet kind; null for an exception stop (no file); undefined for a value that is no kind. */
export function sheetPath(kind) {
  if (typeof kind !== 'string') return undefined;
  if (EXCEPTION.test(kind)) return null;
  return KIND.test(kind) && !kind.includes('..') ? `sheets/${kind}.md` : undefined;
}

/** Folders and files a gate may cite by name: the layout's, then the frozen pre-contract names. */
export const CITABLE_DIRS = [...ROLE_DIRS, WORK_DIR, ...LEGACY_DIRS];
export const CITABLE_FILES = [...CORE_FILES, ...ROLE_FILES, ...LEGACY_FILES];

const exists = (run, rel) => fs.existsSync(path.join(run, ...rel.split('/')));
const filled = (run, rel) => { try { const s = fs.statSync(path.join(run, ...rel.split('/'))); return s.isFile() && s.size > 0; } catch { return false; } };
const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };

/** Layout errors of a layout run (RUN-ART-01, -04, -05); [] for a pre-contract run. `entries` are ledger lines with `line`. */
export function layoutErrors(run, state, entries) {
  if (!isLayout(state)) return [];
  const errs = [];
  for (const name of fs.readdirSync(run).sort()) {
    if (name.startsWith('.')) continue;
    const dir = isDir(path.join(run, name));
    const ok = dir ? ROLE_DIRS.includes(name) || name === WORK_DIR : CORE_FILES.includes(name) || ROLE_FILES.includes(name);
    if (!ok) errs.push(`${name}${dir ? '/' : ''}: not a core file or role entry; move it under ${WORK_DIR}/ (RUN-ART-01)`);
  }
  // Plan 050: a closed run holds every core file, so the final message is written before the status (shared/dod.md §5).
  if (CLOSED.includes(state?.status)) for (const f of missingCore(run)) errs.push(`${f}: a closed run holds every core file; write it before setting the status (RUN-ART-02)`);
  for (const e of entries) {
    if (e.kind === 'gate' && e.result === 'waiting') {
      if (e.sheet === undefined) { errs.push(`ledger.jsonl:${e.line}: gate ${e.id} waits with no sheet; add sheet: <kind> (RUN-ART-04)`); continue; }
      const p = sheetPath(e.sheet);
      if (p === undefined) errs.push(`ledger.jsonl:${e.line}: gate ${e.id} sheet ${JSON.stringify(e.sheet)} is not a sheet kind (RUN-ART-04)`);
      else if (p && !filled(run, p)) errs.push(`ledger.jsonl:${e.line}: gate ${e.id} waits on sheet ${e.sheet}, but ${p} does not exist or is empty (RUN-ART-04)`);
    }
    if (e.kind === 'side_effect' && e.body !== undefined) {
      const b = String(e.body);
      if (!b.startsWith('ship/') || b.split('/').includes('..')) errs.push(`ledger.jsonl:${e.line}: side_effect body ${b} is not under ship/ (RUN-ART-05)`);
      else if (!filled(run, b)) errs.push(`ledger.jsonl:${e.line}: side_effect body ${b} does not exist or is empty (RUN-ART-05)`);
    }
  }
  return errs;
}

/** The core files a run folder lacks, in CORE_FILES order (RUN-ART-02). */
export const missingCore = (run) => CORE_FILES.filter((f) => !exists(run, f));
