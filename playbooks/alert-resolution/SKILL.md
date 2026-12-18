---
name: alert-resolution
description: >-
  Use when the owner asks to clear cockpit alerts or a leftover (orphan processes, worktrees, stale runs, idle sessions): "resolve os alertas", "limpa os processos órfãos"; each solved with proof or asked. Do not use when it is old data on disk or a code defect; use housekeeping or bug-resolution.
compatibility: "Needs a shell, Node and git; the operating system's process table; works offline; no tracker and no PR host."
metadata:
  eos-kind: "playbook"
  eos-version: "0.3.0"
  eos-main-tier: "deep"
  eos-maturity: "draft"
  eos-origin: "The cockpit alerts audit of 2026-11-09; plans 078 (outcome contract), 085 (target shape)."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-09"
---

# alert-resolution

**Goal.** Every alert the cockpit raises and every leftover a session left on this machine ends solved with proof, or before the owner as one question. Leftover processes and worktrees hold memory and disk and block other sessions, and only a proof that nobody's work uses them makes removing them safe. The run covers this machine's projects (the R-PROJ-01 exception in `rules/index.md`) and keeps no run folder: its map lives in the session scratchpad, its list in chat. It runs only when the owner asks, because the owner keeps maintenance manual.

## Done when

- A closing scan (`scan.mjs scan`) lists no item the run reported solved; every other item is on the list, as a question or a "for you" line.
- Nothing was stopped or removed except through `scan.mjs act`, whose recheck passed for that item.
- The report says what changed, what was skipped and why, and the memory freed, each claim labelled ([R-EVID-01]).
- The run note (`--subject alert-resolution`); a kind of problem investigated twice is its candidate, proposing a new process file.

## Hard limits

- A process, session or worktree is stopped or removed only through `node "$EOS_CORE/tools/alerts/scan.mjs" act`, because its recheck refuses an item that changed since the scan, and its proof shows nobody's work uses it (the R-OPS-01 exception in `rules/index.md`).
- A worktree goes only through `act`, which removes without `--force` and keeps the branch, because a forced removal or a deleted branch loses uncommitted work and commits; the [R-GIT-01] guard (`tools/hooks/guard.mjs`) refuses a direct forced one.
- A failed removal is reported with the tool's message, not retried another way.
- A process that holds a file in the tree is left running; the removal waits for it.
- A stop or removal that needs the owner's yes applies only to the items their reply names, because it cannot be undone: `act` stops an unowned dev tool or removes a worktree only with `--yes`; tying `--yes` to the reply is prose only.
- A live session or its background job is never stopped from here, and a parked one only on its own yes; `act` refuses a session used since the scan.
- No tracked file is edited: a code or doc fix is proposed for a delivery. Prose only.

## Gotchas

- Item ids change between scans, and `act` refuses an old map (its refusal prints the limit): an answer never carries over to a new map; scan, list and ask again. (alerts audit 2026-11-09)
- A parent chain alone proves little: a live suite's 36 worker processes had a broken one. Read an unowned process's command before listing it. (alerts audit 2026-11-09)
- A squash merge leaves the branch out of `git branch -r --merged`, so a merged tree looks unmerged; check its PR too. (origin not recorded)
- A process tied to a folder only by its current directory is invisible to the scan, so "unused" means only that no session, command or task names the folder. (origin not recorded)
- Closing an idle session loses a draft typed in its tab and never sent; the transcript stays. (origin not recorded)
- Waiting for an answer between routes makes the owner answer several times: do everything a route allows alone, then write one list. (EFF-13)

## Stops

- **The list**, the one standing stop: **Solved** (what was done, with its evidence), **Needs an answer** (numbered, one batch or proposal per number), **For you** (what only the owner can settle elsewhere). By default one reply settles every number (`1 yes, 2 no`), because the owner answers once per run. It ignores `--hyper` (`shared/hyper.md` §1).
- Ask at once when an investigation's fix cannot be undone or could touch someone's work.

## P1 Scan

`node "$EOS_CORE/tools/alerts/scan.mjs" scan --out <scratchpad>/alert-map.json` prints the summary and its routes; read the map only for a detail a process needs. A problem the owner named joins as an investigation, alert or not. Nothing to do and nothing named: say so in one line and end.

## P2 Route

Each printed route worked through its process file, processes first by default, because stopping them frees memory before the reading starts. `ALR-BUDGET`, `ALR-WAITING`, and a live session's `ALR-RED`, `ALR-AGENT` or `ALR-CONTEXT` are one "for you" line each.

## P3 List and apply

The list (Stops), then each answer applied through the process that raised the item, for the items answered yes only.

## P4 Report

The closing scan, then the report and the run note (Done when).

## Know-how

- Each alert or cleanup item is acted on only after the owner answers it in this session, and nothing outward runs without that answer ([R-OUT-01](../../rules/core.md)); no gate file is read.
- Read `references/processes.md` when the scan prints the processes route (`ALR-PROCESS`, old dev tools no session owns), and before listing an unowned process.
- Read `references/worktrees.md` when it prints the worktrees route (`ALR-WORKTREE`, every linked worktree on disk), and before calling a tree merged or unused.
- Read `references/stale-runs.md` when it prints the stale-runs route (`ALR-STALE`, `ALR-STUCK`, `ALR-LEDGER`).
- Read `references/idle-sessions.md` when it prints the idle-sessions route (tabs that finished and wait for nobody, `ALR-CONTEXT` among them).
- Read `references/investigate.md` when an item has no process file: a red check or failed agent with no live session, an alert with no process, the owner's own problem, or a process that fails in a way its file does not explain.

## Example

The scan maps a worktree whose branch is not in `git branch -r --merged`, no session names its folder, and its PR was squash-merged. It goes on the list as "Needs an answer: remove worktree X (PR merged, no uncommitted change, branch kept)", never removed alone. If the owner answers after a new scan, its id has changed: the answer is asked again on the new map, and `act --yes` runs for that item only.
