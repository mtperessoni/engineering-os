tier: deep
# Fix brief, part A (step 25)

Rendered by the main thread into `subagents/fix-r<n>-brief.md` and passed as the subagent prompt ([R-AGT-02]). Part B, the fix from the approved sheet, is `assets/fix-b-brief.md`, a new subagent.

**Goal.** Read-only: for the findings {findings}, name each cause and its options, with the callers each option changes, so the owner can decide on the fix sheet knowing what it can regress.

**Read** (at most 5 paths):
1. `{run}` (the run folder: `evidence/F<n>.md`, `verification/ac-matrix.md`, `work/specs/`)
2. `{skill}/references/phases/p6-fix.md` (step 25)
3. `{skill}/references/fix-to-green.md` (§1 and §2)
The files these name at a step (`shared/subagents.md` for your records, the project's maps) are read when that step starts.

**Settled inputs:** anchors and bases {commits}; repositories and main checkouts {repos}; the project's maps {maps}; the baseline in `evidence/checks.md`; the kit card `work/kit-card.md`, when one was written: read it instead of the kit's docs (`{skill}/shared/ac-verify.md` §2, Kit card). Do not re-ask any of them.

**Acceptance items.**
1. `work/fix/options.md` has, per finding, the cause with its label, one to three options with a recommendation, each changed symbol's callers with the flow and the row or test that covers them, the regression test and the files, with minutes.

**Browser.** A screen you look at to name a cause is reached by rerunning the finding's saved spec, or through your own `browser` tool, signed in by file ([R-TEST-05], `{skill}/shared/browser-testing.md`).

**Limits.** Read-only: change no file, push, post or call a tracker write; raw output goes to `<tmp>/eos/{run name}/`, never into `{run}` (contract §4b); never read a credential's value; remove no worktree and touch no machine-wide service; every process you start is stopped before you return ([R-OPS-01], every process hidden and every browser headless per [R-OPS-03]). The owner is never asked: a question returns as a gap.

**Records.** As `shared/subagents.md` says: your lines in `subagents/fix-r<n>-lines.txt`, each SHA from git, for the main thread to append.

**Done when** item 1 holds, or a stop of `references/fix-to-green.md` §4 fires, or the main thread tells you to stop: return it as a gap with the delta. At 60 calls by your count: write `subagents/fix-r<n>-state-<k>.md`, start your report with `ceiling` and return, and a new subagent continues from it.

**Return** into `subagents/fix-r<n>-report-a.md` ([R-AGT-02]), each fact with its label (confirmed or probable) and the record it rests on:
- per finding: the cause and the recommended option;
- risks: each caller no row or test covers, with how the re-test checks it;
- gaps;
- `browser: used` or `browser: not used, <reason>`;
- the last line, exactly `report: done`.
