# TRD and ADR standard

> Load this when you design how a PRD gets built, write or review a TRD or ADR, or decide whether a technical document is worth writing. Part of [product-docs](product-docs.md).

"TRD" is not an industry-standard term. The market calls the same thing a design doc, RFC or technical spec; all agree on the split PRD = what and why, TRD = how. (confirmed: Google, HashiCorp, Spotify, Oxide, Rust). Here a **TRD is a technical design document written before the code**, and an **ADR is the durable record of one decision**.

## 1. Two kinds of document

| | TRD | ADR |
|---|---|---|
| Is | A proposal reviewed before building | The outcome of one hard-to-reverse decision |
| Lifetime | Dated snapshot with a status; replaced by a new TRD when it changes materially | Immutable; superseded by a new ADR that links it |
| Size | README alone up to about 150 lines; above, area files of up to about 120 lines by module group; 300 in all | one or two pages |
| Reviewer | the owner (and a reviewer in a fresh context) | the owner |

A TRD that reaches a decision on something hard to reverse ends by producing an ADR. (confirmed: Spotify, Critical Path)

`TRD-000-architecture` holds what is true across PRDs: stack, conventions, shared contracts. Every other TRD links it instead of repeating it.

## 2. When a TRD is worth writing

Write a full TRD when two or more hold: hard to reverse (public API, schema, service boundary); several plausible designs; more than one team or context; roughly more than two to four weeks of work. Below that, a **mini-TRD** of one to three pages (a README only), or only an ADR, or nothing when the PRD row and the code say it all. (confirmed thresholds in the sources differ: more than 2 weeks, Kashitsyn; more than 1 month, Larson; yes to 3 of 5 questions, Ubl; one-way doors, Costa. The "two or more" rule is a synthesis, probable.)

## 3. What a TRD holds

| Section | Required | Notes |
|---|---|---|
| Header | yes | status, owner, approver, date, the PRD and `REQ` range it covers |
| Context | yes | links to the PRD and `TRD-000`; a newcomer test, never a copy of the PRD |
| Goals and non-goals | yes | technical ones, with reasons |
| Design | yes | overview first, then detail; one context diagram |
| Ownership map | yes | `| Module | Paths | REQ | Tests | Detail |`: the units agents will own; `Detail` names the area file or `—` |
| Contracts | when shared | a sketch here, the real definition in a file in the repository (types, schema, OpenAPI) |
| Alternatives considered | yes | at least one real alternative with the trade-off and why it lost |
| Non-functional targets | yes | measurable: latency, throughput, availability, cost |
| Cross-cutting | yes | security, privacy, observability, rollout and rollback |
| Test strategy | yes | the map's `Tests` column; here only checks outside a module's own tests (end-to-end, performance) |
| Risks and open questions | yes, may be empty | owner and default for each question |
| Decisions | yes | links to ADRs |

`README.md` holds the header, context, overview and diagram, ownership map, contract pointers, TRD-wide alternatives and targets, cross-cutting, risks and decisions. An area file holds one module group's design detail, local alternatives and test rows. Areas follow modules, not PRD steps; `REQ` IDs are the only link between the two.

Keep out: code (except a novel algorithm), schema or API dumps that live in the repository, task lists and estimates (the plan holds them), and product justification (the PRD holds it). (confirmed: Ubl, Costa, Fowler)

## 4. Contracts come first

A contract two modules depend on (types, schema, API, error convention, naming) is written as a real file in the foundation step of [orchestration](orchestration.md) and frozen before parallel work starts. The TRD points to it. Changing it later is a replan, never a worker's call. (confirmed: Cognition's conflicting implicit decisions; Spec Kit's blocking foundation phase)

## 5. ADR format

`ADR-NNN-<slug>.md`: status (`proposed`, `accepted`, `superseded by ADR-NNN`), context in a few lines, the decision in one sentence, options considered, consequences, how compliance is checked. Never edited after acceptance; a reversal is a new ADR. Write one for each decision that is hard to reverse or that a reviewer would otherwise relitigate; write none for a reversible choice. (confirmed: Nygard, MADR, AWS)

## 6. Ready for the plan

All of: every skeleton `REQ` found in the PRD folder has a module in the ownership map and a `Tests` entry; shared contracts are listed and approved; each hard-to-reverse choice has an ADR or is an open question with an owner; the status is `approved`.

## 7. Anti-patterns

- A TRD written after the code (post-factum documents lose most of their value), except to record a decision already made.
- An implementation manual with no alternatives and no trade-offs: write the code instead.
- A monolithic document nobody updates: split, and mark the old one superseded.
- Copying the PRD, or restating a contract's definition.
- Review as sign-off ritual: one approver, a deadline, and a defined output.
- Detail that changes faster than anyone updates it (full schemas, file lists, line numbers).
