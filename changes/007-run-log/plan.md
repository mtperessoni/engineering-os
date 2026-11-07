# 007 Run log: a per-session digest of every agent session, by work unit

Size L (it reads the harness transcripts, writes the Vault and adds a harness hook), cut into three slices. Approved 2026-11-07 in the session that wrote this plan: the owner chose the lean design ("Execute o plano e teste para garantir que está salvando corretamente").

## 1. Problem

Only playbook runs keep a ledger, and in practice even they do not: on 2026-11-07 the Vault held one run folder, with no `ledger.jsonl` (`tools/run-state/audit.mjs`). Skills and ad-hoc sessions leave no record, so nobody can say which steps ran for a ticket, which failed, or where the gaps were. Asking the model to log each step was tried (the run contract §4) and does not hold under load; it also costs attention and is self-assessment.

## 2. Design

The harness already writes every session to `~/.claude/projects/<cwd>/<session>.jsonl`. Those transcripts are complete but large, hold prompt text and can hold secrets, and are pruned. So the run log **distils** them instead of capturing anything new.

| Part | Who writes it | What |
|---|---|---|
| Digest | `tools/run-log/log.mjs digest`, no model | One JSON per session: subject, project, repo, branches, times, tokens, skills invoked (with the hash of the skill text the session loaded), subagents and their result, checks (test, lint, typecheck, build) with exit codes, commits, pushes, tool errors, denials, interrupts, compactions, and mechanical flags (ended with a red check, a skill or subagent error, compacted) |
| Hook | `SessionEnd` runs `log.mjs hook`; `SessionStart` runs the catch-up of transcripts not yet digested | Never blocks, prints nothing, exits 0. A missed hook loses nothing: the next catch-up or a `--backfill` digests the transcript |
| Note | the model, once, at the end of a delivery (R-LEARN-01) | `log.mjs note --result ok\|partial\|fail --left .. --wrong ..`: the judgment a transcript cannot show |

- **Where:** `<Vault>/metrics/logs/<project>/<subject>/<YYYY-MM-DD>-<session8>.json`, notes in `<subject>/notes.jsonl`. The Vault's `.gitignore` already denies `metrics/*/*/`, so every log stays machine-local until the owner allows a project; no safety net changes.
- **Subject**, first match: a ticket key (confirmed by a tracker call or a branch, or matching a registered `key_prefix`); `pr-<repo>-<n>` from a PR URL in a prompt; `plan-NNN` when the session edits `changes/NNN-*`; `WIP-<branch slug>` off the default branch; `adhoc-<repo>-<YYYY-MM-DD>`.
- **Project:** `which-lite` with the subject as hint and the session's folder; `_unregistered` when it resolves none, `_ambiguous` when it resolves several.
- **Privacy:** no prompt text and no command output is stored; commands are truncated to 120 characters and pass the redaction of `tools/scan/usecases.mjs` plus the credential patterns of `ledger.mjs`.
- **Eval sessions** (a folder under the temp dir, or project `fixture`) carry `eval: true`, so reports can leave them out.
- Audit and retro read the digests on demand; no report tool until reading by hand gets expensive.

Out of scope: the `my-*` skills, other harnesses, the playbook ledger format, a report or retro tool.

## 3. Slices

| Slice | Files | Done when | Min |
|---|---|---|---|
| 1 Digest | `tools/run-log/log.mjs`, its test | Tests first; `digest`, `--backfill`, `note`; idempotent rewrite, a session that changes subject moves its file; real transcripts digest with no prompt text in the output | 90 |
| 2 Hook | `log.mjs hook` and `catchup`, `~/.claude/settings.json` | A `claude -p` session on a small model, in a scratch repo on a ticket branch, leaves its digest without any instruction to do so | 45 |
| 3 Note | `rules/core.md` R-LEARN-01, `rules/index.md` row | A small-model session told only the rule writes a valid note | 30 |

## 4. Log

| Date | Slice | Result |
|---|---|---|
| 2026-11-07 | 1 | Tests first (module missing, then green). Scratch-Vault backfill of 14 days found three defects that the fixtures missed: digests up to 117 KB (now the last 30 checks plus full counts), 9 commits in 81 sessions because the token proxy rewrites `git commit` output (now any successful commit counts, SHA when shown), and `no_check_after_edit` raised by Markdown-only edits. `git check-ignore` confirmed `metrics/logs/**` and `local/` stay machine-local. Real backfill: 362 sessions, 0 errors, no prompt text, e-mail or token in the output |
| 2026-11-07 | 2 | `SessionStart` and `SessionEnd` hooks in `~/.claude/settings.json`, pipe-tested (exit 0, empty stdout, bad input to the error log). A `claude -p --model haiku` session in a scratch repo on `fix/ABC-123-demo`, told nothing about logging, left its digest (`source: hook`, `eval: true`, the red `npm test` with exit 1, `last_check_red`). The same test showed this session filed under `ABC-123` (a `git checkout -b` in the scratch repo): a key now beats the PR and the plan only when its prefix is registered or it is on the session's own branch |
| 2026-11-07 | 3 | R-LEARN-01 gains one sentence, the run note. A haiku session told only "do what your rules require at the end of a delivery" composed the right command (`note --subject ABC-123 --result partial --left ...`); headless permissions refused it (`$EOS_CORE` expansion needs an approval `-p` cannot give), and the same command run by hand wrote the note. Interactive sessions in auto mode are not affected |
| 2026-11-07 | review | Round 1 (independent reviewer, counts-only probes over 300 real transcripts): 0 Critical, 2 High, 4 Medium, 5 Low. H1: a redirected, piped or background check counted green (332 green checks held failure text); now unknown unless the runner is last, its summary says, or the command echoes `$?`. H2: background agents (1171 of 1236) always `ok`; now `launched` until the task notification or the subagent meta says. Medium: session id variable, cursor race and path spelling, skill version hashing the path and arguments. Round 2: H1 down to 9, H2 fixed, 0 Critical or High, 1 new Medium and 2 Low, all fixed. review: 2/5. Tests 24/24; full Core suite 323/323. Final backfill: 365 sessions (125 eval), checks 930 green, 650 red, 3613 unknown |

## 5. Known limits

- A subagent's commit does not clear `edits_after_last_commit`; an empty subject folder removed by one writer can race another writer's `mkdir` (the next catch-up repairs both).
- `cwd` keeps the full path, the user name included; the logs never leave the machine.
- Agents launched before the harness wrote `toolUseId` into subagent meta files stay `launched` when no notification was recorded (536 in the backfill, all October).
- Unknown check results are honest, not missing: most come from background runs whose notification never reached the transcript, and from scripted runs whose output carries no runner summary.

## 6. Lessons (R-LEARN-01)

engineering-os is not a registered Vault project (`which-lite`: `inbox/unregistered`), so the lessons stay here for the owner's triage.
1. A step log that the model must remember to write does not survive real runs; distil what the harness already records, and ask the model only for the judgment (the note).
2. In a transcript, `is_error: false` means the shell succeeded, not the runner: redirected, piped and background checks (the R-OPS-02 pattern) hide the exit code. Any tool that reads transcripts (`tools/baseline`, `tools/scan`) should treat them as unknown. Candidate for the promotion queue.
3. Headless evals (`claude -p` with `--allowedTools`) cannot run a command that expands `$EOS_CORE`; an eval that exercises Core scripts needs a pre-approved rule or a literal path (plan 005 slice 5).
