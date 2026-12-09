# Product documents standard

> Load this when you start a product, write or change a PRD, TRD, ADR or orchestration plan, or must decide whether a change needs a document. Parts: [prd](prd.md), [trd-and-adr](trd-and-adr.md), [orchestration](orchestration.md). Not for playbook PRDs under `docs/prd/` (Core's `docs/standards/playbook-prd.md` keeps that). Canonical in the `product` playbook's `references/`, so the installed playbook carries it into any repository. Change class C0.

Documents exist to **guide** work, never to be updated for its own sake. One rule governs the rest: **the unit of change is the requirement row**, and most changes touch no document at all (§4).

## v0 — judged at review

No check runs today: the readiness gates, caps and `INDEX.md` entries are judged by the model (a check built on Core's parser of these documents is proposed). [R-DEL-06] covers changes to this standard. At review: every document names its readiness gate; no fact is written in two documents ([R-SSOT-01]); the skills cite this standard and restate none of it.

## 1. The chain

| Artifact | Answers | Owns | Lifetime | Cap (proposed) |
|---|---|---|---|---|
| `vision.md` | Why this product, for whom, what it never is | Problem, users, principles, product non-goals, the PRD map | Living, changes rarely | 100 lines |
| `PRD-NNN` | What and why for one initiative or context | Problem with evidence, goals, metrics, non-goals, `REQ` rows with acceptance checks | Living while building; `implemented` after | 20 `REQ`; README up to about 100 lines; above 10 `REQ`, 2 to 4 step files of 3 to 10 `REQ`, up to about 80 lines each |
| `TRD-000-architecture` | How, across PRDs | Stack, conventions, shared contracts, cross-cutting decisions | Dated snapshot with status | 250 lines; a folder like the others |
| `TRD-NNN` | How, for one PRD (or a slice of a large one) | Design, ownership map, contracts, alternatives, NFR targets, test strategy | Dated snapshot with status | 300 lines in all; README alone up to about 150, then area files up to about 120 |
| `ADR-NNN` | One hard-to-reverse decision | Context, decision, consequences | Immutable; superseded, never edited | 2 pages |
| `PLAN-NNN.yaml` | Who does what, in what order, in parallel | Tasks, dependencies, owned paths, model tier, status, evidence | Disposable; replanned after the first slice | 1 per TRD |

Caps are limits where a document is split by capability, not targets. Past a cap, split; never trim the evidence a reader needs. (probable: proposed from Cursor's 500-line rule limit and Reforge's 5-6 page PRD, not measured here)

Every PRD and TRD is a folder whose `README.md` is the entry, so a split never moves a link. The split saves an executor about a third of a PRD read and more of a TRD; design and approval read the whole folder, so small documents stay a README alone.

## 2. Layout and loading

```text
docs/product/                   in the target repository
  INDEX.md                      router: one entry per document with `title:` and `topics:` lines
  intake.md                     working notes while the owner narrates; deleted once the PRDs exist
  vision.md
  prds/PRD-NNN-<slug>/README.md  NN-<step>.md
  trds/TRD-000-architecture/README.md
  trds/TRD-NNN-<slug>/README.md  NN-<area>.md
  adr/ADR-NNN-<slug>.md
  plans/PLAN-NNN.yaml
```

- Every file opens with an H1 and one `> Load this when …` line. Find a document by plain-text search of `INDEX.md`, open at most three, read the rest by range (the bootstrap's Loading rule).
- `INDEX.md` lists `README.md` files only; a step or area file is part of its document's entry and does not count toward the three opens.
- Find a requirement by searching `| REQ-003.12 |` in the PRD folder; no `REQ` range index is kept anywhere.
- Once a document is approved its file set is fixed: a new step adds the next `NN`, never a rename. A single-file PRD or TRD from before is read as it is and becomes a folder only when it first needs a second file.
- A document links to another instead of repeating it: a TRD cites `REQ` IDs, never their text.
- Documents follow [R-LANG-01].

## 3. IDs and traceability

`PRD-003` → `REQ-003.12` (the number after the dot is stable and never reused) → TRD section `Satisfies: REQ-003.x` → plan task `satisfies: [REQ-003.12]` → test and commit name the same `REQ` → evidence per task. A requirement retired keeps its ID, marked `retired` with the date. The number belongs to the PRD, not the file: the next ID is the highest in the folder + 1, and a row keeps its file after approval.

## 4. When a change touches a document

| The change | Document work |
|---|---|
| Bug fix, refactor, test, performance inside its target, dependency bump | None. Failing test and commit body ([R-DEL-03]) |
| A requirement's behavior or acceptance check changes | Edit that `REQ` row in the same commit as the code (the rule diff) |
| A new capability inside an existing context | New `REQ` rows in the step file their trigger names (or README "Across steps"); a new step is a new file and one context-map row; a mini-TRD only if the how is unclear |
| A new context, actor or flow with its own cadence | New PRD, then TRD if the gate in [trd-and-adr](trd-and-adr.md#2-when-a-trd-is-worth-writing) says so |
| A shared contract or the architecture changes | The contract file, then the TRD section that points to it; ADR when irreversible |
| A task finishes | The plan's `status` and `evidence`, written by the orchestrator at wave end, never per commit |

**Brake.** Documents and `REQ` rows past about 15 % of a delivery's changed lines stop the delivery for a cut, because past that the documents cost more than the work they guide. **Drift** is read at wave end ([orchestration](orchestration.md) §3.5); no per-commit check, and no check that fails on bookkeeping.

## 5. Statuses

`draft` → `in-review` → `approved` → `implemented`; `superseded` or `retired` at the end. A PRD stays editable; a TRD or ADR that changes materially is replaced by a new one that links the old. **An addition the owner asked for keeps the PRD's status:** the request is the owner's word on that row, and anything added beyond the request is an `assumed` row or an open question, never a reason to lower the status. `approved` is set only on the owner's explicit word about that document's content; a blanket "approve what you propose" covers sheets and document sets, never a document's status. The status lives in the document's README and `INDEX.md` mirrors it; no other document repeats it. The header holds status, owner and approver, and the date of the last review; a document past 6 months without review is marked stale, never silently trusted.

## 6. Where a product is

The documents carry the state, so any session finds the stage from them. Read statuses from `INDEX.md`; when an open question decides the row, read the PRD README only. The first row that matches decides.

| The documents show | Stage |
|---|---|
| No `docs/product/` in the target repository, or only `intake.md` | define (a new product) |
| A PRD in `draft`, or in `in-review` with a blocking open question, or the owner is still narrating | define |
| PRDs ready (`approved`, or `in-review` with the owner's word) and a PRD with no TRD decision | design |
| A TRD `approved` and no finished plan for its skeleton phase | build |
| The skeleton plan finished | built: new narration is an addition (§4); a `next` phase starts design again for it |

A request that names a later stage than this table allows runs the stage the table gives and says what is missing.

## Evidence

Sources read in the 2026-11-16 research (confirmed unless marked): Cagan "Discovery vs. Documentation" (svpg.com, 2021); Reforge, "Evolving PRDs" (2022); Google design docs (Ubl, 2020); Nygard ADRs (2011); Spotify ADR practice (2020); Rust RFC and Kubernetes KEP processes; Böckeler on spec-driven development (martinfowler.com, 2025); Gloaguen et al., arXiv 2602.11988 (context files); Anthropic engineering posts on context engineering, multi-agent systems and long-running harnesses; Cognition and Factory on single-threaded writes and serial execution with targeted parallelism; Spec Kit's `[P]` marker and blocking foundation phase (the attributions behind `orchestration.md` and `trd-and-adr.md` §4). The research notes themselves are not stored in this repository.
