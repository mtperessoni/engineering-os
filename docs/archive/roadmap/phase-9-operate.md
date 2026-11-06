# Phase 9 — Operate

> Load when running the system after the MVP, or when the trigger below fires for a playbook. Goal: the OS keeps improving and stays small through the weekly and monthly cadence; a playbook reaches `validated` only when the trigger fires for it; new phases open only when their trigger fires. The synthetic eval harness that `validated` needs is built with the first triggered milestone, or earlier on evidence (R2-D1 in [ADR-0012](../decisions/ADR-0012-plan-decisions.md)). Detail: [../standards/evaluation/field-metrics-and-reviews.md](../standards/evaluation/field-metrics-and-reviews.md), [../architecture/governance.md](../architecture/governance.md).

**Trigger for 9.0–9.3 (canonical definition):** a playbook is to be installed in a team repository or shared with another person, which is what `validated` is needed for ([playbook DoD](../standards/playbook-authoring/definition-of-done.md) PUB-4). Until it fires, the playbook stays at `experimental`, and its archived field runs keep gating its use. The trigger opens that playbook's milestone (9.1 `bug-resolution`, 9.2 `code-review`, 9.3 `feature-development`), with 9.0a–d at the first milestone. · **Estimate:** the cadence (~10 min weekly, 30 min monthly) is committed and outside the slice totals; 9.0a–9.3b are 1,005 min (16.75 h), trigger-gated and not in the committed total · **Run tokens:** ≤ 136.1M at the caps, + ≤ 135M if the baseline arms run live; trigger-gated

## Cadence (R1-D16)
| Cadence | What | Time |
|---|---|---|
| Weekly | Inbox, session-scan cards and promotion triage, conflicts, `eos audit`, demotions applied by tooling | ~15 min |
| Monthly | The generated report (`eos metrics`, slice 6.5): usage, eval trends, tokens, staleness, deprecation candidates. Until 6.5 lands, a manual read of the archived run states | 30 min |
| Every third monthly report | Adds the constitution review: rule budget, principles, standards, triggers | +30 min |

## Validation harness (trigger-gated; built with the first milestone, or earlier on evidence)
Moved from Phase 3 by R2-D1. It is built before the first triggered milestone's cases, or earlier when a field run or replay case shows a failure that only a scripted multi-turn run can catch; the later milestones reuse it. Built earlier on evidence, 9.0a–d join the committed plan (345 min, ≈ 0.5M).

| Slice | What | Min | Run tokens | Acceptance items (checks) | Done when (predicate) |
|---|---|---|---|---|---|
| 9.0a Resume-with-answer driver (was 3.3) | A multi-turn runner on top of 1.11: detects a gate question, resumes the session with the scripted owner answer for that gate, and enforces the per-kind trial caps. | 120 | ≤ 0.5M | 1. A missing scripted answer ends the trial as `error`. 2. Caps come from `eos.yaml`. | A two-gate toy playbook completes with the scripted answers in 3 of 3 runs |
| 9.0b Fixture repo (was 3.4) | A small front end plus service with one seeded UI defect and one seeded backend defect, each with a known fix commit. Reproduction specs live in a git-ignored personal e2e folder (EP-repro-suite, R2-D5), never tracked in a team repository. | 90 | — | 1. Offline. 2. Both defects have a spec. | Both specs are red at the defect commits and green at the fix commits |
| 9.0c Fake tracker and stub service (was 3.5) | A file-based tracker adapter (ticket, comments, captured posts) for intake and communication; a stub TEST service with recorded responses for the Playwright and backend specs. | 90 | — | 1. No network. 2. Every "post" lands in the capture file. | Intake reads a ticket from the fake tracker, a post lands in the capture file, and the fixture specs pass against the stub |
| 9.0d End-to-end graders (was part of 3.6) | Extends the 3.6 graders to full runs: no outward action before the ship sheet, owner turns across both gates (resumes counted), DoD evidence present. | 45 | — | 1. Each grader is deterministic or has a written rubric. 2. Recorded transcripts are the fixtures. | Each grader passes a known-good and fails a known-bad recorded transcript |

## `validated` milestones (trigger-gated)
A playbook is `validated` when the `validated` row of [../standards/evaluation.md](../standards/evaluation.md#maturity-levels) and [playbook DoD §4](../standards/playbook-authoring/definition-of-done.md) hold, including the archived field runs with zero gate bypass that the row asks for (R1-D10, R2-D1). Archived field runs become execution cases where they can be graded. Each milestone opens only when the trigger fires for its playbook, and it is the owner's go: at the starting caps one milestone costs up to ≈ 45M tokens, or ≈ 90M when the baseline arm runs live.

| Slice | What | Min | Run tokens | Acceptance items (checks) | Done when (predicate) |
|---|---|---|---|---|---|
| 9.1a `bug-resolution`: cases | After the MVP exit and the trigger: execution cases from archived field runs and the 3.7 replay cases; the scenario cases on the fixture repo (UI, backend, front end plus BFF, a resume case, one pressure case per human gate, LL-02 and LL-05; was 3.14); a trigger set per the `validated` row. | 120 | — | 1. Cases and queries come from real runs, except the labelled fixture cases. 2. Selection is Vault-only. | The case and trigger counts meet the `validated` row |
| 9.1b `bug-resolution`: runs and decision | Run the cases with the trials the `validated` row asks for; gate cases pass^3 (R2-D10); every model class the profile spans. The run-to-run spread per case is recorded as the noise floor the row's delta must exceed. | 120 | ≤ 45.2M; + ≤ 45M live baseline arm | 1. Trials within caps. 2. Records in Vault `metrics/evals/`. 3. The noise floor is recorded with the results. | The `validated` row and DoD §4 hold on recorded results and the owner's approval is recorded |
| 9.2a `code-review`: cases | The same as 9.1a for `code-review`, after its Phase 4 exit and the trigger; it has no fixture-repo cases. | 90 | — | Same as 9.1a. | Same as 9.1a |
| 9.2b `code-review`: runs, decision, retirement | The same as 9.1b; on approval, the old personal PR reviewer agent is retired by tag (6.2a model). | 90 | ≤ 45.2M; + ≤ 45M live baseline arm | Same as 9.1b. | `code-review` is `validated` with the owner's approval and the old reviewer is retired and restorable |
| 9.3a `feature-development`: cases | The same as 9.1a for `feature-development`, after its Phase 5 exit and the trigger, including its scenario cases on the fixture repo (was 5.4). | 120 | — | Same as 9.1a. | Same as 9.1a |
| 9.3b `feature-development`: runs and decision | The same as 9.1b. | 120 | ≤ 45.2M; + ≤ 45M live baseline arm | Same as 9.1b. | Same as 9.1b |

## Triggers that open new phases (only when they fire)
| Trigger | Opens | Defined in |
|---|---|---|
| A playbook is to be installed in a team repository or shared | Its `validated` milestone (9.1, 9.2 or 9.3), with 9.0a–d at the first | This file |
| T1–T5 (T1 also brings back a search CLI, R1-D9) | Search, managed index, graph or automated extraction | [../architecture/knowledge-lifecycle.md](../architecture/knowledge-lifecycle.md) §6 |
| Repeated fan-out of ≥ 3 independent units in a validated playbook | An executable workflow for that playbook | [../architecture/agents-and-orchestration.md](../architecture/agents-and-orchestration.md) §7 |
| A client contract forbids co-mingled notes | Per-client vault split | [../architecture/stores-and-layout.md](../architecture/stores-and-layout.md) |
| A second harness in real use | Phase 8 | [phase-8-multi-harness.md](phase-8-multi-harness.md) |
| A security audit or remediation request, the restricted project's lens need, or a recurring security finding class | Phase 7 (or 7.4 alone) | [phase-7-security.md](phase-7-security.md) |
| A new solo repository needs the kit, or a kit update is needed | 6.3a and 6.3b | [phase-6-consolidation.md](phase-6-consolidation.md) |
| A playbook run ends in rework twice in a month | Playbook change note and replay case | [../standards/playbook-authoring/README.md](../standards/playbook-authoring/README.md) |
