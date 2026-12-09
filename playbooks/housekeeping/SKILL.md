---
name: housekeeping
description: >-
  Use when the owner asks to map or clean old local data: "mapeia o que dá pra limpar", "faz a faxina", old transcripts, leftovers, disk space. Do not use when the subject is docs (doc-audit) or code.
compatibility: "Needs a shell and Node; works offline; no tracker and no PR host."
metadata:
  eos-kind: "playbook"
  eos-version: "0.4.0"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "The cockpit data-management check of 2026-11-07 (commit 42d866a, which added this skill; plan 022). Plan 078 slice 5 (2026-12-09): an outcome contract; prune.mjs refuses without a fresh snapshot."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-07"
---

# housekeeping

Map local data that has stopped mattering, prove each candidate safe to delete, and delete only what the owner answers yes to. A deletion is permanent, and the Vault's record of work is the only record of what was done, so the proof comes before the sheet and the answer before the delete.

## Done when

- A Vault snapshot this run made after its map exists before the first deletion (`node "$EOS_CORE/tools/vault/backup.mjs" run`; `prune.mjs apply` refuses without one).
- Every item answered yes is deleted, reduced or compressed, each entry rechecked against its class right before, and nothing under [Protected](#protected-never-a-candidate) changed.
- The report gives, per item, the count done, the size freed and each skipped entry with its reason; then the run note ([R-LEARN-01]), subject `housekeeping`.

## Hard limits

- Nothing under [Protected](#protected-never-a-candidate) is deleted or moved, because it is the record of work, a backup, a repository or a live session's state (prose only; prune.mjs and compress.mjs select only their classes).
- Nothing is deleted without the owner's yes on its item, and no item is widened after the answer, because a deletion cannot be undone ([R-SCOPE-01]; prose only: the apply tools act on a map the model wrote).
- No deletion before a snapshot newer than the map, because this run is the Vault's only backup: no hook or schedule makes one, by the owner's choice. `prune.mjs apply` refuses (exit 1) without it; the hand deletes of C1 to C4 and the C6 folders hold it by prose only. The snapshot leaves out regenerable output (C6, C10), so their deletion has no copy, by design.
- Each entry is deleted from the saved map and rechecked right before against its class's conditions, never from a fresh glob, because the owner answered what the sheet showed. `prune.mjs apply` and `compress.mjs apply` recheck their classes and skip what changed; C1 to C4 and the C6 folders by prose only.
- No backup or Vault file is copied, uploaded or pushed off this machine, a synced folder included, because the Vault holds client records ([R-OUT-01]; prose only).
- A file something holds is skipped and reported, never freed by stopping its holder (the canonical line is alert-resolution's Hard limits; [R-OPS-01]).

## Gotchas

- A transcript with no digest is not a candidate: the digest is the work's only record once the transcript goes. The sheet proposes `node "$EOS_CORE/tools/run-log/log.mjs" backfill`, and the transcript becomes a candidate on the next run (42d866a).
- The retention is never under 14 days: the cockpit reads transcripts for `LIMITS.tokenDays` (`tools/cockpit/limits.mjs`) to chart token use (42d866a).
- The digest check reads `<Vault>/local/run-log-cursor.json`, keyed by the path as `cursorKey` in `tools/run-log/log.mjs` normalizes it (absolute, lower-cased where the file system ignores case); a file is digested when its mark is at least its mtime (42d866a).
- Scan prune's classes before compress's and apply compress last: compressing what is then deleted gains nothing (plan 039).
- After a run closes, only the next run of its ticket and the audits read it, and none reads raw output, which is why C8 to C10 may take a closed run's leftovers (plan 039).

## Stops

- **The cleanup sheet:** each item waits for its own answer (yes, no, or another retention). This playbook ignores `--hyper` (`shared/hyper.md` §1), because a deletion is permanent.
- Ask at once when the Vault cannot be resolved or the snapshot fails: nothing is deleted until a fresh one exists.

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| All | the map, the snapshot, the cleanup sheet, the answered deletions | the owner's answer per item | `shared/gates.md` (start) |

It keeps no run folder: the maps live in the session scratchpad and the sheet in chat.

## Protected: never a candidate

Whatever their age or size:

- **The Vault's record of work** (the Vault is the `vault:` line of `node "$EOS_CORE/tools/which-lite.mjs"`): everything under `projects/` (tickets, `logs/*.yaml` digests and `notes.yaml`, `runs/` with `state.yaml`, `ledger.jsonl`, sheets and evidence, `project.yaml`, `inbox.md`, `learnings/`, archived memory), `promotion-queue.md`, `os-plan/`, `metrics/logs/`, `metrics/reports/`, `metrics/history/`, `hooks/`, the ignore files, `.git`, and in `local/` the run-log cursor and error log, `core.path`, `roots.yaml`, `terms.txt` and `backups/`. A Vault path not named here and not matched by C6 is protected too. The one exception is what C8 to C10 name (plan 039).
- The Vault's backups: the destination `node "$EOS_CORE/tools/vault/backup.mjs" status` names (rotation is that tool's job).
- Core and every project repository: tracked files, branches, worktrees, stashes.
- Harness memory and settings: `~/.claude/projects/*/memory/`, `~/.claude/settings*.json`, `~/.claude/skills/`, `~/.claude/CLAUDE.md`.
- Anything belonging to a live session: a transcript whose session is in `~/.claude/sessions/<pid>.json` with a live PID.

Compressing in place (C7) is not a deletion: every reader gets the same bytes, so the record of work and the backups may be compressed.

## Candidates and the proof each needs

| # | Candidate | Safe only when | What the owner loses |
|---|---|---|---|
| C1 | Session transcripts `~/.claude/projects/<slug>/<session>.jsonl`, with their `<session>/` folder (subagents, tool results) | older than the retention (default 30 days, never under 14), **and** digested, **and** not live | `/resume` of that session; the raw transcript. The digest in the Vault keeps the work's record. |
| C2 | Folders in `~/.claude/projects/` whose working directory no longer exists (eval runs in the temp folder, deleted worktrees) | every transcript in it meets C1's digest and live conditions; age does not matter | nothing the cockpit reads |
| C3 | `~/.claude/file-history/<session>/` (rewind checkpoints) | the session's transcript is gone or older than the retention, and not live | rewind of old edits |
| C4 | Old session scratchpads under the temp folder's `claude/`, and the browser tool's output folders `<temp>/eos/mcp/<pid>/` (snapshots of signed-in pages and request lists, plan 071) | older than 7 days (an `eos/mcp` folder: older than 1 day and its PID not alive), and no live process uses them | nothing |
| C5 | The harness's own retention, `cleanupPeriodDays` in `~/.claude/settings.json` | proposed as a setting change, never a deletion: the value is at least the retention above | as C1, from then on, automatically |
| C6 | Vault leftovers that serve no record: eval workspaces and snapshots under `metrics/evals/<suite>/<folder>/`, and `*.tmp` files left by a dead process | a folder: older than 30 days **and** cited by nothing (a search of Core's `changes/`, `docs/`, `playbooks/` and of the Vault for its path or name finds no hit); a `.tmp`: prune.mjs's `tmp` class | the raw eval output; the plan's own write-up keeps the result |
| C7 | Cold files compressed in place by the file system (plan 022): transcripts, file history, closed run folders, `metrics/evals/`, backup snapshots | `compress.mjs scan` chooses them (its header has the thresholds and the undo); never a run's `state.yaml` or `ledger.jsonl`; the tool proves each file's sha256 unchanged | nothing: same bytes for every reader, `/resume` included |
| C8 | A closed run's raw output and scratch under `evidence/` and `work/` | prune.mjs's `raw` and `scratch` classes: a raw output a record cites is reduced in place, so the citation still resolves; pinned files, reasoning, findings, specs and images are never listed | the raw output; the run's records, reasoning and proofs stay |
| C9 | The runs of a ticket done and merged | prune.mjs's `merged` class: what each run keeps is in its header; the run gets `pruned: <date>` | evidence, work and subagent files; the report, ledger, sheets and digests keep the story |
| C10 | An eval workspace's `review.html` and `outputs/` | prune.mjs's `evals` class | the viewer (regenerable) and the cases' runs; benchmark, grading, snapshots and cases stay |

A C6 folder that some file cites goes under **Other** with the citing files, and the owner decides. Anything else found big or old goes under **Other** with size and path, never deleted without its own answered item. On request, `node "$EOS_CORE/tools/housekeeping/closeable.mjs"` lists runs still open whose PRs are all merged or closed; it closes nothing, the list goes under **Other**, and each run is closed through its own playbook.

## Default order

1. **Map (read-only).** For C1 to C6 list the exact entries with count, size and oldest date into `<scratchpad>/housekeeping-map.json`. Run `prune.mjs scan --out <scratchpad>/prune-map.json`, then `compress.mjs scan --out <scratchpad>/compress-map.json`. Scans write to files ([R-OPS-02]).
2. **Snapshot and health.** `backup.mjs run`, after the maps, since prune refuses a snapshot older than its map. Report the snapshot (files, size, destination, how many kept), whether the destination shares the Vault's disk, the size of the Vault and `projects/`, and the last lines of `local/run-log-errors.log`: information, not a cleanup item.
3. **Sheet.** One numbered item per class that has anything (what, count, size, oldest, the proof, what is lost), the retention (C5) as its own item, **Inside the Vault** (C6, one folder per line), **Other**, then **Protected (not touched)** with the Vault's health. The sheet says deletion is permanent.
4. **Clean** the answered items: C1 to C4 and the C6 folders from the saved map; C5 edits only `cleanupPeriodDays`; C6 `.tmp` and C8 to C10 with `prune.mjs apply --map <scratchpad>/prune-map.json`; C7 last, with `compress.mjs apply --map <scratchpad>/compress-map.json`.
5. **Report** as Done when says.
