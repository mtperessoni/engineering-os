# ADR-0003 — Six canonical component types; Workflow and Memory folded

> Load this when someone proposes a new component type or a separate Workflow or Memory category.

**Status:** accepted with the plan (2026-11-06) · **Date:** 2026-11-06 · **Principles:** P4, P8

**Context.** The brief listed eight categories and asked whether all are needed. A separate prose "Workflow" would duplicate playbooks; "Memory" overlaps knowledge (persistent) and run state (ephemeral).

**Decision.** Canonical types: Rule, Skill, Playbook, Agent, Knowledge, Eval. Supporting artifacts: Adapter, Index, Run state, Template, Executable workflow, Tool script. Executable workflows live inside a validated playbook; persistent memory is knowledge with scope and status ([../architecture/taxonomy.md](../architecture/taxonomy.md)).

**Alternatives.** Keep all eight (two pairs of overlapping homes break SSOT); fold Playbook into Skill entirely (loses the gate/DoD standard that makes processes reliable).

**Consequences.** One decision tree answers "where does this go"; playbook authors must keep orchestration and method separate.
