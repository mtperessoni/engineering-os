# Plan 022: a lighter Vault and lighter transcripts, with the audit record kept

Status: done (2026-11-08). Slice 1 built and reviewed (review 1/5); W1, W2 and W4 carried out on the owner's "Finalize o que precisa e implemente"; W3 not eligible yet (§5).
Size: M (one new tool with its test, the backup tool, the housekeeping playbook). Owner yes: 2026-11-08, "Veja uma forma inteligente de manter as coisas mais leves no vault. O que é importante pra audit deve manter, mas coisas pesadas devem ser otimizadas. Se transcripts pesam, como otimizamos eles? crie um plano", then "Rode em hyper mode, preciso sair. deixe tudo pronto pra mim". Hyper mode (plan 002 D4): no questions; every default taken is listed in §2. A plan file is written although the size is M, because the owner asked for a plan.

## 1. Diagnosis (measured 2026-11-08; confirmed unless marked)

| Store | Size | What weighs | Read by |
|---|---|---|---|
| `~/.claude/projects` (transcripts) | 2.7 GB | subagent transcripts 1.46 GB, main transcripts 1.25 GB, tool results 37 MB; 1.75 GB is older than 14 days, 112 MB older than 30, none older than 60; the biggest producer is project a's front end (787 MB of subagent transcripts) | `/resume`, `tools/run-log` (digest), the cockpit (last 14 days, `LIMITS.tokenDays`) |
| `~/.claude/file-history` | 102 MB | rewind checkpoints | rewind |
| Vault `projects/*/tickets/*/runs/` | 72 MB in 4 runs (2 closed) | raw full-suite test output, 3 to 11 MB a file, often written three times (`.txt`, `.err.txt`, `.json`) | `ledger.mjs validate` and `audit.mjs` (every cited artifact must exist with its sha256), `kpi.mjs`, the cockpit |
| Vault `metrics/evals/` | 70 MB | skill-creator `review.html` (25 MB and 9 MB) and copies of run evidence | nothing after the eval; the plan's write-up keeps the result |
| Vault `logs/` digests | 3 MB | none | G-LEARN, audits |
| Backups `~/eos-vault-backups` | 6.8 MB, 1 snapshot | each snapshot is a full copy, 14 kept | restore |
| Free on C: | 80 GB of 476 GB | | |

Two facts settle the design:

- **The audit needs the bytes, not their size on disk.** `validate` hashes every pinned artifact and checks that each cited file exists. Deleting or gzipping a test output breaks the audit unless every reader learns `.gz`.
- **Windows compresses a file in place without changing what any reader sees.** `compact /c /exe:lzx <file>` (WOF): measured on copies, a full-suite output went from 10.7 MB to 0.66 MB (16×) and a transcript from 26.8 MB to 3.5 MB (7.6×), with the same sha256, the same size and mtime as Node reports them, and Node reads it unchanged. Appending to a compressed file works; Windows then stores that file uncompressed again, so a resumed session is never harmed. `compact /u` undoes it. The exit code is 0 even for a missing file, so the tool checks content by hash and measures the gain from the volume's free space.

## 2. Decisions (defaults taken in hyper mode)

| # | Decision | Why |
|---|---|---|
| D1 | Cold files are **compressed in place** (LZX), never moved, renamed or gzipped. Applies to transcripts, file history, closed runs, eval workspaces and backup snapshots. | Lossless and transparent: ledger, audit, cockpit, `/resume` and run-log need no change. Compression is not a deletion, so the record of work may be compressed. |
| D2 | Cold = mtime older than 7 days and at least 64 KB; already-compressed media (png, jpg, gif, webp, webm, mp4, zip, gz, har, trace) are skipped. A run folder only when its `state.yaml` status is closed (`done`, `partial`, `abandoned`); its `state.yaml` and `ledger.jsonl` never. | A file still being written is not touched; small files gain nothing. |
| D3 | Each file is hashed before and after; a mismatch stops the run. The tool remembers compressed files (path, size, mtime) in `<Vault>/local/compress-state.json` and skips them next time; a file appended since then has a new mtime and is compressed again. | Proof that no byte changed; reruns cost nothing. |
| D4 | Manual only: `/housekeeping` runs it as its own sheet item (class C7). No hook, no schedule. | The owner's standing choice. |
| D5 | Backups become incremental: a file whose size and sha256 match the newest snapshot's manifest is hard-linked to it instead of copied; a failed link falls back to a copy. Manifest version stays 1. | 14 snapshots cost about one plus the changes. Snapshots are never edited, so shared links are safe. |
| D6 | Out of scope: changing what playbooks write (for example keeping only the JSON report and failures of a full suite). That changes agents' behavior and is its own delivery if the owner wants it. | R-SCOPE-03; the owner fears rigid rules. |

## 3. Slice 1 (this delivery)

Files: `tools/housekeeping/compress.mjs` and its test (new), `tools/vault/backup.mjs` and its test, `playbooks/housekeeping/SKILL.md` (C7, compression allowed on the record of work, version 0.2.0), this plan.

Done when:

1. `compress.mjs scan` lists cold files per class with their logical size, and `apply` compresses them with the hash checked before and after; its unit tests pass offline with a fake compressor.
2. `backup.mjs run` hard-links unchanged files to the newest snapshot; its tests (old and new) pass.
3. `/housekeeping` offers compression as item C7 and the retention change as C5, and still deletes nothing without a yes.
4. A dry `scan` on this machine reports the expected gain; nothing is compressed or deleted without the owner.

## 4. Waiting for the owner

| # | Item | Expected gain | Command |
|---|---|---|---|
| W1 | Compress the cold files (lossless, reversible with `compact /u`) | about 2 GB of transcripts, about 60 MB in the Vault (probable, from the measured ratios) | `node tools/housekeeping/compress.mjs scan --out <map>` then `apply --map <map>`, or `/housekeeping` |
| W2 | `cleanupPeriodDays` 180 → 60 in `~/.claude/settings.json` (housekeeping C5). Compressed transcripts are cheap, so 60 days keeps `/resume` for two months. | caps transcripts at about 2 months | `/housekeeping` |
| W3 | Delete the eval workspaces in `metrics/evals/skill-creator/` older than 30 days and cited by nothing (housekeeping C6) | up to 70 MB, or about 8 MB once compressed | `/housekeeping` |
| W4 | Commit slice 1 (left uncommitted: other sessions share the tree) | | the owner's commit |

## 5. Log

- 2026-11-08: diagnosis, WOF tested on copies (ratios above), plan written; slice 1 built.
- 2026-11-08: review 1/5 (independent subagent): no Critical or High. Fixed: Medium, a previous snapshot copy is now hashed before it is linked (a same-size damaged copy is copied, not shared; test added); Lows: a copy never writes through an existing link (`wx`), `compact.exe` by its System32 path, `--days`/`--min-kb` must be numbers, state entries of files gone are pruned. Left (Low): compact's result is not read back, so a file WOF could not compress (another filesystem, a file held open) is still recorded; the gain is measured on the home drive only; `apply` trusts the map's paths (compression keeps bytes, so no loss); a new snapshot's links to already-compressed files are listed again by the next scan (redone work, no harm).
- 2026-11-08: tests: compress 8/8 and backup 8/8 (confirmed); full `tools/**` suite 695/700, the 3 failures not this delivery's (bug-resolution 0.6.0 contract checks from plan 020, a cockpit timing test while another session edits the cockpit). Dry scan on this machine: transcripts 1,330 files / 1.90 GB, file history 115 / 14 MB; closed runs and evals are younger than 7 days and come in next week. Housekeeping 0.2.0 installed to `~/.claude/skills/housekeeping` (`--check`: in sync). Nothing compressed or deleted; W1–W4 wait for the owner.
- 2026-11-08, owner: "Finalize o que precisa e implemente". Vault snapshot first: 1,355 files, 831 of them linked to the previous snapshot (confirmed). W2: `cleanupPeriodDays` 180 → 60, settings JSON parses (confirmed). W1: 1,445 files compressed (1,330 transcripts, 115 file-history; 1.92 GB of data), each sha256 unchanged, 0 skipped; free space on C: grew by about 1.42 GB; `~/.claude/projects` 2.7 → 1.4 GB; the largest transcript stores 83.1 MB in 15.7 MB (all confirmed). W3: not done. C6 requires eval workspaces older than 30 days; those in `metrics/evals/skill-creator/` are from 2026-11-06/07. They are compressed by the next `/housekeeping` after 2026-11-14 instead. W4: this commit.
