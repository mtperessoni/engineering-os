# Artifacts: what a run leaves behind, and why

> Load this when you want to know which files the system produces, who writes them, where they live and how they let a later session (or a reviewer) check the work without trusting the agent's word.

## Table of contents

- [Why artifacts](#why-artifacts)
- [The artifacts](#the-artifacts)
- [Where each one lives](#where-each-one-lives)
- [Evidence and labels](#evidence-and-labels)
- [Choosing the artifact for the work](#choosing-the-artifact-for-the-work)

## Why artifacts

A chat transcript is a poor record: it is long, it is lost on compaction, and it mixes what happened with what the agent claimed. Engineering OS makes each run write small, typed files as it goes. They serve three readers:

- **The owner**, who approves a short sheet before work starts and reads a short report after it.
- **The next session**, which resumes from the run's state instead of from memory.
- **The audits**, which read many runs together to find what to improve ([self-improvement](self-improvement.md)).

## The artifacts

| Artifact | What it is | Written by | Canonical description |
|---|---|---|---|
| **Decision sheet** | The scope the owner approves before the first edit: diagnosis, plan, goal, what is out of scope, an estimate and a "Done when" list of checkable items. The hand-back repeats each item as met or not, with its evidence. | The main thread | [R-SCOPE-01](../../rules/core.md), [sheets](../../playbooks/_shared/sheets.md) |
| **Run folder** | One folder per playbook run holding intake, sheets, evidence, work files, the report and the final message. | The run | [run contract §4](../../playbooks/_shared/run-contract.md), [run records](../../playbooks/_shared/run-records.md) |
| **Ledger and state** | `ledger.jsonl` is the append-only history of the run (steps, evidence, answers, gates, outward actions); `state.yaml` is its current status. Appends go through a tool that validates them and refuses credential-shaped values. | [`ledger.mjs`](../../tools/run-state/ledger.mjs) | [run contract §4](../../playbooks/_shared/run-contract.md) |
| **Evidence** | A numbered, cited record: a command's counts, a failing then passing test, a screenshot, a diff. Raw output stays out of the run; only the summary is kept. | The step that produced it | [gates and evidence](../standards/playbook-authoring/gates-and-evidence.md) |
| **Report and final message** | What was done, against the "Done when" list, with the proof bars met or reported as not met. | A closer subagent drafts, the main thread decides | [definition of done](../../playbooks/_shared/dod.md) |
| **Run note** | A short entry per delivery: what it achieved, what remains, what went wrong, and candidates worth a later look. | [`log.mjs`](../../tools/run-log/log.mjs) | [working defaults §5](../standards/working-defaults.md) |
| **Plan** | For work larger than one slice, a folder `changes/NNN-slug/` with the plan, a log, audits and a status. | The author of the change | [working defaults §1](../standards/working-defaults.md), [changes/](../../changes/) |
| **Decision record (ADR)** | Why a design choice was made and what was rejected. | The author, approved by the owner | [decisions](../decisions/INDEX.md) |
| **Product documents** | PRDs, TRDs, ADRs and an orchestration plan for a new product, kept in the product's own repository. | The `product` playbook | [product docs](../../playbooks/product/references/product-docs.md) |
| **Knowledge entry** | A project fact or lesson, one Markdown file with frontmatter, found later by search. | The owner's triage | [knowledge entry](../standards/knowledge-entry.md) |
| **Run audit** | A findings sheet over the runs of a period, with each finding tied to runs and to a proposed test and change. | The `run-audit` playbook | [run-audit](../../playbooks/run-audit/SKILL.md) |

## Where each one lives

The split follows who owns the file and who may see it ([stores and layout](../architecture/stores-and-layout.md), [principle P2](../architecture/principles.md)):

| Store | Holds | Shareable |
|---|---|---|
| **Core** (this repository) | Rules, playbooks, standards, evals, tools, plans of Core itself | Yes; never any client data |
| **Vault** (a private repository per owner) | Each project's maps, run folders, run notes, learnings and metrics | No |
| **Project repository** | The team's own docs, ADRs and product documents | By the team |

A run's records go to the project's artifacts root (the Vault, or the project's own repository in in-repo mode; [run contract §1](../../playbooks/_shared/run-contract.md)), so a project's names and data never enter Core. A hook enforces that for Core's own commits ([harness](harness.md#guards-that-make-rules-mechanical)).

## Evidence and labels

Two habits run through every artifact ([R-EVID-01](../../rules/core.md), [principle P6](../architecture/principles.md)):

- A claim such as "reproduced", "fixed" or "done" is recorded with the evidence ID that supports it. An absence claim ("nothing was posted") cites a snapshot of the ledger's outward-action count, not an unrelated record.
- Every claim is labelled **confirmed** (checked by a command or a test in this session) or **probable** (inferred), so the reader knows what to re-check.

The proof bars a change must meet before it ships (every acceptance criterion tied to a green test, the built UI matching its design, a regression test that fails at the base and passes with the fix) are in [R-PROOF-01](../../rules/core.md) and explained in [methodology](methodology.md).

## Choosing the artifact for the work

Not every task needs a plan. A one-line fix needs only a one-line scope. A feature spanning slices needs a plan. A new product needs PRDs. The choice table is [playbook authoring §7](../standards/playbook-authoring/README.md#7-which-artifact-for-which-work). Fewer artifacts for small work is deliberate: the process scales with size, and the proof does not.

Next: [how the system improves itself](self-improvement.md).
