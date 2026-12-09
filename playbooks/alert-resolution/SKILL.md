---
name: alert-resolution
description: >-
  Use when the owner asks to clear or solve cockpit alerts, or names a leftover on this machine ("resolve os alertas", "limpa os processos órfãos", "a máquina está lenta, o que ficou rodando"). Do not use when the subject is old data on disk (housekeeping) or a code defect (bug-resolution).
compatibility: "Needs a shell, Node and git; the operating system's process table; works offline; no tracker and no PR host."
metadata:
  eos-kind: "playbook"
  eos-version: "0.2.0"
  eos-main-tier: "deep"
  eos-maturity: "draft"
  eos-origin: "The cockpit alerts audit of 2026-11-09 (commit 5d0af7b, which added this skill). Plan 078 slice 2 (2026-12-09): an outcome contract."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-09"
---

# alert-resolution

Every alert the cockpit raises and every leftover a session left on this machine ends solved with proof, or before the owner as one question. Leftover processes and worktrees hold memory and disk and block other sessions, and only a proof that nobody's work uses them makes removing them safe. The run covers this machine's projects (the R-PROJ-01 exception in `rules/index.md`) and keeps no run folder: its map lives in the session scratchpad, its list in chat. It runs only when the owner asks, because the owner keeps maintenance manual.

## Done when

- A closing scan (`scan.mjs scan`) lists no item the run reported solved; every other item is on the list, as a question or a "for you" line.
- Nothing was stopped or removed except through `scan.mjs act`, whose recheck passed for that item.
- The report says what changed, what was skipped and why, and the memory freed, each claim labelled ([R-EVID-01]).
- The run note (`--subject alert-resolution`, [R-LEARN-01]); a kind of problem investigated twice is its candidate, proposing a new process file.

## Hard limits

- A process, session or worktree is stopped or removed only through `node "$EOS_CORE/tools/alerts/scan.mjs" act`, because its recheck refuses an item that changed since the scan, and its proof shows nobody's work uses it (the R-OPS-01 exception in `rules/index.md`).
- A worktree goes only through `act`, which removes without `--force` and keeps the branch, because a forced removal or a deleted branch loses uncommitted work and commits; the [R-GIT-01] guard (`tools/hooks/guard.mjs`) refuses a direct forced one.
- A failed removal is reported with the tool's message, not retried another way.
- A process that holds a file in the tree is left running; the removal waits for it.
- A stop or removal that needs the owner's yes applies only to the items their reply names, because it cannot be undone: `act` stops an unowned dev tool or removes a worktree only with `--yes`; tying `--yes` to the reply is prose only.
- A live session or its background job is never stopped from here, and a parked one only on its own yes ([R-CTX-01]); `act` refuses a session used since the scan.
- No tracked file is edited: a code or doc fix is proposed for a delivery. Prose only.

## Gotchas

- Item ids change between scans, and `act` refuses an old map (its refusal prints the limit): an answer never carries over to a new map; scan, list and ask again.
- A parent chain alone proves little: a live suite's 36 worker processes had a broken one (cockpit alerts audit, 2026-11-09). Read an unowned process's command before listing it (`references/processes.md`).
- A squash merge leaves the branch out of `git branch -r --merged`, so a merged tree looks unmerged; check its PR too (origin not recorded; `references/worktrees.md`).
- A process tied to a folder only by its current directory is invisible to the scan, so "unused" means only that no session, command or task names the folder (origin not recorded; `references/worktrees.md`).
- Closing an idle session loses a draft typed in its tab and never sent; the transcript stays (origin not recorded; `references/idle-sessions.md`).

## Stops

- **The list**, the one standing stop: **Solved** (what was done, with its evidence), **Needs an answer** (numbered, one batch or proposal per number), **For you** (what only the owner can settle elsewhere). By default one reply settles every number (`1 yes, 2 no`), because the owner answers once per run. It ignores `--hyper` (`shared/hyper.md` §1).
- Ask at once when an investigation's fix cannot be undone or could touch someone's work (`references/investigate.md`).

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| Start | the rules for outward actions | none | `shared/gates.md` (start) |
| Processes | stopped or recorded processes, items for the list | none | `references/processes.md` |
| Worktrees | batches for the list | none | `references/worktrees.md` |
| Stale runs | a proposal per run | none | `references/stale-runs.md` |
| Idle sessions | a list of tabs to close | none | `references/idle-sessions.md` |
| Investigate | a diagnosis, and a fix or a proposal | none | `references/investigate.md` |
| List | the owner's answers, applied | the list | nothing beyond this file |

## P1 Scan

1. Run `node "$EOS_CORE/tools/alerts/scan.mjs" scan --out <scratchpad>/alert-map.json`. It prints the summary; read the map only for a detail a process needs.
2. A problem the owner named joins the list as an investigation, alert or not.
3. Nothing to do and nothing named: say so in one line and end.

## P2 Route

Take the summary's routes in this order by default (processes first, because stopping them frees memory before the reading starts), reading a route's file (phase table) only when the route is printed:

| Route | Covers |
|---|---|
| processes | `ALR-PROCESS`, and old dev tools no session owns |
| worktrees | `ALR-WORKTREE`, and every linked worktree on disk |
| stale-runs | `ALR-STALE`, `ALR-STUCK`, `ALR-LEDGER` |
| idle-sessions | tabs that finished and wait for nobody, `ALR-CONTEXT` among them |
| investigate | a red check or failed agent with no live session, an alert with no process, the owner's own problem, a process that fails in a way its file does not explain |
| for you | `ALR-BUDGET`, `ALR-WAITING`, a live session's `ALR-RED`, `ALR-AGENT` or `ALR-CONTEXT`: one line each on the list |

Do everything a process allows alone before writing the list, never waiting for an answer between routes (EFF-13).

## P3 List and apply

Write the list (Stops), then apply each answer through the process that raised the item, for the items answered yes only.

## P4 Report

The closing scan, then the report and the run note (Done when).
