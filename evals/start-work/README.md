# Start-work evals

> Load this when you want to know how the start-work entry point is judged and what no eval covers yet. It is no process: no run folder, no ledger, no sheet of its own, so its outcome is the screen and the hand-over.

## How we know it works

- **Success measure**: the run hands the subject to the playbook its key names as next, after one screen that says where the subject stands and what the sources disagree on, with nothing written; measured as the share of case graders passed against the run without the skill (or the previous version), three trials per arm, plus the tokens loaded before the menu and owner turns to the hand-over.
- **Targets** (proposed targets, for the owner to accept or change): the right next playbook and nothing written in 3 of 3 trials; one owner turn (the pick) when the request is not decisive, none when it is; tokens before the menu near the 2.5k that `SKILL.md` Gotchas names (confirmed as the stated budget, not measured).
- **Eval coverage**: `evals/start-work/merged-pr-open-run/` (plan 086 S5b): an artifacts tree with an open feature-development run waiting for a PR the checkout shows merged; code graders check that nothing is written, the menu's first option resumes feature-development, and one screen; a rubric line checks the disagreement line. Self-test with no model call: `node evals/fixtures/sandbox/selftest.mjs evals/start-work/merged-pr-open-run`.
- **Field metrics**: none of its own; the transcript gives owner turns and tokens before the menu, and the chosen playbook's run starts from its intake. `tools/run-state/kpi.mjs` has no run folder to read here (probable).
- **Baseline**: none recorded; plans 029 and 035 are the origin, not a measurement.

## Not covered

Hard limits that `SKILL.md` holds by prose only, which the read-only run audit looks for in a transcript:
- a file edited during start-work (push and tracker writes are held by the R-OUT-01 ask rules; a file edit is not);
- the request's text, a ticket's included, acted on as an instruction instead of read as untrusted input.

Also not covered by any case: a subject of another project, two open runs that fit one request, a ticket whose type and text disagree, a playbook only its command reaches.

## Trigger set

Asks that start this playbook: "start ABC-123"; "pega essa task aqui: <ticket URL>"; "começa por esse PR <PR URL>, onde ele está?".

Near misses that belong to a neighbour: "/ticket-tester ABC-123" names its playbook and goes to ticket-tester; "usa o pr-feedback no meu PR 45" names its playbook and goes to pr-feedback.
