# Plan 013: task progress, a ticket's story across its sessions

Status: approved by the owner on 2026-11-07 (session engineering-os-59, "Siga em frente, implemente" on the decision sheet: slices A, B and C at their recommendations; the model-written summary, layer 3, not chosen). Size L: it crosses the run log, the run ledger, the cockpit model and its page, so it is cut into slices with a stop after each (R-DEL-02). The design was worked out with the owner over three turns of that session; this plan records it.

## Goal

Open the cockpit and see only what is alive or needs the owner, one line per task, even when the task ran in many sessions; open a task and understand in ten seconds how it advanced, stage by stage (for a bug: reproduced → plan made → plan approved → fixed → retested → reviewed → shipped → done), not skill by skill.

## Problem (2026-11-07, measured read-only on the live Vault)

- 121 subjects, 378 sessions; 57 subjects already join several sessions (up to 46). Only 12 subjects carry a closing note; 109 have no recorded outcome, so the board cannot tell finished from abandoned. 79 subjects had no activity for over 14 days.
- 68 alerts, 56 of them low (friction, no check, unfiled): quality signals, not actions. Alerts expire by time (24 h), not when a later session resolves them.
- A session's title says little: 87 of 378 sessions have one, some filed under the wrong ticket; commits are stored without their subject; an ended session keeps no line of what it did.
- The run ledger records steps, gates, evidence and reviews, but nothing names the stage of the work in plain words; 0 runs exist in the current layout, so today every stage must also be inferred from sessions.

## Design

| # | Decision | Choice |
|---|---|---|
| D1 | Unit | the task = the subject (`project/subject`, the run log's choice: ticket > PR > plan > branch > ad hoc). A session only `mentioned` (CKP-COR-06) counts toward nothing. A branch or PR subject whose name holds a ticket key that is itself a subject is shown under that ticket (alias). |
| D2 | Two axes | **activity** from all its sessions and runs: `running` (a busy session or an active run with a live session), `waiting` (a waiting run, or a live idle session younger than `dormantHours`), `quiet`. **Outcome**, strongest source first: the latest run's closed status (confirmed), the latest run note (confirmed: `ok` → done, `partial`, `fail` → failed, `abandoned`), the tracker's status when a transcript holds it (confirmed, "tracker"), else from sessions (probable: `delivered` with a commit or PR, `no_result` after 24 h without one, else `open`). Two flags: `closed` (any closing outcome: done, delivered, partial, failed, abandoned; the board's Finished column) and `success` (done or delivered; what analytics counts as finished work, as its `taskOutcome` does today). |
| D3 | Reopen | a session that worked on the task and started after its outcome reopens it: outcome `open`, the earlier one kept as `previous`. |
| D4 | Board | Running · Needs you · Stalled (quiet, not finished, active in the horizon) · Finished (with the source of the outcome) · History (quiet and last activity older than 14 days), collapsed by default. Nothing is marked done by age (R-EVID-01). |
| D5 | Milestones | one vocabulary for every kind of work, in order: `started`, `understood`, `reproduced`, `diagnosed`, `planned`, `approved`, `implemented`, `verified`, `reviewed`, `shipped`, `closed`, plus `regressed` (a red check after `verified`). Each milestone event carries its time, the session or run, a plain sentence and its source: `recorded` (a run ledger line: an explicit `milestone` field, else the playbook's gate map in `progress.mjs`) or `inferred` (session facts: first worked session, the tracker fetch, skills, red then green checks, commits, push, PR). |
| D6 | Story per session | headline: the session's note `--title` when written; else the subject of its first commit (slice 2); else a phrase from the milestones it reached ("Reproduced, fixed and retested"); the session title last. Body: the note's `--did`, else the facts (commits, checks, PR, skills as achievements). Every line says where it came from. |
| D7 | Alerts | resource alerts (PROCESS, WORKTREE) last until the resource is gone; quality alerts (FRICTION, NOCHECK, UNFILED) leave the alert list for the analytics; actionable ones (RED, AGENT, WAITING, STALE, BUDGET, CONTEXT, LEDGER) last until the task is finished or a later session on the task supersedes them (a later green check, a later commit). |
| D8 | Text in the digest | the digest keeps no prompt text and no command output (CKP-NFR-05). Commit subjects and PR titles are git and host facts, kept. Storing the session's final message (redacted, cut) is an owner decision, asked at the end of slice 1. |
| D9 | One outcome | the outcome is computed once, in `progress.mjs`; analytics (plan 010 slice 6, `taskOutcome`) reads it once its owner agrees (session engineering-os-6f). |

## Slices

| # | Content | Files | Estimate |
|---|---|---|---|
| 1 | `tools/cockpit/progress.mjs`, pure, tests first: task state (D2, D3, D4), milestones (D5), session story (D6), alert lifecycle (D7) | 3 | 75 min |
| 2 | Run log: the digest keeps commit subjects (`git log` by SHA), PR titles and the edited areas; `note` takes `--title`, `--did` and result `abandoned`; tests first | ~4 | 50 min |
| 3 | Cockpit wiring: `model.mjs` task rows (state, outcome, milestones, story; tracker status; aliases; ledger `milestone`/`summary` fields kept), the board columns and History, the task page's milestone stepper and timeline in place of the status card and "What has been done"; checked in a browser at 1440 and 390 px | ~6 | 90 min |
| 4 | The artifacts write the story: the run contract lets any gate or step line carry `milestone` and `summary`, and each playbook's gates name theirs (plan 012's ground: after its slices, with its session) | ~8 | 60 min |

Final review over the plan's diff after slice 3 (R-REV-01).

## Coordination

- Plan 010 (sessions engineering-os-74 and -6f): their cockpit edits are committed (`f3f44ce`). Slice 3 builds on CKP-TKT-05 (`storyOf`, `statusCard`, `doneList`, `ranOf`, `relationOf`, `phaseSpans`); -6f's slice 7 adds its own card to the ticket page and leaves those to this plan; each tells the other before editing `app.js` or `model.mjs`.
- `log.mjs subjectOf` (a cited key beating a confirmed one) is a separate delivery, not in this plan unless the owner adds it.

## Out of scope

The cockpit writing anything; new tracker calls; clustering ad hoc days by similarity; a model-written summary (layer 3); summarising History; changing `subjectOf`.

## Log

- 2026-11-07, plan written (session engineering-os-59). Coordinated with engineering-os-74 and -6f before any edit.
- 2026-11-07, slice 1 (session engineering-os-59): `tools/cockpit/progress.mjs`, tests first (20 green, red first: module missing). Probed read-only on the live Vault (121 subjects, 378 sessions, 0 runs): board columns 1 running, 5 needs you, 8 stalled, 26 finished, 83 history; alerts 71 → 9 kept, 58 quality, 4 resolved by a later event; session headlines from milestones 149, title 35, facts 178 (no session left as "no result"). Changed on the way: a red check before the first commit is a reproduction only on a bug (`bug` option; a feature's red test is test-first, said in the commit line), so slice 3 needs the task's kind (bug-resolution playbook, or the tracker's issue type); skills become stages by a table, and any skill named "…review…" counts as a review, so Core names no project's skill. Left: slices 2 to 4; D8 asked.
- 2026-11-07, owner: "Implemente tudo que está faltando me retorne todas as fatias prontas": every open decision at its recommendation. D8 yes (the session's last message, redacted and cut to 400 characters; never the owner's prompt); slice 3 before plan 014's split (session engineering-os-89 holds its slices 2 to 4 until slice 3 is committed); the run log's key choice (`subjectOf`) joins slice 2.
- 2026-11-07, slice 2: `tools/run-log/log.mjs`, tests first (34 green; the 4 new ones red first). The digest keeps `commits[].subject` (the subject line of the commit output, else `git log -1 --format=%s <sha>` in the session folder when a proxy hid it), `pr_titles` (from `gh pr create --title`), `areas` (top 5 folders edited) and `last_text`; `note` takes `--title`, `--did` and result `abandoned`. `subjectOf`: a registered key cited under `CITED_MIN` (5) times, never fetched, checked out or on the branch, now ranks after the PR and the plan. A first, wider rule (any unconfirmed registered key) was dropped after a dry run over the Vault moved 13 heavily cited client sessions to their checkout's branch key. Applied: 7 digests re-filed (2 Core sessions from a client key to `plan-001` and `plan-011`, confirmed; 5 client sessions that cited another key once to their branch's ticket, probable), then the 102 transcripts of the last 15 days re-digested (99 with a last message, 30 with a commit subject, 0 errors).
