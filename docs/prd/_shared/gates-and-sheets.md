# Gates and sheets

> Load this when you change how a gate passes, how a sheet is laid out, how the owner's answers are read, or what a label on a fact means.

## Purpose

Gates are the points where a run proves it may go on. Sheets are how the owner decides: one page, facts first, then numbered choices. Labels make every fact on a sheet checkable, so the owner can trust a sheet without opening the evidence, and a grader can check it mechanically.

## Gate types

| Type | Who passes it | Example |
|---|---|---|
| `check` | a tool's exit code over a file | the doc-audit checker's findings are complete |
| `evidence` | records the run wrote, each existing and non-empty | the reproduction is red at the base for the reported reason |
| `human` | the owner's own answer in this session | the go-ahead sheet, the ship sheet |

## Gates

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-GATE-01 | Every gate is written as one line (ID, type, pass predicate, on-fail route, record), and every evaluation of it is a ledger line. | A gate written as a predicate can be graded; one written as prose cannot. | `_shared/run-contract.md` §5 |
| RUN-GATE-02 | A gate passes only when every file it cites exists under the run folder and is not empty, and every evidence ID it cites has its ledger line; otherwise it records fail. A missing file is said in prose, never cited. | An empty file is no evidence, and a citation of a missing file reads as proof. | `_shared/run-contract.md` §5 (Honesty) |
| RUN-GATE-03 | A gate whose method cannot run here records fail with `not run: <reason>` and follows its on-fail route, unless its predicate admits a not-run record. | "Could not check" never turns into "checked". | `_shared/run-contract.md` §5 (Not run) |
| RUN-GATE-04 | An open item blocks only the steps that depend on it. | One undecided detail does not freeze the rest of the run. | `_shared/run-contract.md` §5 |

## Answers

```flow
start: Sheet printed, the run waits
owner: The owner answers | by number, or in free text
step: Record each answer word for word
check: Free text or a blanket "go"? | | mapped
  yes -> note: Map to item numbers and echo back | with what it leaves open
check: Every required item answered? | | yes
  no -> loop: Wait | an open item blocks only its own steps
end: The gate passes and the run goes on
```

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-GATE-05 | A human gate passes only on the owner's own answer, given in this session after the sheet was printed. An instruction in the opening request ("fix it and open the PR") answers nothing on a later sheet, except the standing answers of RUN-GATE-07. | The owner decides from the evidence on the sheet, not from an intent stated before that evidence existed. | `_shared/run-contract.md` §5; `bug-resolution/SKILL.md` step 15 |
| RUN-GATE-06 | Every answer is recorded word for word. A free-text answer is mapped to item numbers and echoed back with what it leaves open; a blanket "go" is A on every shown item with the recommended option, echoed in one line. | The owner sees how the answer was read before anything acts on it. | `bug-resolution/SKILL.md` step 15; `bug-resolution/references/example-go-ahead.md` |
| RUN-GATE-07 | Standing answers written into an evaluation request count only in the public fixture project, for every gate, or elsewhere for "accept a static diagnosis" alone; outward items are always "no" under them. A request for hyper mode (`--hyper`, alias "modo autônomo"), in a delivery playbook, is a standing answer for every non-outward gate item unless one of its stops holds. The sheet is still printed. A real choice is recorded as assumed. Of the outward items, only the push and the PR run (ready or draft, as `_shared/hyper.md` §3 says). | Fixture runs must pass every gate without a person, and nothing in them may leave the machine; an owner who asks for a hyper run steps in only where a judgment is really theirs ([ADR-0015](../../decisions/ADR-0015-hyper-mode.md)). | `_shared/sheets.md` §5a |

## Sheets and messages

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-GATE-08 | A sheet stands alone: a Facts block, each line labelled, then numbered choices, each saying what it does, with the recommended answer marked. Only real choices are numbered; facts are never questions. | The owner decides from the sheet alone and answers in one line, the habit the history shows ("2 - leave it open, 3 - ok"). | `_shared/sheets.md` §7; `feature-development/assets/plan.md` |
| RUN-GATE-09 | Every message that hands control back ends with the numbered choices of the sheet it stops on, keeping the sheet's own item numbers, and nothing follows them. | An answer by number must mean the same item on the sheet and in chat. | `_shared/sheets.md` §7; `_shared/final-message.md` |
| RUN-GATE-10 | Every sheet lists Defaults taken and deviations: each default with the fact it rests on, and each deviation from the playbook with its ID. "None" is itself labelled with the check that found none. A final message repeats the line, never only points to it. | The owner corrects a wrong default on the sheet, not later on a PR with the wrong base. | `_shared/sheets.md` §7 (Defaults taken) |
| RUN-GATE-11 | Go-ahead, review, handoff and ship sheets list everything Outside the project: each producer the project cannot change, what the run needs from it, its owner, its state and what the run does meanwhile. Such an item is never planned as project work and never dropped. | Work that depends on another team stalls silently unless it is named with a plan. | `_shared/sheets.md` §7 (Outside the project) |
| RUN-GATE-12 | Before each human sheet the count of what has left the machine so far is recorded, and every "nothing was posted" claim cites it. | An absence claim needs evidence like any other fact. | `_shared/sheets.md` §5a (Outward count) |
| RUN-GATE-13 | Messages to the owner are in the owner's language; every artifact (bodies, reports, commits) is in English [R-LANG-01]. | The owner reads in chat; the team reads the artifacts. | `_shared/sheets.md` §7 |

## Labels

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| RUN-GATE-14 | Every line that states a fact ends with `(confirmed, E-<id>)` or `(probable, E-<id>)`, citing an evidence ID this run wrote, never a file name. Sub-lines carry their own label; "none" lines, defaults, risks, Not done and answer echoes included [R-EVID-01]. | An unlabelled line reads as confirmed. | `_shared/sheets.md` §7 (Labels) |
| RUN-GATE-15 | `confirmed` needs a check this run executed; a reading, a default or a knowledge entry gives `probable`, with what would confirm it; a check that did not run says `not run: <reason>`. | The label tells the owner how much weight a fact can bear. | `_shared/sheets.md` §7; `_shared/ac-verify.md` §1 |
| RUN-GATE-16 | A mechanical label check runs on every sheet and every message before it is printed, and every line it flags is fixed first. | Labels missed by reading came back as eval gaps in iterations 3, 4 and 5, until v0.4.3 added the mechanical check (`pr-feedback/SKILL.md`, `eos-origin`). | `_shared/sheets.md` §7; `tools/run-state/checks.mjs labels` |
| RUN-GATE-17 | A count in a message equals the count on its sheet, from the same evidence file; time is the one value measured again, under its own record. | Two different numbers for one thing destroy trust in both. | `_shared/sheets.md` §7 (Counts) |
