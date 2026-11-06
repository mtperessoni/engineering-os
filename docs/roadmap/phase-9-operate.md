# Phase 9 — Operate

> Load when running the system after the MVP. Goal: the OS keeps improving and stays small through a weekly and a monthly cadence. Detail: [../standards/evaluation/field-metrics-and-reviews.md](../standards/evaluation/field-metrics-and-reviews.md), [../architecture/governance.md](../architecture/governance.md).

## Cadence (committed, R1-D16; outside the slice totals)
| Cadence | What | Time |
|---|---|---|
| Weekly | Inbox, session-scan cards and promotion triage, conflicts, `eos audit`, demotions applied by tooling | ~15 min |
| Monthly | The generated report (`eos metrics`, slice 6.5): usage, eval trends, tokens, staleness, deprecation candidates. Until 6.5 lands, a manual read of the archived run states | 30 min |
| Every third monthly report | Adds the constitution review: rule budget, principles, standards, triggers | +30 min |

## Triggers (only when they fire; nothing is built before)
- **`validated` milestone:** a playbook is to be installed in a team repository or shared with another person ([playbook DoD](../standards/playbook-authoring/definition-of-done.md), last section). Until then it stays at `experimental` and its archived field runs gate its use. The old plan for the milestones (9.0a–9.3b: driver, fixture repo, fake tracker, graders, cases and runs per playbook) is archived: [../archive/roadmap/phase-9-operate.md](../archive/roadmap/phase-9-operate.md).
- **Security work** (an audit or remediation request, the restricted project's lens need, or a recurring finding class) or **a second harness in real use** (≥ 3 sessions a week for 2 weeks, or a cross-model review request): the old plans are archived in [../archive/roadmap/](../archive/roadmap/); re-plan from them then.
- **T1** (a lexical index, which also brings back a search CLI, R1-D9; T2–T5 wait for evidence): [../architecture/knowledge-lifecycle.md](../architecture/knowledge-lifecycle.md) §6. **Fan-out ≥ 3 units in a validated playbook:** [../architecture/agents-and-orchestration.md](../architecture/agents-and-orchestration.md) §7. **A contract forbids co-mingled notes:** per-client vault split ([../architecture/stores-and-layout.md](../architecture/stores-and-layout.md)).
- **New solo repository needs the kit, or a kit update:** 6.3a and 6.3b ([phase-6-consolidation.md](phase-6-consolidation.md)). **A playbook run ends in rework twice in a month:** change note and replay case ([../standards/playbook-authoring/README.md](../standards/playbook-authoring/README.md)).
