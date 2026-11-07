# 015 Operator stages: where each task is, who holds it, and its pull request

Size L (a new Vault file per subject, `remote.yaml`, and cockpit wiring), cut into two slices. Approved 2026-11-07 in session engineering-os-67: the owner answered "Siga em frente e implemente" and then, on the decision sheet, "Fatia 1 agora", "Curta + detalhe" and "G5: sim, entrega S separada".

## Problem (2026-11-07, seen on the live cockpit)

- The board's columns are activity and time (Working, Needs you, Active today, Quiet this week); a task's stage shows only as prose ("Last outcome: partly done; left: …"), and a quiet ticket shows only "Last activity 27 h ago".
- A ticket page says "Nobody is working on it now · nothing waits for you" and nothing about where it is: one ticket of project `a` shows "PR opened" in three of its four sessions and no way to tell whether a PR is open, approved or merged. The cockpit never reads the code host.
- Work without a playbook has no stages ("this work did not go through a playbook, so its steps were not recorded"); that is most ticket work.
- "8 waiting for you" counts sessions that merely finished ("Finished, waiting for your next instruction") beside real decisions; the sidebar's red "Alerts 8" sits beside "Nothing needs a look".
- 109 of 121 subjects have no recorded outcome (plan 013's measure), so the board cannot tell finished from abandoned.

## Stage contract

A task's stage extends plan 013's milestones (D5); it adds no second vocabulary. The card shows four stages; the ticket page shows the milestones behind the current one.

| Stage (card) | Milestones behind it (ticket page) | Entered when |
|---|---|---|
| **Doing** | started, understood, reproduced, diagnosed, planned, approved, implemented, verified, reviewed | the first session that worked on the task (plan 013) |
| **PR** | `pr_opened`, then `ci_red` / `ci_green`, `changes_requested`, `approved` | a PR of the task is open (`remote.yaml`), else plan 013's `shipped` from a session's `gh pr create` (probable) |
| **Merged** | `merged` | a PR of the task is merged (`remote.yaml`, confirmed) |
| **Closed** | closed | plan 013's closing outcome: a run closed or a note written (confirmed) |

The new milestones (`pr_opened`, `ci_red`, `ci_green`, `changes_requested`, `approved`, `merged`) are `recorded` facts from the code host, with the PR's own times.

**Who holds it, and the next move.** Beside the stage, one of: **agent** (a session works on it now), **you**, **others**, **nobody** (quiet and not closed: pick it up or close it), with the next move, most urgent first: an agent working (watch); a question or decision (answer); red CI, changes requested, a draft PR (fix, answer, mark ready); a session that finished its turn (check, then continue or close); CI running or a review pending (others); an approved PR (merge); a merged task (close with a note). This answers "whose move is it" before "how long". The rule is `tools/cockpit/shared/stages.mjs` `taskStage`; its words are `STAGE_WORDS`, `HOLDER_WORDS`, `NEXT_WORDS` in `shared/vocab.mjs`.

**Backflow.** A regression after a retest (plan 013's `regressed`), a PR closed without merge, changes requested on a PR, a task reopened after its closing outcome. Backflows per task are the rework measure (they replace guessing from tokens). `remote.yaml` keeps each PR's current state, not its history, so the PR part is a lower bound.

## Design

| Part | What |
|---|---|
| `tools/pr-sync/sync.mjs` (slice 1) | For each registered project, each `repos.*.remote` on a host with an adapter: list the owner's PRs (`gh pr list --author @me --state all`), match each to an existing subject folder (a ticket key of the project's prefixes in the branch or the title; else `pr-<repo>-<n>`; else `WIP-<branch>`, the run log's own names), and write `remote.yaml` there: per PR its number, redacted title, URL, state, CI, review decision and times. It writes only into folders that exist and never creates a subject. Hosts without an adapter are reported, never guessed. |
| Cockpit (slice 2) | Reads `remote.yaml`; `progress.mjs` gives each task `stage`, `holder`, `next` (one sentence) and `backflows`; the board gains **Group by Stage**; the card shows the four-stage stepper and the holder; the ticket page shows the PR panel and the milestones; **Needs you** splits into Decision, Check the result, Finished (close or continue), and only the first two count in the top line; a **Close** button copies the `log.mjs note` command (the cockpit stays read-only); the alert badge and Needs a look share one count; Analytics counts backflows per task. |

## Slices

| # | Content | Files | Estimate |
|---|---|---|---|
| 1 | This plan with the stage contract; `tools/pr-sync/` (sync, tests first with a fake `gh`, README) | 4 | 75 min |
| 2a | `shared/stages.mjs` (stage, holder, next move, backflows; pure, tests first) and its words in `shared/vocab.mjs`: new files and an append only, so it runs now | 3 | 30 min |
| 2b | Cockpit wiring of the design above, tests first; checked in a browser at 1440 and 390 px, light and dark; final review over the plan's diff (R-REV-01). Runs after plan 013 slice 3 and plan 014 slices 2 to 4 are committed, in their new layout; a fresh reader reviews this design before its code (R-DEL-05). | ~8 | 120 min |

A separate S delivery (owner, 2026-11-07): register `engineering-os` as a project (PRD 010 gap G5).

## Coordination

- Plan 013 (session engineering-os-59) owns the milestone vocabulary and the board columns; slice 2 adds the milestones above through it, after its slice 3.
- Plan 014 (session engineering-os-89) splits `app.js` and `model.mjs`; slice 2 writes into the split files.
- Plan 016 (session engineering-os-3e, open sessions grouped by topic in Now) owns `lightOf(session)` in `tools/cockpit/shared/orchestrate.mjs`: question, decision, report, busy, seen, dormant, ended. Slice 2 reads it rather than a second rule (R-SSOT-01): question and decision are **Decision**, report is **Finished (close or continue)**; `taskStage` takes the lights of the task's sessions as input. **Check the result** has no light yet: engineering-os-3e put it to the owner as its slice 2 decision; until then report = Finished. Plan 016 shows this plan's stage and holder on each topic group.

## Out of scope

Tracker status (Jira needs a credential outside the session; a later adapter); Bitbucket CI (its pull-request token reads no pipeline); cost in US dollars; starting or steering sessions from the cockpit; a session-start hook binding a session to a ticket.

## Log

- 2026-11-07, plan written (session engineering-os-67). Found while sizing: project `a` (where most ticket work happens) is on Bitbucket, so `gh` covers projects `b` and `c` only.
- 2026-11-07, slice 1 done (session engineering-os-67), tests first: `tools/pr-sync/sync.mjs`, its test (6 green, red first: module missing) and README; `log.mjs` exports `slug` so the folder names have one rule (its 34 tests green). Live run: 9 PRs written to 9 subjects of projects `b` and `c`, 92 PRs without a subject folder, the Bitbucket repos of `a` skipped; the Vault's git status unchanged (the files are ignored). First fact it surfaced: a PR of project `c` merged with CI red. Next: slice 2 after plans 013 slice 3 and 014 slices 2 to 4 are committed; then the G5 delivery.
- 2026-11-07, owner: "implemente todas as fatias". Plan 013 slice 3 (engineering-os-59) still holds `model.mjs`, `progress.mjs`, `app.js`, `app.css` uncommitted and plan 014 slices 2 to 4 have not started, so slice 2 was cut: **2a done** (engineering-os-67), tests first: `shared/stages.mjs` and its test (12 green; red first: module missing, then words missing), `STAGE_WORDS`, `HOLDER_WORDS`, `NEXT_WORDS`, `BACKFLOW_WORDS`, `PR_WORDS` appended to `shared/vocab.mjs`; the whole cockpit suite 112 green, 2 skipped (as before). **G5 done**: `<Vault>/projects/engineering-os/project.yaml` (remote `github.com/mtperessoni/engineering-os`, tracker none); `which-lite` resolves Core to it and project `c`'s checkout still to `c`; a one-off script moved the 32 digests whose `cwd` the resolver now gives to `engineering-os` and the 14 notes files of Core subjects out of `_unregistered` (121 eval digests and 7 of other folders stay); PRD 010 §9 G5 marked closed. **2b waits** for those commits.
- 2026-11-07, G5 follow-up (reported by engineering-os-3e): every Core commit was blocked, term-check saying the term list is older than the new `project.yaml`. Cause, older than G5: `tools/terms-derive.mjs` fails closed on `projects/_unregistered/`, the run log's bucket without a registry, so the list could not be regenerated since that folder appeared. Owner's yes (R-SAFE-01): `terms-derive` skips a `_` folder only when it has no `project.yaml` (one with a registry is still read and validated); test first in `tools/lib/terms.test.mjs` (red, then 36 term, hook and Vault tests green). `local/terms.txt` regenerated: 71 rows before and after, identical but the selftest row; the pre-commit term check exits 0.
- 2026-11-07, plan 013 slices 3 and 4 committed (`f4278a8`, engineering-os-2a); their subject row fits `taskStage` as is: `outcome` (`closed`, `confidence`, `since`, `reopened`, `previous`) and `milestones.events`. Plan 014 (engineering-os-9c) now splits `app.js` and `model.mjs` and holds `web/` and `model.mjs` until it says they are free; slice 2b starts then, in the split files.
- 2026-11-07, where 2b goes in plan 014's layout (engineering-os-9c): `remote.yaml` read in `sources/vault.mjs`, the subject row's field in `model.mjs` `buildSnapshot` and documented in `contract.mjs` (`contract.test.mjs` fails on an undocumented built field); the stage stepper and PR panel in `web/js/ui/task.js` (or a new `ui/*.js`) and `views/ticket.js`; Group by Stage in `ui/work.js` (`board`, `boardControls`). Plan 014 leaves `shared/vocab.mjs` and `shared/stages.*` to this plan and sends its sha when `web/` and `model.mjs` are free.
- 2026-11-07, slice 2b done (engineering-os-34), tests first, after plan 014 (`21a25bf`) and plan 010's page work (`fcfa95e`): `sources/vault.mjs` `readRemote`; each subject row carries `remote` and `stage` (`taskStage` over the outcome, the milestones, the lights of its sessions and `prOpened`), documented in `contract.mjs`; `web/js/ui/stage.js` (stepper, holder, next move, PR list, backflows, close command, the ticket page's "Where it stands" card); the card shows the four stages instead of the milestone bar (the owner's "Curta + detalhe"); Group by Stage; `derive.js` `alertsToLook`, one rule for the rail's badge and Now's "Needs a look"; analytics reason `backflows` ("Went back", from two). The Needs-you split by light is plan 016's (engineering-os-1c), which reads `row.stage`. Found in the browser and fixed: plan 013's `shipped` is also a plain push, so Core plans showed as PR; only a session that opened a PR (`prs`) now makes a probable PR stage (PR column 14 → 2); a merged PR showed "review needed". Checked at 1440 and 390 px, light and dark: no page scroll, no console error, rail and Now both 1 alert.
- 2026-11-07, review 1/5 (fresh reader over the plan's diff): 0 Critical, 0 High, 2 Medium, 3 Low. Fixed, each with a test: a project with a repository `gh` could not read is kept as it was (it wrote partial facts and moved a task's stage); a `remote.yaml` no PR matches any more is removed (a PR could sit in two tasks, its old state forever); `--limit` 100 → 500; the close command runs the same in PowerShell and bash, from the Core folder, values reduced to the run log's folder characters. Kept: `taskStage` reads plan 016's `check` light, decided in `4ffb09f`, whose code lands with plan 016 slice 2. Tests: cockpit, pr-sync and terms 170, 169 green, 1 skipped.
- 2026-11-07, follow-up (owner: "A: sync automático", size S): the run log's SessionStart hook also starts `pr-sync --every 15`, detached, hidden and silent; `sync.mjs` `due` and `markRun` keep the last start in `<Vault>/local/pr-sync-last.json`, marked before the sync; a failure goes to `local/pr-sync-errors.log`. Tests first (red: `due` missing, then the hook started one job): pr-sync 9, run-log 37, cockpit and both 273, 272 green, 1 skipped. Live: the first `--every 15` synced in 11 s, the second returned in 0 s; `~/.claude/settings.json` already runs `log.mjs hook` at SessionStart, so no setting changed.
- 2026-11-07, follow-up B (owner: "siga em frente"; size M): Bitbucket Cloud adapter in `tools/pr-sync/sync.mjs` (`listBitbucket`, `bbRecord`), read-only, with the credential project `a`'s `bindings.pr_api` already names (both variables set in the owner's user environment; no new decision needed); CI `none` (its token reads no pipeline, per the project's PR extension); `syncVault` is async; in `--every` mode a repository that could not be read goes to `local/pr-sync-errors.log`. Tests first (red: `bbRecord` missing): pr-sync 12 green. Live: 75 PRs in 56 subjects (66 of project `a` in 47), 1026 PRs without a subject folder, 22 s; one ticket that showed "PR opened" in three sessions now reads 2 merged and 1 open and approved. Noted: Bitbucket has no author filter here, so a teammate's PR on the same ticket counts toward its stage.
