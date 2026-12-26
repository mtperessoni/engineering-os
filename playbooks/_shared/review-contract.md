# Review contract

Read when: a run of pr-review, doc-audit or run-audit starts. It is the whole contract of those runs: the boundaries never crossed, the records, the loop brake and everything else left to you (plan 103). It leans on `shared/delivery-contract.md`.

## 1. Boundaries

`shared/delivery-contract.md` §1 items 1, 6, 7, 8, 9 and 10 hold: read them there. Item 1 has one exception: pr-review submits the verdict, an approval included, on that item's own answer. What each playbook adds is in its `SKILL.md`, Specific boundaries.

## 2. Records

- Open the run as `shared/delivery-contract.md` §4 (Records) says; a `step` line per item of the Default flow (id `P<n>`, so the cockpit places it) rides in the shell call that ends the previous one. Batch the rest (plan 101): one `node "$EOS_CORE/tools/run-state/ledger.mjs" append <run> --batch` call at each owner stop writes the sheet as a `file` block with its waiting gate, and one call after the answer writes the `answer` and the passing gate.
- **Gate IDs the cockpit and tools key on** (`tools/cockpit/progress.mjs`, `GATE_MILESTONES`), kept as they are: pr-review `G3.1` (the review sheet) and `G4.1` (posting); doc-audit `G3.1` (the findings sheet) and `G5.1` (the recheck). Every other gate, step and evidence ID is free text or absent; no finding or fact needs an ID of its own.
- Each fact on a sheet or message ends with `(confirmed)` or `(probable)` (`shared/sheets.md`, Labels). Redaction: `shared/redaction.md`. Raw command output goes to a file under `<tmp>/eos/<run>/`, and only counts and failures come back.
- A side effect (a post, a push, a commit) gets its `side_effect` line in the call that does it; `node "$EOS_CORE/tools/run-state/ledger.mjs" outward <run> <action> <target>` before the act says whether it was already done and answered (`shared/outward.md` §5).
- The run ends with `node "$EOS_CORE/tools/run-state/ledger.mjs" close <run> <status> --final <file>`: one call writes `final-message.md`, `report.md` when the run has none, the closing line and the run note, prints validate's findings as warnings and the records sync command, which you run as printed. No separate validate or report batch, no hand-written DoD table.

## 3. Loop brake

`shared/delivery-contract.md` §3 holds for these runs. A new pr-review round is the owner's request after the author pushes, never automatic. A doc-audit fix that touches a script gets the delivery contract's one independent review (§2 item 4).

## 4. What you decide

Everything not in §1 to §3 is your call: the order of the Default flow, whether to read inline or dispatch readers (one per PR, `eos-investigator`: a pr-review reader writes its records), how many, what each reads; a reader that only reads and returns lines (a refuter, a judge, a second reader) is an `eos-reviewer`, which starts no browser server. The fresh refuter, the second reader and the judges (fresh `eos-reviewer`s, one per playbook version, as run-audit says) are the only dispatches a boundary requires, and each must be a fresh agent that did not write the claim it checks. No estimate, progress line or run clock is kept unless the owner asks for one. Ask at once ([R-ASK-01]) when only the owner can unblock you.

## 5. Stops

The owner reads one sheet, a short numbered list with a recommended option per item: pr-review's review sheet (G3.1), doc-audit's findings sheet (G3.1) and run-audit's findings sheet. The request is the yes for the read-only part; each answer to an item is the yes for that one action. pr-review ignores `--hyper` (`shared/hyper.md` §1); the two audits follow `shared/hyper.md` §5.

[R-ASK-01]: ../../rules/core.md
