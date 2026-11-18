# Plan 056: the ticket is the source of truth, and every run leaves what audit and learning need

Status: approved by the owner on 2026-11-18 ("implemente as changes e retorne tudo pronto"). Decisions D1 to D5 were not answered: each runs on its recommended option, recorded as **assumed** and reversible. Revised twice: a self-review against the code, then an independent review of 24 findings (`review` below). Size L ([R-DEL-05]): this file carries each slice's design; the combined diff gets one independent review ([R-REV-01]).

Source: the 2026-11-18 audit of 29 bug-resolution runs, kept in the audited project's Vault (`metrics/plan-056/`):
- `audit-A.md`, `audit-B.md`, `audit-C.md`: reproduction fidelity, one section per run;
- `artifact-value.md`: 56 artifact kinds over 51 run folders of every playbook, with their readers;
- `tx.json` and `durations.jsonl`: time per category, from session transcripts and ledgers;
- `scripts/`: the scripts that computed them.

The research on eval-driven development and auto-learning is `research.md` here. Numbers come from those files; this file names no project, ticket or client.

## Why

1. **Fixes for a problem the ticket did not report** (confirmed, `audit-A.md`, `audit-C.md`).
   - Two runs built their fix on another problem. One reproduced on a different screen, which sends a different mutation, and its sheet said "deviations: none". Its assertion was on the request body, not on the ticket's reported result. The other built its test on a premise the environment's data contradicted.
   - Three more shipped partial fixes: hyper took the smallest option, which left a quoted criterion unmet.
   - No gate maps the ticket's steps, preconditions and reported result to the reproduction: G1 checks the failing assertion, never the path. What pushed runs off the ticket:
     - 11 of 20 G1 records rest on interception or a forced condition;
     - the test login could not reach the ticket's tenant in at least 6 runs;
     - investigation briefs carried the hypothesis, the assertion, or write bans the environment map does not hold;
     - hyper's standing yes accepted every deviation, and hyper passes G-REPRO on the static path by rule (`hyper.md` §4);
     - no sheet put a deviation to the owner as its own item.
   - **Prose did not hold.** Both wrong-result runs broke rules that already existed (the hyper pre-flight, exploration first). The fix here is enforced by code, not by more text.
   - **The model.** The wrong-result runs investigated on an older top-tier model (`claude-opus-4-8`) because the playbook named the alias `opus`, and their main thread ran on a lower tier. The 2026-11-17 pinning of exact model IDs fixes the first; this plan lands it.
2. **Writing about the work costs half the time** (probable for the split, confirmed for the counts, `tx.json`, `artifact-value.md`).
   - Main-thread active time is about 47 minutes a run: test runs 26 %, prose with no tool call 25 %, run records 24 %, product-code edits 1 %.
   - The cost is in authored files (169 minutes generating record content, 59 minutes of Vault writes), not in ledger lines (12 minutes).
   - A 2-file fix leaves 70 to 96 record files. Of 2,703 run files (8.6 MB), about 1,440 have no reader.
   - The story is told up to five times per run (found by plan 058).
3. **The learning loop is write-only** (confirmed, `artifact-value.md`). 502 lessons were written to inboxes over 11 days, and none reached `learnings/`, a rule or an eval case. Every eval case came from a run-audit finding. Lessons a run writes about itself also confabulate (`research.md` §1.2, L5).

## Owner's answers (2026-11-18)

- O1. The ticket is the source of truth and is followed strictly; nothing is loosened.
  - **Bug:** the reproduction performs exactly the ticket's reported steps, under its preconditions, and shows its reported result, through an e2e in the UI or an e2e script against the API.
  - **Feature:** every acceptance criterion is met as written, and the layout matches the linked Figma frame.
  - **When the run cannot do this:** it stops and asks, also under hyper.
- O2. Runs may create test data on the test environment and change the data they created. Existing data the ticket does not name stays untouched.
  - Settings, roles, feature flags, tenant configuration and irreversible writes stay a safety net ([R-SAFE-01]): each needs the owner's yes.
  - Created data is named so it can be found later (the run's subject in a name field), and is listed in G1.
- O3. When the run's identity lacks the ticket's tenant, role or data, the run asks for access or clarification; it never substitutes another.
- O4. Order: bug-resolution fidelity, records, the learning loop, feature-development.
- O5. Base rule for every playbook: each run produces the artifacts that are used to audit, learn and improve the flow.

**What O1 and O3 cost.** Most audited reproductions substituted a tenant, a role or the data, so at first most bug runs will ask the owner something.
- **Asked once:** the question comes at the pre-flight, with the fidelity items first.
- **Answers kept:** an answer that grants lasting access is written to the project's environment map by the session of that project (`shared/knowledge.md`), so the next run does not ask again.
- **Measured:** questions per run is a metric (slice 2a).

## Decisions (assumed: the recommended option, reversible)

- D1. **Where the base rule lives.** A new core rule R-ART-02 (three lines), plus one run-contract section, "What a run authors and what is derived", holding one table: per playbook, the source of its items and the proof each needs. *Assumed.*
- D2. **R-LEARN-01.** A run writes no lessons. `log.mjs note` takes an optional `--candidate`, linked to evidence, when a gate failed, a deviation was taken or the owner corrected the run. Lessons, failure labels and cases come from the run audit against one persistent `taxonomy.md`. *Assumed; the owner's rule.*
- D3. **The 502 inbox lessons.** No `inbox.md` is moved or edited (other projects' Vaults are outside this session, [R-PROJ-01]): runs stop writing lessons there, and run-audit reads the existing `inbox.md` files as archived input. *Owner's clarification, 2026-11-18.*
- D4. **Forced conditions.** A forced condition may pass G1 only when the ticket reports it as a precondition (a `PRE` item, for example "when the API answers 503"). Otherwise it serves the diagnosis only. *Assumed.*
- D5. **The fidelity judge.**
  - **What it is:** an independent read-only subagent at G1 (not at the go-ahead, so P2 never diagnoses on a bad reproduction). It reads the ticket's `STEP` and `OBS` quotes beside the whole reproduction spec and answers, per item, whether the spec performs it.
  - **On a fail:** a question to the owner (at once under hyper too), never a silent block. Its verdicts and the owner's answers are kept as its calibration set.
  - **Rules it amends:** R-AGT-01, which gains "the bug-resolution fidelity judge", and `p0-start.md`'s dispatch count. *Assumed; the owner's rule.*

## Slices

Every slice follows `docs/standards/evaluation/eval-driven-development.md` §2: its case is recorded red before the change ([R-TEST-01]), and it is replayed on recorded runs where it reads run records. Text tests that assert the old behaviour are changed with the rule they test, never loosened silently ([R-TEST-03]): each change is named in the slice's commit message.

**"Owner answer"** in every slice: an `answer` line without `assumed: true`. A standing answer (an evaluation run's standing paragraph, `shared/sheets.md` §5a (b)) counts; hyper's assumed pass never does.

### Slice 1a: fidelity records and their code checks (bug-resolution)

- **Items.** `p0-start.md` step 4 adds an Items table to `intake.md`, one row per item: `ID`, `kind`, the quote verbatim, its source (ticket field or comment).
  - Kinds: `PRE` preconditions (environment, tenant, role, data, flag, build, and the screen or endpoint where the steps start); `STEP` the reported steps in order; `OBS` the reported result; `AC` the expected behaviour; `ATT` attachments.
  - A ticket from product-ticket maps its ten Reproduction keys: Steps to `STEP`; Actual to `OBS`; Expected to `AC`; Environment, Role, Tenant, Flags, Build and Where to `PRE`; Evidence to `ATT`.
  - A `PRE` the ticket leaves unknown is a pre-flight question, never a default.
- **Pre-flight** (`p1-reproduce.md` step 8): fidelity items are asked first, in one batch, inside the existing cap of 5 items per question. The rest follow in the next batch if needed. The items asked are:
  - each `PRE` the run's identity or data cannot meet (O3);
  - each unclear `STEP`;
  - the data to create (O2).
- **Test data at G-PRE.** The run finds or creates (O2) the record each `PRE` names before the spec is written. Plan 057's replay of the worst run spent 9 of 32 e2e commands on the harness, 7 of them on test data.
- **G1 record** (`evidence-records.md` §1) gains a Coverage table, one row per `PRE`, `STEP` and `OBS` item:
  - `STEP`: the spec line that performs it (`file:line`);
  - `OBS`: the assertion line, and "matches the ticket's actual: yes";
  - `PRE`: the value the run used. A different value cites the owner answer line that accepted it.
  - A row that cannot be filled is a fidelity gap.
- **Code check** `checks.mjs g1 <run>`. It fails when:
  - an item of the intake's Items table lacks a row;
  - a `STEP` or `OBS` row cites a line missing from the spec in `evidence/repro/`;
  - the `OBS` row does not say "yes";
  - a `PRE` row's value differs from the intake quote without an owner answer;
  - the record shows a forced condition that is not a `PRE` item (D4).
- **Enforced by the ledger.** As `g4Refusal` already refuses a G4 pass, `ledger.mjs append` refuses:
  - a G1 `pass` while `checks.mjs g1` fails;
  - a G2 `pass` without a G1 pass or an owner answer on G-REPRO.
- **Methods** (`reproduction.md`): the method table keeps e2e in the UI and the scripted API e2e. Lines that change:
  - the interception rows and "Missing or slow data ... never hunt for a record" (`reproduction.md:20`, `:28`) go;
  - the §4 ceiling's fallback becomes G-REPRO;
  - the write rule at `:49` becomes O2's policy.
  - A forced condition follows D4.
- **G-REPRO** (`p1-reproduce.md` step 11): option B (accept a static diagnosis) stays, labelled "a deviation from the ticket you take knowingly". `hyper.md` §4 no longer passes G-REPRO; it stops. `p3-go-ahead.md:8`'s hyper auto-accept of a static or circular cause also goes (agreed with plan 057, which owns P3).
- **Hyper stops** (`hyper.md` §4, `p3-go-ahead.md`'s E-S15-hyper list):
  - a fidelity gap;
  - a judge fail;
  - an option that leaves a quoted `AC` unmet (the partial fixes; agreed with plan 057).
- **Investigation brief** (`assets/investigate-brief.md`): "Settled inputs" may hold only what the pre-flight answers and the environment map state; it holds no hypothesis, assertion or expected cause. `checks.mjs brief <file>` fails on a line outside the template's slots that names a cause, an assertion or a ban the map lacks.
- **Go-ahead sheet** (`assets/go-ahead.md`): a Fidelity line per item, plus each deviation with its owner answer line.
- **Model pinning:** the 2026-11-17 change lands here. It uses the exact IDs `claude-opus-5-5` for the investigation, the reviewer and feature-development's map, and `claude-sonnet-5-5` for the executor, with its text test updated.
- **Graders (red first):**
  - `checks.test.mjs` cases: a missing row, a missing line, an `OBS` without "yes", a substituted `PRE` without an answer, a non-`PRE` forced condition. Each is red with the check stubbed and green after.
  - A ledger test: a G1 pass refused while the check fails.
  - Text tests: hyper no longer passes G-REPRO; the brief rule holds.
  - A replay of `checks.mjs g1` on recorded G1 records (built from `audit-A.md`'s wrong-screen run and three faithful runs, as fixtures with no client name).
- **Files:**
  - `playbooks/bug-resolution/` (P0, P1, `reproduction.md`, `evidence-records.md`, `assets/go-ahead.md`, `assets/investigate-brief.md`, `SKILL.md` if it states G1's predicate);
  - `_shared/hyper.md`;
  - `p3-go-ahead.md` (two bullets, agreed with 057);
  - `tools/run-state/checks.mjs`, `ledger.mjs` and their tests;
  - `tools/playbooks/` text tests;
  - `agents/*.md` (model IDs).
- **Estimate:** 150 minutes.

### Slice 1b: the fidelity judge

- An `eos-reviewer` dispatch at G1, from a new `assets/fidelity-judge-brief.md`. It receives:
  - the Items table;
  - the spec file;
  - the exploration record.

  It returns one line per `STEP` and `OBS`: `performed | not performed | unclear`, quoting the ticket and the spec. Its verdict file is `subagents/fidelity-judge.md`.
- `not performed` or `unclear` becomes a G1 question to the owner; it never passes on its own. Verdicts and answers are appended to the project's `metrics/evals/fidelity-judge.jsonl` as the calibration set.
- R-AGT-01 and `p0-start.md`'s dispatch count are amended (D5).
- **Graders:** a text test for the dispatch and its stop. A three-trial judge case: one hard positive (the wrong-screen run), and hard negatives from faithful runs that substituted only what the owner accepted. Recorded as an eval case under `evals/`.
- **Estimate:** 60 minutes.

### Slice 2a: facts derived, nothing removed

- `tools/eval/collect.mjs` already joins runs to sessions and computes phases, active minutes and owner turns. It is extended rather than duplicated: one line per closed run in the project's `metrics/runs/<yyyy-mm>.jsonl`, with:
  - the models actually used (main thread and each dispatch);
  - owner turns and owner corrections;
  - fidelity questions;
  - G1 coverage counts;
  - test runs red and green in order;
  - authored record files;
  - active minutes on run records versus product code;
  - a flag when `state.yaml` disagrees with the last session.
- **An authored record file:** a file under the run folder that a tool did not write.
- It runs from `log.mjs note`, which every run already calls at its close; the Finish session is joined at its SessionEnd digest.
- **Graders:** replayed on the audited runs, the line reproduces this audit's numbers within 10 % (records share, files per run, models).
- **Estimate:** 120 minutes.

### Slice 2b: cut what has no reader (each kind with its reader and replacement)

| Kind | Reader today | Change |
|---|---|---|
| `work/*-lines.appended-N.txt`, `subagents/*-lines.appended-N.txt` | none (the lines are in the ledger) | not kept after append; `ledger.mjs append --batch` deletes the file it appended |
| unappended `*-lines.txt`, `subagents/*-id.txt`, subagent reports | `resume.md:18,22`, `p1-reproduce.md:22` | kept |
| per-check `evidence/E-*.md` notes | `validate` (exists and is not empty) | written only when the note backs a `confirmed` claim the ledger cites; otherwise the evidence line carries the claim and the command, and its artifact is the transcript's digest |
| saved test outputs in `evidence/` | G1 and G4 read the reproduction's output | kept for the reproduction and the final regression run only |
| `step` line `summary` | `story.mjs:175`, `cockpit/progress.mjs:256` | kept |
| `step` line `model`, `minutes` | `collect.mjs` reads models from the digest | no longer asked; the digest is the source |
| `report.md`, `final-message.md` | `layout.mjs`, `collect.mjs:323`, cockpit `runs.mjs:113` | kept; the story is written in `final-message.md` only, `report.md` holds the diagnosis and the proof table and points to it |
| `sheets/ship.md`, `ship/ticket-comment.md`, `evidence/final.md` | the owner, the host, `checks.mjs g4` | each holds only its own part (the decisions, the outward text, the proof rows); none retells the story |
| `prune.mjs`'s `merged` class | it deletes `evidence/` and repro specs | it keeps `evidence/G1.md` and `evidence/repro/` (the coverage citations and the judge's calibration input) |

- **Graders:**
  - `lean-records.test.mjs` cases for each change;
  - `prune` keeps G1 and repro;
  - a small-fix fixture run validates with at most 15 authored record files.
- **Estimate:** 120 minutes.

### Slice 3: learning at the audit

- One persistent `taxonomy.md` per project's Vault, read and written by run-audit: category, definition, near-miss, counts per audit, linked cases. Its seed is this audit's categories: wrong screen, substituted precondition, circular forced input, pre-solved brief, smallest-option fix under hyper.
- Case drafts carry their source run, session and component versions.
- run-audit labels failures against the taxonomy (the owner reads three runs first) and turns each picked category into one red case. A lesson is promoted only as a pointer to a case or a check. A category not seen in 3 audits is proposed for retirement.
- R-LEARN-01 changes per D2. G-LEARN in `dod.md` becomes the optional candidate; `kpi.mjs` and `log.mjs --lesson` follow, and the inboxes stay as D3 says.
- **The nudge, with no schedule:** `log.mjs note` prints one line when 10 runs closed since the last run audit: "10 runs since the last audit: run /run-audit?".
- **Graders:**
  - text tests: R-LEARN-01 and `dod.md` agree, and no playbook asks for a lesson;
  - a `log.mjs` test: the nudge;
  - a run-audit text test: the taxonomy is read and written.
- **Files:** `rules/core.md`, `playbooks/_shared/dod.md`, `playbooks/run-audit/`, `tools/run-log/log.mjs`, `tools/run-state/kpi.mjs`, their tests.
- **Estimate:** 120 minutes.

### Slice 4: the base rule for every playbook

- R-ART-02 in `rules/core.md`: "A run authors judgments (items, decisions, proofs, owner answers); tools derive facts (time, models, commands, commits). Every playbook names its items and the proof each needs (run contract §4c)."
- The run-contract section §4c holds the table. Each playbook's item source:
  - bug-resolution: the ticket's items;
  - feature-development: the ticket's acceptance criteria, design links and `## Test data`;
  - ticket-tester: its plan items;
  - pr-feedback: each review comment;
  - pr-review: each finding;
  - product: the narration's requirements;
  - doc-audit and alert-resolution: their findings.

  Proof kinds follow `ac-verify.md` §1.
- Only the playbook lines that contradict §4c change. Net bytes of `playbooks/` and `rules/` together go down, counted over both so text cannot just move.
- **Graders:**
  - a text test: every playbook named in §4c exists, and every playbook is named;
  - the byte test;
  - a text test: no playbook writes a record kind 2b dropped.
- **Estimate:** 90 minutes.

### Slice 5: feature-development as written

- First, the 6 recorded feature-development runs are read for the same deviations. The slice is cut to what they show.
  - **What they show (read 2026-11-18):** 3 of 6 intakes condensed or rewrote the ACs instead of copying them. 3 of 5 AC matrices closed as met an AC proved only through a proxy (unit only, an event posted instead of the real control, an intercepted call, code reading). Of 3 runs with a Figma frame, 1 compared a capture (and passed a size difference on its own tolerance), 1 analysed the frame but compared no capture, 1 built with the design binding blocked and never asked for it.
  - **Cut:** nothing; each change below answers one of these.
- Then (on top of plan 057's intake clause):
  - acceptance criteria are copied verbatim as `AC` items, each with its `## Test data` line as precondition;
  - a proof through another flow keeps its item open, and only an owner answer closes it (`ac-verify.md` §3 "Proxy flows": from `probable` to "open until answered");
  - when the ticket links a Figma frame, a capture compared with the frame is required. The Figma binding is a pre-flight item and signs in with the work account ([R-ACCT-01]);
  - each visual difference is a numbered question.
- **Graders:** text tests on the feature intake, the proxy-flow rule and the Figma pre-flight item.
- **Files:** `playbooks/feature-development/` and `_shared/ac-verify.md` §1 and §3. Plan 057's §2 harness bullet is left as it is.
- **Estimate:** 90 minutes.

**Total:** about 750 minutes over seven slices, run as two waves of two executors in their own worktrees ([R-AGT-01]): wave 1 is 1a with 1b, and 2a; wave 2 is 2b with 4, and 3 with 5. One combined review follows.

## Out of scope

- The project's environment map, which lives in the audited project's Vault (R-PROJ-01). A session opened there records:
  - O2's write policy;
  - the access the owner grants;
  - the removal of its offline default for the backend (`audit-B.md`).
- Closing the 14 run folders whose state is stale: a housekeeping pass on the owner's word. Slice 2a only flags them.
- Planning-to-execution speed (plan 057) and agent-loop standards (plan 058).
- A lighter route for small fixes, revisited after 2b is measured.
- Any hook or schedule, and a hosted tracing platform.

## Done when

1. **Fidelity enforced:** `ledger.mjs append` refuses a G1 pass whose coverage fails, and the replayed wrong-screen record fails `checks.mjs g1` while three faithful records pass. Evidence: test output.
2. **Hyper stops:** under hyper, G-REPRO, a fidelity gap, a judge fail and an option leaving a quoted AC unmet all stop. Evidence: text tests.
3. **Derived and leaner:** `collect.mjs` writes the per-run line, which reproduces this audit's numbers within 10 %, and a small-fix fixture validates with at most 15 authored record files. Evidence: test output.
4. **Learning closes at the audit:** R-LEARN-01, `dod.md` and run-audit agree on candidates and the taxonomy, and net bytes of `playbooks/` plus `rules/` went down. Evidence: text tests and the byte count.

Watched by the next run audit, over at least 8 new bug runs (not a gate of this plan):
- zero fixes for a problem the ticket did not report;
- zero deviations from the ticket without an owner answer;
- run records under 15 % of main-thread active minutes;
- fidelity questions per run falling.

## Coordination

- `engineering-os-1e` ran plan 057 (`changes/057-plan-to-execution-speed/`, on main at `72b697f`). This plan owns ticket intake, reproduction and acceptance-criteria fidelity and the records; 057 owns bug-resolution P3 and P4, feature-development Map, Plan and Build, and their briefs. What this plan builds on, or changes in 057's area:
  - 057's `p1-reproduce.md` ceiling bullet and feature-development intake clause.
  - 057's e2e run budget, which was removed at the owner's request on 2026-11-18. Its test block in `bug-resolution-skill.test.mjs` stays deleted.
  - Two bullets in `p3-go-ahead.md`, agreed with 057 before the edit.

  Neither plan edits `run-contract.md` or the fix brief without messaging the other first.
- `engineering-os-8e` runs plan 058 (`changes/058-agent-loops/`). It touches no records, and edits pr-feedback's Review and Ship and adds `_shared/watch.md` with this plan's agreement.
- Work happens in worktrees from main; commits are made by explicit path. The main checkout's uncommitted model-ID lines are the same change slice 1a lands; they are left for the owner's tree to reconcile at landing.

## Review (independent, 2026-11-18; 24 findings, all taken)

- **C1, enforcement by code:** see 1a, the `checks.mjs g1` check and the ledger refusal.
- **H1, partial fixes under hyper:** see 1a, "an option that leaves a quoted AC unmet" stops.
- **H2, hyper and P3 contradicting O1:** both named in 1a.
- **H3, the `OBS` row:** added.
- **H4, `PRE` checked in code:** see 1a, which compares the value used against the quote.
- **H5, the judge's dispatch needs a rule change:** D5 amends R-AGT-01.
- **H6, "owner answer" defined:** see the definition before slice 1a.
- **H7, 2b's readers:** 2b's table lists each kind with its reader.
- **H8, O2 against R-SAFE-01:** O2 now excludes settings, roles, flags, tenant configuration and irreversible writes.
- **M1, the model fact corrected:** the pinning lands in 1a.
- **M2, the environment map:** out of scope, done in the project's own session.
- **M3, the conflicting lines named:** `reproduction.md:20`, `:28`, `:49` in 1a.
- **M4, the product-ticket mapping:** ten keys, `Where` included, and an unknown `PRE` becomes a question.
- **M5, the judge's timing and graders:** the judge runs at G1, with hard negatives.
- **M6, 2a builds on `collect.mjs`:** extended, not duplicated.
- **M7, `prune.mjs`:** it keeps the evidence and the specs (2b).
- **M8, done-when:** four checkable items; the rest is watched by the next audit.
- **M9, the estimate:** slice 1 is split into 1a and 1b, and the total is 750 minutes.
- **M10, slice 3's files:** they now include `dod.md`, `kpi.mjs`, `log.mjs`, and the nudge.
- **L1, bytes:** counted over `playbooks/` and `rules/` together.
- **L2, the counting scripts:** saved.
- **L3, the 11-day caveat:** stated.
- **L4, created data:** it is named.
- **L5, Figma signs in with the work account:** in slice 5.
