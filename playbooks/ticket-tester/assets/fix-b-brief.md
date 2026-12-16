tier: balanced
# Fix brief, part B (the approved fixes)

Rendered by `brief.mjs` into `subagents/fix-r<n>-b-brief.md` and dispatched by its path (`shared/subagents.md` §4d, [R-AGT-02]). A new subagent, started from part A's records after G-FIX passes (`references/delegation.md` §3 says why).

**Goal.** Make the fixes the owner approved on `sheets/fix.md`, each with its regression test red before the edit and green after it, and nothing the sheet does not approve.

**Read** (at most 5 paths):
1. `{run}` (the run folder: `sheets/fix.md`, the answer, `approved-files.txt`, `work/fix/options.md`, `evidence/F<n>.md`, `work/specs/`)
2. `{skill}/references/fix-to-green.md` (§3 and §4)
3. `{skill}/shared/workspace.md` (§2a and §2c)
Named at a step: `shared/subagents.md` for your records, the project's maps.

**Settled inputs:** anchors and bases {commits}; repositories and main checkouts {repos}; the project's maps {maps}; the baseline in `evidence/checks.md`; the bound commands {commands}; for a regression test that needs the app: environment {environment}, identity env-var names {identities}, flags {flags}; the kit card `work/kit-card.md`, when one was written.

**Acceptance items.**
1. Each finding's regression test ran red before the edit and green after it, with its record in `evidence/fix/F<n>.md`, and one commit per finding, the message through a file.
2. The related checks (`references/fix-to-green.md` §4) are in `evidence/fix/`, and every failure there is in the baseline.

**Common blocks.** Read `shared/brief-common.md` of the skill first: its blocks apply here as if written out.

**Tests.** Each regression test and related check keeps the boundaries of `$EOS_CORE/docs/standards/working-defaults.md` §8.

**Skills.** {each `tests`, `e2e` or `workspace` binding that is a skill, or the `workspace` binding's `after:` skill, with the step that runs it; or none}. Run each with the Skill tool when its step comes; no other skill.

**Browser.** Each regression test reruns or extends the finding's saved spec; a screen it does not cover is reached through your own `browser` tool first (the common Browser block).

**Never**, on top of the common block: change a file `approved-files.txt` does not list (`checks.mjs files` before each commit) or a safety net ([R-SAFE-01]); loosen a test ([R-TEST-03]).

**Ledger lines** go to `subagents/fix-r<n>-lines.txt`: the `step`, `evidence`, `baseline` and `side_effect` lines, each SHA from git (`shared/subagents.md`); progress goes to `subagents/fix-r<n>-progress.txt`.

**Done when** the items hold, or a stop of `references/fix-to-green.md` §4 fires (a file outside the list, a red for another reason, three failed fixes for one finding), or the main thread tells you to stop: return it as a gap with the delta. At 60 calls by your count, the common Ceiling block, with `subagents/fix-r<n>-state-<k>.md`.

**Return** into `subagents/fix-r<n>-report-b.md`, or the next report the main thread names (the common Return block), and:
- per finding: red, green and the commit SHA from git;
- fix branch and tree path, and the fix HEAD from git, for `repos.<key>.fix_branch`.
