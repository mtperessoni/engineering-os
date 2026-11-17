---
name: product
description: >-
  Use when the owner narrates a product or more of one, asks what comes next on it, wants its technical design or its build: "vou te contar o produto", "e agora?", "implemente o PRD-001". Do not use when the subject is a ticket or a defect in existing code (feature-development, bug-resolution).
compatibility: "Needs a shell, git and Node; works in the project's own repository; no tracker and no PR host."
metadata:
  eos-kind: "playbook"
  eos-version: "0.3.0"
  eos-maturity: "draft"
  eos-origin: "Owner request 2026-11-16 (plan 053): a new product has no way from a narration to documents to built code; baseline eval, 10 cases: without the playbook 49.1 % of the assertions held (PRDs with no metrics, a contradiction resolved on the owner's behalf, a full TRD for a one-line PRD, a prose plan with no model or dependency per task, no independent review, 24 files written before any choice of where to start)."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-16"
---

# product

This playbook ignores `--hyper` (`shared/hyper.md` §1): the owner approves the decomposition, each document's content and each plan, and a blanket yes never approves a document. Say so in one line and run as usual.

From the owner's narration to built code, in the project's own repository. The documents (vision, PRDs, TRDs, ADRs, plans) are written to the target repository's `docs/product/`, never to the Vault; the Vault holds only the project's registration and the run note. The documents carry the state, so this playbook keeps no run folder: running it again, in any session, finds where the product is. Formats, limits and gates are in `references/product-docs.md` and its parts; this file only sequences. Rules are cited by ID and never restated.

**Never:**
- put architecture, tasks, delivery dates or file names in a PRD, or invent intent (an unsupported claim is marked `assumed`);
- write a PRD for work nobody will start, or any document before the owner answers the decomposition sheet (G1.9);
- set a PRD, TRD or ADR to `approved` yourself: approval is the owner's word on that document's content, never a blanket yes ([R-SCOPE-01]);
- dispatch an executor before the plan sheet is answered (G3.1), let two tasks of one wave own the same path, or let a worker change a frozen contract;
- set a task `done` without running its acceptance command, or remove a worktree ([R-OPS-01]);
- commit, push or open a PR unless the owner asks ([R-OUT-01], [R-GIT-01]).

**Done means:** each stage ends with a table (documents and their statuses, or each `REQ` with its task and evidence) and names the next stage. **Owner supplies:** the narration, the answers on each sheet, and the approval of each document's content.

Each phase's steps are in a phase file, read when the phase starts; the last column is what the main thread reads on entry.

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| S0 Where the product is | the project, the stage | none | read at entry: `shared/run-contract.md §5` (start), `references/phases/s0-start.md` (start), `references/product-docs.md` |
| P1 Define | notes, vision, PRDs | G1.9 human | read at entry: `references/phases/p1-define.md`, `references/prd.md`, `assets/decomposition-sheet.md` |
| P2 Design | TRDs, ADRs | G2.1 human | read at entry: `references/phases/p2-design.md`, `references/trd-and-adr.md` |
| P3 Build | a plan, then waves of executors | G3.1 human | read at entry: `references/phases/p3-build.md`, `references/orchestration.md`, `assets/plan-sheet.md` |
| Finish | lessons, the run note | none | nothing beyond this file |

## S0 Where the product is

Read `shared/run-contract.md` first, only its §5, for its gates and outward-action rule; this playbook keeps no run folder. Read `references/phases/s0-start.md` when the run starts.

0. Contract
1. Project
2. Where the product is, and what the owner said

## P1 Define (G1.9)

Read `references/phases/p1-define.md` when step 3 is next.

3. Listen and take notes
4. Organize, and the decomposition sheet (G1.9)
5. Write the documents
6. Close the gaps and hand back

## P2 Design (G2.1)

Read `references/phases/p2-design.md` when step 7 is next.

7. Gate and document set
8. Architecture first, then one TRD per PRD
9. Independent review, hand back (G2.1)

## P3 Build (G3.1)

Read `references/phases/p3-build.md` when step 10 is next.

10. Gate and size
11. Plan, coverage check, plan sheet (G3.1)
12. Foundation, then waves
13. Slice end and hand back

## Finish

14. Lessons and run note ([R-LEARN-01]). When a stage's hand-back ends the session's work, or the owner says the session is closed, write at most three lessons to the project's Vault `inbox.md`, then one run note: `node "$EOS_CORE/tools/run-log/log.mjs" note --subject <the product's slug> --result ok|partial --title "<the work, in a few words>" --did "<what it achieved>" --left "<what remains>" --wrong "<what went wrong>"`. `partial` while a later stage is left.

## Progress line

`product · <stage> · done <n>/<m> · left <what> · ETA <min> · spend <min>`, at each gate and after 15 minutes with no owner turn ([R-PROG-01]).

## Exits

- **No project and the owner does not register it**: stop; no project, no scope ([R-PROJ-01]).
- **Narration cannot be understood**: ask one short question before taking notes ([R-ASK-01]).
- **A request names a later stage than the documents allow**: say what is missing and run the stage that is ready; never skip a gate.
- **Context past about 100k tokens**: suggest a fresh session at the next stage end; the documents carry the state, so `/product` again resumes ([R-CTX-01]).
- **A blocker only the owner can clear** (a contract change, an access, a decision): ask at once, numbered, with a recommendation ([R-ASK-01]).
