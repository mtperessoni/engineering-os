# 001 — Phase 0 walking skeleton: short plan

**Size:** L (R-DEL-05) · **Slice:** 0.0, design review and plan · **Date:** 2026-11-06 · **Status:** approved 2026-11-06
**Source of the slices:** [phase-0-walking-skeleton.md](../../docs/roadmap/phase-0-walking-skeleton.md). This plan records only what the design review changes; the roadmap table stays canonical for everything else. Projects are written as A (with its BFF repository), B and C.

## OD answers this plan builds on
- Defaults: OD-1 (REQ-INF1–4 as written), OD-3…OD-9, OD-11 (Core = this folder, Vault = `C:\Projects\eos-vault`, private remotes on the owner's account).
- **OD-10: yes.** R-SCOPE-01's line in the global instructions is replaced by the approved text before 0.6a, shown today vs proposed.
- **OD-12: yes.** Takes effect when 0.4 imports `rules/` (D9).
- **OD-13: open.** Its default holds: no project is cleared, every project is `remote: local-only`, and C stays local-only regardless.
- **OD-14: open.** Phase 0 adds no guard for `project.yaml` safety fields. D8 says what still holds, and F8 is an input to the answer.
- OD-2: decided at the end of 0.3.

## Decisions
| ID | Decision | From |
|---|---|---|
| D1 | **Runtime:** every Phase 0 script is Node at the installed major (24), ES modules (`.mjs`) with no dependencies. Hooks are POSIX `sh` wrappers that call `node`. They fail closed with an install message when `node` or `gitleaks` is missing. Scripts search with `git grep`, never `rg` (not on the PATH). 1.1's runtime ADR adopts the installed major, and 1.10 folds the `.mjs` files in as they are. | RD4-12, F15, F23 |
| D2 | **`project.yaml` subset:** block maps nested at most three levels, plain or quoted scalars, flow lists and flow maps of scalars, and full-line or trailing `#` comments. The parser **rejects any other construct**, and every script that reads the registry then fails closed. A parser that skips a line it does not understand could drop a `confidential_terms` entry. | F15 |
| D3 | **Project ids are opaque:** `a`, `b`, `c`, plus the reserved `personal` and `core`. A-BFF is the repository key `bff` inside `a`. An id is never a registered term, so allowlist lines, settings paths and `metrics/`/`runs/` paths name no client. The letter→client map lives only in each `project.yaml` (`name`). | N2 root cause, F6 |
| D4 | **One derived term file, `local/terms.txt`** (git-ignored, LF, written only by `tools/terms-derive.mjs` from every `project.yaml`). One row per entry: `<id>\t<kind>\t<value>`, where kind is `term` (the `confidential_terms`), `key` (the tracker key prefix from `bindings.tracker.key`), `entry` (knowledge entry ids, none before Phase 2) or `selftest`. **Core's hook** greps the values of every row. **LC-23** uses the id column, so it still works in a clone that lacks local-only projects' files. | F1, F5, M5 |
| D5 | **Self-test term:** a random token that the derive script generates and writes as the `selftest` row. Each hook pipes the token through its own normalise-and-grep path and fails closed if the token does not match, so a CRLF list or an empty list cannot pass. The token never appears in a tracked file; tests read it from the list at run time. | F1 |
| D6 | **Freshness:** a hook fails closed when `local/terms.txt` is older than any `project.yaml`, and says to run the derive script. `vault-sync` runs the derive script first. | M5 |
| D7 | **Allowlist** `local/terms-allow.txt`: rows are `<path-glob>\t<value>`, so a term is never allowed everywhere. The self-test row cannot be allowed. Adding a row weakens a safety net and needs the owner's yes (R-SAFE-01). | F18 |
| D8 | **Local-only is computed, not read:** a project is local-only when `remote: local-only`, **or** `sensitivity: restricted`, **or** it has no `.gitignore` allowlist line. Clearing a project therefore takes two reviewed edits (`remote:` and the allowlist line), and C cannot be cleared by editing one field. `vault-sync` never runs `git add -f`. | F7 |
| D9 | **Pushes:** the Vault's first push (the whole history) and Core's first push (0.1b) run only on the owner's request in the session, each after the host reports the repository as **private**. Unattended `vault-sync` pushes (OD-12) start when 0.4 imports R-OUT-01's new text. No v0 run happens between 0.1c and 0.4, so no flag is needed. | F9, F10 |
| D10 | **Cross-repo paths:** Core finds the Vault through `eos.yaml` `vault_path`. The Vault's tracked `hooks/` find Core through the machine-local `local/core.path`. Either hook fails closed when its path is missing. | F16 |
| D11 | **v0 project resolution:** `tools/which-lite.mjs` matches the git common directory and the remote of the current directory against every `repos:` entry and prints only the active id and its scope paths. v0 never reads another project's `project.yaml` into context. 1.8's `eos which` replaces the script. | F4 |
| D12 | **Repro harness template:** it lives in Vault `projects/a/extensions/bug-resolution/repro-template/` (keyed, backed up, outside every worktree). Bindings name it: `repro: {dir: e2e, template: <path>}`. The EP-review prompt lives beside it, as `EP-review.md`. | F22 |
| D13 | **Personal and machine data:** `eos.yaml` keeps budgets, harness targets, the default profile, `vault_path` and trial caps. The personal repository list moves to Vault `projects/personal/project.yaml`, because remote URLs carry the owner's user name. | F14 |

## Design review: checklist answers
Severity is the effect if the finding is left unfixed. "Fix" names the decision or the slice change that closes it.

| # | Checklist item | Finding | Sev | Fix |
|---|---|---|---|---|
| F1 | Term list: location, format, self-test term, LC-23 | A flat list loses which project owns each term, so LC-23 cannot check a clone. A self-test term kept in a tracked hook script would trip the hook. | High | D4, D5 |
| F2 | Rollout 0.1a → 0.1c | Store-level Vault commits made before LC-23 exists are not term-checked, so 0.1c's whole-history first push could force a history rewrite. | High | 0.1a: the Vault pre-commit also runs the Core term step over tracked files (stricter than LC-23, valid while no keyed path is tracked); 0.1c replaces it with LC-23 |
| F3 | 0.6a allowed directories and read rules | Adding the Vault root as an additional directory lets every session (B and C included) read every project without a prompt. Write access to all of `runs/` lets a run in A write under C. | High | 0.6a: path rules only. Read allow on `projects/a/**` and the rule file, Edit allow on `runs/a/**`. Never the Vault root. If the harness still prompts for writes outside the working directories, add `runs/a/` (not the root) as an additional directory |
| F4 | v0 → Vault registry | Finding the project by reading every `project.yaml` puts C's terms into A's context. | Med | D11 |
| F5 | `eos.yaml` fields (0.8b caps) | Item 1 of 0.8b makes Core's `eos.yaml` cite run ids, whose slugs carry ticket keys. Core's term list holds no key prefixes. | High | D4 adds key prefixes. 0.8b: caps cite runs as `vault-ref:` hashes plus counts, never a run path |
| F6 | `project.yaml` `id`, `.gitignore` allowlist | When an id is a client name, it shows up in allowlists, settings and paths. | Med | D3 |
| F7 | `remote`, `sensitivity` while OD-14 is open | A one-field edit of `remote` could clear C. | Med | D8 |
| F8 | OD-14 default text | The default says `eos audit` shows changes to the safety fields. A local-only project's `project.yaml` is git-ignored, so it has no history to audit. | Med | Input to OD-14; no guard in Phase 0 |
| F9 | 0.1c remote | Nothing checks that the hosted repository is private before the first push. | Med | D9; added to 0.1c item 1 |
| F10 | OD-12 vs 0.1c text | 0.1c says "until OD-12 is yes", but the INDEX makes the text effective at 0.4. | Med | D9 |
| F11 | Personal data in runs | Stored ticket text carries reporter, assignee and commenter names, and sometimes end-user emails or phone numbers. | Med | 0.6a: intake keeps the summary, description and AC, drops people fields, and redacts emails and phone numbers at capture |
| F12 | 0.4 and 0.7 settings | 0.7's per-project disables could edit a team's tracked `.claude/settings.json`. 0.4's kit freeze changes a third repository. | Med | 0.7: user-level and machine-local settings only; never a tracked team file. 0.4: one commit on the kit's main branch, reverted to roll back; stale kit checkouts are listed, not edited |
| F13 | R-OUT-01 `ask` rules (0.6a) | `git push` is covered, but A's PR route (the team skill's REST call) and the tracker connector's write tools are not named. | Med | 0.6a: `ask` covers every outward route in A's bindings, and a fresh session tries each route once and gets a prompt |
| F14 | `eos.yaml` personal repos | Remote URLs put the owner's user name in Core. | Low | D13 |
| F15 | Script runtime | Not decided (RD4-12). | Med | D1, D2 |
| F16 | Vault hooks → Core scripts | No path between the repositories is defined, and nothing defines what happens in a clone without Core. | Med | D10 |
| F17 | Hook output in transcripts | A rejected commit that prints the term sends it into the session. | Low | Hooks print the file, the line and the row kind, never the value |
| F18 | `terms-allow.txt` format | Undefined. A bare term would disable the check everywhere. | Low | D7 |
| F19 | 0.7 archive, 0.5a seeds | Old memory notes and specs may hold credentials. | Low | 0.7: gitleaks scans `archive/memory/<id>/` and `projects/<id>/archive/e2e/` before the archive is accepted |
| F20 | `metrics/<kind>/<id>/` | The wildcard ignore does not cover `metrics/reports/` or `metrics/history/`. | Low | 0.1c `.gitignore` names them; D3 keeps ids apart from kind names |
| F21 | 0.2 baseline records | Unstated whether prompt text may be stored. | Low | 0.2 item: records hold counts, minutes, tokens and session ids, never prompt text |
| F22 | EP-repro-suite template location | "Outside every worktree" names no place. | Med | D12 |
| F23 | Search tooling | `rg` is not on the PATH. ADP-08 relies on the harness's own Grep. | — | D1; 0.1c item 4 tests through the harness's Grep |
| F24 | `terms.txt` regeneration | No step regenerates the list (M5). | Med | D6 |
| — | `bindings`, `overrides`, `related`, `egress` | Checked: no Phase 0 slice needs an override; `related` is empty (the BFF is a repository key); `egress` is recorded but not enforced in Phase 0. | — | 0.1a writes `overrides: {}` and `related: []` |
| — | EP-review, EP-workspace and the `node_modules` junction (A) | Checked, none. The binding points to the 0.5a recipe (RD4-03 fixed). 0.6b removes its worktree with that recipe. | — | — |
| — | `runs/`, `archive/memory/` paths, `os-plan/` | Checked, none, beyond F3 and F19. `os-plan/` is ignored from 0.1a, and pre-push refuses it. | — | — |
| — | Round-4 open items (RD4-03, CS4-04, N1, N2) | Checked: fixed in the current text. D3 removes N2's cause. | — | — |
| — | 0.2 aggregate line in Core | Checked, none: it carries no project or case id. | — | — |

**Rollback per safety net.** 0.1a and 0.1c hooks: `git config --unset core.hooksPath` per repository, only with the owner's yes. Remote: `git remote remove origin`; data already pushed follows the clearance-withdrawal procedure (stores-and-layout). 0.6a permissions, 0.4 bootstrap and 0.7 diet: a settings backup is taken before each change, and one restore command is recorded in its change note (0.6a gains the backup). Kit freeze: revert its commit.

## Slices (order unchanged: 0.1a → 0.5a → 0.6a → 0.6b → 0.8a → 0.1c → 0.2 → 0.3 → 0.4 → 0.7 → 0.5b → 0.8b → 0.1b)
| Slice | Change from this review | Min (was) |
|---|---|---|
| 0.1a | Adds the strict parser (D2), `terms-derive.mjs` (D4–D6), the Vault term step (F2) and opaque ids (D3) | 75 (55) |
| 0.6a | Adds `which-lite.mjs` (D11), path-scoped permissions (F3), outward-route `ask` rules and their test (F13), redaction at intake (F11) and a settings backup | 100 (90) |
| 0.1c | Reuses the parser; adds D8, D9, D10, F17 and F20 | 80 (90) |
| 0.2, 0.4, 0.7, 0.8b | Items F21, F12, F19 and F5 added; minutes unchanged | — |

**Totals:** Phase 0 goes from 1,030 to **1,050 min** of slices (amended 2026-11-06: 0.1b goes from 90 to 120 min for its hand-edited links, round-4 recheck M3, so Phase 0 = **1,080 min**). The first field run (0.8a) starts after 340 min and ends at 385 (≈ 6.4 h of slices; it was 5.9 h). On your yes, the roadmap table, INDEX and README figures are updated in one C1 edit.

## Acceptance items added by this plan
1. 0.1a: a `project.yaml` with an unsupported construct (an anchor or a multi-line string) makes the derive script and every hook fail closed.
2. 0.1a: with `local/terms.txt` older than a `project.yaml`, a commit is refused with the derive command; with a CRLF list, the self-test still matches.
3. 0.1a: a Vault commit of a store-level file that contains A's term or key prefix is rejected.
4. 0.6a: in a session opened in B, reading `projects/a/` and writing `runs/a/` prompt. In A, neither prompts, and writing `runs/c/` prompts.
5. 0.6a: each outward route of A's bindings prompts once in a fresh session.
6. 0.1c: with `remote: allowed` set on C, the pre-push hook still refuses C's paths. The first push runs only after the host reports the repository as private.
7. 0.8b: `git grep` over Core for the key prefixes and for `runs/` returns 0 lines in `eos.yaml`.

## Slice log
- **0.1a done, 2026-11-06.** Owner's yes recorded for the hooks (gitleaks plus the term check in Core and the Vault, `core.hooksPath=hooks`), for each project's `confidential_terms`, and for the safety fields (A and B `confidential`, C `restricted`, all `local-only`, ids `a`/`b`/`c`/`personal`). Core commit `4b02923` and Vault commit `ab1f183` are local, and the Vault has no remote. Verified in the real repositories: a seeded secret is rejected in both; a commit with gitleaks off the PATH is rejected in both, and the message names the install command; a registered term is rejected in Core, and the output prints no value. Suite: 43 offline tests. **Gap:** no backup is named yet (pre-flight 4), so 0.1c's restore test cannot pass until one exists. **Note:** C shares its GitHub org with B, so the org name is a term of both; 0.1c's LC-23 must accept a value registered by several projects inside any of their paths.
- **Workflow run, 2026-11-06 (audit plus 0.5a, 0.5b, 0.2, 0.6a and 0.3).**
  - **0.5a and 0.5b:** done. A's maps (front end and BFF) are in the Vault, the question tables score 10/10 and 5/5, and the removal recipe was proven on a scratch repository.
  - **0.2:** done (commit `532fed5`). The first-turn median is ≈ 80.8k tokens, of which ≈ 65.8k is unattributed (harness). The per-ticket median of A's last 10 bug sessions is 6 owner turns, 72 active minutes and ≈ 19.2M tokens.
  - **0.6a:** written up to the gate (commit `99d9d11`, not installed).
  - **0.3:** at the OD-2 gate (`rules/` not committed).
  - **Audit:** in `audit.md`, with 8 proposed change notes.
  - **Review:** round 1 found 1 Critical (fixture values in Core), 1 High (user-level allow rules), 4 Medium and 6 Low. The fixes went in, with a temp-folder bug fixed in `4175fed`. Round 2/5 passed with 78/78 tests.
  - **Open Mediums and Lows:** the `go-ahead` numbering against design S2.7, maps-check row 6 being partial, two untagged map lines, and the QA password in an old memory note (slice 0.7).
- **Owner's yes and audit, 2026-11-06.**
  - **0.6a (now done):** the settings are applied. A's allow rules live in A's local, git-ignored settings; the user level holds only the `ask` rules and `EOS_CORE`. Backups are next to the user files, and A's backup is in Vault `projects/a/backups/`. The OD-10 line is in `~/.claude/CLAUDE.md`, inside the kit-managed block, so a kit reinstall would revert it until 0.4 freezes the kit's writers. Bug v0 is installed, and a second install changed nothing.
  - **0.3 (now done):** OD-2 approved as written (commit `efa6fdf`, ADR-0012 A-D4), and the seed now points to `rules/`.
  - **Plan audit, all 8 notes applied:** the reading path went from 13,648 to 3,974 lines with nothing deleted, since every cut file has a copy in Vault `os-plan/`. The decisions are ADR-0012 A-D1 to A-D3.
  - **Review of notes 4–8:** round 1 found 2 High (an uncopied Totals paragraph, a stale Phase 1 estimate) and 4 Medium; all were fixed. Round 2/5 passed: 0 broken links or anchors, no client term in Core-bound files, 78/78 tests.
  - **Owner check still open:** the 0.6a prompt test in a fresh session.
- **Remaining Phase 0 work, 2026-11-06 (owner's yes for each gate).**
  - **0.1c installed in the Vault** (commit `d62849f`): LC-23 pre-commit and pre-push hooks and the new ignore files; there is no remote yet. A verification probe I wrote held no term (its temp path was a folder), so a harmless probe commit passed. It was removed by commit `2cbfd0a`, and the check was redone on a staged file: rejected, with no value printed.
  - **0.4 applied:**
    - The kit freeze is commit `99b75be` on the kit's main, fast-forwarded to origin/main first; nothing was pushed.
    - The installed `ai-kit` skill was refreshed, and it no longer writes the block.
    - `~/.claude/CLAUDE.md` is now the three `@` lines, with a backup in Vault `local/backups/claude-md/`.
    - Core commit `abbe4ce` holds the bootstrap and the canaries.
  - **0.1b done:** Core's first content commit is `c04c103` (94 files) and passed the term and secret hooks; nothing was pushed.
  - **0.7 applied** (backup in `~/.claude/backups/0.7-2026-11-06/`):
    - **Skills, agent and plugin:** 8 personal skills are off through `skillOverrides`, `my-ticket` moved to `agents-disabled/`, and the skill-creator plugin is off.
    - **Per-project overrides:** written in the machine-local settings of A, and of C (where the file was new).
    - **Memory indexes:** A's and C's are trimmed (A 19.5 → 12.9 KB, C 9.6 → 8.6 KB); the originals are backed up and the archived notes copied to the Vault.
    - **Worktrees:** 32 of A's merged and clean worktrees were removed with the junction-safe recipe; 37 e2e specs went to `projects/a/archive/e2e/` after a clean gitleaks scan. The main `node_modules` stayed intact (front end 1,525 entries, BFF 698), and the VS Code workspace was resynced.
    - **Removal script:** one worktree's `node_modules` was a junction to another worktree's folder, already gone, so the script missed it (dangling). That worktree was finished by hand (unlink, then remove the empty folder), and the script was fixed to detect dangling junctions with `lstat`.
  - **0.6b prepared:** the fixture is a closed bug of A chosen by the owner. Its run state is in Vault `runs/a/`, with the base set to the fix commit's parent.
  - **Not done, with reasons:**
    - B's per-project overrides: B's `settings.local.json` is tracked by B's team.
    - The MCP disables per project: they go through `/mcp`, because `.claude.json` must not be edited while a session runs.
    - The canary probe, the 0.7 re-measure and the 0.6b dry run: each needs a fresh session.

## Phase 0 close-out (2026-11-06): exit criteria
| Exit criterion ([phase-0](../../docs/roadmap/phase-0-walking-skeleton.md)) | State | Evidence or what is missing |
|---|---|---|
| The 0.0 plan is approved | met | Owner's yes recorded above |
| Core grep of registered terms returns 0; secret hooks run in both repos | met | Every Core commit since `4b02923` passed the term and secret hooks; the hook rejected one of this session's own slips |
| Vault boundary and pre-push hooks run | met | Vault `d62849f`; a seeded term was rejected on a staged file |
| Vault pushes to its private remote | **owner** | The owner creates the private repository and names a backup, then asks for the first push (D9) |
| Rule pack approved; the user-level bootstrap imports it; delivery rules as the R2-D4 exception | met, pending probe | OD-2 yes, `~/.claude/CLAUDE.md` holds the three `@` lines. The fresh-session canary probe (3 of 3) is the owner's check |
| A and A-BFF question tables pass | met | 10/10 and 5/5 in Vault `projects/a/maps-check.md` |
| A, B, C: OS-installed listing within budget; per-ticket memory notes archived; memory index measured | met, pending re-measure | Listing 0 of 2,500 tokens. Notes archived (copies) for A and C; B has none. Indexes measured and trimmed. The after-diet first turn needs a fresh session (0.2 script) |
| ≥ 2 field-run records compared with the baseline, findings mapped to slices | **owner** | 0.8a/0.8b need real bug tickets; the baseline exists (0.2: median 6 owner turns, 72 min) |
| Run-token figures and OD-7 recomputed from calibrated caps | **owner** | 0.8b, after the field runs |

**Slices:**
- **Done:** 0.0, 0.1a, 0.1b, 0.1c (hooks; the remote is the owner's), 0.2, 0.3, 0.4 (probe pending), 0.5a, 0.5b, 0.6a, 0.7 (B's overrides and the MCP disables pending).
- **0.6b, dry run:** a subagent of this session followed the installed v0 on a closed bug of A, at the fix commit's parent, and stopped at the go-ahead sheet. The bug was not reproduced, because that needed a live event on shared TEST data, so the diagnosis was static and labelled `probable`. Its root cause matches the real fix commit exactly, its option A is the real fix, and its first fix step (a failing unit test) is what the team wrote. Cost: about 6 min and 122k tokens, with no commit, branch, tracked change, process or worktree left. Still open for the owner: the same run from a fresh session, to check the permission prompts.
- **Waiting for real tickets:** 0.8a, 0.8b.

**Owner's checks after restarting VS Code (fresh session):**
- the canary probe (`bs-4kq7`, `core-9m2x`, `del-6t8v`);
- the 0.6a prompt test;
- `/mcp` disables per project (A: Claude Docs, ClickUp, ElevenLabs; B: Claude Docs, ElevenLabs; C: atlassian-rovo, ClickUp, ElevenLabs, playwright);
- the 0.7 re-measure.

**Phase 1** starts after 0.8b sets its order from the field-run findings (R1-D1).

**Owner's decision (2026-11-06): wait for the field runs.** Nothing is built before 0.8a/0.8b, including:
- splitting v0 into phase files loaded per phase (the v1 design, slices 3.1/3.13; the saving is ≈ 1.5k tokens per run today);
- extracting step skills (3.8–3.12, on evidence);
- any Phase 1 tooling.

The field-run retros decide which phases grow and which steps earn a skill.

**Three more v0 playbooks (owner's yes, 2026-11-06).** `feature-development`, `pr-review` and `pr-feedback`, in the bug v0 mold, are built, reviewed and installed by name only.
- **Review:** round 1 found 3 High and 6 Medium, all fixed; round 2/5 closed every finding.
- **Rename:** the review playbook is `pr-review`, because `/code-review` is a built-in harness command, and the contract test now refuses built-in names.
- **A's registry:**
  - egress gained `pr-host:bitbucket-api` (the owner's yes; a safety field);
  - new bindings `pr_api` (env-var names only), per-repository `pr`, `workspace` and `tests`, plus `ac_verify`, `design: none` (the design MCP is off in A) and `review.lenses`;
  - `test_cmd` for the front end now uses the jest path that works in a junctioned worktree.
- **A's conventions map:** gained the detached-worktree and A-BFF worktree recipes.

Their field runs join the bug runs as Phase 0 evidence.

## Done when
This file exists with decisions, slices and acceptance items, every checklist item above has an answer, and the owner's yes is recorded here: **Owner's yes:** 2026-11-06, "implement all your findings, address the high findings and move forward". Applies to D1–D13, F1–F24 and the new totals.
