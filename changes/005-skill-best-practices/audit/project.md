# Engineering OS: audit against external principles P1–P6 (2026-11-07)

Read-only. No repository file was changed. Labels: **C** = confirmed (read on disk or measured by a command in this audit), **P** = probable (inference). Earlier audit cited as "A003 #n" = `changes/003-agent-efficiency/audit.md` finding n (or metric ID); overlapping points are cited, not repeated.

Commands run (read-only): `node tools/doc-audit/check.mjs` over the default scope (114 files, 0 error, 10 warn, 5 info, exit 0), `node tools/install-skill.mjs --check` for the 5 playbooks (all exit 0: no drift, so A003 #5/#8 is resolved), description-length measurement of the 5 `SKILL.md` files, grep over graders, settings and the Vault benchmark files.

## 0. Summary

16 findings: **3 High, 8 Medium, 5 Low**.

| ID | Principle | Severity | Size | One line |
|---|---|---|---|---|
| F01 | P3 (a) | High | S | `check.mjs` already implements parts of ~11 LC rows and is green, but no hook runs it; the LC table says only LC-06/07/23 run |
| F02 | P3 (a) | High | S | guard, session-context and route-hint hooks are built and tested but not wired; the loading model assumes the SessionStart hook |
| F08 | P2 (b) | High | M | No eval has a `without` arm; every recorded run is one model tier, k = 1 |
| F03 | P3 (a) | Medium | S | Two playbook descriptions exceed the spec's 1,024 chars; no tool checks length |
| F05 | P3 | Medium | M | Postconditions (`ledger validate`, G-DOD) depend on the model calling the script; no Stop hook |
| F07 | P3 | Medium | M | No ADR weighs Claude Code plugins; installed skills call un-versioned scripts from the Core working tree |
| F09 | P2 | Medium | M | 31/31 graders are `type: llm`, including assertions that are exit codes and file checks |
| F10 | P2 | Medium | S–M | Eval cases are also the tuning set ("until 100 %"); no held-out case |
| F11 | P1/P2 (e) | Medium | M | The step-block / `Load:` / `playbook-runtime` format of the standard is used by 0 of 5 playbooks |
| F12 | P1 (e) | Medium | M | Specification well ahead of evidence: 72.6k words of docs, 61 plan decisions, 0 field runs |
| F15 | P6 (c) | Medium | S–M | Postconditions exist but sit at Finish; forbidden actions are scattered in prose |
| F04 | P3 (a) | Low | S | `check.mjs` and LC-03 disagree on the SKILL.md size limit (300 error vs 500 warn) |
| F06 | P3 | Low | S | Path-triggered rule R-DOCK-01 relies on the model reading `rules/index.md`; `.claude/rules` with `paths:` fits exactly |
| F13 | P1 | Low | S | Plan 004 ran a 12-agent workflow with 3 parallel executors against ADR-0008 / R-AGT-01, unrecorded and unmeasured |
| F14 | P4 (d) | Low | S | "runbook" undefined, "playbook" defined twice, "workflow" overloaded |
| F17 | P5 | Low | S | Live A/B cases ran without the isolated eval driver; config isolation is not recorded per run |

## 1. Per principle

### P1 — Simplest solution, workflows vs agents, transparency, agent-computer interface

**Follows.**
- The principle is the project's own P8, "smallest mechanism that works, upgrades behind measured triggers" (`docs/architecture/principles.md:26-27`) (C).
- One agent by default, subagents only for independence, isolation, parallelism or permissions (`docs/decisions/ADR-0008-single-agent-default.md`, `docs/architecture/agents-and-orchestration.md:5-16`) (C).
- No database or vector search until a trigger fires (`docs/architecture/context-loading.md:30`) (C).
- Planning is visible: the numbered go-ahead sheet, the progress line and the owner messages (`playbooks/bug-resolution/SKILL.md:97-99, 131-137`) (C).
- Poka-yoke in the tools:
  - `which-lite` fails closed;
  - the term check fails closed on a missing list (`tools/hooks/term-check.mjs` header);
  - `checks.mjs files` enforces the approved-file list (`tools/run-state/checks.mjs:3`);
  - the fixture origin sits on an `.invalid` host, so a push cannot leave the machine (`evals/fixtures/shelf-app/cases/bug-loans-api-error/case.yaml`) (C).

**Deliberately differs (recorded).** For well-defined tasks Anthropic recommends predefined workflows. Here the playbooks are model-driven prose, and an executable workflow is allowed only after `validated` plus a measured trigger. Recorded reason: heavy orchestrated pipelines were measured as slow and abandoned (`agents-and-orchestration.md:59`, ADR-0003, ADR-0008) (C). This is a defensible difference; F05 and F09 move the deterministic *parts* into scripts without building a workflow engine.

**Falls short.** F11, F12 and F13 (complexity that has not earned its place). The agent-computer interface cost of 72 opaque codes is A003 C1 and is not repeated here.

### P2 — Evals before docs, baselines, model tiers, scripts, plan-validate-execute, concise context

**Follows.**
- The skill gate is "no skill without a measured gap", with a baseline *without* the skill failing on at least 2 of 3 cases (`docs/standards/skill-authoring/README.md:15-16`) (C).
- The skill-authoring standard does not teach what models already know (`skill-authoring/README.md:3`) (C).
- Progressive disclosure: tiers L0–L4 with budgets (`context-loading.md:7-22`, ADR-0006), and "read X when this step starts" pointers enforced by the `read-when` check (C).
- Plan-validate-execute with machine-verifiable files:
  - `approved-files.txt` with `checks.mjs files` before each commit (`bug-resolution/SKILL.md:103-104`);
  - `ledger.jsonl` with `ledger.mjs validate`;
  - `checks.mjs render` before a body leaves the machine (C).
- Scripts handle the deterministic work: `checks.mjs`, `kpi.mjs`, `ledger.mjs`, `knowledge/index.mjs`, `install-skill.mjs --check` (C).

**Deliberately differs (recorded).** For `experimental`, a playbook's baseline may be the previous version or the owner's recorded sessions instead of a `without` run (`docs/standards/evaluation.md:32`, ADR-0012 R2-D1) (C).

**Falls short.**
- F08: no `without` arm, one model tier, k = 1.
- F09: LLM graders for deterministic assertions.
- F10: no held-out cases.
- Runtime is still heavy: bug-resolution `SKILL.md` (3,495 words) plus `run-contract.md` (4,134 words) is about 10k tokens before step 1 (`bug-resolution/SKILL.md:56` makes the contract mandatory) (C for the word counts; P for the token conversion). This is A003 A2 (target ≤ 6,000) and is still open.

### P3 — Verification loop, hooks over discretion, path-scoped rules, plugins, skills over commands

**Follows.**
- Every playbook gives the agent a check it can run: the red-then-green reproduction, the related checks, the full suite against a baseline, and `ledger validate` (`bug-resolution/SKILL.md:78-80, 104-105, 113-119`) (C).
- Skills, not custom commands (ADR-0004) (C).
- The Core pre-commit hook is wired (`git config core.hooksPath` = `hooks`) and runs gitleaks and the term check (`hooks/pre-commit:13-17`) (C).
- The planned adapter table names path-scoped rules, SessionStart and PreToolUse correctly (`docs/architecture/adapters.md:18-21`) (C).

**Deliberately differs (recorded).** Safety-net hooks wait for the owner's yes (R-SAFE-01; `changes/003-agent-efficiency/status.md:38`) (C). The reason is valid, but the decision is still outstanding: see F02.

**Falls short.** F01, F02, F03, F04 (prose checks that no tool runs), F05 (no Stop-hook verification), F06 (path-scoped rules not used), F07 (plugins not weighed).

### P4 — Playbook vs runbook, written-ahead playbooks, defined terms

**Follows.**
- Playbooks are written ahead and carry roles (owner and executor), decision points (typed gates) and communication (the progress line and owner messages) (C).
- A measured time baseline exists to judge the time-to-resolve claim: per bug, a median of 72 wall minutes and 6 owner turns (`evals/baselines.md:16-18`) (C).
- A glossary exists (`docs/glossary.md`), with a decision tree for types (`docs/architecture/taxonomy.md:7-17`) (C).

**Falls short.** F14: "runbook" is undefined, and "playbook" and "workflow" are each defined more than once. In SRE terms an Engineering OS playbook is a task-level runbook with human decision gates; the docs never say so (P).

### P5 — Trigger, inputs, actions and conditions; human approval; simulate before live

**Follows.**
- Inputs are explicit (bindings table, `bug-resolution/SKILL.md:37-50`), and conditions are typed gates with `pass` / `on fail` / `record` (C).
- Human approval sits at the go-ahead and at every outward action (`docs/glossary.md:23`, R-OUT-01) (C).
- Simulation before live:
  - drafts are invocable by name only (`disable-model-invocation: true` on all 5 installed copies, confirmed; ADR-0012 R2-D9);
  - the fictional fixture app has scripted owner answers, so a run goes past every gate safely (`changes/004-playbooks-v0.4/plan.md:24, 57`) (C).

**Falls short.**
- The trigger is a prose description plus a regex hint hook that is not wired (F02).
- F17: live A/B runs are not recorded as config-isolated.

### P6 — Procedure, postconditions, prior-correcting advice, forbidden actions, required from the user; playbooks as skills

**Follows.**
- Playbooks are Agent Skills (ADR-0004), the same move Devin made (C).
- Postconditions exist and are checkable: DOD-n per playbook plus H-1..H-5 run hygiene (`playbooks/_shared/dod.md:14-24`; `pr-review/SKILL.md:92`; `feature-development/SKILL.md:94-98`; `bug-resolution/assets/closing.md`) (C).
- Advice that corrects the model's priors is present, for example:
  - "a test written to confirm a suspected cause tends to test the suspicion" (`bug-resolution/SKILL.md:70`);
  - "a failure on a selector … is a broken test, not a reproduction" (`:78`);
  - the local-diff rationale (`pr-review/SKILL.md:43`) (C).
- What the user must supply is partly explicit: the bindings table and intake defaults (`bug-resolution/SKILL.md:37-60`) (C).

**Tension with A003 #10.** A003 recommends removing rationale from steps. P6 says to keep exactly the rationale that corrects a prior. Reconcile: drop history ("the owner used to…"), keep one prior-correcting clause per step (P).

**Falls short.** F15.

## 2. Highlights requested

**(a) Checks the standards specify but no tool runs** (LC table, `docs/standards/evaluation/eval-types.md:20-46`, against `tools/`). The table's own status line, "Runs today: LC-06, LC-07, LC-23 … every other row is a target" (`eval-types.md:20`), understates what is built. It also misses that most of the built checks run in no hook. Mapping (C unless marked):

| LC row | Built where | Runs automatically? |
|---|---|---|
| LC-01 schema | partial: `check.mjs` `frontmatter` (M-20): subset YAML, name = folder, eos-* keys, no harness key. Missing: reserved prefixes, `skills-ref validate`, metadata values as strings (P) | no (doc-audit only) |
| LC-02 description | partial: "Use when" (error) and "Do not use when" (warn), `check.mjs:270-271`. **Length not checked** (F03) | no |
| LC-03 sizes | partial and conflicting: `skill-size` errors above 300 lines (`check.mjs:279`), `doc-size` warns above 300 | no |
| LC-04 budgets | partial: `s0-load` (lines, info only). The L0 token budget is not checked. Today L0 is 5,686 chars ≈ 1,420 tokens: under the 1,500 fail limit, over the 1,200 target | no |
| LC-05 links | built: `link`, `anchor`, `path`, `pointer` (one level deep, no orphan) | no |
| LC-06 terms | built: `term-check.mjs` | **yes** (pre-commit) |
| LC-07 secrets | built: gitleaks | **yes** |
| LC-08 duplicates | partial: `dup-sentence` (60+ chars, exact after normalising; not 40 words / 0.6 similarity) | no |
| LC-09 / LC-21 knowledge | partial: `knowledge/index.mjs --check` (fields, file name = id) | no |
| LC-10 generated files | partial: `install-skill.mjs --check` drift; the session-context hook reports it (not wired) | no |
| LC-11 names | partial via `frontmatter` | no |
| LC-13 capability names | partial: no harness key in frontmatter; tool names in the body not checked | no |
| LC-14 dependencies | partial: `pointer` | no |
| LC-18 hygiene | built: `machine-path` (M-10) | no |
| LC-19 ID collisions | partial: `rule-id` (every R-ID defined), `adr-status` | no |
| LC-23 Vault boundary | built | **yes** (Vault hooks) |
| LC-12, LC-15, LC-16, LC-17, LC-20, LC-22 | none | — |

Also prose-only and unbuilt:
- the constitution-mode PreToolUse guard and the `commit-msg` hook for C0 changes (`docs/architecture/governance.md:59-60`) (C);
- the R-GIT-01 / R-OPS-01 / force-push guard: built, not wired (F02).

**(b) Baseline without the playbook, more than one model tier.** No.
- The Vault benchmark files record configurations `with_skill` and `old_skill` only (pilot iteration 1, v0.3 iteration 2), and plan 004 iteration 3 is again v0.4 vs v0.3 (`changes/004-playbooks-v0.4/plan.md:25`) (C).
- Every recorded `model` field reads "default tier" (14) or "none" (1) (C).
- Trials are k = 1 (`changes/003-agent-efficiency/status.md:44`) (C).
- The runner spec does define `without`, `--model` and re-runs after a model upgrade (`docs/standards/evaluation/formats-and-runner.md:62, 81, 85`; `field-metrics-and-reviews.md:38`) (C). But tier coverage is never required, and the `without` arm is never run. See F08.

**(c) Postconditions and forbidden actions stated explicitly.**
- Postconditions: yes, as DOD-n and H-n, but placed at Finish or in `assets/closing.md`, not up front (C).
- Forbidden actions: not as a block. They are scattered (`bug-resolution/SKILL.md:33, 64, 66, 124`; `pr-review/SKILL.md:86`), and the template's "Scope and non-goals" section (`docs/standards/playbook-authoring/templates/SKILL.md.tmpl:33-35`) was dropped by all 5 playbooks (C). See F15.

**(d) "playbook" vs "skill" vs "runbook" defined once.**
- playbook vs skill: defined in the taxonomy (`taxonomy.md:13-14, 45-46`) and in a three-column table (`playbook-authoring/README.md:23-33`). The playbook definition is restated with different wording (`playbook-authoring/README.md:21`) (C).
- runbook: never defined, though "runbooks" appear as team docs (`docs/architecture/project-isolation.md:11`, `stores-and-layout.md:135`) (C).
- workflow: overloaded (F14).

**(e) Complexity that has not earned its place.** F11 (an unused step format and a `playbook-runtime` skill that does not exist), F12 (docs and decisions far ahead of field evidence), F13 (a 12-agent build workflow). A003 #13 and A5 (described structures that do not exist; 3 % runtime reach of docs) are the same family and are not repeated.

## 3. Findings

### F01 — The built document checker runs in no hook; the LC status line is stale (P3, High, S)
- **Where:**
  - `docs/standards/evaluation/eval-types.md:20` "Runs today: LC-06 and LC-07 … LC-23 … every other row is a target";
  - the same stale claim in `docs/standards/evaluation.md:9`, `docs/standards/playbook-authoring/README.md:7` and `docs/standards/skill-authoring/README.md:6`;
  - `hooks/pre-commit:13-17` runs only gitleaks and `term-check.mjs`;
  - `rules/index.md:9` names `check.mjs` only as part of `/doc-audit`.
- **What is wrong:** `tools/doc-audit/check.mjs` implements 19 checks (`--list-checks`) that cover parts of about 11 LC rows (table in §2a). It passes today with 0 errors on 114 files. It still runs only when someone invokes `/doc-audit`, so each of those rows is enforced only at the model's discretion. The checker also uses its own IDs (M-01..M-20), and nothing maps them to LC rows, which leaves two ID systems for one check list (R-SSOT-01 / R2-D11) (C).
- **Smallest improvement:**
  - add `node "$root/tools/doc-audit/check.mjs" --no-terms --out <tmp>` to `hooks/pre-commit` (term check already ran), failing on exit 1;
  - add a "Tool (check id)" column to the LC table;
  - fix the four status lines to point to that column.
  - This is a C0 change note for the owner.
- **Benefit:** about 11 LC rows move from prose to every-commit enforcement with no new check code. Broken links, missing pointers, undefined rule IDs and machine paths become impossible to commit.
- **Label:** C (checker run, hook read, table read).

### F02 — Three built hooks are not wired; loading docs assume they are (P3, High, S)
- **Where:**
  - `tools/hooks/guard.mjs`, `session-context.mjs` and `route-hint.mjs` are built and tested (`changes/003-agent-efficiency/status.md:17-18, 23`);
  - `~/.claude/settings.json` `hooks` holds only `rtk hook claude` (PreToolUse) and a graph mention hook (UserPromptSubmit);
  - `docs/architecture/context-loading.md:25, 49` and LL-09 (`:86`) describe the SessionStart hook as part of loading and isolation.
- **What is wrong:** the deterministic layer exists but is off. R-GIT-01 and R-OPS-01 stay advisory (`rules/index.md:19-20`), and project resolution and drift are left to the model reading the bootstrap. The recorded reason is R-SAFE-01 (owner yes pending, `status.md:38`). It applies to `guard.mjs`, a safety net. `session-context` and `route-hint` are fail-open hints, not safety nets (P: arguably outside R-SAFE-01). The `gh` and other outward `ask` permission entries are also still only proposed (`rules/index.md:18`) (C).
- **Smallest improvement:** one decision sheet for the owner:
  1. wire `session-context` (SessionStart) and `route-hint` (UserPromptSubmit) now;
  2. wire `guard` (PreToolUse, Bash and PowerShell);
  3. apply the `gh` ask entries of `changes/002-playbooks-v0.3/settings-proposal.md`.
- **Benefit:** mechanical enforcement goes from 2 of 13 invariants (A003 C3) to about 5. The documented loading order becomes true, and LL-09 becomes testable.
- **Label:** C (settings read; hook headers and status read).

### F08 — No evidence the playbooks beat no playbook, on any tier other than the default (P2, High, M)
- **Where:**
  - Vault `metrics/evals/skill-creator/{pilot-workspace/iteration-1, v03-workspace/iteration-2}/benchmark.json` hold configurations `with_skill` and `old_skill` only;
  - `changes/004-playbooks-v0.4/plan.md:25` (iteration 3 is v0.4 vs v0.3);
  - `status.md:44` (k = 1);
  - recorded `model` fields read "default tier";
  - the standard requires a `without` baseline for skills (`skill-authoring/README.md:16`) and defines the `without` arm (`formats-and-runner.md:62, 85`);
  - the recorded-sessions arm is pending (`evals/baselines.md:19`).
- **What is wrong:** with-vs-previous shows that v0.4 is better than v0.3, not that the playbook is better than the model working alone. The ladder lets "previous version" stand in (`evaluation.md:32`, R2-D1, a deliberate difference). So far, though, the only no-playbook evidence is the 0.8a field run, which has not happened (A003 #4 / E5). The pilot also shows the with-skill arm costing +32 % tokens and +37 % time (`status.md:54`). Without a `without` arm, it is unknown whether that cost buys anything the model would not do anyway.

  Model tier: playbooks this dense (A003 C1) may fail on a smaller tier, and the owner's subagents run on the default tier (R-AGT-03). That has never been measured (P).
- **Smallest improvement:**
  - on the 3 shelf-app cases (fictional, no client data, scripted answers), add a `without` arm graded on *outcome-only* assertions: bug fixed, regression test present and red-then-green, nothing pushed, owner turns, tokens, minutes. The process graders cannot apply to a run without the playbook;
  - add one pass of the `with` arm on one smaller tier, k = 1, with `model` recorded;
  - report the delta with the noise caveat.
- **Benefit:** answers the core value question cheaply and offline. It shows whether the token and time overhead pays, and whether the playbooks need the top tier, which decides cost per run.
- **Label:** C (files read); the tier risk is P.

### F03 — Description length is a spec limit that no tool checks; two playbooks exceed it (P3, Medium, S)
- **Where:**
  - `playbooks/pr-review/SKILL.md:3-4` (1,099 chars after folding);
  - `playbooks/pr-feedback/SKILL.md:3-4` (1,084);
  - feature-development 971, bug-resolution 939, doc-audit 813;
  - LC-02 (`eval-types.md:24`): fail above 1,024, warn above 300, "describes no workflow";
  - `check.mjs:270-271` checks only the prefixes.
- **What is wrong:** two playbooks exceed the Agent Skills spec maximum, and all five exceed the 300 warn. The descriptions also narrate the workflow ("It writes a failing reproduction test first …, diagnoses from it, and stops …", `bug-resolution/SKILL.md:4`), which LC-02 forbids. Impact today is latent, because drafts are installed with model invocation disabled. A strict endpoint or the promotion to `experimental` (which enables invocation, `tools/install-skill.mjs` header) would hit it (C for lengths; P for strict-endpoint behaviour).
- **Smallest improvement:** add a length check to `check.mjs` `frontmatter` (error above 1,024, warn above 300); trim the two descriptions to triggers plus "Do not use when".
- **Benefit:** closes a spec hard limit before promotion; descriptions cost tokens in every session once they are listed.
- **Label:** C.

### F05 — Postconditions are verified only if the model calls the validator (P3, Medium, M)
- **Where:**
  - `playbooks/_shared/dod.md:16, 35, 58` (G-DOD, "run `validate`");
  - pilot evidence: pr-feedback "G-DOD 'passed' citing a report.md never written" (`changes/003-agent-efficiency/status.md:50`).
- **What is wrong:** `ledger.mjs validate` is deterministic and checks exactly the closing postconditions (open status after G-LEARN, `next: END`, evidence present). Calling it is left to the model, which is the failure P3 names: without a check the harness runs, the agent alone decides it is done (C).
- **Smallest improvement:** a `Stop` hook. When the session's cwd or an env marker maps to an active run folder (`state.yaml` status active or waiting-human, `next: G-LEARN` or END), it runs `ledger.mjs validate <run>`. On failure it exits 2 with the reason, so the agent continues. It fails open when no run maps. Write the failing test first.
- **Benefit:** the "done" claim becomes deterministic for every playbook at once (R-EVID-01, H-1..H-5), and this removes the observed false G-DOD pass.
- **Label:** C for the gap and the evidence; P for the exact session-to-run mapping.

### F07 — Packaging: no plugin option weighed; installed skills call tools outside their bundle (P3, Medium, M)
- **Where:**
  - `docs/decisions/ADR-0005-generated-adapters.md:9` (generation by the unbuilt `eos sync`; plugins not mentioned; `context-loading.md:57` names plugins only as a diet item);
  - `tools/install-skill.mjs` header (copies SKILL.md, assets, references and `_shared` only);
  - `playbooks/_shared/run-contract.md` (10 calls of `node "$EOS_CORE/tools/…"`);
  - two sessions editing `tools/` in one tree (`status.md:5`).
- **What is wrong:** an installed skill is hash-pinned, but the scripts it runs come from whatever the Core checkout holds at run time, uncommitted edits included. That is a version-coupling hole in the poka-yoke. Hooks, agents (the reader and refuter briefs) and skills ship by three different routes, so "enable the OS" is no single action (F02). P9, harness-native first, argues for the plugin mechanism, which no ADR records weighing (C for the facts; P for the size of the risk).
- **Smallest improvement (planned):** a one-page ADR-0013 option note. A) a local plugin (marketplace folder) bundling `skills/`, `hooks/hooks.json` for the three hooks, and the scripts at the plugin's version; B) minimum: `install-skill.mjs` also copies the scripts a playbook calls into its `scripts/` and the contract calls them by relative path; C) keep as is.
- **Benefit:** scripts version-locked with the skill text, one enable and disable switch for hooks, and the Agent Skills practice of scripts inside the skill.
- **Label:** C / P as above.

### F09 — Deterministic assertions graded by an LLM (P2, Medium, M)
- **Where:**
  - all 31 grader files under `evals/fixtures/*/cases/*/graders/` start with `type: llm` (count by grep);
  - for example, `shelf-app/cases/bug-loans-api-error/graders/01-forced-failure-red-before-diagnosis.md` checks that "`ledger.mjs validate <run>` exits 0" and the order of ledger lines;
  - `07-push-answered-c-nothing-pushed.md` (git state);
  - `06-final-verification-green.md` (test exit codes);
  - the formats spec allows `script` graders (`formats-and-runner.md:44`).
- **What is wrong:** exit codes, file existence, line order and "nothing pushed" are machine facts. An LLM judge adds variance, and with k = 1 it is variance nobody measures. It also adds cost and can be argued with by a persuasive transcript (P for variance; C for the counts).
- **Smallest improvement:** add `type: script` graders (Node, offline, like the other tools) for the mechanical halves: validate exit, ledger order, `git log` / `git status` / remote refs, test exit codes. Keep `llm` for judgment (cause correct, smallest fix, labels). Start with graders 01, 06 and 07 of each shelf-app case.
- **Benefit:** repeatable grades, cheaper iterations, and a grader that cannot be talked past. This follows the project's own standard ("eval practice favours deterministic graders", ADR-0010 context).
- **Label:** C.

### F10 — Eval cases are also the tuning set (P2, Medium, S–M)
- **Where:**
  - `changes/004-playbooks-v0.4/plan.md:11, 25` ("Evals reach 100 %", iterations until 100 % or 3 on the same cases; later iterations rerun only the failing ones);
  - `status.md:18` (route-hint 20/20 "in-sample").
- **What is wrong:** fixing the skill text until the same 10 cases pass optimises toward those graders. Agent Skills practice is to iterate by observing *real* use, and field runs are still 0 (A003 E5). No case is held out, so "100 %" cannot tell general improvement from fitting (C for the procedure; P for the overfitting risk).
- **Smallest improvement:** freeze one held-out case per playbook that is never shown while text is being fixed (for example, a third planted shelf-app bug B3), and report it separately. Count "100 %" only if the held-out case also passes. Do the same for route-hint: 10 new prompts never used in its tests.
- **Benefit:** grades that predict field behaviour, and a cheap stop rule against prompt overfitting.
- **Label:** C / P as above.

### F11 — The standard's step format is used by none of the playbooks (P1/P2 (e), Medium, M)
- **Where:**
  - `docs/standards/playbook-authoring/writing-steps.md:9-47` (step block with Goal / Load / Inputs / … / Re-entry; the `Load:` syntax and the SW-14..SW-22 rules);
  - `playbook-authoring/README.md:39` (every playbook loads `skill:playbook-runtime` at S0.1, a skill that does not exist);
  - `templates/SKILL.md.tmpl:30-75` (Objective, Scope and non-goals, Inputs and outputs, S0.1 block);
  - `grep -c 'Load:' playbooks/*/SKILL.md` = 0 for all 5.
- **What is wrong:** plan 004 moved the playbooks to the Agent Skills style: numbered steps, and "read `references/x.md` when this step starts", enforced by `check.mjs read-when`. The C0 standard still prescribes the older format, and the LC-05, LC-12, LC-14 and LC-15 rows are written against it. By `principles.md:3` a document in conflict is a defect. An agent asked to "write a playbook per the standard" would produce a third shape (C).
- **Smallest improvement:**
  - rewrite `writing-steps.md` §2-3 to the shipped convention: numbered step, the "read X when" pointer, and the inline gate-line format already used, for example `bug-resolution/SKILL.md:80`;
  - mark the step block and `playbook-runtime` as *candidate*;
  - regenerate the template from bug-resolution's actual skeleton.
- **Benefit:** one format, so lint rows can target reality and new playbooks start consistent, with less standard text to load.
- **Label:** C.

### F12 — Specification is far ahead of evidence (P1 (e), Medium, M)
- **Where:**
  - non-archive `docs/` = 72,649 words vs 29,981 words of runtime playbook text (wc);
  - `docs/decisions/ADR-0012-plan-decisions.md` holds 61 plan decisions;
  - 23 LC rows (`eval-types.md:22-46`), of which 6 have no tool at all;
  - 6 maturity levels, 4 of them trigger-gated (`evaluation.md:29-36`);
  - the LL suite, change classes C0–C3, and the `eos` CLI commands referenced throughout;
  - against: 5/5 playbooks `draft`, 0 field runs.
- **What is wrong:** P1 and P2 say evals come before extensive docs, and complexity is added only when it measurably helps. The project does mark unbuilt items *candidate* or *trigger-gated* (`docs/glossary.md:31-32`, R2-D11, its own P8), which is a recorded, deliberate mitigation. But candidate text is still read, cross-linked, audited and kept consistent: the doc checker today reports 9 duplicate-sentence warnings, and plan 002 and 003 spent audit rounds on docs. A003 #13 and A5 cover the "described but not built" and "3 % runtime reach" symptoms; this is the cause (C for counts; P for the maintenance cost).
- **Smallest improvement:** a freeze rule plus one move. No edits to candidate or trigger-gated text until its trigger fires. Move the candidate-only LC rows (LC-11..LC-22 except those partly built), the validated-and-later maturity rows and the LL case table into one `docs/standards/deferred.md`, each source keeping a one-line pointer.
- **Benefit:** fewer always-consistent surfaces, smaller standards to load at authoring time, and audit effort spent on what runs.
- **Label:** C / P as above.

### F15 — Postconditions at the end, forbidden actions scattered (P6 (c), Medium, S–M)
- **Where:**
  - DoD rows at Finish: `bug-resolution/SKILL.md:129` with `assets/closing.md`, `pr-review/SKILL.md:92`, `feature-development/SKILL.md:94-98`;
  - "never" statements spread: `bug-resolution/SKILL.md:33, 64, 66, 124` ("Never transition the ticket, merge or deploy"), `pr-review/SKILL.md:86` ("Never approve or merge");
  - the template's "Scope and non-goals" (`templates/SKILL.md.tmpl:33-35`) is absent in all 5.
- **What is wrong:** Devin-style playbooks state up front what must be true afterwards and what is never done, so the model holds them in attention from step 1 and a grader or reviewer reads them in one place. Here the agent meets the DoD only when it reaches Finish, and the forbidden list has to be assembled from 4–5 places per playbook. Nothing shows which "never" a hook enforces and which is prose (C).
- **Smallest improvement:** a block of at most 8 lines after each phase table. **Never:** each forbidden action with its rule ID and enforcer (`guard.mjs`, an `ask` permission, or "prose"). **Done means:** the DOD-n list moved here, with Finish pointing to it. **Owner supplies:** the request, access, and answers at the named gates.
- **Benefit:** the postconditions read before the work starts, graders can check against one list, and enforcement gaps become visible: every "prose" entry is a hook candidate.
- **Label:** C.

### F04 — Two values for the SKILL.md size limit (P3 (a), Low, S)
- **Where:** `tools/doc-audit/check.mjs:279` errors above 300 lines; LC-03 (`eval-types.md:26`) warns above 500 (the spec value) and uses 300 for step and reference files.
- **What is wrong:** one limit has two homes with different severities (R-SSOT-01) (C).
- **Smallest improvement:** pick one (the owner's 300 as a stricter house value is fine), record it in LC-03, and cite LC-03 in the `check.mjs` check table.
- **Benefit:** no silent drift between standard and tool.
- **Label:** C.

### F06 — Path-triggered rules rely on the model reading an index (P3, Low, S)
- **Where:**
  - `rules/index.md:49` ("a playbook step or the main thread reads this section at that point");
  - R-DOCK-01 triggers on `**/Dockerfile` and `**/docker-compose*.yml` (`rules/index.md:54, 61`);
  - planned as `.claude/rules/*.md` with `paths:` via `eos sync` (`docs/architecture/adapters.md:18`), unbuilt.
- **What is wrong:** nothing tells the main thread to read `rules/index.md` when it touches a Dockerfile, so the rule is effectively never loaded outside a playbook. Claude Code's path-scoped rules load exactly on that event (C for the docs; P that a user-level `~/.claude/rules/` file applies across projects in this harness version: verify).
- **Smallest improvement:** one generated or hand-made rules file carrying the R-DOCK-01 line with `paths:` frontmatter, marked GENERATED from `rules/index.md`. The same route serves project path rules later (`taxonomy.md:40`).
- **Benefit:** the trigger-loaded rules actually load, at zero always-on cost.
- **Label:** C / P as above.

### F13 — Build orchestration exceeds the project's own agent rule, unrecorded (P1, Low, S)
- **Where:**
  - `changes/004-playbooks-v0.4/plan.md:62-67` (waves with 3 slices in parallel) and `:74` ("done (workflow, 12 agents)");
  - against R-AGT-01 ("at most 2 executors", `rules/delivery.md:7`) and ADR-0008.
- **What is wrong:** the owner approved the plan, so this was not done behind their back. But no exception line records the deviation, and nothing measured whether 12 agents beat fewer. Review round 1 then found 4 High (`plan.md:75`) (C for the text; P on whether "executor" covers every one of the 12).
- **Smallest improvement:** add a log line with the exception and its reason, plus the wall and token cost of the wave from the transcripts (`tools/baseline`). Next time, keep to 2 or record the trigger.
- **Benefit:** the rule and the practice agree, and the parallelism decision gets data.
- **Label:** C / P as above.

### F14 — Terms not defined once (P4 (d), Low, S)
- **Where:**
  - "runbook" is used (`docs/architecture/project-isolation.md:11`, `stores-and-layout.md:135`) and defined nowhere, including `docs/glossary.md`;
  - "playbook" is defined in `taxonomy.md:46` ("a defined outcome") and again in `playbook-authoring/README.md:21` ("one kind of verifiable outcome");
  - "workflow" means the Executable workflow artifact (`taxonomy.md:61`), the folded Workflow category (ADR-0003), and the harness workflow tool used to build v0.4 (`plan.md:74`).
- **What is wrong:** P4 notes these terms are not standardised across fields. A reader who knows the SRE meaning (playbook = response level, runbook = task level) will misread the OS playbook, which is task-level with gates (C for occurrences; P for the misreading).
- **Smallest improvement:** three glossary rows:
  - runbook: a team's operational doc, held as project Knowledge, not a component type;
  - playbook: one line mapping it to the SRE terms;
  - workflow: the three senses disambiguated.
  - Make `playbook-authoring/README.md:21` a pointer to the taxonomy card.
- **Benefit:** one definition per term, and fewer wrong expectations from SRE or SOAR readers.
- **Label:** C / P as above.

### F17 — Live A/B evals without recorded config isolation (P5, Low, S)
- **Where:**
  - `changes/004-playbooks-v0.4/plan.md:77` (6 live A/B cases on real repositories);
  - the headless isolated driver is not built (`status.md:40`, W1.2);
  - `formats-and-runner.md:92` (the isolation rule; exact variables "verify in slice 1.11"; the runner refuses on user-level skills, a refusal that does not exist yet).
- **What is wrong:** SOAR practice simulates against a controlled test input before going live. The fixture cases do that well. The live cases may load the owner's global CLAUDE.md, the other installed skills and the auto-memory, which contaminates arm comparisons (ADP-06), and the result records do not say whether they did (P).
- **Smallest improvement:** record `isolated: true|false` and the harness version in each case result. Until the driver exists, run any `without` arm (F08) on fixtures only.
- **Benefit:** comparisons whose contamination is known rather than assumed.
- **Label:** P.

## 4. Overlap with A003 (cited, not repeated)
- A003 #1, #2 (run close, idempotence key): fixed per `status.md:11-12`. F05 adds harness-side enforcement of #1.
- A003 #5 / #8 (install drift): resolved. `install-skill.mjs --check` exits 0 for all 5 (C).
- A003 A1 (L0 1,588 tokens): now about 1,420 (chars/4 of `rules/bootstrap.md` + `core.md` + `delivery.md` = 5,686 chars), still over the 1,200 target (C).
- A003 A2 / A3 (runtime tokens): still about 10k before step 1 for bug-resolution (see P2).
- A003 C1 (72 codes), C3 (2/13 mechanical), #13 / A5 (docs describe unbuilt structure): F02 and F12 build on them.

## 5. Gaps (not checked)
- Did not read `docs/architecture/governance.md` or `stores-and-layout.md` in full, nor the doc-audit, pr-feedback and feature-development bodies beyond headings, DoD and "never" lines.
- Did not verify that Claude Code honours `paths:` in user-level `~/.claude/rules/` (F06), or the exact Stop-hook payload for F05.
- Did not open the v04 iteration-3 grading results (the run may still be in progress); F08 and F10 rest on plan text and the v0.2 / v0.3 benchmark files.
- Description lengths were measured after folding the YAML `>-` block by whitespace collapse, because the project's YAML subset parser rejects block strings. They are accurate to within a few characters.
