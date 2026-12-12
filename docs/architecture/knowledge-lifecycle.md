# Knowledge lifecycle and continuous learning

> Load this when a task ends and you decide what to keep, when you triage the inbox, when you promote a learning, or when you review knowledge health. Entry format is in [../standards/knowledge-entry.md](../standards/knowledge-entry.md); scopes in [project-isolation.md](project-isolation.md).

## 1. The learning cycle, mapped to mechanisms
Identify the project (`eos which` via SessionStart) and find resources by the retrieval protocol ([context-loading §3](context-loading.md#3-selection-protocol-part-of-the-l0-bootstrap)); execute and validate by the playbook's gates; then identify learnings at the **learning gate** (§2). Record each in the right scope by the decision table (§3), with search-before-write and one consolidation operation (NOOP/ADD/UPDATE/SUPERSEDE; conflicts supersede). Generalisations go to the promotion queue (§4), the owner decides in the weekly triage, and provenance is kept in `sources`, `derived_from`, `promoted_to` and `log.md`.

## 2. The learning gate
**The run note** ([R-LEARN-01](../../rules/core.md); plan 076 moved its detail here from the always-loaded rule). A run writes no lessons. A fact it proved by execution (a stack command, a login, a data recipe, a locator, a trap with the locator that worked) is not a lesson but kit memory, committed to the run's kit worktree when learned, as [`playbooks/_shared/knowledge.md` §11](../../playbooks/_shared/knowledge.md) says (plan 079, decision 7). At the end of a delivery or playbook run (not a one-line question), write the run note: `node "$EOS_CORE/tools/run-log/log.mjs" note --subject <ticket or plan-NNN> --result ok|partial|fail|abandoned --title "<the work, in a few words>" --did "<what it achieved>" --left "<what remains>" --wrong "<what went wrong>"`, plus `--candidate "<what, evidence ID>"` when a gate failed, a deviation was taken, the owner corrected the run or the Kit retro found a gap in Core's kit. Lessons, failure categories and cases come from `run-audit`, against the project's `taxonomy.md`; a lesson reaches `learnings/` or the promotion queue only as a pointer to a case or a check, on the owner's decision. Any other session that commits, opens a PR or posts on a ticket, PR or plan writes that note too before its hand-back, so the next session knows what is left; a scheduled job and an evaluation run write none, and a session that only reads needs none until the owner closes it. `partial` means a slice stopped with work left; when the owner says the session is closed, write the note then (`abandoned` if work is left, else `ok`): the cockpit takes that note as the session's end. Since plan 056 the steps below run in `run-audit`, on the owner's decision, never inside a run.

The last step of every playbook, and the end of any non-playbook session in which something surprised you or the agent:
1. List at most **three** candidates. A candidate passes only if *a future session would go wrong or waste time without it* and it is not already stated in a rule, skill or entry (search first).
2. Classify each with the decision table.
3. Write it with exactly one consolidation operation and log it.
4. Record the outcome (including "nothing worth keeping") in the run state.

## 3. Decision table — where a learning goes
| Outcome | When |
|---|---|
| **Discard** | Fails the "would go wrong without it" test; restates model knowledge; already captured. |
| **Session only** | True only for this delivery (a temporary environment state, a branch name). Lives in run state and dies with it. |
| **Project learning** | True for this project's code, data, services, team or environment. Default for anything non-trivial. |
| **Team knowledge** | The team would benefit and it is not personal: propose to the project repo through its normal process. |
| **Global knowledge** | Observed in ≥2 projects, or generic by nature, and sanitisable — via promotion (§4) only. |
| **Rule** | An imperative that must always hold, ≥3 independent observations or one costly incident; C0 proposal. |
| **Skill** | A method that recurs (≥3 times) and evals show the model does worse without it; new or extended skill (C1/C2). |
| **Playbook change** | A step, gate or branch was missing or wrong in a process; change note on the playbook (C1). |
| **ADR** | A deliberate choice between alternatives with lasting consequences ([governance.md](governance.md)). |

## 4. Promotion (project → global)
Canonical process; other documents link here.
1. **Candidate.** The learning gate or the weekly triage flags an entry (≥2 projects, generic claim, or owner request).
2. **Proposal.** A file in Vault `projects/<id>/promotions/` (it moves to the shared `promotions/` only after step 3 passes) with the generalised claim rewritten from scratch, `applies_when`, `not_applies_when`, evidence by reference only, and the sanitisation checklist.
3. **Confidentiality scan.** `eos promote --check` scans for every registered project's `confidential_terms`, hostnames, URLs, ticket keys, identifiers, personal data and code longer than two lines. Any hit blocks. `restricted` projects never promote.
4. **Review.** The owner approves, edits or rejects; a reviewer agent may assess generality first.
5. **Publish.** A new Core entry (C1) with `derived_from` set to **opaque Vault references** (`vault-ref:<hash>`), so Core never names the client; the origin gets `promoted_to` and `status: promoted`.
6. **Trace.** `eos trace <id>` resolves both directions on a machine that has the Vault.

The global entry is its own canonical source (rewritten, not copied), so SSOT holds: the project entry keeps its project-specific evidence, the global entry keeps the generic claim, and they are linked.

## 5. Keeping the base healthy
| Problem | Prevention |
|---|---|
| Redundant memories | Search-before-write, consolidation operations, near-duplicate lint ([ssot.md](ssot.md)). |
| Low-value learnings | The gate test, the three-candidate cap, the owner's drop of a card. The lessons inbox is archived input to run-audit (plan 060 D3), not triaged. |
| Stale information | `review_by` (default 6 months), `valid_to` on invalidation, monthly staleness report. |
| Conflicting knowledge | `SUPERSEDE` instead of overwrite; conflict lint; runtime precedence ([ssot.md §5](ssot.md#5-precedence-when-sources-disagree-at-runtime)). |
| Wrong promotions | Owner approval, `not_applies_when`, ≥2 observations, scan. |
| Uncontrolled growth | The lessons inbox is archived input to run-audit (plan 060 D3), not triaged weekly; `context.md` ≤ 1,500 tokens; entries never read in 12 months are retirement candidates (read counts are extracted into `metrics/` when a run is archived, and the raw transcript is then deleted from the run folder; `restricted` projects never copy raw transcripts); monthly size report per scope. |
| Disconnected knowledge | `[[id]]` links written at write time, since search-before-write already finds the neighbours ([../standards/knowledge-entry.md §1](../standards/knowledge-entry.md#1-one-entry-one-file-one-idea)); the monthly report lists orphans (no link in or out, from `dist/graph.json`) as link, merge or retire candidates. |

**Harness auto-memory** (Claude Code `MEMORY.md` and its files) is treated as an inbox. It stays machine-local and never syncs through the Vault, because the harness writes it without the learning gate's redaction. The weekly triage reads `~/.claude/projects/*/memory/`, migrates entries into Vault learnings with the full schema, and keeps the `MEMORY.md` index to ≤ 40 pointer lines. Slice 0.7 checks whether one repository's worktrees share one memory folder; slice 2.7 is built only if they do not. The baseline is ~4,800 tokens loaded every session (Vault os-plan/research/current-kit-inventory.md); the target is ≤ 800 (L0-memory in [context-loading.md §1](context-loading.md#1-loading-tiers-and-budgets)).

## 6. Upgrade triggers (no database until one fires)
**T1** (the one trigger in use): add a local lexical index (BM25 with a CLI) when a searchable scope exceeds 300 entries, or agents read more than 5 entries per typical query, or the miss rate passes 15% on a 30-query retrieval eval. Slice 2.10 measures it ([../roadmap/phase-2-knowledge-layer.md](../roadmap/phase-2-knowledge-layer.md)). The other upgrades (semantic search, a managed index, a graph store, automated extraction) wait for measured evidence and have no slice. An upgrade that does not cut the miss rate by ≥ 5 points or tokens per task by ≥ 20% within 4 weeks is removed; Markdown stays canonical, so removal is free.

## 7. Session scan — counting patterns across sessions
The learning gate sees one session. The thresholds that create components ("a skill recurs ≥ 3 times", "a rule needs ≥ 3 observations", §3 and [taxonomy.md](taxonomy.md)) need a count across sessions. `eos scan` keeps that count. It runs weekly, before the triage, over the harness transcripts written since the last scan. It proposes; it never creates a component.

1. **Extract (script, no model).** Most user-role records in a transcript are not the owner's words, so the extractor keeps only user records with typed text. It drops tool results, meta records, compaction summaries, slash-command and skill bodies, system reminders, hook output and every subagent transcript. It never keeps the agent's text or file contents. An error becomes a hashed signature: the tool, the exit code, and the first line with paths, numbers and quoted strings replaced. Prompts are kept across weeks only as MinHash signatures, never as text. The extract itself stays in memory, or in a git-ignored temporary folder deleted when the run ends.
2. **Resolve the project per turn**, from the paths in the turn's Edit, Write and Bash tool inputs, through `eos which`, and not from the session's folder. A session that touches C counts for C only. Turns in unregistered repositories are dropped.
3. **Count signals (script).** The unit is a distinct session; for a rule candidate it is a distinct ticket.

   | Signal | Candidate |
   |---|---|
   | A user interrupt or a rejected tool use, with the owner's next prompt | Rule (a correction) |
   | A long prompt whose signature matches earlier sessions' | Playbook or skill: a retyped procedure |
   | An environment fact the owner supplies that matches a map or binding key, or recurs in ≥ 2 sessions | A line in `environment.md` or a binding |
   | The same error signature across sessions, minus a stop-list of harness errors (edit target not found, file not read first, hook denials) | Learning |
   | A component activated, or a procedure retyped although a component covers it | Usage count; a routing or description failure |
4. **Match against what exists.** A signal that a rule, skill or entry already covers is not a new component. It becomes an *adherence* card (the rule is not working: reword it or enforce it with a hook) or a *routing* card (the playbook exists but did not load).
5. **Write cards** with one subagent on the default tier **per project**, input ≤ 25k tokens, skipping projects whose `egress` excludes `model`. Each run writes at most ten cards per project, each with its kind, evidence (session IDs and count), proposed home (Core, Vault or project repository) and threshold status ("2 of 3 sessions: wait"). A card quotes no prompt text. Cards go to Vault `projects/<id>/candidates/<date>.md`, and cards from personal repositories go to the git-ignored `inbox/candidates/`. Counts go to `projects/<id>/metrics/patterns/counts.<machine>.jsonl`, one file per machine, so two machines never conflict. The scan cursor is machine-local (`local/`), and the scan warns when the oldest unscanned transcript nears the harness's retention limit (30 days by default, `cleanupPeriodDays`).
6. **Decide.** In the weekly triage ([governance.md](governance.md#review-cadence)) the owner takes the ten highest-ranked cards across projects (count, then threshold status) and accepts, waits on or drops each; the others stay in their cards file for the next week. An accepted card follows the change class of what it creates.

Cost: the script stages spend no model tokens; the card stage ≈ 25k tokens per active project a week (≈ 100k for four). Built in roadmap slices 2.11a and 2.11b on the transcript parser of slice 1.10; the golden fixture copies a real transcript's shape with every record type above.
