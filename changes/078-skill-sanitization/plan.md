# Plan 078: every playbook as an outcome contract, one statement per fact

Status: approved by the owner on 2026-12-09 ("Enderece os problemas e faça toda a limpeza ... Implemente todas as fatias e me retorne tudo pronto, não pergunte nada pra mim, rode em modo automático"), on the decision sheet of this session, with the recommended answers ([Decisions](#decisions)). Size L ([R-DEL-05]). The owner waived the per-slice stops: all slices run, one review of the combined diff at the end, commits on `main` per slice, never pushed.

**Request** (Portuguese, translated): audit every skill as a senior AI engineer would against the practice saved in plan 076 (`docs/standards/playbook-authoring/outcome-contract.md`), and remove what goes against it: rules stated twice or three times, redundancy, files loaded without need, method prescribed where the model should decide, limits held by prose where a mechanism exists. Leave every skill aligned and without duplication.

## Why

Evidence (confirmed by reading unless marked):
- Plan 076 rewrote three playbooks (feature-development, bug-resolution, ticket-tester); the other twelve were out of its scope and of plan 077's.
- Two read-only audits of those twelve against the contract, the rules and the efficiency standard: 263 findings with file:line (87 duplicate, 54 missing piece, 44 wording, 31 prose limit, 31 method, 9 dead, 7 proof conflict), copied into [audit/](audit/).
- In the three rewritten playbooks: the criterion-against-design rule stated three times in feature-development's SKILL.md alone (lines 55, 59, 61) and again in each of the other two and in `_shared/design-parity.md`; six "Prose only" hard limits in feature-development; Done when items written as tool manuals (P-DESIGN about 170 words); a "Depth follows risk" block filed under Stops that prescribes subagent topology; gotchas that restate R-AGT-02, R-TEST-05 and EFF-32; descriptions that carry the process.
- Proof conflicts: `product`'s build writes code with none of the three proof bars; `pr-feedback` scales proof by the kind of fix (F-17, open in `rules/index.md`); `pr-review`'s G3.1 refuses on the label check, against EFF-37.

## Decisions

From the decision sheet (owner: "não pergunte nada", the recommended answers stand):
1. **pr-feedback holds [R-PROOF-01]** (closes F-17): the full suite once per request at the pushed HEAD, in the background, against a baseline; the touched flows' e2e; design parity when a fix touches a user-facing UI; each fixed comment maps to a test or check. Its `rules/index.md` exemption is removed.
2. **product's build holds the three proof bars** over the combined diff that ships.
3. **Safety nets** ([R-SAFE-01], yes given with the sheet): `guard.mjs` also blocks `git worktree remove --force`, `git branch -D` and `rebase` in a shared tree; the install path adds `ask` rules for PR creation and merge on every bound host CLI, host API writes and tracker MCP writes that the profile lacks; the cron job validator refuses a wildcard shell permission; `prune.mjs` refuses to delete without a fresh snapshot.
4. **Vendors**: e2e-kit states once that it is the Playwright adapter of the e2e capability; cron's host and scheduler names move to the host and platform files.
5. **run-audit follows the evaluation standard** where they disagree (the first read of three runs is a step; `taxonomy.md` lives in the run folder).
6. **Order**: slices that do not touch plan 077's files run first; run-audit, housekeeping, the three rewritten playbooks, `playbooks/_shared/` and `tools/housekeeping/` wait for plan 077's commit and start from it.

Principles every slice holds: no proof or safety bar lowered ([R-TEST-03]); each fact once, cited by ID or path ([R-SSOT-01]); a gotcha only from a paid failure with its origin, never invented; method becomes a default with its reason or moves to a reference read on its condition; text tests keep structure and guards only (`outcome-contract.md` §6); sizes are reported, never a test failure.

## Slices

1. **pr-feedback, pr-review**: five pieces; decision 1; G3.1 drops the label refusal; the run-name parsing current; descriptions trigger-only.
2. **e2e-kit, alert-resolution, cron**: five pieces; decision 4; duplicates cut.
3. **product, product-html, product-ticket, start-work, doc-audit**: five pieces; decision 2; stale counts and method pins cut.
4. **Mechanisms, test first**: guard and cron validator now; the install-path `ask` rules and `prune.mjs` after plan 077 (decision 6).
5. **run-audit, housekeeping** (after 077): five pieces; decision 5.
6. **feature-development, bug-resolution, ticket-tester, `_shared/`** (after 077): one statement per rule; Done when as outcome plus its grader; Stops only stops; gotchas only paid facts; entry reads only what the phase needs.
7. **Sweep**: cross-playbook duplicate scan, METHOD text tests removed, the audits rerun on the result, one independent review of the combined diff ([R-REV-01]), the full suite against the baseline.

Estimate: about 840 minutes.

## Done when

1. All fifteen `SKILL.md` open with the five pieces, and a rerun of the audit criteria finds no duplicate, method, wording or dead finding left, except the owner-reserved ones listed in the log.
2. The five playbooks that change code (feature-development, bug-resolution, ticket-tester, pr-feedback, product) hold P-AC, P-DESIGN and P-REGRESSION in their Done when, graded by the existing `checks.mjs` and `verify.mjs` where they apply.
3. Each slice 4 mechanism has a test that fails without it, and the "Prose only" lines it replaces are gone.
4. The full suite has no failure the baseline lacks, and one independent review of the combined diff leaves no Critical or High open.

## Out of scope

Lowering a proof or safety bar; new synthetic evals; model tier and effort; the code of `e2e-kit/assets/kit-template/`; plan 077's own slices.

## Log

- 2026-12-09: audits A and B (two read-only subagents) copied into [audit/](audit/); plan approved.
- 2026-12-09: slice 4a (38d38f5, test first): `guard.mjs` blocks rebase and `pull --rebase` in a shared tree, a forced worktree removal and a forced branch delete anywhere; `validateJob` refuses an unscoped shell tool. Known limit, kept: the guard judges a heredoc's lines as commands, so a commit message that names a blocked command is refused; messages go through a file written by the Write tool. Not loosened, since `bash <<EOF` runs its body.
- 2026-12-09: slices 1 (40dfb43), 2 (11beba2) and 3 (21aea23) merged; each executor in its own worktree, merged by a two-parent commit built from the index, because plan 077's uncommitted files share the tree. F-17 closed (decision 1); product's build holds the three bars (decision 2). Slice 7a (dce0fe6) re-cut the ten SKILL.md: words before 078 → after the slices → now: pr-feedback 1849 → 2165 → 1830, pr-review 1248 → 1490 → 1288, e2e-kit 2091 → 1923 → 1717, alert-resolution 944 → 1172 → 1059, cron 1161 → 1188 → 1123, product 831 → 1464 → 1271, product-html 508 → 692 → 616, product-ticket 1083 → 1203 → 1105, start-work 880 → 1038 → 980, doc-audit 955 → 1285 → 1164; seven stay above their old size because each hard limit now carries its reason and mechanism, and product the proof bars.
- 2026-12-09: slice 4b (647a1e7): `install-hooks.mjs` adds the R-OUT-01 `ask` rules (gh pr writes, gh api with a method or body flag, ClickUp writes for the claude.ai server and each `--clickup-server`, Confluence, Drive sharing), installed in both profiles; nine stale broad `gh api` rules removed. A host call from a Node script is seen by none of them: prose only, in `rules/index.md`. Slice 5 (4cc7ef3): `prune.mjs apply` refuses without a snapshot newer than its map. Slice 6 (c3305ea): feature-development, bug-resolution, ticket-tester and `_shared/` as outcome contracts.
- 2026-12-09: review rounds 1 (5fc9cc9: 2 High, 7 Medium fixed), 2 (91be1d3: 1 Medium fixed) and 3 (50ed69d and 7b-1: 0 Critical or High; 2 Medium and 5 Low fixed). The re-audit after slice 7a ([audit/reaudit.md](audit/reaudit.md), d95a59f) found 185 findings; slice 7b fixed or closed each, in parts 7b-1 (11fe55d, 5d163f2) and 7b-2 (e802010, dbac71a, ea0b933, 5588101, 817045c, then parts 4c and 4d); the state files record each closed one's reason. New tools: `tools/playbooks/kit-retro-clone.mjs` and `checks.mjs files --dirty-before`. Behaviour changes: X-REPEAT (`_shared/sheets.md` §5a) applies to every playbook; bug-resolution asks at once on a contract or data-model fix.
- 2026-12-09: the full suite at cddc158 ran 2719 tests with 1 failure (baseline 2711, 0): the plugin build test pinned feature-development's reviewer dispatch line, which now lives once in `_shared/review-brief.md` §1; retargeted there (0071bf9), 21 of 21 green. Review round 4 (cc93cf1): 1 High fixed test first (the `gh api` ask rules missed an attached short-flag value such as `-XPOST` or `-fbody=x`; reinstalled in the three profiles, the superseded rules removed), 3 Medium and 4 Low fixed. Round 5, the cap (ab8838f): 0 Critical or High, 1 Medium and 3 Low fixed. `review: 5/5`. The full suite at the shipping HEAD ab8838f ran 2720 tests: 2719 pass, 0 fail (baseline 2711, 0 fail). Body words of the fifteen SKILL.md, before 078 → now: 18275 → 17823.
- Owner-reserved, left open, each limit labelled "prose only" where it stands: EK-27 (whether R-PROOF-01's review bar covers the Vault kit); HK-7, AR-17, RA-14, PR-5 and DA-9 (a limit whose mechanism would be a new guard, `ask` rule or checker, an R-SAFE-01 change); PR-6 and EK-15 (a reader "read-only by its brief" runs as `eos-investigator`, which has Edit: a read-only agent type is a new safety net); the evals SW-14, DA-25 and RA-25 (new evals are out of scope). Known gap: two executors made Markdown edits by exact-text Python replacement (R-EDIT-01); the diff shows the intended text.

[R-DEL-05]: ../../rules/delivery.md
[R-PROOF-01]: ../../rules/core.md
[R-SAFE-01]: ../../rules/core.md
[R-TEST-03]: ../../rules/delivery.md
[R-SSOT-01]: ../../rules/core.md
[R-REV-01]: ../../rules/delivery.md
