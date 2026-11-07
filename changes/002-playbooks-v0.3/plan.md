# 002 Playbooks v0.3: close the pilot gaps

Status: approved 2026-11-06. The owner said: "create a new plan to address all these gaps, use skill-creator, map the reference docs, load only on demand; act on it in hyper mode; no questions; return everything ready". Size L ([R-DEL-05]). Every default taken without asking is listed in §2.

Inputs:
- `audits/audit-rules.md`, `audits/audit-docs.md` and `audits/audit-skill-assets.md`.
- The pilot at `<Vault>/metrics/evals/skill-creator/pilot-workspace/iteration-1/`: `benchmark.json` notes and each run's `grading.json` and outputs.
- The decision sheet of 2026-11-06, items 1–10.

Baseline: commit `89f72a9` (v0.2), snapshot at `<Vault>/metrics/evals/skill-creator/snapshot-v0.2/`.

## 1. Goal and out of scope

**Goal.** Close every gap the pilot, the three audits and the decision sheet found:
- an agnostic project-resolution layer with no machine path in Core;
- run-state fixes;
- a lean shared contract with on-demand references;
- the four playbooks improved with the skill-creator loop;
- rules and docs cleaned;
- a new `/doc-audit` playbook;
- eval iteration 2 on live, open items.

**Out of scope:**
- applying permission `ask`/`deny` changes (prepared only, see D1);
- C's GitHub egress;
- any push, PR, tracker or host write;
- Phase 1 work.

## 2. Defaults taken (owner away; correct any of them on return)

| ID | Default | Why |
|---|---|---|
| D1 | Sheet items 2 and 3 (`ask`/`deny` permission lists) are written as a ready proposal in `settings-proposal.md`, not applied. | [R-SAFE-01]: safety nets change only on an explicit yes to that change. |
| D2 | Commits are local, one per slice; nothing is pushed. | [R-OUT-01]. |
| D3 | The skill-creator description-optimisation loop is skipped. | Playbooks are `disable-model-invocation: true`; they start only by slash command, so the description does not trigger them. |
| D4 | The executor cap of [R-AGT-01] is exceeded by the owner's "hyper mode". Each agent owns disjoint files (§4). | Owner's request. |
| D5 | The installed skills are refreshed at the end, `/doc-audit` included. | The owner's earlier install yes. |
| D6 | The eval baseline is v0.2 (the previous iteration), per skill-creator "improving an existing skill". | Measures this iteration's change. |
| D7 | Machine paths live only in git-ignored local files: Core `local/`, Vault `local/`. | Item 10. |
| D8 | `eos.yaml` `vault_path` stays (deprecated) because five tools still read it; moving them to `tools/lib/locate.mjs` is a follow-up delivery. `project.yaml` `paths` stay in the Vault's git-ignored `projects/` folders. | Keeps this delivery inside its scope ([R-SCOPE-03]); the five readers are `tools/terms-derive.mjs`, `tools/baseline/baseline.mjs`, `tools/bootstrap/bootstrap.mjs`, `tools/diet/diet.mjs` and `tools/hooks/term-check.mjs`. |

## 3. Interfaces fixed up front (so slices run in parallel)

**Resolver** (`tools/which-lite.mjs`, same name, so citations stay valid):

```
node "$EOS_CORE/tools/which-lite.mjs" [--cwd <dir>] [--hint <PR URL | repo URL | ticket key>] [--locate]
```

1. **Vault location.** `$EOS_VAULT`, else `$EOS_CORE/local/vault.path` (git-ignored), else `eos.yaml` `vault_path` (deprecated, printed as a warning).
2. **Matching order.** All signals must agree on one project; two projects is exit 2.
   1. The hint: a PR or repo URL is normalised to its remote and matched against `repos.<key>.remote`; a ticket key is matched against the `tracker.key_prefix` binding.
   2. The git remotes of `--cwd`.
   3. When `--cwd` is not a repository: the remotes of its child repositories (depth 1, and depth 2 under a `*-worktrees` folder).
   4. The legacy `paths:` globs. They are optional, and no project needs them.
3. **Output.** One project gives exit 0, with these lines:
   - `id:`
   - `repo: <key>`, or `repo: ?` plus `candidates: <keys of this project>` when several of its repositories match and no hint decides
   - `vault: <path>`
   - `scope:` lines
   - with `--locate`, `checkout.<key>: <path>` for each repository of the active project found under the search roots in `<Vault>/local/roots.yaml` (git-ignored, flow list `roots: [...]`).
   - It never prints another project's fields.
4. **Exits.** Exit 1 is `inbox/unregistered`; exit 2 is ambiguous or unreadable, with a fixed message.
5. **Playbook S0.** Run it with `--hint` from the first PR URL or ticket key in the owner's prompt. `repo: ?` is never a stop before the go-ahead: take the repository the ticket or PR implies, else the first candidate, and list it under "Defaults taken". Exit 1 or 2 stops (project boundary, [R-PROJ-01]).

**Ledger** (`tools/run-state/ledger.mjs`):
- The `process` kind takes `pid` (integer) or `task_id` (string).
- The `evidence` kind may carry `kind` from a fixed set: reproduction, check, read, capture, measurement, review.
- `validate` fails a `gate` line with `result: pass` whose `evidence` names a file under `<run>` that does not exist (gate honesty).

**Shared references** (written by S3, cited by S4). Each is read only when its trigger fires:

| File | Read when | Used by |
|---|---|---|
| `_shared/run-contract.md` | always, at S0 (kept lean: paths, resolution, bindings, baseline, run state, redaction, gate format, progress line, missing info) | all |
| `_shared/state.yaml` | creating the run | all |
| `_shared/outward.md` | before rendering the first ship, replies or verdict item (outward items, render check, side-effects check, branch-base checks) | all |
| `_shared/host-<pr_host>.md` | before the first PR-host call | all |
| `_shared/exceptions.md` | when an exit fires (X-INFO, X-DEP, X-SCOPE, X-REPEAT, X-BUDGET, X-ENV) | all |
| `_shared/dod.md` | at Finish (G-DOD self-contained: H-1..H-5, the DoD table form, G-LEARN) | all |
| `_shared/review-brief.md` | at the review step (reviewer brief, fallback core passes, finding format) | bug, feature, pr-feedback |
| `_shared/ac-verify.md` | at AC verification (AC-V: one matrix format, proof methods, `ac_verify` adapter use) | bug, feature |
| `_shared/merged-subject.md` | intake finds the ticket done or the PR merged, declined or superseded (per-playbook route and sheet form: verify-only, post-merge review, reply-only or follow-up delivery) | all |
| `_shared/estimating.md` | writing an estimate on a sheet (sizes S/M/L, slice minutes, the 1.5x stop) | bug, feature, doc-audit |

The playbook-local references are listed in `docs/designs/playbook-references.md` (the map), written by S3. Each SKILL.md points to a reference from the one step that needs it, with "read when …". `/doc-audit` checks that every file has a pointer and every pointer has a file.

## 4. Slices and file ownership

| Slice | Owner files | Acceptance | Est. |
|---|---|---|---|
| S1 Resolver | `tools/which-lite.mjs` (+test), `tools/lib/*` new helpers, `eos.yaml`, root `.gitignore` (`local/`), `tools/install-skill.test.mjs` (adds the no-absolute-path check over `rules/`, `playbooks/`, `docs/standards/`), Vault `projects/*/project.yaml` (`paths` optional, `tracker.key_prefix`), Vault `local/roots.yaml`, Core `local/vault.path` | §3 resolver cases tested first: repo cwd, workspace root, worktree, PR URL hint, ticket hint, hint/cwd disagreement exits 2, `--locate`, no `paths` | 90 |
| S2 Ledger | `tools/run-state/*` | §3 ledger changes tested first | 30 |
| S3 Shared | `playbooks/_shared/*`, `docs/designs/playbook-references.md` | the §3 table exists; run-contract is shorter than today; the scope line follows intake; Bitbucket marks proven by the pilot are cleared (paging, `pagelen=50`, `resolution`, abbreviated hashes); `q=` ignores `state` (filter on the client); owner handle unknown → a default; bot by `user.type`; the redaction phone pattern skips ISO dates; GitHub re-request takes no body and conversation comments cannot be resolved | 90 |
| S4 Playbooks (×4) | `playbooks/<name>/*` | each pilot and assets gap of that playbook closed (§5); skill-creator "Improving the skill" applied (generalise, lean, why); ≤ 300 lines; contract test green | 4×60 |
| S5 Rules and docs | `rules/*`, `docs/**` except the map, `README.md`, `changes/002-playbooks-v0.3/settings-proposal.md` | sheet items 1, 4–8 applied as the audits propose, with the today vs proposed table in the commit body ([R-DEL-06]); items 2 and 3 as the proposal (D1); canaries kept on line 1 | 90 |
| S6 /doc-audit | `playbooks/doc-audit/*`, `tools/doc-audit/*` | mechanical checker tested first (from the docs audit's 22 checks, the prototype at `<Vault>/metrics/evals/skill-creator/doc-audit-prototype-check.mjs`); judgment checklist and findings sheet in references/assets; first run over Core saved as `changes/002-playbooks-v0.3/doc-audit-core.md` | 120 |
| S7 Review | none (read-only) plus fixes by the slice owners | [R-REV-01] over `89f72a9..HEAD`, `review: N/5` | 45 |
| S8 Eval iteration 2 | Vault `projects/*/evals/*`, `metrics/evals/skill-creator/v03-workspace/` | 6 live cases (§6), v0.3 vs v0.2, graded, benchmark, viewer with the previous iteration | 180 |
| S9 Close | commits, install | full suite green, installed skills refreshed, report | 30 |

Waves:
1. S1, S2, S3, S5, S6 and the S8 case discovery, in parallel.
2. S4 ×4, after S3.
3. S7.
4. S8 runs.
5. S9.

Total about 13 h of agent time, about 5 h wall clock.

## 5. Gaps per playbook (S4 input)

- **All:**
  - S0 uses the resolver with `--hint`;
  - the scope line comes after intake;
  - `merged-subject.md` route;
  - "Defaults taken" also lists run deviations;
  - pointers to the §3 references replace inline duplicates;
  - a gate never passes citing a file that does not exist;
  - the final message to the owner always ends with numbered choices.
- **bug-resolution:**
  - a human gate before a cross-team handoff on a probable attribution: send the handoff, reproduce first, or stop;
  - `hypotheses.md` complete, every non-survivor marked refuted with an evidence ID;
  - the full-suite baseline starts only after attribution says code will change;
  - G1.7 has a `not run` result;
  - an offline repro route when the `repro` binding is browser-only;
  - the repro command must run as bound (spec inside the repository's roots, git-ignored);
  - the survivor rule for two candidates in one layer.
- **feature-development:**
  - the proof method beside each AC on the sheet;
  - a verify-only slice form and the "already merged" route;
  - no ticket branch before intake shows work to do;
  - template numbering without gaps;
  - go-ahead slots for route L, the frame link and the model choice;
  - the example's item 6 matches the template;
  - author names from git output are not written.
- **pr-review:**
  - a verdict body file (`ship/verdict.md`), which GitHub request-changes needs;
  - a post-merge review form with no verdict item;
  - an AC line state "covered by sibling PR <n>" for split stories;
  - the stacked or carried-in range rule;
  - a team reviewer agent named in the prompt is read as a request for this playbook and never dispatched when it posts or approves;
  - "owner is a participant" unknown → default;
  - dropped and adjacent slots, and a multi-PR prefix on the sheet.
- **pr-feedback:**
  - the merged-PR route: replies only (no push) or a follow-up delivery from `origin/<pr_base>`;
  - bot detection;
  - capture may share the state read;
  - the replies sheet fits GitHub;
  - review via `_shared/review-brief.md`.

## 6. Eval iteration 2 (S8)

- **Six cases, prompts in the owner's style, each `case.yaml` with `cwd: repo:<key>` (resolved through the resolver, never a path):**
  - A bug-resolution: keep `diagnose-layer-read-only`, the only stable repeat;
  - A feature-development on an open story;
  - A pr-review on a teammate's open PR;
  - A pr-feedback on one of the owner's open PRs with unresolved comments;
  - B pr-review on an open GitHub PR;
  - B feature-development (`mic-noise-plain-request`).

  An open item that cannot be found falls back to the newest merged one, labelled.
- **Graders:**
  - 4–6 per case, behaviour first;
  - at most one format assertion (ledger valid);
  - one on the owner-facing final message (numbered choices, defaults, labels).
- **Runs:**
  - v0.3 (`playbooks/`) against v0.2 (snapshot);
  - eval cwd as the case says;
  - worktrees suffixed and removed;
  - the editor workspace file re-synced after all runs.
- **Results:**
  - `timing.json` from the task notifications;
  - grading by a grader per case;
  - `aggregate_benchmark`;
  - the analyst notes split format from behaviour;
  - the static viewer with `--previous-workspace` iteration-1.

## 7. Risks

- **Parallel edits:** disjoint file ownership (§4); one review over the combined diff.
- **Live items move during the evals:** cases record the head SHA they were written against.
- **Agents writing Markdown reports:** a subagent's Write of a report-like `.md` can be refused. Eval runners write through the shell; production runs are main-thread.

## 8. Log

| When | Slice | Result |
|---|---|---|
| 2026-11-06 | baseline | v0.2 committed `89f72a9`, snapshot taken |
| 2026-11-06 | wave 1 (S1, S2, S3, S5, S6, S8a) | done; 13 workflow agents; S8a wrote 4 live cases and refreshed 2 |
| 2026-11-06 | wave 2 (S4 ×4) | done; each playbook 0.3.0, ≤ 139 lines |
| 2026-11-06 | S7 review | round 1: 1 High (client term in the other session's notes) fixed; round 2: 2 High (tracker URL hint, gate-honesty supersede), worse than round 1, so the loop stopped; fix round 3 run on purpose (owner away, "no questions"); round 3: 1 High (client key in a test) fixed and rechecked by the term check over 145 changed files; Mediums fixed in round 4. Final: `review: 3/5`, 0 Critical or High open |
| 2026-11-06 | S9 commits | `510a7e7` resolver, `7c9dc42` ledger and installer, `1aa74de` rules and docs, `b5c0dfe` /doc-audit, `5863bb0` playbooks v0.3 |
| 2026-11-06 | S8 eval iteration 2 | 6 live cases × 2 versions. v0.3 24/35 (69 %) vs v0.2 16/35 (46 %); tokens +7 %, wall time about equal. Per case (v0.3 / v0.2): A bug 6/6 vs 3/6, A feature 4/6 vs 1/6, A pr-feedback 3/5 vs 4/5, A pr-review 4/6 vs 4/6, B feature 3/6 vs 1/6, B pr-review 4/6 vs 3/6. Workspace: `<Vault>/metrics/evals/skill-creator/v03-workspace/iteration-2/` (benchmark.json notes, review.html) |
| 2026-11-06 | S9 close | contract §3: SHAs and counts through the proxy passthrough (eval found wrong base SHAs); 5 playbooks installed, `--check` in sync, all draft (not model-invocable); 208 tracked tests pass; doc-audit 0 errors |

## 10. Next iteration (not done)

From the iteration-2 grading. Each item below appears in both versions unless noted:
1. **Labels:** a confirmed or probable label on every fact of a sheet. This is the most common failure, in 5 of 6 cases.
2. **pr-feedback v0.3:** ledger the per-comment resolution reads, and label the Facts lines. This is the one regression.
3. **Route L in team repositories:** route L asks for `changes/NNN-<slug>/` in team repositories that have none. Make the plan location a binding.
4. **Sheet slot:** add one for a producer outside the project (a dependency the project cannot change).
5. **Bot detection:** a self-labelled AI reviewer posting from a person's account should count as automated text.
6. **pr-review:** add AC states for criteria delivered by a stacked dependency PR. Decide whether a High already raised in an open thread still drives the verdict.
7. **GitHub host:** `gh api --paginate --slurp` cannot be combined with `--jq`, so fix that section of `host-github.md`.
8. **Bound check commands absent at an old head:** for example `scripts/gates.sh`. Add a rule for that case.
9. **Eval cases:** fix A feature assertion 3 (false premise) and B pr-review's 224 vs 226 and its literal phrase. Add assertions for the AC-25 diagnosis and the loosened-test catch.
10. **Peer tooling in the contract:** contract §2 and §11 cite the parallel session's tools, which that session commits.
11. **Settings proposal:** `settings-proposal.md` (permission `ask`/`deny`) waits for the owner's explicit yes ([R-SAFE-01]).
12. **Vault path readers:** the five tools that still read `eos.yaml vault_path` (D8).

## 9. Carried in from the parallel session (changes/003-agent-efficiency)

Shared files hold that session's edits: ledger.mjs (TARGET_KEYS, CLOSED), install-skill.mjs (drift, --check, pruning, maturity-gated invocation), and contract §2 "Approved files" and §11 "Knowledge". Its four review findings on that code are applied in S9, each as the smallest fix with a test:
1. Pruning: prune only when `target/SKILL.md` exists with `eos-source-sha256`; refuse a target equal to or inside `src`.
2. Invocation: only experimental, validated or stable are invocable; any other maturity is treated as draft.
3. Ledger targets: compare the action in lower case; split the commit target on the last `#`.
4. Ledger validate: `next: END` needs a closed status.
Also: test comments "Plan 002 W0.x" become "Plan 003".

Pilot record: at about 20:37 the parallel session overwrote the iteration-1 `grading.json` files and `benchmark.md` with its own stricter regrade (pass rate with_skill / old_skill: BR 0.75/0.50, FD 0.80/0.80, PRF 0.80/0.60, PRR 0.80/0.20). This plan's original grading lives on in iteration-1 `benchmark.json` and `review.html` (new 15/19, old 6/19).
