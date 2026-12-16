tier: deep
# Fix brief, part A (causes and options for the fix sheet)

Rendered by `brief.mjs` into `subagents/fix-r<n>-brief.md` and dispatched by its path (`shared/subagents.md` §4d, [R-AGT-02]). Part B, the fix from the approved sheet, is `assets/fix-b-brief.md`, a new subagent.

**Goal.** Read-only: for the findings {findings}, name each cause and its options, with the callers each option changes, so the owner can decide on the fix sheet knowing what it can regress.

**Read** (at most 5 paths):
1. `{run}` (the run folder: `evidence/F<n>.md`, `verification/ac-matrix.md`, `work/specs/`)
2. `{skill}/references/fix-to-green.md` (§1 and §2)
Named at a step: `shared/subagents.md` for your records, the project's maps.

**Settled inputs:** anchors and bases {commits}; repositories and main checkouts {repos}; the project's maps {maps}; the baseline in `evidence/checks.md`; the kit card `work/kit-card.md`, when one was written.

**Acceptance items.**
1. `work/fix/options.md` has, per finding, the cause with its label, one to three options with a recommendation, each changed symbol's callers with the flow and the row or test that covers them, the regression test and the files, with minutes.

**Common blocks.** Read `shared/brief-common.md` of the skill first: its blocks apply here as if written out.

**Tests.** A spec you rerun to see a screen keeps the boundaries of `$EOS_CORE/docs/standards/working-defaults.md` §8.

**Browser.** A screen you look at to name a cause is reached by rerunning the finding's saved spec, or through your own `browser` tool (the common Browser block).

**Never**, on top of the common block: change any file (read-only); touch a machine-wide service.

**Ledger lines** go to `subagents/fix-r<n>-lines.txt`, each SHA from git (`shared/subagents.md`).

**Done when** item 1 holds, or a stop of `references/fix-to-green.md` §4 fires, or the main thread tells you to stop: return it as a gap with the delta. At 60 calls by your count, the common Ceiling block, with `subagents/fix-r<n>-state-<k>.md`.

**Return** into `subagents/fix-r<n>-report-a.md` (the common Return block), and:
- per finding: the cause and the recommended option;
- risks: each caller no row or test covers, with how the re-test checks it.
