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
| A PRD that would pass 20 `REQ` or about 200 lines | Split by capability before writing it; the split is proposed to the owner on the sheet, with the expected `REQ` count per PRD |
| A small feature inside an existing context | No PRD: new `REQ` rows ([product-docs §4](product-docs.md#4-when-a-change-touches-a-document)) |

A first release is the **walking skeleton**: the smallest set of PRDs and `REQ` that works end to end. Later PRDs are added as needed; nothing is written for work nobody will start.

**At scale.** When the owner narrates many capabilities, cluster them into contexts first, estimate the `REQ` of each cluster, and write PRDs only for the first release. Later contexts stay on the `vision.md` PRD map as `planned`, one line each, with no PRD file. A first release that would need more than about 4 PRDs is cut down before any PRD is written: keep only the contexts without which the end-to-end path breaks. The grouping is the skill's job; ask the owner only when two groupings are close. (confirmed: Patton; Shape Up keeps no backlog; BMAD writes a PRD only when more than one person must agree or more than one epic must not diverge)

## 2. What a PRD holds

| Section | Required | Notes |
|---|---|---|
| Header | yes | status, owner, approver, date, links to `vision.md` and its TRD |
| Problem and evidence | yes | one or two sentences that stand alone, then what supports them; a claim without evidence is marked `assumed` |
| Users and scenarios | yes | who triggers, who operates; the journey in steps |
| Goals and metrics | yes | each goal measurable: a number, a threshold or an observable state |
| Non-goals | yes | things that could reasonably be goals and are deliberately excluded, each with its reason; not negated goals ("must not crash") |
| Requirements | yes | the `REQ` table of §3 |
| Open questions | yes, may be empty | question, owner (a person, never a document), due, adopted default (a value, never "decide later"); a question about how to build belongs to the TRD, not here |
| Decision log | yes | dated one-liners; why a requirement changed, never what the diff already shows |
| Risks and assumptions | when they exist | |
| Dependencies | when they exist | other PRDs, external systems |

Disputed in the sources and left out unless the owner asks: priority per requirement (use the `phase` column instead), user stories as a section (the scenarios carry them), pixel-level UI, rollout and go-to-market detail.

## 3. Requirement rows

`| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |`

- **ID** `REQ-<prd>.<n>`, stable, never reused, one behavior per row (singular).
- **EARS** keeps each row in one sentence: `When <trigger>, the <system> shall <response>`; `While <state>, …`; `If <unwanted condition>, then the <system> shall <response>`; `Where <feature included>, …`; plain `The <system> shall …` for always-true. (confirmed: Mavin, Rolls-Royce 2009; Kiro uses it)
- **Acceptance check**: a command, a test name or a Given/When/Then scenario an agent can run or a person can verify. A row with no check is not ready.
- **Phase**: `skeleton`, `next` or `later`. A requirement lower than the current phase moves to a later phase instead of being ranked.
- **Evidence**: the user research, data or decision behind it, or `assumed`.
- Keep out: tasks, dates, status of work (the tracker and the plan hold them), architecture and file names (the TRD holds them).

## 4. Asking what is missing

The define phase asks, never guesses ([R-ASK-01]): at most 4 numbered questions per round, each with a concrete scenario, the options with their trade-off, and a recommendation first. What blocks a requirement is asked at once; what does not block becomes an open question with its owner and the adopted default. After the answer, go on without asking again.

## 5. Ready for the TRD

All of: every `REQ` has an acceptance check; non-goals exist; each goal has a measurable metric; no open question that blocks a `REQ` of the `skeleton` phase; the owner has approved the PRD's status as `approved`. A PRD that fails one of these returns the missing items as questions, not as filler text.

## 6. Anti-patterns

- A PRD written **in place of** discovery, from stakeholder wishes (Cagan: fine after the solution is validated, harmful instead of it).
- A long PRD nobody reads, or a full PRD for a small change (use rows).
- Requirements without problem evidence, or without a check.
- Solution, architecture or task lists inside the PRD.
- A PRD that is never updated, or updated by every commit: change the row only when behavior or acceptance changes.
- Vacuous sections to fill a template: name an owner and mark it open, or leave it out.
