---
name: housekeeping
description: >-
  Use when the owner asks to map or clean old local data: "mapeia o que dá pra limpar", "faz a faxina". Maps old transcripts and leftovers, proves each safe, hands one cleanup sheet; deletes only answered items, never the Vault's records (a run's raw output, scratch and a merged ticket's run files beyond its report are leftovers). Do not use when the subject is docs (doc-audit) or code.
compatibility: "Needs a shell and Node; works offline; no tracker and no PR host."
metadata:
  eos-kind: "playbook"
  eos-version: "0.3.0"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "Data-management check of the cockpit, 2026-11-07: 2.6 GB of transcripts in one month, all older than 14 days already digested, cleanupPeriodDays at 180, 58 eval folders left in ~/.claude/projects, and Vault ticket data with no remote and no backup."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-07"
---

# housekeeping

This playbook ignores `--hyper` (`shared/hyper.md` §1): it deletes files, so every item waits for the owner. Say so in one line and run as usual.

Map local data that has stopped mattering, prove each candidate is safe to delete, and hand the owner one cleanup sheet. Nothing is deleted until the owner answers an item. The status of real work lives in the Vault: its record of work is never a candidate; only leftovers in it that serve no record can be (C6, C8 to C10).

Rules are cited by ID and never restated.

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| All | the map, the backup, the cleanup sheet, the answered deletions | the owner's answer per item | `shared/gates.md` (start) |

## S0 Start

Read `shared/gates.md` first for its gates and outward-action rule. This playbook keeps no run folder: its map lives in the session scratchpad and its sheet in chat, so the contract's run state does not apply. It works on this machine only and never sends anything out ([R-OUT-01]).

## Protected: never a candidate

These are never on the sheet as something to delete, whatever their age or size:

- **The Vault's record of work** (the Vault is the `vault:` line of `node "$EOS_CORE/tools/which-lite.mjs"`): everything under `projects/` (tickets, `logs/*.yaml` digests and `notes.yaml`, `runs/` with `state.yaml`, `ledger.jsonl`, sheets and evidence, `project.yaml`, `inbox.md`, `learnings/`, archived memory), `promotion-queue.md`, `os-plan/`, `metrics/logs/`, `metrics/reports/`, `metrics/history/`, `hooks/`, the ignore files, `.git`, and in `local/` the run-log cursor and error log, `core.path`, `roots.yaml`, `terms.txt` and `backups/`. A Vault path not named here and not matched by C6 is protected too.
- The Vault's backups: the destination `node "$EOS_CORE/tools/vault/backup.mjs" status` names (rotation is that tool's job).
- Core and every project repository: tracked files, branches, worktrees, stashes.
- Harness memory and settings: `~/.claude/projects/*/memory/`, `~/.claude/settings*.json`, `~/.claude/skills/`, `~/.claude/CLAUDE.md`.
- Anything belonging to a live session: a transcript whose session is in `~/.claude/sessions/<pid>.json` with a live PID.

Compressing in place (C7) is not a deletion: every reader gets the same bytes, so the record of work and the backups may be compressed. They are still never deleted or moved.

The one exception is what C8 to C10 name (plan 039): a run's leftovers serve no record, so a closed run loses them, a merged ticket's runs keep only what C9 names, and an eval keeps its results. Who reads what was measured: after a run closes, only the next run of its ticket and the audits read it, and none read raw output.

## Candidates and the proof each needs

| # | Candidate | Safe only when | What the owner loses |
|---|---|---|---|
| C1 | Session transcripts `~/.claude/projects/<slug>/<session>.jsonl`, with their `<session>/` folder (subagents, tool results) | older than the retention (default 30 days; never under 14, the cockpit's `LIMITS.tokenDays`), **and** digested (the run-log cursor's mark for the file is at least its mtime), **and** not live | `/resume` of that session; the raw transcript. The digest in the Vault keeps the work's record. |
| C2 | Folders in `~/.claude/projects/` whose working directory no longer exists (eval runs in `%TEMP%`, deleted worktrees) | every transcript in it meets C1's digest and live conditions; age does not matter | nothing the cockpit reads |
| C3 | `~/.claude/file-history/<session>/` (rewind checkpoints) | the session's transcript is gone or older than the retention, and not live | rewind of old edits |
| C4 | Leftover eval and scratch folders in `%TEMP%` (`ai-kit-eval-*`, old session scratchpads under `%TEMP%/claude/`), and the browser tool's output folders `%TEMP%/eos/mcp/<pid>/` (snapshots of signed-in pages and request lists, plan 071) | older than 7 days (an `eos/mcp` folder: older than 1 day and its PID not alive), and no live process uses them | nothing |
| C5 | The harness's own retention, `cleanupPeriodDays` in `~/.claude/settings.json` | proposed as a setting change, never a deletion: the value is at least the retention above | as C1, from then on, automatically |
| C6 | Vault leftovers that serve no record: eval workspaces and snapshots under `metrics/evals/<suite>/<folder>/`, and `*.tmp` files left by a dead process | older than 30 days (a `.tmp`: older than 1 day and its writer's PID not alive), **and** cited by nothing: a search of Core (`changes/`, `docs/`, `playbooks/`) and of the Vault for the folder's path or name finds no hit | the raw eval output; the plan's own write-up keeps the result |
| C7 | Cold files compressed in place (Windows LZX, plan 022): transcripts and file history, closed run folders, `metrics/evals/`, backup snapshots; `node "$EOS_CORE/tools/housekeeping/compress.mjs"` chooses them | older than 7 days and at least 64 KB; a run folder only when closed, never its `state.yaml` or `ledger.jsonl`; the tool proves each file's sha256 unchanged | nothing: same bytes for every reader, `/resume` included; `compact /u <file>` undoes it |
| C8 | A closed run's leftovers under `evidence/` and `work/`: command output over 20 KB and browser traces (raw), and uncited small output, `-v<n>.md` drafts and empty files (scratch) | the run is closed and not pruned; a raw output a record cites is reduced in place to its failure, error and count lines, so the citation still resolves; a file an `artifact` line pins, reasoning, findings, specs and images are never listed | the raw output; the run's records, reasoning and proofs stay |
| C9 | The runs of a ticket done and merged | every PR in its `remote.yaml` merged or closed, one merged at least, and every run of it `done` or `abandoned`; each keeps its core files, `verification/ac-matrix.md`, `sheets/`, `ship/` and pinned files, and gets `pruned: <date>` | evidence, work and subagent files; the report, ledger, sheets and digests keep the story |
| C10 | An eval workspace's `review.html` and `outputs/` under `metrics/evals/<suite>/<folder>/` | it holds a `benchmark.json` and nothing in it changed for 3 days | the viewer (regenerable) and the cases' runs; benchmark, grading, snapshots and cases stay |

A C6 folder that some file cites is not a deletion: it goes under **Other** with the citing files, and the owner decides. C6 items are listed one folder per line, apart from the other items, under the heading **Inside the Vault**.

A digest missing for an old transcript is never a deletion: the sheet proposes `node "$EOS_CORE/tools/run-log/log.mjs" backfill` first, and the transcript becomes a candidate on the next run. Anything else found big or old goes on the sheet as **Other**, with size and path, never deleted without its own answered item.

**Closeable runs, on request only.** `node "$EOS_CORE/tools/housekeeping/closeable.mjs"` lists the run folders whose `state.yaml` status is still open (`active`, `waiting-*`, `blocked`) while every PR in the subject's `remote.yaml` is merged or closed, with the reason. It is read-only and closes nothing: the list goes on the sheet under **Other**, and each run is closed through its own playbook.

## Steps

1. **Map (read-only).** Resolve the Vault. For each candidate class, list the exact files or folders that meet its conditions, with count, total size and oldest date. For C1 to C3, compute the digest check against `<Vault>/local/run-log-cursor.json` (key: the absolute path, lower-cased on Windows; digested when the mark is at least the file's mtime) and the live check against `~/.claude/sessions/*.json`. Save the list in the session scratchpad as `housekeeping-map.json`; it is what step 4 deletes from. For C7, run `node "$EOS_CORE/tools/housekeeping/compress.mjs" scan --out <scratchpad>/compress-map.json`; its per-class sizes go on the sheet with the expected gain (about 7× for transcripts, 16× for test output). For C8 to C10 and the C6 `.tmp` files, run `node "$EOS_CORE/tools/housekeeping/prune.mjs" scan --out <scratchpad>/prune-map.json`, before C7, since compressing what is then deleted gains nothing. Long scans write to a file (R-OPS-02); a scan of `%TEMP%` is bounded by depth and stopped by PID if it runs long (R-OPS-01).
2. **Backup and Vault health.** Make a snapshot with `node "$EOS_CORE/tools/vault/backup.mjs" run`: this run is the only thing that backs up the Vault (no hook or schedule does, by the owner's choice). Then report: the snapshot made (files, size, destination) and how many are kept, whether the destination is on the Vault's own disk, the size of the Vault and of `projects/`, and the last lines of `local/run-log-errors.log`. This is information for the owner, not a cleanup item. A failed snapshot stops the run before step 4.
3. **Sheet.** Show the owner one numbered sheet in chat:
   - one item per candidate class that has anything: what, count, size, oldest, the proof (age, digested, not live) and what is lost;
   - the retention proposal (C5) as its own item;
   - **Inside the Vault** (C6), one folder per line;
   - **Other**, then **Protected (not touched)** with the Vault's size and health.
   - "Answer per item: yes, no, or a different retention (e.g. `1 yes, 2 no, 5 = 21 days`)." Deletion is permanent; the sheet says so.
4. **Clean.** Only the items answered yes ([R-SCOPE-01]). Delete from the saved map, never from a fresh glob. Right before each deletion, check the entry again: still meets its age, still digested, still not live, still cited by nothing, and its path is under the candidate's root and, inside the Vault, matched by C6 and not by the protected list. Skip and report any entry that fails. A setting change edits only `cleanupPeriodDays`. C8 to C10 and the C6 `.tmp` files run with `node "$EOS_CORE/tools/housekeeping/prune.mjs" apply --map <scratchpad>/prune-map.json`, which checks each entry again and skips one that changed or left its class. C7 runs after the deletions: `node "$EOS_CORE/tools/housekeeping/compress.mjs" apply --map <scratchpad>/compress-map.json` (it skips files deleted or changed since the scan, and stops if a file's bytes change).
5. **Report.** Per item: deleted count, freed size, skipped entries with the reason. Then the end-of-run duties ([R-LEARN-01]) with subject `housekeeping`.

## Never

- delete or move anything in the Vault's record of work, beyond what C8 to C10 name, in Core or in a project repository ([R-SCOPE-03]);
- delete a transcript that has no digest, or one that belongs to a live session;
- delete an item the owner did not answer yes, or widen an item after the answer;
- copy, upload or push a backup or any Vault file off this machine ([R-OUT-01]);
- kill a process to free a file ([R-OPS-01]);
- open a window ([R-OPS-03]).
