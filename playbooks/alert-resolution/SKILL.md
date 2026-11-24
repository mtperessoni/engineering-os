---
name: alert-resolution
description: >-
  Use when the owner asks to clear or solve cockpit alerts, or names something left behind on this machine: "resolve os alertas", "limpa os processos órfãos", "o que dá pra resolver do cockpit", "a máquina está lenta, o que ficou rodando". Scans alerts and the machine, solves what has proof, investigates what nothing covers, and hands one short list. Do not use when the subject is old data on disk (housekeeping) or a code defect to deliver (bug-resolution).
compatibility: "Needs a shell, Node and git; Windows process table; works offline; no tracker and no PR host."
metadata:
  eos-kind: "playbook"
  eos-version: "0.1.0"
  eos-main-tier: "deep"
  eos-maturity: "draft"
  eos-origin: "Audit of the cockpit's alerts, 2026-11-09: 72 linked worktrees on disk against 3 alerted, two abandoned runs hidden by an idle tab, nine failed-agent alerts that were launch refusals, and a pytest burst a naive orphan rule would have killed."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-09"
---

# alert-resolution

This playbook ignores `--hyper` (`shared/hyper.md` §1): it stops processes and removes worktrees, so each answer stays the owner's. Say so in one line and run as usual.

The entry point for what the cockpit raises and what a session leaves behind. A scan works out every proof; each kind of problem has its own process, read only when that problem is present. A problem no process covers is solved by your own reasoning, under the same limits.

Rules are cited by ID and never restated. A run costs one scan, the processes it needs and one list: never read a process file for a route the scan did not print.

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| Start | the rules for outward actions | none | `shared/run-contract.md §5` (start) |
| Processes | stopped or recorded processes | the owner's answer on a process with no proof | `references/processes.md` |
| Worktrees | removed worktrees | the owner's answer per batch | `references/worktrees.md` |
| Stale runs | a proposal per run | the owner's answer per run | `references/stale-runs.md` |
| Idle sessions | a list of tabs to close | the owner's answer, naming the tabs | `references/idle-sessions.md` |
| Investigate | a diagnosis, and a fix or a proposal | the owner's answer on what cannot be undone | `references/investigate.md` |

## S0 Start

Read `shared/run-contract.md` first, only its §5, for its outward-action rule. This playbook keeps no run folder: its map lives in the session scratchpad and its list in chat, so this run has no state, ledger, gates, sheets or `dod.md`, and its evidence is cited by file. It runs when the owner asks, never on a hook or a schedule. It works across this machine's projects for processes, worktrees and the run records their alerts name, and edits no tracked file ([R-PROJ-01]); it sends nothing out ([R-OUT-01]).

## P1 Scan

1. Run `node "$EOS_CORE/tools/alerts/scan.mjs" scan --out <scratchpad>/alert-map.json`. It prints the summary; the full list stays in the map, so read an item from the map only when its process needs a detail the summary lacks. The map is good for an hour: past that, `act` refuses it. Then scan again, write the list again and ask again: item ids change between scans, so an answer never carries over to a new map.
2. If the owner named a problem in the request, it joins the list as an investigation, even if no alert mentions it.
3. If the summary says "Nothing to do" and the owner named nothing, say so in one line and end the run.

## P2 Route

4. Follow the summary's routes, in this order. Read each route's file once, and only if the route is printed:

| Route | Covers | File |
|---|---|---|
| processes | `ALR-PROCESS`, and old dev tools no session owns | `references/processes.md` |
| worktrees | `ALR-WORKTREE`, and every linked worktree on disk | `references/worktrees.md` |
| stale-runs | `ALR-STALE`, `ALR-STUCK`, `ALR-LEDGER` | `references/stale-runs.md` |
| idle-sessions | tabs that finished and wait for nobody, `ALR-CONTEXT` among them | `references/idle-sessions.md` |
| investigate | a red check or failed agent with no live session, an alert with no process, the owner's own problem, a process that fails in a way its file does not explain | `references/investigate.md` |
| for you | `ALR-BUDGET`, `ALR-WAITING`, a live session's `ALR-RED`, `ALR-AGENT` or `ALR-CONTEXT` | none: one line each on the list |

5. Do everything a process lets you do alone before writing the list, so the owner answers only what is left. Never wait for an answer between two routes (EFF-13).

## P3 List

6. Write three parts. **Solved**: what you did, with its evidence, unnumbered. **Needs an answer**: numbered, each number one batch or proposal, so one reply settles it; say "Answer per item: yes or no (e.g. `1 yes, 2 no`)". **For you**: unnumbered, what only the owner can settle elsewhere. Name projects by repository, as the summary does. Label each claim confirmed or probable ([R-EVID-01]).
7. Apply the answers through the process that raised each item, only for the items answered yes ([R-SCOPE-01]). Scan again only if the owner asks or `act` refuses the map.

## P4 Report

8. Report what changed, what was skipped and why, and the memory freed if any. Then the run note ([R-LEARN-01]) with subject `alert-resolution`; a kind of problem investigated twice is its candidate, proposing a new process file.

## Never

- stop a process by image name, or one whose proof does not pass ([R-OPS-01]);
- remove a worktree with `--force`, or delete a branch;
- edit a tracked file: propose a delivery instead ([R-SCOPE-03]);
- change a guardrail, alarm or setting that protects the work ([R-SAFE-01]);
- block or stop a session because of its context size;
- open a window ([R-OPS-03]).
