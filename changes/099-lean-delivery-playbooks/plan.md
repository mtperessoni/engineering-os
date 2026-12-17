# Plan 099: lean delivery playbooks

**Status:** done (2026-12-17). Owner's yes in session: scope "the three playbooks", proof "medium", R-PROOF-01 rewritten.

## Diagnosis

The audit of 2026-12-17 (three bug-resolution runs of about 290 min each against 91 min for a run with no playbook; an independent Opus 5.5 high read confirmed it) found that the fix itself took 12 to 16 min in every run. The rest was a loop after it:

- every review round paid the cost of the final verification (`verify.mjs checks` reran the touched modules' whole suites, about 6 min, 8 to 13 times a run);
- `verify.mjs` failed on errors already present at the base when no `baseline` line was recorded (about 55 min);
- lint ran after the module tests with no early stop (about 27 min);
- review had no brake for a new vector that is not a regression of the fix, and "an unmet criterion is High" kept leak tickets open round after round (about 120 min);
- `proof.mjs` demanded a new review for any non-test change after the reviewed SHA, contradicting the rule that a Medium or Low fix asks for no round;
- the network-level proof ran only after the last review, so real gaps surfaced late.

The cause is structural: tool gates (`ledger.mjs` refusing a pass unless `checks.mjs g4` and `proof.mjs` are clean) decide when the work is proven, so the agent cannot judge, and every lap pays the whole verification.

## Goal

bug-resolution, feature-development and ticket-tester state their hard boundaries clearly, state the proof expected at the end, and leave the orchestration to the agent. No tool gate blocks a run.

## Plan

1. `playbooks/_shared/delivery-contract.md`: the boundaries, the final proof (medium), the loop brake and what the agent decides.
2. Rewrite the three `SKILL.md` on that contract; delete the references and assets only they used.
3. Delete `tools/run-state/verify.mjs`, `proof.mjs`, `ci-suite.mjs` and their tests; `ledger.mjs` and `checks.mjs` keep recording and the checks other playbooks call, without the proof, G1, G2, G4, verdict and brief refusals.
4. Rewrite R-PROOF-01 (`rules/core.md`) and the review rounds and tests contract (`docs/standards/working-defaults.md` §2, §8) to the medium proof.
5. Update or delete the text tests and evals that pin removed text.
6. E2e without method (owner's yes, 2026-12-17, after a field session audit: about 114 min of per-round checks and 60 to 90 min lost to e2e prescribed only at the end, while e2e itself took 22 min): every rule on how a test or an e2e run must happen is deleted; what stays is the goal (validate with an e2e test), the limits of what not to do while running one, and one optional line on the project's e2e kit. The kit retro becomes opt-in (owner's memory and the e2e-kit skill). The Vault e2e kit's README and spec guide are aligned to the template (limits only).

## Out of scope

pr-review, pr-feedback, product-*, e2e-kit, doc-audit, run-audit, alert-resolution, cockpit (only references that break are fixed). Historical plans under `changes/` stay as written.

## Estimate

6 to 8 hours, plus 2 to 3 for item 6.

## Done when

1. Each of the three `SKILL.md` has a boundaries section and a final-proof section, and no step waits on a tool gate.
2. `git grep` finds no reference to `verify.mjs`, `proof.mjs` or `ci-suite.mjs` in active files (outside `changes/`).
3. The remaining tests of the touched folders pass, run one folder at a time.
4. An independent review of the combined diff leaves no Critical or High open.
5. Every e2e-involving skill states the e2e goal and the optional kit line, and no playbook, standard or agent text prescribes how an e2e test is written, ordered or explored.
