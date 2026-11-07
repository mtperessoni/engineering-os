# Shared by every playbook

> Load this when you need the model every playbook shares (who decides, what a run is, where it stops for the owner), or want to pick the right playbook for an ask.

## The model in five lines

- **The owner decides.** The agent investigates read-only, then stops at a sheet: facts, each labelled with its evidence, and numbered choices. The owner answers by number ("1A 2A 3B").
- **A run is a folder.** Each invocation has a run folder in the Vault with the current state (`state.yaml`), an append-only history (`ledger.jsonl`), the evidence files and the sheets. A later session resumes from it, never from memory.
- **Evidence before claims.** Every fact on a sheet ends with `confirmed` or `probable` and the ID of the evidence it rests on ([R-EVID-01]).
- **Nothing leaves the machine without its own yes.** Each push, PR, comment, reply or verdict is its own item on a sheet ([R-OUT-01]).
- **Every run ends the same way.** Definition of done, a report, at most three lessons and the run closed.
- **Drafts run on command.** A playbook whose maturity is draft is installed so the model never invokes it on its own (`tools/install-skill.mjs`); the owner starts it by its command or by an ask its triggers describe.

## A run, as the owner sees it

```flow
start: The owner asks | a ticket, a PR, a scope to audit
step: Read-only investigation | nothing tracked changes; defaults instead of questions
owner: Go-ahead sheet | facts with evidence, then numbered choices | go
  stop -> end: The sheet is the analysis
step: Work, review, verify | inside the approved files, test first
owner: Ship sheet | one item per push, PR, comment or reply | answered
end: Report and closed run | DoD, lessons, next choices
```

## Choosing a playbook

| The owner's ask | Playbook | Not this playbook when |
|---|---|---|
| A reported defect: a ticket, a QA comment, a production error, a regression after a merge | [bug-resolution](../bug-resolution/README.md) | the ask is new behaviour, a teammate's PR, or comments on the owner's own PR |
| New or changed behaviour for a story, task or subtask | [feature-development](../feature-development/README.md) | the ticket reports a defect or a failed QA check |
| Review a teammate's pull request | [pr-review](../pr-review/README.md) | the PR is the owner's own |
| Handle review comments on the owner's own PR | [pr-feedback](../pr-feedback/README.md) | the PR is someone else's, or the only ask is merge conflicts |
| Audit documentation, rules or skill bundles | [doc-audit](../doc-audit/README.md) | the subject is code or a PR |
| Test an implemented ticket: its criteria, build, tests, API and layout | [ticket-tester](../ticket-tester/README.md) | the work is to build, fix or read the code for review |

## The common shape

| Phase | What happens | Gate |
|---|---|---|
| Start | project, run state, bindings, intake, the scope line with route and estimate | none |
| Read-only work | reproduce, plan, triage, read the PR or run the checker | G1 (evidence) |
| Go-ahead sheet | the owner answers before any tracked file changes | go-ahead (human) |
| Work | the smallest change inside the approved files, test first | none |
| Review | a read-only reviewer, at most five rounds | none |
| Final verification | every check green at the HEAD the last review read | final (evidence) |
| Ship sheet | each outward item answered on its own | ship (human) |
| Finish | DoD, report, lessons, close | G-DOD (evidence) / G-LEARN (evidence) |

pr-review, doc-audit and ticket-tester have no go-ahead: the request itself is the yes for a read-only run, and their sheet's answers govern only the outward items (pr-review, ticket-tester) or the fixes (doc-audit).

## Files

| File | Load when you want to know… |
|---|---|
| [run-lifecycle.md](run-lifecycle.md) | how a run resolves its project, keeps and resumes its state, reports progress and budgets time |
| [run-artifacts.md](run-artifacts.md) | which files every run folder holds (core, role, agent-scoped), and what tools and the cockpit may rely on |
| [bindings-and-workspace.md](bindings-and-workspace.md) | how a project plugs in its tools, and how worktrees, approved files and the baseline keep edits safe |
| [gates-and-sheets.md](gates-and-sheets.md) | how gates pass, how sheets and answers work, and what labels mean |
| [outward-and-safety.md](outward-and-safety.md) | what may leave the machine and how, and how secrets and personal data are kept out |
| [review-and-verification.md](review-and-verification.md) | how the review loop runs and how acceptance items are proved |
| [finish-and-exits.md](finish-and-exits.md) | how a run ends, and every standard exit |

Where the agent's text lives: `playbooks/_shared/` (installed as `shared/` in each skill), starting with `run-contract.md`.
