# Playbook PRD standard

> Load this when you write, review or change a playbook PRD under `docs/prd/`, or when you change a playbook and must decide what its PRD says. Plan: [changes/008-playbook-prds/plan.md](../../changes/008-playbook-prds/plan.md).

## Contents

- [1. What a playbook PRD covers](#1-what-a-playbook-prd-covers)
- [2. Layout and progressive disclosure](#2-layout-and-progressive-disclosure)
- [3. What the site draws](#3-what-the-site-draws)
- [4. Rules](#4-rules) · [5. Changing a playbook](#5-changing-a-playbook) · [6. The site](#6-the-site)
- [7. Which artifact for which work](#7-which-artifact-for-which-work)

A playbook PRD is the product view of one playbook: what it is for, who asks for it, what it must and must not do, and why each rule exists. It is written for people who review or change a playbook, not for the agent that runs it.

## v0 — target checks

`node tools/prd/build.mjs --check` runs today. It exits 1 on a duplicate rule ID, an empty cell in a rule row, a table row with more cells than its header, a PRD rule reference that resolves to no rule (in headings and link labels too), a relative link that resolves to no file, a link scheme other than http, https or mailto, or a phase-map row with more than one link. Judged at review: every element of §1 is covered or marked `none`, no rule copies SKILL wording, every rule names where it is implemented.

## 1. What a playbook PRD covers

| # | Element | Question it answers | File |
|---|---|---|---|
| 1 | Problem and evidence | Why does this playbook exist, and what did the owner's history show? | `README.md` |
| 2 | Users and triggers | Who asks for it, with which words, and which neighbour playbook takes the ask instead? | `routing.md` |
| 3 | Goals and non-goals | What does a successful run deliver, and what is never part of it? | `README.md` |
| 4 | Flow | Which phases run, in which order, and where does the run stop for the owner? | `README.md` (flow strip), `phases/` |
| 5 | Rules | What must the run do or never do, and why? | `phases/` (one file per phase) |
| 6 | Decision points | Which gates exist, what passes each, what happens on a fail, what the owner chooses? | the phase file that holds the gate |
| 7 | Cases and exits | What happens in each unusual situation? | `cases.md` |
| 8 | Inputs and outputs | What does the owner see (sheets, messages) and what does the run leave behind? | `artifacts.md`: only the sheet kinds, `ship/` bodies, `work/` files and evidence names the playbook adds to `_shared/run-artifacts.md` (RUN-ART-11) |
| 9 | Dependencies | Which bindings, tools and services does it need, and what happens when one is missing? | `README.md` (short), `_shared/bindings-and-workspace.md` |
| 10 | Constraints | Safety, privacy, scope, cost | `_shared/`, cited by ID |
| 11 | Success metrics | How do we know it works: owner turns, minutes, eval graders, field data? | `metrics.md` |
| 12 | Open questions | Known gaps, inconsistencies found while writing, overlaps with `docs/designs/` | `open-questions.md` |

What every playbook shares (run state, gates and sheets, labels, outward actions, finish) is written once in `docs/prd/_shared/` and cited by rule ID ([R-SSOT-01]).

## 2. Layout and progressive disclosure

```text
docs/prd/
  INDEX.md                 router: which file answers which question
  _shared/                 rules every playbook follows (RUN-…)
  <playbook>/
    README.md              one page: problem, goals, non-goals, flow strip, dependencies, file map
    routing.md             triggers, example asks, neighbours, entry variants
    phases/<n>-<name>.md   one per phase: purpose, in and out, rules, gate
    cases.md               edge cases and exits
    artifacts.md           sheets and run outputs
    metrics.md             success metrics and eval coverage
    open-questions.md      gaps and inconsistencies
```

- Every file opens with an H1 and one `> Load this when …` line, answers one question, and links instead of repeating.
- `README.md` stays under about 90 lines: a reader who opens only it knows what the playbook does.
- Phase files are numbered by run order (`0-start.md`, `1-reproduce.md`, …, `<n>-finish.md`), so the site lists them in order.
- **Never loaded by a skill.** `tools/install-skill.mjs` installs only `SKILL.md`, `assets/`, `references/` and `playbooks/_shared/`; no playbook file links to `docs/prd/`.

## 3. What the site draws

The site is for people only; the Markdown stays short and is what gets edited. Most pictures are derived from the tables and lists below, so they can never drift from the rules; any other table is rendered as a table.

| Markdown | Drawn as | Use |
|---|---|---|
| `\| ID \| Rule \| Why \| Implemented in \|` | rule cards, each with an anchor, collected on the all-rules page | the rules of a phase or a shared topic |
| `\| Gate \| Type \| Passes when \| On fail \| Owner choices \|` | decision cards: a diamond per type (`human`, `evidence`, `check`), pass and fail rows, the choices as chips split on ` · ` | the gate of a phase |
| `\| Phase \| … \| Gate \| … \|` | the phase map with an icon per phase; a gate cell is `G2 (human)`, several separated by `/`; one link per row, in any cell, makes the step a link (a second link is a `--check` error) | the README |
| `\| Case \| What happens \| Rules \|` | "if → then" cards | `cases.md` |
| `\| The owner's ask \| Playbook \| … \|` or `\| The ask is… \| Goes to \| Why \|` | routing cards: ask → playbook | routing |
| `\| File \| Load when … \|` | file cards | each README's file map |
| `\| Message or sheet \| When \| The owner decides \| … \|` | a timeline of touchpoints, owner decisions marked | `artifacts.md` |
| `\| Exit \| Trigger \| Response \|` | exit cards | the shared exits |
| a list of `**In**:` and `**Out**:` items | an input → phase → output band | each phase's "In and out" |

The site also adds, from the files themselves: an icon per playbook and phase, "Phase k of n", and on each playbook overview the number of rules, phases, owner decisions and evidence gates.

### Flowcharts

Behaviour that a table cannot show (an order, a decision, a loop back) is drawn from a `flow` block: one node per line, `<kind>: <title> | <detail> | <label of the arrow below>`, and an indented `<label> -> <kind>: <title> | <detail>` for a side branch of the node above it.

```text
start: A reported defect
step: P1 Reproduce first | a test at the base
check: Red for the reported reason? | G1 | yes
  no -> owner: Reproduction sheet | unblock · static · stop
end: On to P2
```

Kinds: `start`, `end`, `step`, `check` (an evidence decision), `owner` (the owner decides), `stop`, `loop` (goes back), `note`. Each README carries one flow of the whole playbook, and each phase file one flow of its own steps, under "How it runs". A flow never states a rule the rule tables do not hold; it shows their order.

## 4. Rules

- **ID**: `<PB>-<area>-<nn>`. `<PB>` is `RUN` (shared), `BUG`, `FEAT`, `REV`, `FB`, `DOC` or `TT`; `<area>` is the phase (`S0`, `P1`, … `FIN`) or a shared topic (`LIFE`, `ART`, `BIND`, `GATE`, `OUT`, `SAFE`, `VER`, `DONE`, `EXIT`); `<nn>` two digits. An ID is never reused for another rule; a removed rule's ID stays retired.
- **Rule**: one observable behaviour, in the present tense, testable from the run's evidence ("The reproduction fails at the base on the assertion of the expected behaviour"). No step numbers, file names or evidence IDs unless the behaviour is about them.
- **Why**: the failure the rule prevents or the owner habit it encodes, in one or two sentences. A rule without a reason is a candidate for removal.
- **Implemented in**: where the agent's text holds it, as `SKILL.md` step `n` or `<file>` §n relative to the playbook folder (`_shared/<file>` for shared files). Never a copy of that text.
- Owner rules are cited as `[R-…]` and never restated; the site shows their text on hover.

## 5. Changing a playbook

The PRD owns *what and why*; the SKILL owns *how*, for the agent.
1. Change the rule in the PRD first (new rule, new wording, new why), or mark it retired.
2. Change the SKILL text that implements it, in the same commit, and keep the rule's Implemented in pointing at it.
3. Run `node tools/prd/build.mjs --check`, and the playbook's evals when the change alters behaviour.

A PRD that describes behaviour the SKILL does not have is a defect of one of the two; `open-questions.md` lists it until it is fixed.

## 6. The site

`node tools/prd/build.mjs` renders `docs/prd/` to `local/prd-site/` (git-ignored); open `local/prd-site/index.html` in a browser. One layout for every PRD: sidebar per playbook, flow strip, rule and gate cards, owner-rule tooltips, previous and next links, and an all-rules page filterable by word, ID and playbook. The site is generated: it is never edited and never committed ([R-SSOT-01]). It is optional: a delivery is done when the rule rows are right and `--check` passes, not when the site was opened.

## 7. Which artifact for which work

This section is the rule for this repository's own work. A **product** built with the OS (its PRDs, TRDs, ADRs and orchestration plans) follows [product-docs](../../playbooks/product/references/product-docs.md), which keeps the same unit of change.

The unit of change is the **rule diff**: the rule rows a change adds, edits or retires, written in the same commit as the code and tests. A PRD is not written per feature or per change: once a feature ships it would compete with the rule rows and the code as a second truth. Evidence (methodology review of 2026-11-16): 1 of 50 `changes/` folders holds a `prd.md`, all 50 hold a `plan.md` (counted from the tree); subagent time in the AI starter kit's 2026-10-14 audit was docs 45 %, implementation 14 %; the kit's evals (1 to 2 reps per cell) showed the spec format did not change shipped quality, while the decision sheet did, probably.

| Work | Artifact |
|---|---|
| Bug, or refactor (R-DEL-05 size S) | No document: a failing test and the commit body. Add a row only when the bug exposes a rule nobody wrote |
| Feature, size S or M | The decision sheet (R-SCOPE-01) with today / becomes rows; the rows land in the code commit |
| Size L, or a client must sign off | The sheet, a design review and `changes/NNN-<slug>/plan.md`; when a client signs off, a short pitch (problem, appetite, acceptance items, no-gos) that is frozen at close and never updated |
| New playbook or product | The only document written before code: the proposed rule rows per journey step, confirmed by the owner |
| Irreversible technical choice | An ADR, dated and never edited |

- **What is kept.** The Why column of the rule tables is the part of a playbook PRD worth maintaining; a rule without a reason is a candidate for removal (§4). Elements of §1 that no decision depends on (personas, success metrics for a playbook nobody measures) may be marked `none`.
- **Brake.** A delivery whose docs and rule rows exceed about 15 % of its changed lines stops and cuts something before it continues.
- **Drift measure.** The share of commits touching `playbooks/` that also touch `docs/prd/` (34 % for 94 commits since 2026-09-01), taken from `git log`; no script. Act only when it trends down, and never by adding a check that fails on bookkeeping.
