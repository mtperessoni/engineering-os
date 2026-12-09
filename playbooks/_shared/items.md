# Items and proofs

Read when: writing a sheet's items and proofs, or auditing a run.
Part of the run contract: §4c. The rest of the contract is `shared/run-contract.md`.

## 4c. Items and proofs

[R-ART-02]. Each item closes on a proof by a method of `shared/ac-verify.md` §1, or stays open on the sheet.

**Design items.** Where a change touches a user-facing screen and the ticket or project binds a design source (whatever tool holds it), each touched screen and each state the design draws or a criterion names is an item. It is proved by values read from the design source (spacing, size, colour, radius, type) asserted against the values rendered, in a parity check the project's e2e runner executes through the e2e kit's adapter, rerun at the shipping SHA (`shared/design-parity.md`). A screenshot covers structure and order only, never the values, because values that differ by a few units pass a look by eye. With no design source, the sheet says so as a fact and the owner decides; work with no user interface has no design item.

| Playbook | Items, from | Proof each needs |
|---|---|---|
| `bug-resolution` | the ticket's `PRE`, `STEP`, `OBS`, `AC`, and its design source when the fix changes UI | G1's coverage; `regression N/N`; each `AC` at HEAD; each design item by values |
| `feature-development` | the ticket's acceptance criteria, design source links, `## Test data` | each AC by its method; each design item by values |
| `ticket-tester` | its plan items | each by its planned method |
| `pr-feedback` | each review comment | a fix with its test, or a reasoned reply |
| `pr-review` | each finding | `read` of the cited lines |
| `product`, `product-html`, `product-ticket` | the narration's requirements | each traced to the document (`read`) |
| `doc-audit`, `alert-resolution` | their findings | a `read` or a check |
| `run-audit` | the audited runs' failures | a judge's verdict on the cited record |
| `start-work`, `cron`, `housekeeping` | the request or the job file | the command's output |
| `e2e-kit` | the G-KIT sheet's areas, support files and map lines | the smoke twice (the second `reused`); each promoted spec green once on its target, in `harvest-log.md` |
