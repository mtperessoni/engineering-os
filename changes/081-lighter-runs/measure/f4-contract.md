# F4 measure: the start contract core (plan 081 slice F4)

Date: 2026-12-10. Words by command: `node tools/playbooks/phase.mjs <playbook> <phase> | wc -w`, and per section with `sectionOf` of `tools/playbooks/phase.mjs` over `run-contract.md` (confirmed, counts by command). Core = §intro + §1 + §2 + §4 + §6 + Before the first sheet, the six parts the S0/P0 phases print.

## Before and after

| Row | Before | After | Change |
|---|---|---|---|
| Core (the six parts) | 4218 | 3896 | -322 (-8%) |
| §intro / §1 / §2 / §4 / §6 / Before the first sheet | 129 / 799 / 258 / 2688 / 249 / 95 | 129 / 748 / 258 / 2427 / 239 / 95 | |
| feature-development S0 | 5012 | 4690 | -322 |
| bug-resolution P0 | 5736 | 5414 | -322 |
| ticket-tester S0 | 4270 | 3958 | -312 |
| Trigger sections: §4e (read before the first sheet) | 297 | 629 | +332 |
| §1b (new, read when a root is in question) | 0 | 71 | +71 |

Net for a run that reaches §4e (every run that has a sheet): about -322 + 332 = +10 words over the whole run. The gain is at S0 (-322) and the `append` method text is now read at the first sheet instead of at S0 (probable: the main thread keeps what it needs, the command and the field, in the core; the method is read once, when an append is refused or a line is unclear, and §4 Calls names it).

## Moved (to a trigger section, nothing deleted)

- §1 named roots by mode (external and in-repo paths, the resolver prints each root) -> new §1b, read when the resolver printed no root line.
- §4 state lines, Ledger, Calls, Validate, SHAs, the `process`, `step`, `gate`, `answer`, `evidence`, `artifact` rows: what `append` writes into `state.yaml` (`updated`, `elapsed_min`, `do_not_redo`, `state:` keys, `evidence_kind`), the credential refusal, `ts`, the SHA fill, the `snap` stamp, the sha256 computation, which gate check each line runs (`g1`, `g4`, `proof`, `verdict`, `brief`), what the append prints (`validate`, `budget:`, `processes:` and `last:`, `ledger.mjs open`), the render and label check details, and `has --agent` -> §4e (four bullets). §4 keeps the command, the field and the one sentence that no standalone check follows.
- §1 resolver: "it matches the hint, then the remotes, then the repositories below the folder" dropped (the resolver's own header says it); §6: "the cockpit shows it", "writes it to `state.yaml`" dropped.
- Trigger lines updated: contract Contents, §4e "Read when" (adds "an append is refused or prints a line §4 does not explain"), §9 table row.

## Kept in the core, with the reason (the core stays above 1,800)

- §1 S0 order, resolver command and exit rules, `repo: ?` rule, roots, proxy rule (the brief names them).
- The ledger kinds table and every field format an append validates, `late`, `back`, `deviation`, `agent_id`, `ask`, `snap`, `verbatim` rules (EFF-05: moving a format raises refused appends; plan 077's "Not reached").
- Complete and current (five bullets), §4b run records, Redaction (pinned by `shared-text-075.test.mjs`), Re-entry, Side-effects check, Evidence IDs: agent policy or a command with its exit codes, not a tool's method.
- §6 progress line format and §Before the first sheet: the S0 output follows them.
- No field format moved; no anchor removed (§intro, §1, §1a, §2, §2d, §4, §4b, §4e, §6, §6a, §8, §9 and Before the first sheet are all present; `doc-audit` contract-ref: no new error).

## What remains above 1,800 and why

About 2,100 words of the core are the table (about 1,000) and the policies listed above. Reaching about 1,800 needs a policy cut (for example the Complete and current bullets or the Layout rules), which the brief and owner memory rule out here; a further saving would come from a tool that prints the field formats on demand (`ledger.mjs --help` already lists kinds), then the table could shrink to the required fields only (a decision for the main thread, not done).

## Tests

`node --test tools/playbooks/*.test.mjs tools/run-state/*.test.mjs`: 726 tests, 726 pass, 0 fail (output to `%TEMP%/eos/f4/tests.txt`). `node tools/doc-audit/check.mjs playbooks/_shared/run-contract.md`: one error (`playbooks/_shared/watch.md` orphan, tracked and unmodified, present at the base), no new one.
