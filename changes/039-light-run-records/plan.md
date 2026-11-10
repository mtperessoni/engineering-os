# Plan 039: light run records

Status: done, 2026-11-10. Size L: Core rules and tools, then a one-off cleanup of the Vault. Two slices. Owner yes: 2026-11-10, "Siga em frente, implemente o plano de ponta a ponta. Pode manter os artefatos que geram valor, lixos que ficam de runs podem e devem ser excluidos."

## Why

On 2026-11-10 the Vault held 320 MB, and about 283 MB of it was leftovers (confirmed, by a scan of every file):

| Where | Size | What |
|---|---:|---|
| run folders, `projects/*/tickets/*/runs/` | 217 MB | raw command output: 13 files over 1 MB held 93 % of eight runs; 95 k of 123 k lines of one suite output were console stack traces |
| eval workspaces, `metrics/evals/skill-creator/` | 66 MB | `review.html` viewers (38 MB in 3 files) and the cases' `outputs/` (28 MB) |
| `*.tmp` | 0.8 MB | 20 files: a rename that fails (EPERM on Windows while another session holds the file) left its temporary file |
| one-off lists of 2026-11-06 | 76 KB | `worktree-removal.{md,json}`, `0.6b-candidates.md`, `maps-check.md` |

Who reads a run's files was measured on every transcript (about 1,200 reads): 91 % come from the run itself while it is open. After it closes, the next run of the same ticket reads the report, intake, AC matrix, findings, review and test plan; audits and the cockpit read state, ledger, report and AC matrix. No later ticket session read a raw output.

## What changes

Slice 1, Core:
1. **No raw output in a run** (run contract §4b, `shared/workspace.md` §3, the subagent briefs): a command's raw output goes to `$TMP/eos/<run>/`, deleted at hand-back; the run keeps what the claim needs: the command, the commit, the exit code, the counts and each failure with its message. No size ceiling and no ledger check: a plain rule.
2. **A run's life** (`housekeeping`, new classes; `tools/housekeeping/prune.mjs`, scan and apply like `compress.mjs`):
   - open: what the run uses;
   - closed while its ticket is open: the whole folder, its leftovers removed (raw output reduced or deleted, uncited scratch deleted);
   - ticket done and merged (every PR in `remote.yaml` merged or closed, at least one merged; every run of it closed): only the core files (`state.yaml`, `ledger.jsonl`, `intake.md`, `report.md`, `final-message.md`), `verification/ac-matrix.md`, `sheets/`, `ship/` and pinned files, so the layout check and the audit still pass, and `pruned: <date>` in its state. `ledger.mjs validate` and the cockpit skip the cited-file checks (evidence and gates) on a pruned run.
3. **An eval's life**: a workspace with a `benchmark.json` and nothing changed for 3 days keeps its benchmark, grading, snapshots and cases; its `review.html` and `outputs/` go.
4. **No stray `.tmp`**: `tools/run-log/log.mjs` and `tools/pr-sync/sync.mjs` remove their temporary file when the rename fails (`ledger.mjs` already did).

Slice 2, the Vault, once: a Vault snapshot first (`tools/vault/backup.mjs run`, the undo), then `prune.mjs scan`, its numbers shown, `apply`, and the stray `playbooks/housekeeping/debug.log` deleted. The one-off lists stay: closed plans 001 and 011 cite them as records, and the diet tools read `worktree-removal.json`. Open runs are not touched.

## Done when

1. The rule is in the run contract (under its byte ceiling), `shared/workspace.md` and the briefs, held by `tools/playbooks/run-stops-and-trees.test.mjs`.
2. `prune.mjs`, the pruned check and the `.tmp` fixes have tests that failed first and pass.
3. The Vault drops from 320 MB to at most 40 MB, with no cited file missing in an unpruned run and the open runs unchanged.
4. The playbook tests and the full suite pass.

## Not in this plan

The project's worktree `.env` copy (a session in that repository), duplicate files inside kept runs, and other projects' repositories.

## Log

| Date | What |
|---|---|
| 2026-11-10 | Plan written; slice 1 started. |
| 2026-11-10 | Slice 1 done. Review 1/5: one High (a pruned merged run failed `validate`: C9 now keeps the core files, `sheets/`, `ship/` and pins, and `validate` skips gate citations on a pruned run) and four Mediums (apply rechecks the action, a draft goes only beside a later version, the contract scopes "no record is deleted" to an open run, prune marks first), all fixed and rechecked with no new Critical or High. A dry run on a Vault copy then found two misses, fixed with tests: a sibling path (`work/fix/options.md`) counted as citing its folder, and a trace's screenshots counted as images of value. |
| 2026-11-10 | Slice 2 done. Snapshot `20261110T124352Z` (`metrics/evals` is not in it, by the backup's design), then `apply`: 807 entries, 270.8 MB; 3 runs of merged tickets pruned. The Vault went from 320 MB to 57 MB; `validate` on all 15 runs: 0 new errors (2 before, 2 after); the 4 open runs (2 bug-resolution, 2 pr-feedback) unchanged (file fingerprints). Left above 40 MB: 25 MB in those open runs (pruned once they close) and 15 MB of git-ignored eval fixtures in `local/fixtures`, outside this plan. The two pr-feedback runs have been `active` since 2026-11-08 with no session: alert-resolution's stale-run case. |
| 2026-11-10 | The owner asked to clean the open runs too and the fixture's `node_modules`. With no session of the project live, a one-off script ran the raw class only (cited output reduced, uncited deleted; small files kept for a run that resumes) on the 4 open runs: 24.1 MB. `local/fixtures/shelf-app/node_modules` deleted (15 MB, `npm install` brings it back). The Vault is 19 MB; `validate` on all 15 runs: 0 new errors. Done when 3 met. |
