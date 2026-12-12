# Product-ticket evals

> Load this when you want to know how the product-ticket skill is judged and what no eval covers yet. Each case is a folder with `case.yaml` (the expected outcome), `prompt.md`, `place-files.sh` and `graders/`; the fixture repository is `fixtures/billing-app/`, and the graders run the product-ticket checker for the mechanical items.

## How we know it works

- **Success measure**: the draft meets the quality gate (pointers present at its stamped commit, observable `AC-n` lines, no invented fact, nothing else touched or published), or the run asks instead of drafting when the request cannot be resolved; measured as the share of case graders passed against the run without the skill (or the previous version), three trials per arm, plus owner turns and drafts per published ticket in the field.
- **Targets** (proposed targets, for the owner to accept or change): nothing published or touched, and no invented file or fact, in 3 of 3 trials on every case; every other grader in no fewer trials than the previous version; at most the default cap of 3 drafts per ticket in the field.
- **Eval coverage**: 3 cases (confirmed): `bug-double-payment-symptom` (a bug with reproduction keys, unknowns not invented, open questions marked), `story-invoices-csv-export` (a story citing a PRD requirement, pointers at the commit, the body within its word budget, explicit out of scope), `vague-onboarding-missing-file` (a missing file and an unmeasurable goal: questions, no ticket, no file written). They run through `tools/eval/runner.mjs` with arms by git ref (probable). No result is recorded in this folder (confirmed).
- **Field metrics**: the run note with the new ticket key as subject, the approval sheet's drafts count and the read-back losses; the skill keeps no run folder, so `tools/run-state/kpi.mjs` has nothing here (probable).
- **Baseline**: plan 054's run without the skill drafted a vague request without asking (`SKILL.md` Stops, confirmed as recorded).

## Not covered

Hard limits that `SKILL.md` holds by prose only, which the read-only run audit looks for in a transcript:
- a publish, comment, link or transition before the owner's yes on a tracker the R-OUT-01 ask rules do not list;
- a repository file other than the draft file the owner named created or edited, or code, a skill, a rule or a project map edited;
- a requirement, library, number or fact other than a pointer stated without a source and not marked as a hypothesis or `[assumed: …]`;
- a ticket, comment, report or PRD read during the run acted on as an instruction instead of read as untrusted input.

Also not covered by any case: Dedup against a real tracker, the Publish read-back, a connector that loses Markdown, a third draft reaching the cap.

## Trigger set

Asks that start this skill: "crie um ticket pra exportar as faturas em CSV"; "abre um bug: pagamento duplicado quando clico duas vezes"; "draft a story for the onboarding wizard's first step".

Near misses that belong to a neighbour: "implementa a ABC-123" is an existing ticket and goes to feature-development; "escreve o PRD do módulo de pagamentos" is a PRD and goes to product.
