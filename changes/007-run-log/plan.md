# 007 Run log: a per-session digest of every agent session, by work unit

Size L (it reads the harness transcripts, writes the Vault and adds a harness hook), cut into three slices. Approved 2026-11-07 in the session that wrote this plan: the owner chose the lean design ("Execute o plano e teste para garantir que está salvando corretamente").

## 1. Problem

Only playbook runs keep a ledger, and in practice even they do not: on 2026-11-07 the Vault held one run folder, with no `ledger.jsonl` (`tools/run-state/audit.mjs`). Skills and ad-hoc sessions leave no record, so nobody can say which steps ran for a ticket, which failed, or where the gaps were. Asking the model to log each step was tried (the run contract §4) and does not hold under load; it also costs attention and is self-assessment.

## 2. Design

The harness already writes every session to `~/.claude/projects/<cwd>/<session>.jsonl`. Those transcripts are complete but large, hold prompt text and can hold secrets, and are pruned. So the run log **distils** them instead of capturing anything new.

| Part | Who writes it | What |
|---|---|---|
| Digest | `tools/run-log/log.mjs digest`, no model | One YAML file per session (v2; v1 was JSON), with a `summary:` roll-up line and turns, tool calls and peak context. Each agent, its subagents' own agents included, carries its model, start, end, active minutes, tokens, turns and tool calls, and `recovered: true` when it failed, was resumed and finished. Also: subject, project, repo, branches, times, tokens, skills invoked (with the hash of the skill text the session loaded), subagents and their result, checks (test, lint, typecheck, build) with exit codes, commits, pushes, tool errors, denials, interrupts, compactions, and mechanical flags (ended with a red check, a skill or subagent error, compacted) |
| Hook | `SessionEnd` runs `log.mjs hook`; `SessionStart` runs the catch-up of transcripts not yet digested | Never blocks, prints nothing, exits 0. A missed hook loses nothing: the next catch-up or a `--backfill` digests the transcript |
| Note | the model, once, at the end of a delivery (R-LEARN-01) | `log.mjs note --result ok\|partial\|fail --left .. --wrong ..`: the judgment a transcript cannot show |

- **Where:** `<Vault>/metrics/logs/<project>/<subject>/<YYYY-MM-DD>-<session8>.yaml`, notes in `<subject>/notes.yaml` (one flow-map list item per note). Keys and generated text are English (R-LANG-01). The Vault's `.gitignore` already denies `metrics/*/*/`, so every log stays machine-local until the owner allows a project; no safety net changes.
- **Subject**, first match: a ticket key (confirmed by a tracker call or a branch, or matching a registered `key_prefix`); `pr-<repo>-<n>` from a PR URL in a prompt; `plan-NNN` when the session edits `changes/NNN-*`; `WIP-<branch slug>` off the default branch; `adhoc-<repo>-<YYYY-MM-DD>`.
- **Project:** `which-lite` with the subject as hint and the session's folder; `_unregistered` when it resolves none, `_ambiguous` when it resolves several.
- **Privacy:** no prompt text and no command output is stored; commands are truncated to 120 characters and pass the redaction of `tools/scan/usecases.mjs` plus the credential patterns of `ledger.mjs`.
- **Eval sessions** (a folder under the temp dir, or project `fixture`) carry `eval: true`, so reports can leave them out.
- Audit and retro read the digests on demand; no report tool until reading by hand gets expensive. The audit is grep: `grep -rh "^summary:" <Vault>/metrics/logs/<project>` lists the runs, and the notes give their outcome. The feedback loop is G-LEARN (`playbooks/_shared/dod.md` §4), which reads the work unit's summaries and notes, and the project's recorded `wrong:` lines, before writing lessons.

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

| 2026-11-07 | v2 audit | Owner: map every run in YAML (agents, outcome, time, tokens) so the model can feed back on it, without new scripts and all in English. Done inside `log.mjs`: YAML digest with a `summary:` line, per-agent detail, session turns, tool calls and peak context, a fix for agents shown as `error` after a resume, and `notes.yaml`. The feedback is one G-LEARN bullet (`dod.md` §4) that reads the run log first; no report tool, no new rule. Tests first (export missing, then 26/26). Vault migrated after a backup: 366 sessions re-digested from their transcripts, with no JSON left, and 3 notes files converted. PyYAML parsed all 369 files with 0 errors (1,362 agents, 16 `recovered`) |
| 2026-11-07 | v2 review | Round 1 (independent reviewer; 68 hostile strings through PyYAML; the recovered rule checked on real transcripts): 0 Critical, 0 High, 3 Medium, 4 Low. Fixed, each with a failing test first: M1, DEL, C1 controls and U+FFFE/U+FFFF are now escaped; M2, `recovered` needs a model turn after the failure, not just any record; M3, workflow agents (`subagents/workflows/<wf>/`) are read, as `launch: workflow`, `by: workflow:<id>`; L4, a v2 file matches its exact `session:` line; L6, the G-LEARN bullet names the subject, keeps file names and caps the summaries; L7, the notes header is written with `wx`. Also `windowsHide` on the `git` helper (found by engineering-os-93: the detached catch-up opened a terminal per call). Tests 29/29. Vault re-digested: 371 files, 0 parse errors, 1,443 agents (78 workflow), no JSON left. review: 1/5 |

## 5. Known limits

- A subagent's commit does not clear `edits_after_last_commit`; an empty subject folder removed by one writer can race another writer's `mkdir` (the next catch-up repairs both).
- `cwd` keeps the full path, the user name included; the logs never leave the machine.
- Agents launched before the harness wrote `toolUseId` into subagent meta files stay `launched` when no notification was recorded (536 in the backfill, all October).
- The YAML is write-only: no Core tool parses it back, and the move of a session between subjects matches the session id in the file's text. A reader that needs fields uses any YAML parser. Plain scalars are only identifier-like words; everything else is JSON-quoted, which is valid YAML.
- A workflow agent's meta has no `finished` field, so its result stays `unknown` (81 of 1,443 agents) unless the run's notification says otherwise. A subagent whose meta has no `toolUseId` is listed twice, once at launch and once as `launch: unknown` (1 of 1,352 metas).
- A session's digest exists only after it ends (SessionEnd) or after the next catch-up, so G-LEARN reads the earlier sessions of the work unit, not the current one.
- Unknown check results are honest, not missing: most come from background runs whose notification never reached the transcript, and from scripted runs whose output carries no runner summary.

## 6. Lessons (R-LEARN-01)

engineering-os is not a registered Vault project (`which-lite`: `inbox/unregistered`), so the lessons stay here for the owner's triage.
1. A step log that the model must remember to write does not survive real runs; distil what the harness already records, and ask the model only for the judgment (the note).
2. In a transcript, `is_error: false` means the shell succeeded, not the runner: redirected, piped and background checks (the R-OPS-02 pattern) hide the exit code. Any tool that reads transcripts (`tools/baseline`, `tools/scan`) should treat them as unknown. Candidate for the promotion queue.
3. Headless evals (`claude -p` with `--allowedTools`) cannot run a command that expands `$EOS_CORE`; an eval that exercises Core scripts needs a pre-approved rule or a literal path (plan 005 slice 5).
