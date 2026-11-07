# Audit: rules and standards of Engineering OS Core

Date: 2026-11-06. Read-only. Scope: `rules/` (bootstrap, core, delivery, index), `docs/roadmap/rules-seed.md`, every file of `docs/standards/`, `README.md`; evidence from Vault `os-plan/research/historical-pattern-analysis.md` (HPA) and `docs/research/use-case-scan.md` (UCS). Playbooks and tool bodies were not read; tool and hook enforcement is inferred from file names only (labelled *by name*). One targeted look at `~/.claude/settings.json` (permissions and hooks block) was made to check the enforcement that `rules/index.md` claims.

**Classes.** HARNESS = Claude Code already does or enforces it. GENERIC = a capable model does it unprompted. OWNER = owner-specific choice; keep. GUARD = generic, but HPA/UCS show it failed in the owner's sessions; keep. DUP = same fact in two places. VAGUE = what without how/when/number. A row with two classes lists the primary first. Test used: "would the model act differently in the owner's sessions if this line were deleted?"; "unsure" is said where it applies.

**Enforcement found (by name).** `hooks/pre-commit` (Core: secrets and client-term check, per README), `tools/hooks/term-check.mjs` (LC-06), `tools/hooks/vault-pre-commit`, `vault-pre-commit-lc23` (LC-23), `vault-pre-push`, `tools/rules/map-check.mjs` (probably the rules-index map), `tools/run-state/ledger.mjs` (run state). There is **no `eos lint` and no `eos eval`** anywhere in Core (Glob for `*lint*`, `eos`, `*eval*` finds only docs). `~/.claude/settings.json` has `ask` rules for `git push`, the Bitbucket API and six Jira write tools, and a PreToolUse `rtk hook claude` on Bash; no deny rules, no path-scoped Read/Edit rules (project-level settings not checked).

## 1. Always-loaded rules (`rules/*.md`)

| ID | file:line | Class | Reason (one sentence) | Evidence | Enforcement | Proposal |
|---|---|---|---|---|---|---|
| BOOT-preamble | rules/bootstrap.md:4 | OWNER | Tells a subagent to return owner decisions as gaps instead of waiting; the model would otherwise stall or ask. | — | none | keep |
| BOOT-Loading | rules/bootstrap.md:6 | HARNESS + VAGUE | "Load a skill only when its description matches" is what the Skill tool already instructs; "classify the task ... if a playbook exists for the kind, load it" can never fire today, because the only playbook is `draft`, which evaluation.md:31 makes user-invocable only and never routed; the knowledge-search limits (≤ 3 entries, no folder browsing) are OWNER; "do not re-read" is partly harness (Read tool) but has evidence. | HPA §5 item 8: 54–114 orientation turns, ~80 % re-reading | none | rewrite as: "Find knowledge by plain-text search of the active project's `INDEX.md` files (or entries' `title:`/`topics:` lines until indexes exist); open at most three; never browse folders; never re-read a file already in context." Re-add playbook routing when the first playbook reaches `experimental`. |
| BOOT-Project | rules/bootstrap.md:8 | DUP + GUARD | The project definition ("repository the session was opened in") is the owner's fix for wrong-context loading, but "Read another project only on the owner's request" repeats R-PROJ-01 word for word. | HPA §5 item 8 (53 of 55 sessions loaded the wrong project's context); §5 item 4 | none | cut the last sentence; canonical is R-PROJ-01 |
| BOOT-Maps | rules/bootstrap.md:10 | OWNER | Machine path of the project maps; the model cannot know it. | HPA §5 item 1 (28 prompts re-establishing environment facts) | none | keep |
| BOOT-Learning | rules/bootstrap.md:12 | DUP | Restates R-LEARN-01 (three lessons, project scope) and adds the promotion-queue clause. | — | none | merge the promotion-queue clause into R-LEARN-01, delete this paragraph |
| R-SCOPE-01 | rules/core.md:2 | GUARD + OWNER | Estimate-in-minutes and the owner's yes before the first edit are owner process; the gate itself is the most repeated instruction in history. | HPA P03 (~34 prompts, 16 sessions); §4 row 1 | none (advisory; bug playbook go-ahead sheet by design) | keep; move the playbook clause ("invoking a playbook ... is the yes") to `rules/index.md` or the playbook, absorb R-SCOPE-02 |
| R-SCOPE-02 | rules/core.md:3 | DUP | Same gate as R-SCOPE-01 ("owner's go-ahead before implementing"); only the "numbered decision sheet" format is new. | HPA P25 (numbered answers) | none | merge into R-SCOPE-01: "...get the owner's yes on a numbered decision sheet (diagnosis, plan, estimate)." |
| R-SCOPE-03 | rules/core.md:4 | GUARD (partly HARNESS) | Claude Code's prompt already says not to add work beyond the request; "report unrelated issues instead" and "no invented fixes" have repeated evidence. | HPA P17 (~7 prompts); memories `no_invented_fixes`, `scope_discipline` | none | keep |
| R-EVID-01 | rules/core.md:5 | GUARD | Models overclaim "fixed/done"; the confirmed/probable label is owner vocabulary. | HPA P01/P02 ("prove what is not proven"), §5 item 10 (a ticket claimed an open PR that did not exist) | none (CL-01 grader planned) | keep |
| R-OUT-01 | rules/core.md:6 | OWNER (partly HARNESS) | The harness already pushes only on request; ticket comments, approvals and publication are owner policy; sentence 2 (Vault/Core push exemption) matters only to the sync step. | HPA §6 "external posts only after the user's OK", P05, P06 | partial: `ask` rules for git push, Bitbucket API, 6 Jira writes; **not covered**: `gh pr create/merge/review`, ClickUp, Confluence, Google Drive share; `vault-pre-push` (by name) | keep sentence 1; move sentence 2 into the vault-sync tool's doc; extend the `ask` list |
| R-GIT-01 | rules/core.md:7 | GUARD (partly HARNESS) | The harness discourages amend and destructive git, but "never stash/checkout/restore in a shared tree" and "messages through a file" are owner rules born of PowerShell/heredoc failures. | HPA §4 commit-hygiene row (memories in 3 projects: `no_powershell_heredoc_in_bash`, `commit_no_at_wrapper`) | none | enforce with permission `deny` rules (`git stash*`, `git reset*`, `git checkout -- *`, `git restore*`, `git commit --amend*`), then shorten to the file-message clause |
| R-OPS-01 | rules/core.md:8 | OWNER | Killing by image name on Windows takes down the IDE and other projects; the model would use `taskkill /IM` freely. Evidence not found in HPA (unsure). | — | none | enforce with `deny` rules (`taskkill /IM*`, `Stop-Process -Name*`, `pkill*`, `killall*`); canonical home of "leave nothing running" (absorb R-OPS-02 s3, R-DOCK-01 s3) |
| R-SAFE-01 | rules/core.md:9 | OWNER | Owner's safety boundary (tenant config, alarms); the model would change them when they block a fix. | HPA §5 item 8 (clinical-data project needs hard boundaries) | none | keep |
| R-LANG-01 | rules/core.md:10 | OWNER (clause 1 GENERIC) | The model already answers in the user's language; only "every artifact in English" changes behaviour. Also restated in README:58. | HPA P24, memory `english_only_artifacts` | none | rewrite: "Write every artifact (code, commits, PRs, tickets, docs) in English, whatever the chat language." |
| R-TEST-01 | rules/core.md:11 | OWNER | Test-first and offline unit tests with fakes and timeouts are owner choices the model does not make by default. | memories `tdd_mandatory`, `no_integration_or_docker_tests` (×2) | none | keep |
| R-SSOT-01 | rules/core.md:12 | GUARD | Models copy facts and edit generated files; duplication already happened in the owner's own memory. | HPA §4 (18 of 58 topics duplicated), §5 item 6 (cross-project contradiction) | LC-08, LC-10 not built; `tools/rules/map-check.mjs` (by name, probable) | keep |
| R-PROJ-01 | rules/core.md:13 | GUARD | Cross-project contamination is documented. | HPA §5 items 4 and 8 | `rules/index.md:24` claims path-scoped Read/Edit permission rules; **none in `~/.claude/settings.json`** (project settings not checked) | keep; verify or correct the enforcement column |
| R-LEARN-01 | rules/core.md:14 | VAGUE + DUP | "End each task" includes one-line questions; no destination and no done condition; duplicated in bootstrap:12. | — | none (G-LEARN in playbooks) | rewrite: "At the end of a delivery or playbook run, record at most three lessons (or 'nothing worth keeping: <reason>') in the Vault project's learnings; a lesson that may hold elsewhere goes to the promotion queue, never to a wider scope." |
| R-PROG-01 | rules/core.md:15 | GUARD + VAGUE | The pings happened inside one long session, not only across slices; "runs longer than one slice" misses them. | HPA P14 (~15 prompts; 9 in one session), implication 7 | none (transcript assertion planned) | add a time trigger: "...and every 15 minutes of work without an owner turn." Format stays in gates-and-evidence §3 |
| R-DEL-01 | rules/delivery.md:2 | OWNER | Thresholds (30 files, 2 h) and one PR per delivery are owner choices. | HPA P04 ("only one PR", 4 sessions) | none | keep |
| R-DEL-02 | rules/delivery.md:3 | OWNER + VAGUE | 1.5× stop point is owner; "open a lane" is undefined jargon. | HPA P14, §6 | none | rewrite s2: "Never start leftover work in a new session, worktree or subagent without the owner's yes." |
| R-DEL-03 | rules/delivery.md:4 | OWNER | Smallest-fix-first and restructuring as a separate delivery is an owner preference; overlaps R-SCOPE-03 and `X-SCOPE`. | HPA §6 "minimal and simple" | none | keep; load only at the review/audit-findings step (index trigger) |
| R-DEL-04 | rules/delivery.md:5 | OWNER (unsure) | A design convention (flag at the edge, one path) the model would not follow unprompted, but it fires only at design steps. | none in HPA | none | move out of L0 to the design step of the feature playbook or project conventions |
| R-DEL-05 | rules/delivery.md:6 | VAGUE | Sizes S, M and L are not defined anywhere in Core outside playbooks (grep). | — | none | add the sizes: "S ≤ ~5 files or 30 min; M = one slice (R-DEL-01); L = more than one slice or crosses a store boundary." |
| R-DEL-06 | rules/delivery.md:7 | VAGUE + OWNER | "Rule change" is ambiguous (product rule vs OS rule) and "PRD row" exists only in projects with a PRD. | HPA P22 (5 sessions, PRD/TRD projects only) | none | make it project-scoped (bindings of the PRD projects) and say "product business rule documented in the PRD" |
| R-REV-01 | rules/delivery.md:8 | GUARD + OWNER | Review-loop cap and `review: N/5` are owner numbers; loops were a measured failure. | memory `review_loop_cap`; HPA §8 ("it loops too much") | none | keep |
| R-AGT-01 | rules/delivery.md:9 | GUARD (partly HARNESS) | The Agent tool already says "when in doubt, don't spawn", but the owner's three allowed uses and the 2-executor cap are stricter. | HPA §4 orchestration row (16 cost topics: `token_budget_fan_out`, `fewer_larger_executors`) | none | keep |
| R-AGT-02 | rules/delivery.md:10 | OWNER (partly HARNESS) | The Agent tool already asks for goal, context and scope in the brief; the numbers (5 paths, 15 lines) and "continue, never replace" are owner rules. | memory `prd_flow_hung_agents` | none | keep; optionally cut "goal, acceptance items" (harness says it) — low value |
| R-AGT-03 | rules/delivery.md:11 | HARNESS (unsure) | Subagents inherit the default model unless overridden, and the Agent tool already restricts effort overrides to explicit requests; the model rarely picks a deeper tier unprompted. | — | none | cut (keep in `rules/index.md` as a note) — unsure; measure with an adherence case if kept |
| R-CTX-01 | rules/delivery.md:12 | VAGUE + OWNER | The model cannot see its own token count reliably, and the session runs with a 1M context (`opus[1m]`), so nothing prompts the checkpoint at 150k. | HPA P15 (hand-off requests) | none | rewrite trigger to an observable event: "at each phase end on size L, write the Handoff block and propose a fresh session"; or add a statusline/hook warning at 150k |
| R-TEST-02 | rules/delivery.md:13 | GUARD + OWNER | Running only related tests per slice and the full suite once is an owner choice the model breaks by default. | memory `tests_only_at_the_end` (×2) | `tools/baseline/` (by name, unsure) | keep |
| R-TEST-03 | rules/delivery.md:14 | GUARD | Models loosen assertions or update snapshots to reach green. | memory `fix_tests_not_jest_config` | none | keep |
| R-TEST-04 | rules/delivery.md:15 | DUP | Same as R-OPS-02 s1 ("output to a file") and EV-01. | memories on `rtk` swallowing jest output (HPA §5 item 5) | none | merge into R-OPS-02: "Long or test commands write output to a file; only failures and the summary come back into context." |
| R-TOOL-01 | rules/delivery.md:16 | GUARD | The token proxy hides or corrupts output; the model cannot know this. "Use the native search and read tools" is already harness guidance. | HPA §5 item 5 (4 memories in 2 projects), §7 (510 proxy calls in 18 sessions) | PreToolUse `rtk hook claude` rewrites commands (the cause, not the fix) | keep s1 and "rerun once that way"; cut "or use the native search and read tools" |
| R-DOCK-01 | rules/delivery.md:17 | OWNER | Owner's Docker/disk policy; Docker appears in 4 of 30 sessions, so always-loading it is waste; s3 repeats R-OPS-01. | memories `no_integration_or_docker_tests` (×2), `use_existing_redis_container` | none | move out of L0 to its path trigger (`**/Dockerfile`, `docker-compose*`) or the test step; drop "leave nothing running" (R-OPS-01) |
| R-EDIT-01 | rules/delivery.md:18 | HARNESS + GUARD | s1 is enforced by the Edit/Write tools (fail on an unread file); s2 is in the system prompt (parallel independent calls); s3 and s4 are owner rules with evidence. | memory `no_python_for_doc_edits` (×2) | harness (s1) | rewrite: "Move code by script, never by retyping. Edit Markdown and HTML directly, never through a script." |
| R-OPS-02 | rules/delivery.md:19 | HARNESS + DUP | "No polling loops: the harness notifies" is the Bash/PowerShell `run_in_background` contract and the Monitor tool; "never hand back with a process running" repeats R-OPS-01. | — | harness (s2) | keep s1 merged with R-TEST-04; cut s2; move s3 to R-OPS-01 |

## 2. Rule metadata files

| ID | file:line | Class | Reason | Evidence | Enforcement | Proposal |
|---|---|---|---|---|---|---|
| rules-index | rules/index.md:1-53 | OWNER | Canonical metadata (trigger, class, set, enforcement); not loaded. Its enforcement column is inaccurate for R-PROJ-01 (no path rules found) and incomplete for R-OUT-01 (ask list misses `gh`, ClickUp, Confluence). | settings.json | `tools/rules/map-check.mjs` (by name) | keep; correct the enforcement column |
| rules-seed | docs/roadmap/rules-seed.md:1-17 | DUP | A pointer file; §"Override class" repeats `rules/index.md` ("eleven invariants are advisory"), and seven standards link it instead of `rules/`. | — | none | delete; repoint links (skill-authoring:17, branching:3, gates:52/58, DoD:20, field-metrics:29/51) to `rules/index.md` |
| README-lang | README.md:58 | DUP | "Every document is in English" restates R-LANG-01. | — | none | replace with a link to R-LANG-01 |

## 3. Standards (`docs/standards/`)

| ID | file:line | Class | Reason | Evidence | Enforcement | Proposal |
|---|---|---|---|---|---|---|
| STD-INDEX-intro | standards/INDEX.md:3 | VAGUE | Says each standard opens with what "lint and review enforce today", but no `eos lint` exists; only LC-06, LC-07, LC-23 run (hooks). | Glob of Core | — | rename every "v0 — enforced now" block to "v0 — target checks" and mark which rows run today (LC-06/07/23) |
| STD-INDEX-table | standards/INDEX.md:5-12 | OWNER | The router of standards; part lists repeat the Parts tables of evaluation.md and playbook README. | — | — | keep; drop the part lists here (link the entry files only) |
| KE-header | knowledge-entry.md:3-5 | GENERIC | Line 5 cites design sources (Karpathy, Mem0, Graphiti) the model does not need to act. | — | — | cut line 5 |
| KE-v0 | knowledge-entry.md:7-13 | VAGUE + DUP | Claims lint failures that are not built (LC-09 in 2.2, LC-21 in 2.2b); line 11 "imperative goes to a rule" repeats line 59. | — | LC-06 only (term-check hook) | relabel as target; cut line 11's duplicate clause |
| KE-§1 | knowledge-entry.md:15-19 | OWNER | IDs, link direction, project boundary and folder depth are OS-specific. | HPA §5 item 6 | LC-21 not built | keep |
| KE-§2 | knowledge-entry.md:21-49 | OWNER | Frontmatter schema. | — | LC-09 not built | keep |
| KE-§3 | knowledge-entry.md:51-59 | OWNER | Body template; line 59 repeats line 11 and skill-authoring:17. | — | — | keep the template, cut line 59 |
| KE-§4 | knowledge-entry.md:61-70 | GUARD | Write-time consolidation (NOOP/ADD/UPDATE/SUPERSEDE, never delete) answers the duplicated and contradictory memories. | HPA §4 (18 duplicated topics), §5 items 6–7 | none | keep |
| KE-§5 | knowledge-entry.md:72-79 | OWNER | Index, log and vocabulary formats; mostly future tooling (`eos index` not built). | — | none | keep; bootstrap must use the l79 fallback until indexes exist |
| EVAL-header | evaluation.md:3-5 | OWNER | Numbers are starting values changed only by C0. | — | — | keep |
| EVAL-v0 | evaluation.md:7-23 | VAGUE + DUP | Items 1–5 name `eos lint`/`eos eval`, which do not exist; l19 "assertion never regenerated" = R-TEST-03; "no origin failure, no component" = skill-authoring gate and README:44; l21 MVP expectations = l32 = DoD:50 = formats-and-runner:98. | — | items 6 partly (LC-06/07 hooks) | relabel; cut l19's restatements; keep MVP expectations in the maturity table only |
| EVAL-maturity | evaluation.md:25-38 | OWNER | Owner thresholds; four of six rows are trigger-gated and unused for months. | — | LC-16 not built | keep draft/experimental; move validated…retired to a "later" part loaded only when a trigger fires |
| EVAL-§5 | evaluation.md:40-42 | GUARD | Slowness is the failure the owner already rejected. | HPA TL;DR ("why is it so slow?"), §8 (heavy pipelines abandoned) | none | keep |
| EVAL-parts | evaluation.md:44-50 | DUP | Same as standards/INDEX.md:9. | — | — | keep here, cut from INDEX |
| ET-matrix | evaluation/eval-types.md:5-16 | OWNER | Which evals each component needs. | — | — | keep |
| ET-§1 | evaluation/eval-types.md:18-48 | OWNER | The one lint table; LC-01/LC-03 restate the external Agent Skills spec; only LC-06, LC-07, LC-23 are built. | — | hooks for LC-06/07/23 | keep; add a "runs today" column |
| ET-§7 | evaluation/eval-types.md:50-52 | OWNER | Pointer to the loading suite. | — | none | keep |
| FR-§1 | evaluation/formats-and-runner.md:5-46 | OWNER | Eval folder layout aligned to the external spec; runner not built. | — | none | keep |
| FR-§2 | evaluation/formats-and-runner.md:48-75 | OWNER | Result-record schema. | — | none | keep |
| FR-§3 | evaluation/formats-and-runner.md:77-102 | OWNER + VAGUE + DUP | Runner design; harness flags marked "verify in slice 1.11"; replay paragraph repeats evaluation.md:32; field-run readings (20 runs, 1.3×) contradict field-metrics:21 "this table is the one definition of usage thresholds"; "order and fairness" is GENERIC eval practice. | memory `claude_cli_eval_cost` | none | move the field-run readings into field-metrics §2; cut the replay restatement |
| FR-§4 | evaluation/formats-and-runner.md:104-114 | OWNER | Transcript parsing per harness. | — | none | keep |
| FR-§5 | evaluation/formats-and-runner.md:116-129 | GUARD + OWNER | Cost caps answer token-budget refusals; "cost levers" are partly GENERIC. | HPA §4 orchestration row, memory `claude_cli_eval_cost` | none | keep caps; trim levers to the two non-obvious ones (affected-only, never 1 trial for a gate) |
| FR-§6 | evaluation/formats-and-runner.md:131-143 | OWNER (misplaced) | A one-time migration plan of existing assets, not a standard. | HPA §8 | none | move to the roadmap/changes |
| FM-§1 | evaluation/field-metrics-and-reviews.md:5-17 | OWNER | Collected fields and sources. | — | none (manual until 6.5) | keep |
| FM-§2 | evaluation/field-metrics-and-reviews.md:19-34 | OWNER | Bounds (all candidate in v0 except gate bypass). | — | none | keep; absorb FR-§3 readings |
| FM-§4 | evaluation/field-metrics-and-reviews.md:36-38 | OWNER | Regression rules, trigger-gated. | — | none | keep |
| FM-§6 | evaluation/field-metrics-and-reviews.md:40-51 | OWNER + DUP | Deprecation; "retire after 30 days" also at evaluation.md:35 and DoD:53-54. | — | none | canonical here; the other two link |
| SA-header | skill-authoring/README.md:3 | OWNER | Already says generic wording is not taught. | — | — | keep |
| SA-v0 | skill-authoring/README.md:5-13 | VAGUE | "enforced now" by a lint that does not exist. | — | none | relabel |
| SA-gate | skill-authoring/README.md:15-22 | OWNER + DUP | The measured-gap gate (≥ 2 of 3 cases) is owner policy; also in evaluation.md:19, README:44, ADR-0010; R2-D12 also at playbook README:35. | HPA implication 4, §8 (unused skills) | none | canonical here; others link |
| SA-where | skill-authoring/README.md:24-33 | OWNER | Locations of canonical, installed and project skills. | HPA implication 8 (duplicated per-worktree skills) | `tools/install-skill.mjs` (by name) | keep |
| SA-versioning | skill-authoring/README.md:35-45 | GENERIC (partly OWNER) | MAJOR/MINOR/PATCH is ordinary semver; only "0.x until validated", C2/C1 and review-by are ours. | — | none | rewrite as two lines (0.x until `validated`; C2 → C1 at `validated`) |
| SA-template | skill-authoring/templates/SKILL.md.tmpl | OWNER | Frontmatter skeleton (repeats the LC-01 key list, acceptable for a template). | — | none | keep |
| PB-v0 | playbook-authoring/README.md:5-17 | VAGUE + DUP | Lint not built; "two human gates" repeats GP-06. | — | none | relabel; link GP-06 |
| PB-§1 | playbook-authoring/README.md:19-21 | OWNER + DUP | Definition and packaging; type card also in taxonomy.md. | — | — | keep packaging, link the definition |
| PB-§3 | playbook-authoring/README.md:23-35 | OWNER | Skill vs playbook vs workflow; the inline-until-second-caller rule. | — | — | keep (rarely loaded) |
| PB-§6 | playbook-authoring/README.md:37-43 | OWNER | Runtime protocol home. | — | none | keep |
| PB-parts | playbook-authoring/README.md:45-55 | DUP | Same as standards/INDEX.md:8. | — | — | keep here, cut from INDEX |
| WS-§1 | writing-steps.md:5-7 | OWNER | Step identity and `· outward` marker. | — | none | keep |
| WS-§2 | writing-steps.md:9-27 | OWNER + VAGUE | Step block format; cites SW-06 and SW-12, which are defined nowhere in Core (also cited by branching:75, DoD:32). | grep | none | define SW-06 ("long output to a file in the run folder") and SW-12 ("one retry with a named change") inline, or replace with rule IDs (R-OPS-02, X-REPEAT) |
| WS-§3 | writing-steps.md:29-47 | OWNER (SW-14 HARNESS) | `Load:` syntax is ours; SW-14 "do not reload a loaded skill" is what the Skill tool already says. | — | LC-14 not built | keep; cut SW-14 |
| GE-§1 | gates-and-evidence.md:5-21 | OWNER | Gate vs checkpoint and the gate block. | — | none | keep |
| GE-§2 | gates-and-evidence.md:23-39 | GUARD + OWNER | GT-03 (approval only in the acting session) and GT-04 (decision sheet) answer real behaviour; GT-02, GT-05 are partly GENERIC. | HPA P05/P06 (post after OK), P25 (numbered answers) | `ledger.mjs` (by name) | keep |
| GE-§3 | gates-and-evidence.md:41-66 | DUP + stale | The G-SCOPE row restates R-SCOPE-01 and still says the read-only exception applies "only after the owner's yes on OD-10", which rules-seed:16 says is in force. H-1..H-5 restate rules by ID (acceptable). | rules-seed:16 | none | G-SCOPE "Pass when" → "R-SCOPE-01 holds; plus route, slices, outward actions planned"; drop the OD-10 clause |
| GE-§4 | gates-and-evidence.md:68-77 | GENERIC (GP-06 GUARD) | GP-01 (gate before irreversible actions) and GP-05 (not after every step) are generic; GP-04 repeats DoD §3; GP-06 (two human gates) is the owner's measured preference. | HPA P03; "owners who approve too often stop reading" | none | keep GP-03, GP-06; cut GP-01, GP-05; GP-04 → link DoD §3 |
| GE-§5 | gates-and-evidence.md:79-107 | OWNER + DUP | Evidence-record schema; EV-01 repeats R-TEST-04/R-OPS-02. | — | none | keep; EV-01 → cite R-OPS-02 |
| GE-§6 | gates-and-evidence.md:109-130 | GUARD | The confirmed/probable vocabulary implements R-EVID-01; the confidence table is partly GENERIC. | HPA P02, §5 item 10 | CL-01 grader planned | keep |
| GE-§7 | gates-and-evidence.md:132-146 | OWNER + DUP | Enforcement levels; GE-03 repeats R-SAFE-01. | — | none | keep; GE-03 → cite R-SAFE-01 only |
| BE-§1 | branching-and-exceptions.md:5-7 | OWNER | Decision tables and routes; cites rules by ID. | — | LC-15 not built | keep |
| BE-§4 | branching-and-exceptions.md:9-25 | GUARD + OWNER | Standard exceptions; X-INFO "never invent the value" answers re-asked test identities and credentials typed in chat. | HPA P09, §5 item 1 | none | keep |
| BE-§5 | branching-and-exceptions.md:27-43 | GUARD | Resume protocol answers multi-session tickets. | UCS implication 5 (16 of 32 tickets span sessions); HPA P15 | `ledger.mjs` (by name) | keep |
| BE-§8 | branching-and-exceptions.md:45-49 | OWNER (HO-04 partly HARNESS) | Handoff paths; subagents are already told not to re-delegate. | — | none | keep; HO-04 → "see harness" or keep as one clause |
| BE-§9 | branching-and-exceptions.md:51-67 | OWNER + DUP | Escalation format; ES-02 repeats GT-03. | HPA P14 | none | keep; ES-02 → cite GT-03 |
| BE-§10 | branching-and-exceptions.md:69-83 | OWNER | Loop limits (3 failed fixes, ≤ 5 questions); "subagent depth 1" repeats HO-04. | memory `review_loop_cap` | none | keep; cut the depth row |
| DOD-§2 | definition-of-done.md:5-16 | OWNER | Check IDs other files cite. | — | LC-12/13/15 not built | keep |
| DOD-§3 | definition-of-done.md:18-41 | OWNER + DUP | Owner-rule map; GP-04 repeats its approval subset. | — | none | keep; canonical for rule → element |
| DOD-§4 | definition-of-done.md:43-56 | DUP + OWNER | Experimental row repeats evaluation.md:32; the rest is playbook-specific. | — | none | experimental row → link evaluation.md |
| TPL-report | playbook-authoring/templates/report.md.tmpl | OWNER | Report slots. | — | none | keep |
| TPL-run-state | playbook-authoring/templates/run-state.md.tmpl | OWNER | Canonical run-state format. | — | `ledger.mjs` (by name) | keep |
| TPL-playbook | playbook-authoring/templates/SKILL.md.tmpl | OWNER | Playbook skeleton. | — | none | keep |

## 4. Summary

**Counts (100 rows).**

| Class (primary) | Rules and metadata (40) | Standards (60) | Total |
|---|---|---|---|
| OWNER | 14 | 40 | 54 |
| GUARD | 12 | 7 | 19 |
| HARNESS | 4 | 0 (2 partial: SW-14, HO-04) | 4 |
| DUP | 6 | 4 | 10 |
| VAGUE | 4 | 6 | 10 |
| GENERIC | 0 (1 partial: R-LANG-01 clause 1) | 3 | 3 |

(Rules column: 37 rule rows plus rules-index (OWNER), rules-seed (DUP), README-lang (DUP). Standards column: the standard sections and templates.) Secondary classes: 11 more rows carry a partial HARNESS or GENERIC clause, listed in the tables.

**Always-loaded token saving.** `rules/bootstrap.md` + `core.md` + `delivery.md` = 6,353 characters, about 1,590 tokens. The proposed cuts and moves remove about 1,985 characters (measured string by string); the merges and VAGUE fixes add back about 400. **Net saving ≈ 1,550 characters ≈ 390 tokens (≈ 25 % of L0).** Largest items: R-OUT-01 sentence 2 (280 chars), bootstrap Loading classify/skill clause (243), bootstrap Learning paragraph (239), R-DOCK-01 (189), R-SCOPE-02 merge (154), R-DEL-06 and R-DEL-04 moved (251), R-OPS-02 s2–s3 (124). If `delivery.md` leaves L0 as planned (R2-D4), the saving is about 650 tokens more, independent of this audit.

**Biggest finding outside the token count.** Every standard's "v0 — enforced now" block names `eos lint` or `eos eval`; neither exists. Only LC-06, LC-07 and LC-23 run (commit and push hooks). Of the 13 invariant rules, R-OUT-01 is partly enforced (permission `ask` list), R-PROJ-01's claimed path rules were not found in user settings, and the other 11 are advisory.

## 5. Top 10 changes, ranked by value

1. **Relabel all "v0 — enforced now" blocks** (INDEX:3, knowledge-entry:7, evaluation:7, skill-authoring:5, playbook README:5) as target checks and mark LC-06/07/23 as the only running ones. Today they assert enforcement that does not exist (R-EVID-01 applied to the OS itself).
2. **Fix bootstrap Loading** (bootstrap:6): drop the playbook-routing and skill-matching clauses (impossible today / harness), keep the knowledge-search limits and the INDEX fallback. −60 tokens and removes a contradiction with evaluation.md:31.
3. **Turn R-GIT-01 and R-OPS-01 into permission `deny` rules** and shorten both. Moves two advisory invariants to real enforcement; the always-loaded text shrinks to the parts a rule cannot catch (commit message through a file; leave nothing running).
4. **Complete the R-OUT-01 `ask` list** (`gh pr create/merge/review`, ClickUp and Confluence writes, Drive share) and move its Vault/Core-push sentence to the vault-sync doc (−70 tokens).
5. **Merge R-SCOPE-02 into R-SCOPE-01** and move the playbook clause to `rules/index.md` (−70 tokens net), and fix the stale OD-10 clause in G-SCOPE (gates-and-evidence:47).
6. **Collapse the "leave nothing running" and "output to a file" duplicates**: R-OPS-01 owns the first (from R-OPS-02, R-DOCK-01), R-OPS-02 owns the second (absorbs R-TEST-04, EV-01 cites it); cut R-OPS-02's polling sentence and R-EDIT-01's first two sentences (harness) (−70 tokens).
7. **Merge the learning gate** into one rule with a narrow trigger and a destination (R-LEARN-01 rewrite, delete bootstrap:12) (−40 tokens, removes VAGUE).
8. **Define sizes S/M/L** in R-DEL-05 and give R-CTX-01 an observable trigger (phase end on size L, or a 150k context hook); both are unexecutable as written.
9. **Move rarely-triggered rules out of L0**: R-DOCK-01 to its path trigger, R-DEL-04 to the design step, R-DEL-06 to the PRD projects' scope, R-AGT-03 to the index (unsure) (−110 tokens).
10. **Delete `rules-seed.md`** and repoint its seven inbound links to `rules/index.md`; consolidate the repeated maturity/experimental criteria (evaluation:21, :32, DoD:50, runner:98) and the field-run readings (runner:100 → field-metrics §2), and define or remove the dangling SW-06/SW-12.

## 6. Gaps

- Playbooks and tool bodies were not read (out of scope); the sizes S/M/L and some SW/BR IDs may be defined in `playbooks/`, so R-DEL-05 VAGUE and WS-§2 dangling IDs are *probable*.
- Enforcement by tool is inferred from file names only. Project-level `.claude/settings*.json` files were not checked, so R-PROJ-01's path rules may exist there.
- No evidence was found for R-OPS-01, R-DEL-04, R-AGT-03 in HPA/UCS; their classes are marked unsure. Harness classifications rest on this session's own Claude Code system prompt and tool descriptions; a harness upgrade can change them.
- HPA covers October–November 2026 transcripts plus memories; GUARD citations from memory files reflect what the agent chose to store (HPA §10).
