# Eval types

> Load this when you choose which evals a component needs or read or change a lint check. Maturity criteria are in [../evaluation.md](../evaluation.md); file layout, grading fields and the runner are in [formats-and-runner.md](formats-and-runner.md). Generic eval theory (trigger-set design, A/B, noise) is not taught here: it is archived with [the research](../../archive/research/evaluation-practices.md).

## Which eval for which component

| Component | Static | Trigger | Execution / scenario | A/B | Replay | Adherence | Adapter | Loading suite |
|---|---|---|---|---|---|---|---|---|
| Skill | yes | yes | yes | yes | where a past bug fits | no | no | via profile |
| Playbook | yes | yes (routing) | yes (end to end, per phase) | yes | yes (preferred) | yes (owner stops, outward actions and proof bars held) | no | LL-05 |
| Agent (role) | yes | selection by description | yes | yes | yes (reviewers) | tool/scope limits | per harness format | no |
| Rule | yes | no | no | yes | no | **yes** | per harness | via bootstrap |
| Adapter / generator | yes | no | no | no | no | no | **yes** | LL-07 |
| Profile / bootstrap | yes | no | no | no | no | no | yes | **yes** |

A component needs only the columns marked yes; extra evals are waste. Every case, whatever the type, is a file in the component's `evals/` folder.

## 1. Static checks (layer 1, `eos lint`)

Seconds, no model, run on every commit. Which rows run today, and through which hook or script, is stated once in [rules/index.md](../../../rules/index.md); `eos lint` itself is not built, so a row runs only where that file says so. This is the one list of lint checks ([R2-D11](../../decisions/ADR-0012-plan-decisions.md)): a row is enforced from its "Built in" slice ([roadmap](../../roadmap/INDEX.md)), a *candidate* row only once a slice builds it; v0 blocks cite rows by ID, and "lint" elsewhere names an intended check. A failing check blocks merge; a warning is listed in the monthly report. Only spec limits and the L0/L1 budgets fail, because they are paid in every session ([context-loading §1](../../architecture/context-loading.md#1-loading-tiers-and-budgets)). Separately from these rows, the commit hook blocks on the errors of `tools/doc-audit/check.mjs` (broken links and cited paths, unknown rule IDs, machine paths, SKILL.md frontmatter and pointers, and a reference or shared file with no read-when line since plan 059), by the owner's decision of 2026-11-07 ([changes/005 D6](../../../changes/005-skill-best-practices/plan.md#2-decisions-2026-11-07)).

| ID | Check | Rule | Built in |
|---|---|---|---|
| LC-01 | Schema | Frontmatter parses; only spec fields at top level (`name`, `description`, `license`, `compatibility`, `metadata`); our keys under `metadata` as strings (`eos-kind`, `eos-version`, `eos-maturity` (one of the six levels), `eos-origin`, `eos-owner`, `eos-requires`, `eos-profiles`, `eos-bindings`, `eos-review-by`; `eos-deprecated` only at deprecation; `eos-source-sha256` only in a generated install); the name is 1 to 64 characters of lowercase letters, digits and single hyphens, equal to the folder name, with no reserved prefix (`anthropic-`, `claude-`, `cc-plugin-`, `synced`); `skills-ref validate` passes (Agent Skills specification, https://agentskills.io) | 1.3 |
| LC-02 | Description length | Fails above the spec's 1,024 characters; warns above 300, because long descriptions are the kit's main recurring cost. The description starts with "Use when", has one "Do not use when" sentence naming the alternative, and describes no workflow (these three are *candidate* checks under LC-11) | 1.3 |
| LC-03 | Size warnings | Each budget of [context-loading §1](../../architecture/context-loading.md#1-loading-tiers-and-budgets) not restated here: SKILL.md lines (spec) and body tokens by kind, a playbook's S0 load, step, phase or reference file, knowledge entry, overlay `context.md`. All warn | 1.3; SKILL.md lines, body tokens and S0 load in 005 slice 8 (`check.mjs`) |
| LC-04 | Profile budgets | Fail: L0 bootstrap above 1,500 tokens (target 1,200), or the OS-installed L1 listing over its cap. Delivery rules kept in L0 until `playbook-runtime` loads them are a logged exception, reported, not failed ([R2-D4](../../decisions/ADR-0012-plan-decisions.md)) | 1.3 |
| LC-05 | References and links | References one level deep from SKILL.md; every relative link, anchor, referenced path and `Load:` target resolves (declared extension points exempt) | 1.3 |
| LC-06 | Confidential terms | No registered project's confidential term or tracker key prefix in Core (the derived list read from the Vault), by the word and substring passes of slice 0.1a | 1.3 |
| LC-07 | Secrets | No secret in a commit (gitleaks pre-commit hook) | 0.1a |
| LC-08 | Duplicate text | A passage of ≥ 40 words with similarity ≥ 0.6 to one in another canonical file fails (starting values, calibrated on the 1.12 fixtures); a one-line quote citing its source passes ([ssot.md §2](../../architecture/ssot.md#2-referencing-without-duplication)) | 1.12 (R2-D11) |
| LC-09 | Knowledge entries | Required fields ([knowledge-entry.md §2](../knowledge-entry.md#2-frontmatter)); `scope: project` has `project`; `scope: global` has `not_applies_when`; warns on `review_by` in the past (staleness report) | 2.2 |
| LC-10 | Generated files | No hand edit of a generated adapter (hash header, checked by `eos doctor`) | 1.5 |
| LC-11 | Names and descriptions | Name unique across Core, project and Vault scopes; description similarity above 0.8 token-set Jaccard; the description starts with "Use when", has exactly one "Do not use when" sentence, and contains no sequence words (*first, then, finally*) or quality claims (*expert, comprehensive*) | *candidate* |
| LC-12 | Required sections | Skill: `## Inputs`, `## Steps`, `## Output`, `## Done when`. Playbook: the five pieces of the outcome contract and its know-how lines with their conditions (PB-DOD-08) and, for code work, the proof bars in Done when (PB-DOD-11); no phase table, phase file or numbered step is required. No leftover `tmpl:` marker or `{{` | *candidate* |
| LC-13 | Capability names | No product tool names (`Bash`, `Read`, `mcp__…`), harness syntax (`$ARGUMENTS`, slash invocations) or harness-only frontmatter keys in a canonical file; only generated installs carry them (PB-DOD-07) | *candidate* |
| LC-14 | Dependencies | The declared reads (each know-how line's reference, and a "Read on entry" column where a playbook keeps one) and `eos-requires` agree both ways; no cycle; a skill loads no playbook; each reference is named in `SKILL.md` with its condition, never only from another reference; no orphan file; no live component requires a deprecated one; every "contract §n" names a section of the run contract's core or of a shared file that declares it | *candidate*; the contract citations run in 005 slice 4 (`check.mjs` `contract-ref`) |
| LC-15 | Playbook limits and coverage | Each hard limit names its mechanism and each gate what refuses it (PB-DOD-27), each loop its stop (PB-DOD-30), each outcome an eval case (PB-DOD-23) | *candidate* |
| LC-16 | Maturity | Recorded `eos-maturity` supported by result records; `evals/` and `evals/CHANGELOG.md` from `experimental`. Runs only where the Vault is mounted | *candidate* |
| LC-17 | Knowledge history | A `superseded` entry has `superseded_by`; every topic is in the store's `_topics.yaml` | *candidate* |
| LC-18 | Hygiene | No personal data or absolute machine paths in a component or case | *candidate* |
| LC-19 | ID collisions | Two rules or ADRs with the same ID ([ssot.md §4](../../architecture/ssot.md#4-duplicate-and-conflict-detection)) | *candidate* |
| LC-20 | Unlinked overlap | Two knowledge entries in different scopes with the same `topics` and similar titles, and no `derived_from`, `superseded_by` or `[[id]]` link | *candidate* |
| LC-21 | Knowledge links | File name = `id`, at most 60 characters; `id` unique across Core and the Vault; every `[[id]]` resolves in the stores that can see it; a Core entry links no Vault id, and its `derived_from` holds only `vault-ref:` values; a project entry links no other project's entry unless that project is `related` and the linking project's remote policy is no looser than the target's ([knowledge-entry.md §1](../knowledge-entry.md#1-one-entry-one-file-one-idea)) | 2.2b |
| LC-22 | Bindings and overrides | Every key a component names in `eos-bindings` exists in each `project.yaml` whose profiles install it; no `overrides:` entry names an invariant rule ([project-isolation.md §5](../../architecture/project-isolation.md#5-when-projects-differ--the-variance-model)). A key missing at run time is X-INFO, not this check | 3.1 |
| LC-23 | Project boundary (Vault) | Each project's `confidential_terms`, tracker key pattern and entry ids appear only under its own project-keyed paths, under those of a project that lists it as `related` and whose remote policy is no looser, or on the allowlist lines of `.gitignore` and `.ignore` (cleared projects only); no tracked file of a `local-only` project, where local-only is `remote: local-only`, `sensitivity: restricted` or no allowlist line; fails closed without the machine-local term list, whose `<id>\t<kind>\t<value>` rows give each value's project ([stores-and-layout.md](../../architecture/stores-and-layout.md#vault-remote-and-the-project-boundary)). Vault pre-commit and pre-push hooks | 0.1c |
| LC-24 | Description hygiene | The description holds no XML-like tag (`<placeholder>`; the spec forbids tags) and is in the third person (no "I can", "you can") ([best-practices BP-02](../skill-authoring/best-practices.md#discovery)). The tag fails (a spec limit); the person warns | 005 slice 2 (`check.mjs`) |
| LC-25 | Reference contents | A reference, shared, `docs/` or `rules/` file over 100 lines opens with a table of contents within its first 25 lines (BP-11); warns | 005 slice 2 (`check.mjs`); `docs/` and `rules/` in slice 8 |
| LC-26 | Path separators | Every path in a component uses forward slashes (BP-12); warns | 005 slice 2 (`check.mjs`) |
| LC-27 | Date-bound text | No instruction conditioned on a date (`before <date>`, `until <year>`) outside an "Old patterns" section; metadata, code and dated examples are exempt (BP-13); warns | 005 slice 2 (`check.mjs`) |

Lint never reads transcripts and never calls a model. A component that is only lint-green is `draft`.

## 7. Loading and isolation suite

The LL suite is defined once in [context-loading §7](../../architecture/context-loading.md#7-validation--how-we-know-lazy-loading-works). Its cases are gate cases (pass^3; a failure blocks a C1 release). It runs through `eos eval loading` (slice 1.13) and appends to the same JSONL ([formats-and-runner.md](formats-and-runner.md) §2) with `suite: "loading"`, on any change to a profile, bootstrap, routing table, descriptions, `Load:` lines or adapters, on a harness or model upgrade, and weekly.
