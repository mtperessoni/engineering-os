# PRD standard

> Load this when you write, review or split a PRD, decide how many a product needs, or write requirement rows. Part of [product-docs](product-docs.md).

A PRD fixes the **problem and the outcome**, not the build. It answers "should we build this, and what must be true when we have?". The how belongs to the TRD. (confirmed: HashiCorp, Intercom, Google design docs, ProductPlan all draw this line; Productboard and Aha! dissent and put the solution in the PRD.)

## 1. How many PRDs

There is no product-level PRD that keeps growing. The product level is `vision.md` (principles that rarely change). Below it:

| Signal | Decision |
|---|---|
| One journey with several steps | One PRD, one section per step, while it stays under the cap below |
| Capabilities that can be released and verified on their own, even for one actor (a catalog, then progress tracking, then statistics) | One PRD each: every PRD stays small and the build can run them in parallel |
| Two flows with different actors, triggers or release cadence | Two PRDs |
| A module with its own users or consumers | Its own PRD |
| Admin or configuration that governs another flow | A section of that PRD, its own PRD only with its own journey |
| A PRD that would pass its cap ([product-docs](product-docs.md) §1) | Split by capability before writing it; the split is proposed to the owner on the sheet, with the expected `REQ` count and files per PRD |
| A small feature inside an existing context | No PRD: new `REQ` rows ([product-docs §4](product-docs.md#4-when-a-change-touches-a-document)) |

A capability that ships on its own is a PRD; a step of its journey is a file inside it. A file never stands in for a PRD split: more step files than the cap allows means two PRDs.

A first release is the **walking skeleton**: the smallest set of PRDs and `REQ` that works end to end. Later PRDs are added as needed; nothing is written for work nobody will start.

**At scale.** When the owner narrates many capabilities, cluster them into contexts first, estimate the `REQ` of each cluster, and write PRDs only for the first release. Later contexts stay on the `vision.md` PRD map as `planned`, one line each, with no PRD file. A first release that would need more than about 4 PRDs is cut down before any PRD is written: keep only the contexts without which the end-to-end path breaks. The grouping is the skill's job; ask the owner only when two groupings are close. (confirmed: Patton; Shape Up keeps no backlog; BMAD writes a PRD only when more than one person must agree or more than one epic must not diverge)

## 2. What a PRD holds

`README.md` holds every section below; the `REQ` rows sit in it up to the README cap of product-docs §1, then in one file per journey step (§3).

| Section | Required | Notes |
|---|---|---|
| Header | yes | status, owner, approver, date, links to `vision.md` and its TRD |
| Problem and evidence | yes | one or two sentences that stand alone, then what supports them; a claim without evidence is marked `assumed` |
| Users and scenarios | yes | who triggers, who operates; the journey in steps |
| Goals and metrics | yes | each goal measurable: a number, a threshold or an observable state |
| Non-goals | yes | things that could reasonably be goals and are deliberately excluded, each with its reason; not negated goals ("must not crash") |
| Requirements | yes | the `REQ` table of §3 |
| Across steps | when split | rows with no single-step trigger, at most about 5 |
| Context map | when split | file, journey step, load when |
| Open questions | yes, may be empty | each cites its `REQ`, only in the README; question, owner (a person, never a document), due, adopted default (a value, never "decide later"); a question about how to build belongs to the TRD, not here |
| Decision log | yes | dated one-liners; why a requirement changed, never what the diff already shows |
| Risks and assumptions | when they exist | |
| Dependencies | when they exist | other PRDs, external systems |

Disputed in the sources and left out unless the owner asks: priority per requirement (use the `phase` column instead), user stories as a section (the scenarios carry them), pixel-level UI, rollout and go-to-market detail.

## 3. Requirement rows

`| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |`

- **Home of a row**: the journey step its EARS trigger names; no single trigger means README "Across steps". Merge a step below the step-file minimum of product-docs §1 into its neighbour. When a README-only PRD would pass its README cap, the new rows go to a new step file `01-<step>.md` (a context-map row is added) and the existing rows stay in the README: rows never move between files after approval.
- **ID** `REQ-<prd>.<n>`, stable, never reused, one behavior per row (singular).
- **EARS** keeps each row in one sentence: `When <trigger>, the <system> shall <response>`; `While <state>, …`; `If <unwanted condition>, then the <system> shall <response>`; `Where <feature included>, …`; plain `The <system> shall …` for always-true. (confirmed: Mavin, Rolls-Royce 2009; Kiro uses it)
- **Acceptance check**: a command, a test name or a Given/When/Then scenario an agent can run or a person can verify. A row with no check is not ready.
- **Phase**: `skeleton`, `next` or `later`. A requirement lower than the current phase moves to a later phase instead of being ranked.
- **Evidence**: the user research, data or decision behind it, or `assumed`.
- Keep out: tasks, dates, status of work (the tracker and the plan hold them), architecture and file names (the TRD holds them).

## 4. Asking what is missing

The define phase asks as [R-ASK-01] and EFF-30 (`docs/standards/playbook-authoring/efficiency.md`) say: at most 4 numbered questions per round, each with a concrete scenario, the options with their trade-off, and a recommendation first; a question that does not block becomes an open question of §2.

## 5. Ready for the TRD

All of (checked across the README and every step file; the context map lists exactly the files in the folder): every `REQ` has an acceptance check; non-goals exist; each goal has a measurable metric; no open question that blocks a `REQ` of the `skeleton` phase; the owner has approved the PRD's status as `approved` (the owner's word; until then the run hands it back `in-review`, SKILL.md Done when 1). A PRD that fails one of these returns the missing items as questions, not as filler text.

## 6. Anti-patterns

- A PRD written **in place of** discovery, from stakeholder wishes (Cagan: fine after the solution is validated, harmful instead of it).
- A long PRD nobody reads, or a full PRD for a small change (use rows).
- Requirements without problem evidence, or without a check.
- Solution, architecture or task lists inside the PRD.
- A PRD that is never updated, or updated by every commit: change the row only when behavior or acceptance changes.
- Vacuous sections to fill a template: name an owner and mark it open, or leave it out.
