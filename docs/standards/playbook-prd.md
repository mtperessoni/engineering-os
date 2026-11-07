# Playbook PRD standard

> Load this when you write, review or change a playbook PRD under `docs/prd/`, or when you change a playbook and must decide what its PRD says. Plan: [changes/008-playbook-prds/plan.md](../../changes/008-playbook-prds/plan.md).

A playbook PRD is the product view of one playbook: what it is for, who asks for it, what it must and must not do, and why each rule exists. It is written for people who review or change a playbook, not for the agent that runs it.

## v0 — target checks

`node tools/prd/build.mjs --check` runs today. It exits 1 on a duplicate rule ID, an empty cell in a rule row, a PRD rule reference that resolves to no rule, or a relative link that resolves to no file. Judged at review: every element of §1 is covered or marked `none`, no rule copies SKILL wording, every rule names where it is implemented.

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
| 8 | Inputs and outputs | What does the owner see (sheets, messages) and what does the run leave behind? | `artifacts.md` |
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

## 3. Tables the site reads

The site generator recognises three tables by their header row; any other table is rendered as a table.

| Header | Rendered as | Use |
|---|---|---|
| `\| ID \| Rule \| Why \| Implemented in \|` | rule cards, each with an anchor, collected on the all-rules page | the rules of a phase or a shared topic |
| `\| Gate \| Type \| Passes when \| On fail \|` (more columns allowed) | gate cards with a badge: `human`, `evidence` or `check` | the gate of a phase |
| `\| Phase \| … \| Gate \| … \|` | the flow strip; a gate cell is `G2 (human)`, several separated by `/`; a Markdown link in any cell makes the step a link | the README's flow |

## 4. Rules

- **ID**: `<PB>-<area>-<nn>`. `<PB>` is `RUN` (shared), `BUG`, `FEAT`, `REV`, `FB` or `DOC`; `<area>` is the phase (`S0`, `P1`, … `FIN`) or a shared topic (`LIFE`, `BIND`, `GATE`, `OUT`, `SAFE`, `VER`, `DONE`, `EXIT`); `<nn>` two digits. An ID is never reused for another rule; a removed rule's ID stays retired.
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

`node tools/prd/build.mjs` renders `docs/prd/` to `local/prd-site/` (git-ignored); open `local/prd-site/index.html` in a browser. One layout for every PRD: sidebar per playbook, flow strip, rule and gate cards, owner-rule tooltips, previous and next links, and an all-rules page filterable by word, ID and playbook. The site is generated: it is never edited and never committed ([R-SSOT-01]).
