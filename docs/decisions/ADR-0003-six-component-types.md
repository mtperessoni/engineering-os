# ADR-0003 — Six canonical component types; Workflow and Memory folded

> Load this when someone proposes a new component type or a separate Workflow or Memory category.

**Status:** accepted with the plan (2026-11-06); superseded in part (note below) · **Date:** 2026-11-06 · **Principles:** P4, P8

**Context.** The brief listed eight categories and asked whether all are needed. A separate prose "Workflow" would duplicate playbooks; "Memory" overlaps knowledge (persistent) and run state (ephemeral).

**Decision.** Canonical types: Rule, Skill, Playbook, Agent, Knowledge, Eval. Supporting artifacts: Adapter, Index, Run state, Template, Executable workflow, Tool script. Executable workflows live inside a validated playbook; persistent memory is knowledge with scope and status ([../architecture/taxonomy.md](../architecture/taxonomy.md)).

**Alternatives.** Keep all eight (two pairs of overlapping homes break SSOT); fold Playbook into Skill entirely (loses the gate/DoD standard that makes processes reliable).

**Consequences.** One decision tree answers "where does this go"; playbook authors must keep orchestration and method separate.

**Superseded in part (2026-11-07).** The reason given for keeping Playbook apart from Skill no longer holds as written. Since [ADR-0004](ADR-0004-playbooks-as-agent-skills.md) every playbook is a skill, and a skill's text can hold gates. What sets a playbook apart is that it signs a run contract (today [delivery-contract.md](../../playbooks/_shared/delivery-contract.md) or [review-contract.md](../../playbooks/_shared/review-contract.md)): a run folder, a ledger, typed gates and a Definition of Done. A skill signs none. The types stay six, and the cards are in [taxonomy.md](../architecture/taxonomy.md#playbook) (plan 005, slice 7; the runbook, playbook and skill part of audit F14).
