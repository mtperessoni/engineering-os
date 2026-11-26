# Items and proofs

Read when: writing a sheet's items and proofs, or auditing a run.
Part of the run contract: §4c. The rest of the contract is `shared/run-contract.md`.

## 4c. Items and proofs

[R-ART-02]. Each item closes on a proof by a method of `shared/ac-verify.md` §1, or stays open on the sheet.

| Playbook | Items, from | Proof each needs |
|---|---|---|
| `bug-resolution` | the ticket's `PRE`, `STEP`, `OBS`, `AC` | G1's coverage; `regression N/N`; each `AC` at HEAD |
| `feature-development` | the ticket's acceptance criteria, design links, `## Test data` | each AC by its method; a linked frame: `capture` |
| `ticket-tester` | its plan items | each by its planned method |
| `pr-feedback` | each review comment | a fix with its test, or a reasoned reply |
| `pr-review` | each finding | `read` of the cited lines |
| `product`, `product-html`, `product-ticket` | the narration's requirements | each traced to the document (`read`) |
| `doc-audit`, `alert-resolution` | their findings | a `read` or a check |
| `run-audit` | the audited runs' failures | a judge's verdict on the cited record |
| `start-work`, `cron`, `housekeeping` | the request or the job file | the command's output |
| `e2e-kit` | the G-KIT sheet's areas, support files and map lines | the smoke twice (the second `reused`); each promoted spec green once on its target, in `harvest-log.md` |
