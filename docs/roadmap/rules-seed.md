# Rules seed (now a pointer)

> Load this when a document cites a rule ID and you need its text. The seed was the input to slice 0.3. Since the owner's OD-2 yes on 2026-11-06, the canonical text is in [`rules/`](../../rules/core.md), and this file holds no rule text of its own ([R-SSOT-01](../../rules/core.md)). The seed as it was is kept in Vault `os-plan/cut-2026-11-06/roadmap/rules-seed.md.before`.

| Where | IDs |
|---|---|
| [rules/core.md](../../rules/core.md): always loaded (L0) | R-SCOPE-01, R-SCOPE-02, R-SCOPE-03, R-EVID-01, R-OUT-01, R-GIT-01, R-OPS-01, R-SAFE-01, R-LANG-01, R-TEST-01, R-SSOT-01, R-PROJ-01, R-LEARN-01, R-PROG-01 |
| [rules/delivery.md](../../rules/delivery.md): loaded until `playbook-runtime` loads it (R2-D4) | R-DEL-01 … R-DEL-06, R-REV-01, R-AGT-01 … R-AGT-03, R-CTX-01, R-TEST-02 … R-TEST-04, R-TOOL-01, R-DOCK-01, R-EDIT-01, R-OPS-02 |

Citing rule: documents write the ID with a link to this file or to `rules/`, never the rule's text.

## Override class (proposed, approved with OD-2)
Approved with OD-2 on 2026-11-06. Each rule's override class (invariant or default), set (`generic` or `pack`), load trigger and enforcement are columns of [rules/index.md](../../rules/index.md). The classes are defined in [project-isolation §5](../architecture/project-isolation.md#5-when-projects-differ--the-variance-model). Eleven invariants are advisory until a hook enforces them.

## Proposed changes (not in force)
None open. The OD-10 text of R-SCOPE-01 and the OD-12 text of R-OUT-01 are in force: they are in `rules/core.md`, and the owner's `~/.claude/CLAUDE.md` carries the OD-10 text (slice 0.6a). The decision record is [changes/001-phase-0/c0-0.3-rule-pack.md](../../changes/001-phase-0/c0-0.3-rule-pack.md).
