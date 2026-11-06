# C0 change note: plan audit note 4 (playbook standard)

**Date:** 2026-11-06 · **Class:** C0 (`docs/standards/playbook-authoring/**`, `docs/architecture/governance.md`) · **Approved by:** the owner on 2026-11-06 (audit notes 4-8) · **Source:** [audit.md](audit.md), note 4. Style as in [c0-audit-1-3.md](c0-audit-1-3.md).

## Today vs proposed (applied)
| File | Today | Proposed (done) | Where it went |
|---|---|---|---|
| anatomy, anti-patterns, design-process, example-walkthrough, templates/phase.md.tmpl | 31 generic section descriptions, a 20-step design method, an illustrative playbook (800 lines) | Cut | Vault `os-plan/cut-2026-11-06/standards/playbook-authoring/` |
| review-checklist.md (127) | Review, versioning, retirement, change-note format | Merged: change-note format (today vs proposed, R-DEL-06), versioning and deprecation in 3 short blocks | `architecture/governance.md` "Change note format"; original in the Vault cut folder |
| testing.md (124) | Generic scenario theory plus replay and field runs | Cut; the replay and field-run lines that are ours go to formats-and-runner §3 (see merge text, applied by the note 5 owner) | Vault cut folder |
| README.md (180) | Anatomy table, DoD glance, template rationale, requirement coverage | 55 lines: v0 block, §1, §3 (with R2-D12), §6, parts list | `.before` copy in the Vault |
| definition-of-done.md (151) | 41 generic PB-DOD items, publication table, brief-scale table | 56 lines: 7 PB-DOD IDs other files cite (07, 08, 11, 13, 23, 27, 30), §3 owner-rule map, §4 maturity criteria, one publication paragraph | `.before` copy |
| writing-steps.md (150) | Rules, rewrites, size rules | 47 lines: step block, `Load:` syntax, the SW IDs others cite (06, 12, 14-18, 19, 21, 22) | `.before` copy |
| branching-and-exceptions.md (185) | Route and parallel tutorial | 83 lines: X-* exceptions, resume, handoffs, escalation, loop limits; decisions and routes in one paragraph | `.before` copy |
| templates/SKILL.md.tmpl (213) | Full anatomy skeleton | 102 lines: frontmatter, Start, G-SCOPE, Finish, G-LEARN; longer than the 70 target because the standard gates are kept whole | `.before` copy |
| gates-and-evidence.md, run-state and report templates | — | Kept; one link in gates-and-evidence CL-01 repointed from testing.md to formats-and-runner | — |

## Effects
- **Slices:** 0.6a, 3.1, 3.2 read only the kept files; no change. 3.13 loses the phase template (writes phase files from v1 itself). LC-12/LC-15 stay candidate, described in words in the DoD file.
- **Lint rows:** PB-DOD-IDs that eval-types and the designs cite still resolve. Other PB-DOD IDs (01-06, 09, 10, 12, 14-22, 24-26, 28, 29, 31-41) no longer exist; no kept file cites them. The anchors `#4-create-do-not-create...`, `#7-anatomy-at-a-glance`, `#5-publication-criteria` are gone; no file outside the standard linked them.
- **Create/do-not-create criteria** (old README §4) are dropped with the audit's approval; the create decision is recorded in the change note under "Decision".

## Rollback
Move the cut files back from the Vault folder and restore the `.before` copies (governance too).
