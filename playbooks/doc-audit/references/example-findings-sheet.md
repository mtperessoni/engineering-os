# Example: a filled findings sheet

Read when: you write the first findings sheet of a session (step 10). The repository is fictional: a small recipe app whose `docs/` holds an index, a release procedure and two decision records, plus one skill bundle under `skills/plating/`. The owner typed: "audit the docs and the plating skill, nothing else". Note what makes it good: every fact and finding says where it is and how sure it is, every failed check is on an item or a No-fix row, one item covers one fix even when it closes several findings, the rule change shows today against proposed, the false positive becomes an allowlist row instead of disappearing, and the choices tell the owner exactly how to answer.

---

# Doc audit: docs/ and skills/plating/

Run: 2026-03-02-doc-audit-docs-plating-r1. Written in English; the owner gets a short summary in the owner's language. Nothing has been changed yet: each item below is fixed only on your answer.

## Facts

Every line ends with its label (contract §7).

- Scope: `docs/`, `skills/plating/` (9 documents). Out of scope: `docs/archive/` (not named) (confirmed, E-S0).
- Mechanical pass: 9 files, 4 error, 6 warn, 1 info; term check ran, tracked files only; working-tree term check over 1 changed file: no hit (confirmed, E-P1).
- Triage: 9 true, 1 false positive, 0 intended (confirmed, E-P1).
- Judgment pass: 5 documents read (3 with findings, 2 clean); 4 failures: 3 on items, 1 in No fix (confirmed, E-P2).
- Defaults taken:
  - scope `docs/` read as "the docs" without the archive, because the owner named no subfolder (confirmed, E-S0);
  - the S0 load cap left at the checker's default (context-loading §1), because no line in the request changes it (confirmed, E-S0).

## Per document

| Document | (a) rules | (b) process | (c) signal | Findings | Verdict |
|---|---|---|---|---|---|
| docs/release.md | 4 | 3 | 4 | link, J-01, J-10 | fix |
| docs/decisions/ADR-0002-cache.md | 4 | n/a | 5 | adr-status, J-07 | fix |
| docs/INDEX.md | 5 | n/a | 5 | adr-status | fix |
| skills/plating/SKILL.md | 5 | 5 | 5 | pointer | fix |
| skills/plating/references/garnish.md | 5 | n/a | 2 | pointer, J-04 | cut |

Mechanical only (not read): `docs/glossary.md`, `docs/decisions/ADR-0001-storage.md`, `skills/plating/assets/plate-card.md`, `skills/plating/references/sauces.md`.

## Items

Answer each item by its number and a letter: A fix as proposed · B fix with your edits (say them) · C leave it, report only · D false positive, add the allowlist row.

### 1. High · The release procedure has no path for a failed smoke test

- Findings: J-01 at docs/release.md:14, element 7 missing: step 4 says "run the smoke test, then tag" and nothing says what happens when it fails (confirmed, E-P2).
- Why it matters: an agent following it tags a broken build, because the only written branch is the passing one.
- Proposed fix: add to step 4: "On a failure, do not tag; follow step 7." Step 7 at docs/release.md:27 is the path the document already gives for a failed build ("stop the release and open a defect"), so the fix invents nothing; had no document named a path, this would be a No-fix row for the owner.
- Touches: docs/release.md. Estimate: 3 min.
- Class: plain edit.

### 2. High · ADR-0002 says "proposed" while the index and the code treat it as decided

- Findings: adr-status at docs/INDEX.md:9 (the row calls ADR-0002 "the cache decision in force"); J-07 at docs/decisions/ADR-0002-cache.md:5, status `proposed`, while the cache it describes shipped in commit `4e1c2aa` named by the plan's log (confirmed, E-P1, E-P2).
- Why it matters: a reader asking "is the cache settled?" gets two answers.
- Proposed fix: set the status line to `accepted 2026-02-11 (4e1c2aa)`.
- Touches: docs/decisions/ADR-0002-cache.md. Estimate: 2 min.
- Class: rule or standard change ([R-DEL-06]).
- Today: "**Status:** proposed" / Proposed: "**Status:** accepted 2026-02-11 (4e1c2aa)"

### 3. Medium · Three links still point to the old deploy page

- Findings: link at docs/release.md:8, :22 and :31, target `deploy.md`, renamed to `deployment.md` (confirmed, E-P1).
- Why it matters: step 2 of the release sends the reader to a file that does not exist.
- Proposed fix: change the three targets to `deployment.md`.
- Touches: docs/release.md. Estimate: 2 min.
- Class: plain edit.

### 4. Low · garnish.md is an orphan made of history notes

- Findings: pointer at skills/plating/references/garnish.md:1, orphan (confirmed, E-P1); J-04 at :3-:12, a narration of how the garnish rules changed in 2025, which no step reads (probable, E-P2).
- Why it matters: it costs nothing today, but the next editor will think a step needs it.
- Proposed fix: delete the file.
- Touches: skills/plating/references/garnish.md. Estimate: 1 min.
- Class: plain edit.

### 5. Low · `bake.sh` flagged as missing is a tool of the build image

- Findings: tool at docs/release.md:17, `bake.sh` is not under tools/ (false positive: the script lives in the build image, which the release step names on the same line; confirmed, E-P1).
- Why it matters: without the row, every later audit reports it again.
- Proposed fix: add the allowlist row.
- Touches: tools/doc-audit/allow.tsv. Estimate: 1 min.
- Class: plain edit.
- Allowlist row: `tool<TAB>docs/release.md<TAB>bake.sh`

## No fix

- J-10 at docs/release.md:20: step 6 says "notify the channel" without naming it; no fix: only the owner knows which channel, so no fix can be worded as written (probable, E-P2).

## Not checked

- `docs/archive/`: not run: out of scope (confirmed, E-S0).
- The term check covers tracked files only; `docs/release-notes-draft.md` is untracked and was checked by the working-tree term check and by reading (confirmed, E-P1).

## Choices

1. Answer the items (for example "1A 2A 3A 4C 5D"); I fix only those, then rerun the checker. Recommended: 1A, 2A and 3A, since they change what a release run does; 4 and 5 are housekeeping.
2. Fix every High item as proposed (1 and 2) and leave the rest open.
3. Stop here: the sheet and the report stay in the run folder, nothing changes.
4. Commit, for the fixes of choice 1 or 2: A) one commit per item, message in a file B) leave them uncommitted in the working tree (default when unanswered). Recommended: B, because the request asked for an audit and fixes, not a commit.
