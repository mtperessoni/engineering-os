---
name: housekeeping
description: >-
  Use when the owner asks to map or clean old local data (transcripts, checkpoints, scratchpads, leftovers, disk space): "faz a faxina"; yields a cleanup sheet, deletes only on yes. Do not use when it is processes, worktrees or alerts; use alert-resolution.
compatibility: "Needs a shell and Node; works offline; no tracker and no PR host."
metadata:
  eos-kind: "playbook"
  eos-version: "0.5.0"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "Plans 022 (data management), 039, 078 (outcome contract), 085 (target shape)."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-07"
---

# housekeeping

**Goal.** Map local data that has stopped mattering, prove each candidate safe to delete, and delete only what the owner answers yes to. A deletion is permanent, and the Vault's record of work is the only record of what was done, so the proof comes before the sheet and the answer before the delete. It runs only when the owner asks.

## Done when

- A Vault snapshot this run made after its map exists before the first deletion (`node "$EOS_CORE/tools/vault/backup.mjs" run`; Hard limits).
- Every item answered yes is deleted, reduced or compressed, each entry rechecked against its class just before it is acted on, and nothing under [Protected](#protected-never-a-candidate) changed.
- The report gives, per item, the count done, the size freed and each skipped entry with its reason; then the run note, subject `housekeeping`.

## Hard limits

- Nothing under [Protected](#protected-never-a-candidate) is deleted or moved, because it is the record of work, a backup, a repository or a live session's state (prose only; prune.mjs and compress.mjs select only their classes).
- Nothing is deleted without the owner's yes on its item, and no item is widened after the answer, because a deletion cannot be undone ([R-SCOPE-01]; prose only: the apply tools act on a map the model wrote).
- No deletion before a snapshot newer than the map, because this run is the Vault's only backup: no hook or schedule makes one, by the owner's choice. `prune.mjs apply` refuses (exit 1) without it, for C4, C6 and C8 to C10; the hand deletes of C2 hold it by prose only. The snapshot leaves out the temp folder and regenerable output (C4, C6, C10), so their deletion has no copy, by design.
- Each entry is deleted from the saved map, never from a fresh glob, because the owner answered what the sheet showed; `prune.mjs apply --classes <the classes the owner answered yes to>` acts only on the named classes of the saved map (the C4 and C6 classes scratchpad, mcp and evaldir are acted on only when named). `prune.mjs apply` (C4, C6, C8 to C10) rechecks each entry against a fresh scan taken just before the deletions (the scratchpad liveness check included) and `compress.mjs apply` (C7) rechecks its classes: an entry that changed since the scan is skipped; C2 by prose only.
- No backup or Vault file is copied, uploaded or pushed off this machine, a synced folder included, because the Vault holds client records ([R-OUT-01]; prose only).
- A file something holds is skipped and reported, never freed by stopping its holder (the canonical line is alert-resolution's Hard limits; [R-OPS-01]).

## Gotchas

- A transcript with no digest is not a candidate: the digest is the work's only record once the transcript goes. The sheet proposes `node "$EOS_CORE/tools/run-log/log.mjs" backfill`, and the transcript becomes a candidate on the next run. (plan 022)
- The retention is never under `LIMITS.tokenDays` (`tools/cockpit/limits.mjs`): the cockpit reads transcripts for that many days to chart token use. (plan 022)
- The digest check reads `<Vault>/local/run-log-cursor.json`, keyed by the path as `cursorKey` in `tools/run-log/log.mjs` normalizes it (absolute, lower-cased where the file system ignores case); a file is digested when its mark is at least its mtime. (plan 022)
- Compressing what is then deleted gains nothing: scan prune's classes before compress's and apply compress last. (plan 039)
- C7 needs Windows' file compression: on Linux and macOS `compress.mjs scan` says so in one line and writes an empty map, so the sheet has no C7 item and `apply` changes nothing. (Linux and macOS port)
- After a run closes, only the next run of its ticket and the audits read it, and none reads raw output, which is why C8 to C10 may take a closed run's leftovers. (plan 039)

## Stops

- **The cleanup sheet:** each item waits for its own answer (yes, no, or another retention). This playbook ignores `--hyper` (`shared/hyper.md` §1), because a deletion is permanent.
- Ask at once when the Vault cannot be resolved or the snapshot fails (Hard limits).

It keeps no run folder: the maps live in the session scratchpad and the sheet in chat.

## Order

The order carries the proof, so it holds:

1. **Map (read-only).** For C2 list the folders whose working directory no longer exists, with count, size and oldest date, into `<scratchpad>/housekeeping-map.json`. Run `prune.mjs scan --out <scratchpad>/prune-map.json` (it lists C4, C6 and C8 to C10), then `compress.mjs scan --out <scratchpad>/compress-map.json`. Scans write to files ([R-OPS-02]).
2. **Snapshot and health.** `backup.mjs run`, after the maps. Report the snapshot (files, size, destination, how many kept), whether the destination shares the Vault's disk, the size of the Vault and `projects/`, and the last lines of `local/run-log-errors.log`: information, not a cleanup item.
3. **Sheet.** One numbered item per class that has anything (what, count, size, oldest, the proof, what is lost), the retention (C5) as its own item, **Inside the Vault** (C6, one folder per line), **Other**, then **Protected (not touched)** with the Vault's health. The sheet says deletion is permanent.
4. **Clean** the answered items: C2 by hand from the saved map, each folder rechecked against its class just before; C5 edits only `cleanupPeriodDays`; C4, C6 and C8 to C10 with `prune.mjs apply --map <scratchpad>/prune-map.json --classes <the classes the owner answered yes to>` (C4 scratchpad and mcp, C6 evaldir and tmp, C8 raw and scratch, C9 merged, C10 evals), the saved map left as scanned; C7 last, with `compress.mjs apply --map <scratchpad>/compress-map.json`.
5. **Report** as Done when says.

## Know-how

- A class is deleted only after the owner answers its sheet item in this session ([R-OUT-01](../../rules/core.md) for anything outward); no gate file is read.
- The tools' headers hold their classes, thresholds and undo: read `tools/housekeeping/prune.mjs` or `tools/housekeeping/compress.mjs` when a class's condition is in question.

## Protected: never a candidate

Whatever their age or size:

- **The Vault's record of work** (the Vault is the `vault:` line of `node "$EOS_CORE/tools/which-lite.mjs"`): everything under `projects/` (tickets, digests, runs, learnings), `promotion-queue.md`, `os-plan/`, `metrics/logs/`, `metrics/reports/`, `metrics/history/`, `hooks/`, the ignore files, `.git`, and in `local/` the run-log cursor and error log, `core.path`, `roots.yaml`, `terms.txt` and `backups/`. A Vault path not named here and not matched by C6 is protected too. The one exception is what C8 to C10 name.
- The Vault's backups: the destination `node "$EOS_CORE/tools/vault/backup.mjs" status` names (rotation is that tool's job).
- Core and every project repository: tracked files, branches, worktrees, stashes.
- Harness memory and settings: `~/.claude/projects/*/memory/`, `~/.claude/settings*.json`, `~/.claude/skills/`, `~/.claude/CLAUDE.md`.
- Anything belonging to a live session: a transcript whose session is in `~/.claude/sessions/<pid>.json` with a live PID.

Compressing in place (C7) is not a deletion, so the record of work and the backups may be compressed.

## Candidates and the proof each needs

| # | Candidate | Safe only when | What the owner loses |
|---|---|---|---|
| C1 | Dropped (plan 104): session transcripts are left to the harness's own retention, C5 | | |
| C2 | Folders in `~/.claude/projects/` whose working directory no longer exists, only those | every transcript in it is digested and not live; age does not matter | nothing the cockpit reads |
| C3 | Dropped (plan 104): rewind checkpoints are left to C5 | | |
| C4 | Old session scratchpads under the temp folder's `claude/`, and the browser tool's output folders `<temp>/eos/mcp/<pid>/` (snapshots of signed-in pages and request lists) | older than 7 days (an `eos/mcp` folder: older than 1 day and its PID not alive), and no live process uses them: prune.mjs's `scratchpad` and `mcp` classes | nothing |
| C5 | The harness's own retention, `cleanupPeriodDays` in `~/.claude/settings.json` | proposed as a setting change, never a deletion: the value is at least the retention above | `/resume` of a session older than the retention, from then on, automatically |
| C6 | Vault leftovers that serve no record: eval workspaces and snapshots under `metrics/evals/<suite>/<folder>/`, and `*.tmp` files left by a dead process | a folder: older than 30 days **and** cited by nothing (a search of Core's `changes/`, `docs/`, `playbooks/` and of the Vault for its path or name finds no hit): prune.mjs's `evaldir` class; a `.tmp`: its `tmp` class | the raw eval output; the plan's own write-up keeps the result |
| C7 | Cold files compressed in place by the file system: transcripts, file history, closed run folders, `metrics/evals/`, backup snapshots | `compress.mjs scan` chooses them; never a run's `state.yaml` or `ledger.jsonl`; the tool proves each file's sha256 unchanged | nothing: same bytes for every reader, `/resume` included |
| C8 | A closed run's raw output and scratch under `evidence/` and `work/` | prune.mjs's `raw` and `scratch` classes (a cited raw output is reduced in place, so the citation resolves) | the raw output; the run's records, reasoning and proofs stay |
| C9 | The runs of a ticket done and merged | prune.mjs's `merged` class | evidence, work and subagent files; the report, ledger, sheets and digests stay |
| C10 | An eval workspace's `review.html` and `outputs/` | prune.mjs's `evals` class | the viewer (regenerable) and the cases' runs; benchmark, grading, snapshots and cases stay |

A C6 folder that some file cites (`prune.mjs scan` lists it apart, with the citing files) goes under **Other** with those files, and the owner decides. Anything else found big or old goes under **Other** with size and path. On request, `node "$EOS_CORE/tools/housekeeping/closeable.mjs"` lists runs still open whose PRs are all merged or closed; it closes nothing, the list goes under **Other**, and each run is closed through its own playbook.

## Example

A folder in `~/.claude/projects/` names a working directory that no longer exists, but one transcript in it has a run-log cursor mark older than its mtime: it is not digested, so the folder is no C2 candidate. The sheet proposes `log.mjs backfill` instead, and the folder becomes a candidate on the next run; deleting it now would lose the only record of that work.
