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

Every alert the cockpit raises and every leftover a session left on this machine ends solved with proof, or before the owner as one question. Leftover processes and worktrees hold memory and disk and block other sessions, and only a proof that nobody's work uses them makes stopping or removing them safe. The run covers this machine's projects for processes, worktrees and the run records their alerts name (the R-PROJ-01 exception in `rules/index.md`); it keeps no run folder: its map lives in the session scratchpad and its list in chat. It runs when the owner asks, never on a hook or a schedule, because the owner keeps maintenance manual.

## Done when

- A closing scan (`scan.mjs scan`) no longer lists any item the run reported solved; every other item is on the list, as a question or a "for you" line.
- Nothing was stopped or removed except through `scan.mjs act`, whose recheck passed for that item.
- The report says what changed, what was skipped and why, and the memory freed, each claim labelled ([R-EVID-01]).
- The run note (`--subject alert-resolution`, [R-LEARN-01]); a kind of problem investigated twice is its candidate, proposing a new process file.

## Hard limits

- A process, session or worktree is stopped or removed only through `node "$EOS_CORE/tools/alerts/scan.mjs" act`, because its recheck refuses an item that changed since the scan and its proof is what shows nobody's work uses it (the R-OPS-01 exception in `rules/index.md`). A kill by image name is blocked by `tools/hooks/guard.mjs`.
- A worktree is never force-removed and its branch never deleted, because a forced removal loses uncommitted work and the branch holds its commits: `act` removes without `--force`, so git refuses a tree with changes. A direct `git worktree remove --force` or `git branch -D` is prose only; slice 4 of plan 078 adds both to `tools/hooks/guard.mjs`. A removal that fails is reported with the tool's message, never retried another way, and the holder of a file is never stopped to free it.
- What needs the owner's yes is applied only to the items their reply names, because a stop or a removal cannot be undone: `act` stops an unowned dev tool or removes a worktree only with `--yes`; tying `--yes` to the reply is prose only.
- A live session or its background job is never stopped from here, and a parked one only on its own yes, because it is someone's work; context size is never the reason ([R-CTX-01]). `act` refuses a session used since the scan.
- No tracked file is edited: a code or doc fix is proposed for a delivery ([R-SCOPE-03]). Prose only.

## Gotchas

- Item ids change between scans, and `act` refuses a map older than an hour: an answer never carries over to a new map, so scan, list and ask again (`scan.mjs`).
- A parent chain alone proves little: a live suite's 36 worker processes had a broken one (cockpit alerts audit, 2026-11-09). Read an unowned process's command before listing it (`references/processes.md`).
- A squash merge leaves the branch out of `git branch -r --merged`, so a merged tree looks unmerged; check its PR too (origin not recorded; `references/worktrees.md`).
- A process tied to a folder only by its current directory is invisible to the scan, so "unused" means only that no session, command or task names the folder (origin not recorded; `references/worktrees.md`).
- Closing an idle session loses a draft typed in its tab and never sent; the transcript stays (origin not recorded; `references/idle-sessions.md`).

## Stops

- **The list** (the one standing stop). Three parts: **Solved**, what was done with its evidence; **Needs an answer**, numbered, one batch or proposal per number; **For you**, what only the owner can settle elsewhere. By default one reply settles every number (`1 yes, 2 no`), because the owner answers once per run. Projects are named by repository, as the summary does. This playbook ignores `--hyper` (`shared/hyper.md` §1): each stop and removal stays the owner's answer.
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

1. Run `node "$EOS_CORE/tools/alerts/scan.mjs" scan --out <scratchpad>/alert-map.json`. It prints the summary; the full list stays in the map, read only for a detail a process needs.
2. A problem the owner named joins the list as an investigation, alert or not.
3. "Nothing to do" and nothing named: say so in one line and end.

## P2 Route

Follow the summary's routes in this order, reading a route's file only when the route is printed:

| Route | Covers | File |
|---|---|---|
| processes | `ALR-PROCESS`, and old dev tools no session owns | `references/processes.md` |
| worktrees | `ALR-WORKTREE`, and every linked worktree on disk | `references/worktrees.md` |
| stale-runs | `ALR-STALE`, `ALR-STUCK`, `ALR-LEDGER` | `references/stale-runs.md` |
| idle-sessions | tabs that finished and wait for nobody, `ALR-CONTEXT` among them | `references/idle-sessions.md` |
| investigate | a red check or failed agent with no live session, an alert with no process, the owner's own problem, a process that fails in a way its file does not explain | `references/investigate.md` |
| for you | `ALR-BUDGET`, `ALR-WAITING`, a live session's `ALR-RED`, `ALR-AGENT` or `ALR-CONTEXT` | none: one line each on the list |

Do everything a process allows alone before writing the list, and never wait for an answer between two routes (EFF-13), so the owner answers only what is left.

## P3 List and apply

Write the list (Stops), then apply each answer through the process that raised the item, for the items answered yes only.

## P4 Report

The closing scan, then the report and the run note (Done when).
