# Plan 079: the tests phase states its goal and its boundaries, and every project's kit remembers what a run discovers

Status: drafted on 2026-12-10 and revised three times the same day after the owner's review: first "define the goal and the boundaries, not the how"; then "the final rerun of everything stays, and the memory must serve every run of every project, loaded by progressive disclosure"; then "follow the published memory research and practice, and close the gaps that make the tests slow" ([Memory practice this plan follows](#memory-practice-this-plan-follows)). Waiting for the owner's answers to the [Decisions](#decisions). Size L ([R-DEL-05]): Core slices, one project package for a session opened in the client project ([R-PROJ-01]), and a re-run of the replay eval. Every slice stops and reports ([R-DEL-02]).

**Request** (Portuguese, translated):
- Make the tests run intelligently. Define the objective: an end-to-end test that proves each criterion and, on a front-end task with a Figma file, the design aligned with it. Define the boundaries that keep the run from looping, without prescribing how.
- Fix in batch and rerun only what failed, but at the end rerun everything, so that one change did not break another.
- The memory must be reusable by every run of every project. The e2e kit writes files that later runs load by progressive disclosure, as the context asks, together with the product documents. Decide whether that memory belongs to the ticket or to the project.
- Revise the plan against the published research and practice on agent memory, follow it, and close the gaps that keep the tests slow.

## Why

Source: the blind replay eval of 2026-12-10. The feature-development ticket of 2026-11-10 (two repositories, six ACs) was re-run from its base commits with a frozen ticket, a scrubbed sandbox Vault and the same owner-proxy answers. Arm A ran Core 067923d (before plan 074) and arm B ran Core 487659e (after plan 078). Same model, same machine, one run each. Protocol, scripts and numbers are outside Core, in the eval folder (`C:/Projects/eval-5485/results/`, local only). B was still in its tests phase when this was written, so its numbers are lower bounds.

| | H (real run, 2026-11-10) | A (before 074) | B (after 078) |
|---|---|---|---|
| Working minutes | 144 | 212 | 291+ |
| Cost (USD) | 35.1 | 35.5 | 40.5+ |
| QA subagents | 2 | 1 (+2 judges) | 5 |
| e2e invocations | n/a | 15 | 31+ |
| jest invocations | n/a | 44 | 108+ |
| Review rounds | 1 | 3 | 4 (cap 3) |

**Root cause 1: what a run discovers is not written where the next agent reads it** (confirmed from the transcripts unless marked).

Some of what B's QA learned was needed again later:
- how to start the stack;
- the local BFF's env vars (REDIS_HOST, ROLE_MGR_URL);
- a leaked PORT that sent the dev server to the BFF port;
- `Start-Process` with a redirect hanging the dev server;
- which TEST records hold each inspection origin.

All of it stayed in the agent that learned it, or at best in the run's `work/kit-card.md`. The kit and the project knowledge already have the shape to hold it: area maps in `knowledge/areas/`, and the kit's catalog, recipes and `npm run brief -- <area>` (at most 3k characters per area). But they are written only by the retro at the end of a run. A's retro could not even merge, because the kit's tree held another session's uncommitted changes.

So B's QA, cut into five agents by the 60-call ceiling, re-read and re-checked its way back each time:
- Executor 1 spent all 60 calls standing up the stack and proved no AC.
- Data was hunted through throwaway specs: `data-probe.spec.ts` ran 9 times and `probe-rooms.spec.ts` 7. `qa.md` already forbids both.
- Neither arm reused `specs/regression/jobs/job-drawer.spec.ts` or `pages/jobs.ts`. Corrected on 2026-12-10 (confirmed by running the project kit's `brief`): the brief does print an area's regression specs and page objects, and the catalog lists `job-drawer.spec.ts` under the `jobs/job-drawer` area. The miss is upstream: the run did not resolve the drawer as a touched area, or did not read that area's brief (G3, G7). The brief also names spec files without what they test, so a reuse decision means opening each file (G2, probable).

**Root cause 2: proof ran as the work went, not as one batch at the end.**
- `hk-list.spec.ts` ran 10 times and `job-drawer.spec.ts` 7.
- jest ran 108 times against A's 44 (probable: part of it was the same files at the same SHA).
- Each tests-phase fix to a non-test file opened a review round, four in all.
- Plan 076's `tests.md` §2 widened the proof: a spec per touched flow, a parity spec per touched screen at every state and breakpoint, each run N times green.

**What held:** B used the kit's login, catalog, brief, `api/` modules and runner. Its proof is wider than A's, with design parity measured in the browser and two CSS differences fixed. Whether that caught defects A missed is the blind judge's question, open until B ends.

**Practice that agrees** (`docs/research/practice-watch/2026-12-09.md` and the standards):
- Constrain the deliverables, not the path.
- Keep progress in files and git so a new session does not start over.
- Verification the agent runs itself is the highest-return lever.
- Load knowledge by search of an index, never by browsing (`docs/architecture/context-loading.md`).

## Memory practice this plan follows

Read on 2026-12-10. The sources are listed at the end of this section. Most are 2025–2026 preprints with their own benchmarks, so each one is a reason for a design choice, not a measured promise for this kit. Slice 6 measures the gain here (decision 8).

| Practice | Source | How this plan follows it |
|---|---|---|
| Store what the environment will not tell you again: strategies, tested rules, traps. State a tool reads each turn goes stale and costs context. Indiscriminate logging was the main failure: 413 files earned 1 badge, 9 files earned 4 | Anthropic, *Components of agent memory* (2026-11-06) | The write filter in B5 and in the memory section: the way to find a thing, never the thing itself (a data recipe, never a record id) |
| A memory is a prediction. It holds the rule, how the agent knows it is true, and its traps. A wrong note is read and trusted, even against contrary evidence | Anthropic (same) | Every fact line carries how and when it was proved. An unproven or old fact reaches the agent as a lead, never as a fact (G5) |
| One page per entity, not a shared table. Under concurrent writers a shared table kept 41 of 57 facts; one page per entity kept 57 of 57 | Anthropic (same) | One file per area in the kit, with the catalog generated from those files (G4) |
| Read memory first: prompting the model to read its memory before acting nearly doubled its score. Read just in time, the slice the step needs | Anthropic (same); memory tool docs | B6: the QA agent's first read is the brief of each touched area. The brief is the slice, and the file it names is read only when a step needs it |
| Write progress as you go: the context can be reset at any moment | Anthropic memory tool docs | B5 and the run's kit worktree: a fact is committed when it is learned, not at the retro |
| Update by deltas, never by rewriting the whole context. Whole rewrites collapse it into thinner summaries, and repeated consolidation loses detail | ACE (ICLR 2026); memory-drift and consolidation preprints (2026) | `learn` appends one fact to one area file. Knowledge keeps NOOP/ADD/UPDATE/SUPERSEDE, and nothing rewrites a whole file |
| Reusable routines induced from past runs, built on each other | Agent Workflow Memory (ICML 2025) | Executable memory comes first: capabilities, recipes and page objects, with recipes that call capabilities |
| Consolidate offline, checked against the transcripts as ground truth, not inside the task | Anthropic ("dreaming"); Letta sleep-time compute | The retro merge and `run-audit`, on the owner's request (never scheduled, as the owner decided). The audit checks that the facts a run learned reached the kit |
| Forget on purpose: drop what is not read, cap sizes | Anthropic memory tool docs | `brief -- all` reports each area's unproven and stale facts and its size; a harvest retires them by SUPERSEDE, never by deletion (G8) |
| Simple lexical retrieval matches more elaborate memory hierarchies | Memanto (2026); LoCoMo and LongMemEval results | No embeddings and no database: area keys, globs and the plain-text index. Trigger T1 stays the only upgrade path |
| Explain what memory is for. A narrow mandate ("record only failures") cut the memory gain of a strong model | Anthropic (same) | B5 states the purpose (never discover the same thing twice) and the filter. It does not list the only kinds allowed |
| Measure the gain against a stateless baseline on the same task, by outcome, not by how much was written | Anthropic (same); VibeMemBench (2026) | Arm D of slice 6: same Core, kit at its template, no project memory (decision 8) |

**Gaps this plan closes.** G1 and G2 are from the eval's transcripts and the kit's `brief` output; G3–G10 are from comparing the kit with the practice above (probable until slice 6 measures them).

| Gap | Effect on a run | Fix |
|---|---|---|
| G1. Facts learned stay in the agent that learned them | Five QA agents rediscovered the stack, logins and data | B5, `learn`, the run's kit worktree |
| G2. The brief names the area's spec files but not what they test, and not its capabilities | Reuse means opening each spec; neither arm reused the job-drawer spec or `pages/jobs.ts`, though the drawer area's row lists them | The brief prints each spec's test titles and the capabilities (slice 2b) |
| G3. The area is guessed, not resolved from the change | The QA agent reads the wrong brief, or none, and maps the area again | Each area file declares its code paths and routes; `brief --from-diff <base>` prints the briefs of the touched areas and names unmapped paths (slice 2b) |
| G4. One shared `catalog.md` table and trap list for every area | Concurrent runs conflict on one file; A's retro could not merge; a long table is read to find one row | One file per area under `areas/`, with `catalog.md` generated from them (slice 2b, decision 9) |
| G5. A fact does not say how or when it was proved | A stale trap or recipe is trusted, and its failure is debugged as a product failure | A proof line on each fact: `proved: <date> <run or harvest> by <spec or command>`, or `observed: <date> <run>`. The brief prints the age and marks unproven or old facts as leads |
| G6. Volatile state is written instead of the way to find it | Pinned ids and counts go stale on a shared environment | The write filter: a recipe, query or helper that finds the thing |
| G7. The memory is read late, or never | Calls go to the source and the browser before the kit is opened | B6 read-first, and the audit signal "first reads were not the briefs" |
| G8. Nothing forgets | Facts accumulate, and the brief cuts the newest ones at 3k characters | The staleness report and retirement at the harvest |
| G9. R-LEARN-01 says "a run writes no lessons", and B5 writes facts during the run | Agents follow one and break the other | Decision 7: a fact proved by execution is kit memory, written when learned; a lesson stays with `run-audit` |
| G10. The memory's gain is never measured | No evidence whether the kit pays for its context | Arm D (decision 8) |

Sources:
- [Anthropic: Components of agent memory](https://anthropic.com/engineering/components-of-agent-memory)
- [Claude memory tool docs](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool)
- [Anthropic: context management](https://www.anthropic.com/news/context-management)
- [ACE: Agentic Context Engineering (arXiv 2510.04618)](https://arxiv.org/abs/2510.04618)
- [Agent Workflow Memory (arXiv 2409.07429)](https://arxiv.org/abs/2409.07429)
- [Letta: sleep-time compute](https://letta.com/blog/sleep-time-compute)
- [Memory canonicalization and drift (arXiv 2610.05124)](https://arxiv.org/pdf/2610.05124)
- [Memanto (arXiv 2604.22085)](https://arxiv.org/pdf/2604.22085)
- [VibeMemBench (arXiv 2609.23570)](https://arxiv.org/pdf/2609.23570)
- [Rethinking Memory Mechanisms of Foundation Agents (arXiv 2602.06052)](https://arxiv.org/html/2602.06052v3)

## The tests phase as a contract

**Goal.** At the HEAD that ships:
1. Every acceptance criterion has an end-to-end test that observes its effect as a user sees it, green.
2. On a change to a user-facing UI with a bound design source, the built UI matches it by value and structure on the bound frames (P-DESIGN).
3. The full suite fails nothing the baseline does not.

These are R-PROOF-01's bars, unchanged. How to reach them is the agent's choice.

**Boundaries.** Each is an outcome limit with its reason. None is a count to hit or a tool that refuses a call.
- **B1. Prove at the end, not along the way.** The e2e and parity set first runs on the candidate HEAD, after build and review. During build, only the unit and integration tests of the touched files run (EFF-08).
- **B2. Fix in batch, rerun what failed.** All failures of a batch are triaged and fixed together. Then only the failed specs rerun, plus the specs whose area the fixes reach. A spec that fails and then passes with no change is recorded as flaky, never retried in a loop.
- **B3. The final batch reruns everything.** After the last fix, at the shipping HEAD, the whole proof runs once more:
  - every e2e and parity spec of the run;
  - the kit's regression specs of the touched areas;
  - the full suite.

  This is the proof that one fix did not break another, and it is the only run the AC matrix cites. A red in it opens a new fix cycle.
- **B4. Two fix cycles, then ask.** A failure that survives two fix cycles goes to the owner with what was tried ([R-TEST-03], [R-ASK-01]).
- **B5. Never discover the same thing twice.** The first time a run learns a fact of the environment, it is written to the kit as a capability, recipe, page object or trap before it is used again:
  - how to start or stop the stack;
  - a login;
  - where data of a kind lives;
  - a locator or a navigation path.

  A new agent or a new run starts from the kit, never from scratch. A gap in the kit is fixed in the kit, never worked around inside one ticket's spec.

  What is worth writing is what the environment will not tell the next agent again: the way to reach a thing, never its current value. A data recipe or query goes in, never a record id or a count. A command that prints a state goes in, never the state. Each fact says how and when it was proved.
- **B6. Read the memory first, reuse before writing.** The first thing an agent of the tests phase reads is the brief of each area the change touches, resolved from the diff (`brief --from-diff <base>`), before the source or the browser. A ticket spec imports and extends what the kit has; it never re-implements a login, a navigation or a data lookup the kit holds.
- **B7. Explore only what the kit does not know.** Live exploration in the browser tool is for screens and states the kit lacks, once, codified at once. Data is never hunted through specs. What the kit and the project's data recipes cannot find is a gap.

Time is bounded by rules that already exist and nothing new: the run stops at 1.5× its estimate ([R-DEL-02]), and B4 bounds the fix loop. The 60-call ceiling stays as context hygiene. With B5 a fresh agent starts from the kit, so a hand-over costs a few calls instead of a rediscovery.

The audit (slice 4) reports signals and enforces no caps: specs rerun at an unchanged SHA, probe specs, stack or login work by an agent other than the first, facts learned that never reached the kit, an agent whose first reads were not the area briefs, jest runs before the candidate HEAD, and tests-phase review rounds. They feed the run's retro and the next eval.

## The memory: where it lives and how a run loads it

**It belongs to the project, filed by area. The ticket only holds the work in flight.** Reasons:
- The same areas recur across tickets. In this project's history alone, the housekeeping list, the drawer and the timeline were touched by this ticket, by an earlier ticket of the same epic and by the later chip-padding fix.
- What makes a test cheap is a fact about the system: its stack, logins, data, screens and traps. That is not a fact about one ticket.
- Memory filed by ticket would be found only by a run of that ticket. Filed by area, it is found by every run that touches the area.

| Level | What it holds | Lifetime |
|---|---|---|
| Project kit (`<vault>/projects/<id>/e2e-kit/`) | Procedural, executable memory: the stack capability, login, data recipes, page objects, the areas' regression specs. One file per area (`areas/<tag>.md`) holds the area's routes, code paths, identities, data rows and traps; `catalog.md` is generated from those files | Permanent, kept by running it |
| Project knowledge (`knowledge/areas/area-*.md`, `INDEX.md`) | Semantic, product memory: what an area does, its rules, flows and roles, and where its code lives | Permanent, corrected when wrong |
| Run (`tickets/<key>/runs/<run>/` and the run's kit worktree) | Working memory: state, ledger, the ticket's specs, and the facts learned in this run, committed to the run's kit worktree until the retro merges them | The ticket. Its specs move to the area's regression specs after the merge |
| Run history (run notes through `log.mjs brief`, transcripts) | Episodic memory: what earlier runs did and left | Read on a ticket, PR or plan request, and by the offline audit; never loaded by the tests phase |

**Executable memory comes first.** A spec, a page object or a stack script proves itself each time it runs, and a red marks it stale. A prose note does not. So a fact goes into the kit as code wherever it can, and into prose only when it cannot.

**Every fact says how it is known.** A prose line in an area file (a trap, a data row, a route) ends with its proof: `proved: <date> <run or harvest> by <spec or command>`, or `observed: <date> <run>` when nothing ran it. The brief prints the age. A fact that is only observed, older than the kit's freshness window (90 days by default) or cited by a spec that is now red reaches the agent marked `lead`: a claim to check, never a cause to build on. This is the kit's form of the knowledge standard's `status` and `sources`.

**What is worth remembering.** B5's filter: what the environment will not tell the next agent again. The way to reach a thing goes in (a capability, a recipe, a query, a command), never its current value (a record id, a count, a port that a command prints). It is written as one appended line or one new file, never as a rewrite of a file.

**Found from the change, not guessed.** Each area file declares the code paths (globs) and routes it covers. `npm run brief -- --from-diff <base>` maps the change's files to areas and prints their briefs. A changed path that no area claims is printed as `unmapped`, and the run searches the knowledge `INDEX.md` for it. The retro adds the path to the area the run found it belongs to.

**Progressive disclosure, the same in every run and every project.** A run loads in this order and stops when it has what it needs:
1. The touched areas, from `brief --from-diff`, or from the ticket's routes when there is no diff yet; then the knowledge `INDEX.md`, searched, never browsed.
2. The brief of each touched area, at most 3k characters. Besides the specs, page objects and product map link it prints today, it gains each spec's test titles, the area's capabilities (stack included) and each fact's age.
3. The one recipe, page object or product map the step needs.
4. The code.

The QA brief names the touched areas, never the files to read. The QA agent reads the brief of each area first.

**Forgetting.** `npm run brief -- all` reports, per area, its size against the 3k limit, its lead facts and the traps whose spec or page object no longer exists. A harvest retires them by superseding the line (it keeps it under a Retired heading with the date), never by deleting it. Nothing is retired automatically.

**Offline consolidation.** The retro merge and `run-audit` are the offline pass. They check the run's learned facts against its records, never against the agent's summary, and run on the owner's request, never on a schedule.

**Written when learned, merged once.**
- Each run works in its own worktree of the kit's local repository, so a fact learned is committed there at once and every later agent of the same run reads it.
- The retro merges that worktree into the kit at the end of the run, rebasing over other runs' commits. That replaces today's single write at the retro, which failed when another session held the kit's tree.

**Every project.** The stack capability's contract, the area files with their code paths and proof lines, the generated catalog, the richer brief with `--from-diff` and the staleness report, and the kit-worktree write path go into the kit template in Core (`playbooks/e2e-kit/assets/kit-template/`):
- A project gets them at its next `/e2e-kit` build or upgrade.
- A project with no kit gets one at its first run that tests a UI, as today.

The only project fact is each project's own stack command and data recipes, written by its first run.

## Decisions

The owner answers before slice 1. Recommendations come first.

**Answered on 2026-12-10:** the owner said "go ahead and implement every slice; no eval at the end". Decisions 1 to 7 and 9 take option A, as recommended. Decision 8 and slice 6 are dropped with the eval, so arm D does not run and the memory's gain stays unmeasured (G10 open). Done when is rewritten without the eval (below).

1. **Where the contract lives.** (A) In `_shared/qa.md`, as the goal and B1–B7, cited by `references/tests.md` of the playbooks that test and by the QA brief, each boundary with its source. (B) As a Core rule in `rules/delivery.md`. Recommend A: it is the tests phase's outcome contract, and [R-SSOT-01] keeps it in one place.
2. **The memory's level.** (A) Project, filed by area, with the run holding only work in flight (the section above). (B) Ticket. Recommend A, for the three reasons above.
3. **The green count.** `verify.mjs` runs each listed spec N times green (`shared/ac-verify.md` §1a). (A) Green once in the final batch (B3), with a rerun only for a spec that failed and then passed with no change. (B) Keep N runs per spec. Recommend A: flakiness is caught when it shows, and the final batch is not multiplied by N.
4. **P-DESIGN scope** (a proof bar of [R-PROOF-01], the owner's to change). (A) Parity on the bound frames, at the states and widths those frames show, with the touched areas' regression specs guarding the rest. (B) Keep a parity spec per touched screen at every state and breakpoint. Recommend A: the bar stays "matches the design source", measured where the design says something.
5. **Tests-phase fixes and review.** (A) One review round over all of a fix cycle's fixes together, not one round per fix, and the tests phase never takes the review past its cap. (B) Keep a round per non-test fix. Recommend A: it follows B2.
6. **The QA ceiling** ([R-AGT-02], the owner's rule). (A) At the ceiling the main thread continues the same agent by its ID while its context allows, and starts a fresh one from the kit and the state file otherwise. (B) Keep a fresh agent per ceiling, relying on B5 to make it cheap. Recommend A for now, and revisit after the eval of slice 6.
7. **Fact or lesson** ([R-LEARN-01], a Core rule, the owner's to change; G9). (A) Reword it: "A run writes no lessons. A fact it proved by execution (a stack command, a login, a data recipe, a locator, a trap with the locator that worked) is kit memory, committed to the run's kit worktree when learned (`_shared/knowledge.md`)." The same sentence goes into `knowledge-lifecycle.md` §2 and `dod.md`. (B) Keep the rule as it is and treat B5's writes as the retro's, done early. Recommend A: B would leave a rule and a boundary that read as contradicting each other, and the practice says to write progress as it is learned.
8. **Measure the memory's gain** (G10). (A) Slice 6 runs a second arm, D, after C: the same Core, with the project's kit reset to the template and no area files or knowledge, so C against D is the memory's gain. About 3 h unattended, run after C, never beside it (the machine's memory). (B) Arm C only. Recommend A: the practice measures memory against a stateless baseline, and without D a better C could come from the contract alone.
9. **One file per area** (G4). (A) The kit's areas, data rows and traps move into `areas/<tag>.md`, and `catalog.md` becomes a generated index, one line per area. (B) Keep the single `catalog.md`, rely on the run worktree and the rebase for concurrency. Recommend A: under concurrent writers a shared table loses facts, the retro already failed on it, and the brief becomes a read of one file instead of a parse of a table.

## Slices

1. **Core text (Markdown, one review round).** About 12 files, 55 min.
   - The tests contract (goal, B1–B7) in `_shared/qa.md`.
   - Per decision 7: [R-LEARN-01] in `rules/core.md`, `knowledge-lifecycle.md` §2 and `_shared/dod.md`.
   - The practice table above as a research note under `docs/research/`, which `_shared/knowledge.md` cites for its reasons, so the plan is not the only home of the sources.
   - `feature-development/references/tests.md` as that contract's application: the first batch, the fix cycles, the final batch, and decisions 3 to 5. Method lines become defaults with their reason or go.
   - The lines of bug-resolution and ticket-tester that cite it.
   - The QA brief, which names the touched areas and points to their briefs.
   - The memory section above, in `_shared/knowledge.md`, as the one home for where test memory lives and how it is loaded.
   - `_shared/subagents.md` per decision 6.
2. **The kit template: what the kit remembers (tools and tests).** Offline unit tests with fakes. Two slices of the same template, each stopping and reporting ([R-DEL-01]).
   - **2a. Written when learned.** About 10 files, 2 h.
     - In `playbooks/e2e-kit/assets/kit-template/`, a `stack` capability contract (`scripts/stack.mjs up|down|status`): hidden processes, readiness by URL, PIDs in a state file, teardown by PID, env from the project's files.
     - A `learn` script that appends one fact, with its proof line, to its area's file in the run's kit worktree and commits it. It refuses a line without a proof line, and it never rewrites a file.
     - The retro's merge of the run's kit worktree with a rebase.
     - `references/harvest.md` and `retro.md` hold B5 and its write filter.
   - **2b. Found from the change, one file per area.** About 10 files, 1 h 45 min.
     - `areas/<tag>.md` in the template, with routes, code paths (globs), identities, data rows and traps, each line with its proof line. `catalog.md` is generated from those files, and `npm run check` fails when it is stale.
     - `brief` reads the area file. To the specs, page objects and product map it already prints, it adds each spec's test titles, the area's capabilities, and each fact's age with `lead` marks.
     - `brief --from-diff <base>` maps changed files to areas by their globs, and lists unmapped paths.
     - `brief -- all` reports each area's size, lead facts and dangling traps.
     - `references/retro.md`: the retro adds unmapped paths to their area, and supersedes the lines a run proved wrong.
3. **verify.mjs: batches (tool and tests).** About 4 files, 60 min.
   - `checks` runs the listed specs once as a batch and reports every failure.
   - `--only-failed` reruns the failed ones plus those a given diff reaches.
   - `--final` runs every listed spec, the touched areas' regression specs and the suite, and is the run the AC matrix cites.
   - The green count per decision 3.
4. **The audit signals (read-only tool and tests).** About 5 files, 45 min.
   - `run-audit` and `log.mjs digest` report the signals of the contract section.
   - Checked on this eval's transcripts: it must show B's rediscovery and reruns, and A's single QA agent.
   - Two new signals: an agent whose first reads were not the briefs of the touched areas, and a fact in the run's records (kit card, report, state file) with no line in the kit worktree.
5. **Project package P1 (a session opened in the client project's front-end repository, [R-PROJ-01]).** About 75 min.
   - Upgrade the project's kit to the new template.
   - Per decision 9, split the project's `catalog.md` into area files with the template's migration script. It moves each row and trap line unchanged, and a check proves every line landed in exactly one file ([R-EDIT-01]). Existing lines get `observed: <their date> <their run>` until a run proves them.
   - Code paths for the areas this ticket touched (housekeeping list, job drawer, timeline), from the ticket's diff.
   - Write the project's `stack.config.json` from this eval's kit card (`work/kit-card.md` of arm B's run): BFF from `dist` with REDIS_HOST, ROLE_MGR_URL and PUBSUB off; the front end started by its workspace's start target, without PORT; ports 3000 and 4000.
   - Add a data recipe for inspections by origin.
   - Harvest B's ticket specs into the housekeeping and jobs areas' regression specs on `pages/jobs.ts`, now that dev holds the feature.
6. ~~Re-run the replay eval.~~ Dropped by the owner on 2026-12-10 ("no eval at the end"). The eval stays the way to measure this plan later: arm C on Core after slices 1–4 and the kit after P1, and arm D on the kit at its template.

## Done when

Rewritten on 2026-12-10 when the owner dropped the eval.
1. Core holds the contract and the memory: B1–B7 in `_shared/qa.md`; the memory section, with its write filter, proof lines, area resolution and forgetting, in `_shared/knowledge.md`; R-LEARN-01 per decision 7; the research note; and the playbook lines that cite them. `doc-audit/check.mjs` and the playbook budget tests pass.
2. The kit template remembers, each part with offline unit tests that fail without it: `stack`, `learn`, the retro's worktree merge, area files with code paths and proof lines, the generated catalog, `brief --from-diff`, `brief -- all`, and the catalog migration script.
3. `verify.mjs` runs batches (`checks`, `--only-failed`, `--final`) with the green count of decision 3, and the audit reports the contract's signals, the two new ones included. Their tests pass and the eval's transcripts show B's rediscovery and reruns.
4. At the shipping HEAD the full offline suite fails nothing the baseline (487659e) does not, and each slice's independent review leaves no Critical or High open. P1 runs in a session opened in the client project ([R-PROJ-01]), from a brief this plan leaves.

## Out of scope

- Plan and map quality: both arms missed the drawer header (`JobStatusCard`) until QA found it. That is a separate delivery, from the judge's result.
- The plan-gate stall in B: six owner-decides items, and a build held for half the plan. It goes to the eval report first.
- The bound lint command that lints `.scss`, `.json` and `.graphql` and fails (project.yaml `test_cmd`, plan 075 P1). It is a project fix in P1 only if the owner adds it.
- Other projects' kits. They take the new template at their next `/e2e-kit` run; none is upgraded here.
- Splitting the project map `environment.md` (35 KB, one file) by section. It has the same shared-file shape as the catalog, but Core tools and every playbook read it, so it is its own delivery after this plan's eval shows whether the area split paid.
- Embeddings, a vector store or a memory service. No trigger of `knowledge-lifecycle.md` §6 has fired.

## Log

- 2026-12-10: first draft with eight count-capped prohibitions (N1–N8).
- 2026-12-10: revised to a goal, six boundaries and audit signals without caps, because counts prescribe the path.
- 2026-12-10: revised again with the owner's two points: the final batch reruns everything (B3), and the memory is the project's, filed by area, loaded by progressive disclosure and written when learned, for every project through the kit template.
- 2026-12-10: revised a third time against the published memory practice (section Memory practice this plan follows): the write filter and read-first in B5 and B6; proof lines, one file per area, area resolution from the diff, forgetting and offline consolidation in the memory section; decisions 7 to 9; slice 2 cut into 2a and 2b; arm D in slice 6.
- 2026-12-10: arm B ended `partial` (X-BUDGET fired at 284 of 178 estimated minutes; the owner proxy extended). Final numbers: 363 working minutes, 48.3 USD, 1341 tool calls, 19 dispatches, 5 QA agents, 6 review rounds (cap 3), 31 e2e invocations, 119 jest calls. A for comparison: 212 minutes, 35.5 USD, 831 tool calls. Leak audit of B: 4 hits, all the word "push" in brief text, no access. The final verification failed five times on tooling, not code (see B's report, Rework).
- 2026-12-10: blind Opus judge over the three diffs, labelled at random, with the ticket and the known-defect list K1–K9: B 8/10 (ACs 5 met, 2 partial; 4 of 9 K present; realtime path right end to end), A 6/10 (4 met, 3 partial; 5 K; Timeline chip without origin colour, realtime shows Manual until refetch), H 4/10 (1 met, 6 partial; 9 K). Caveat: K1–K9 were taken from H's own review, so H scores all nine by construction; A against B is the fair comparison. Reading: the plan-076/078 proof bought quality (B is the only realtime-correct and best-tested diff); this plan keeps that bar and targets the cost of reaching it.
- 2026-12-10: built, after the owner's "go ahead, every slice, no eval". Slices 2, 3 and 4 were built in parallel worktrees, slice 1 on the integration branch `plan-079`. Each had its own independent review: slice 2 closed in 3 of 5 rounds, slice 3 in 4 of 5, slice 4 in 3 of 5 and slice 1 in 3 of 5. Slice 3's round 2 was worse than round 1 (2 High against 1), and the owner chose a third round. No Critical or High is open. Known limits:
  - Any change to the tree clears a flaky flag; the review of a flaky-clearing fix covers that (`shared/qa.md` B2).
  - Whether `maxTurns` counts across a continued subagent is not verified.
  - Two tests were written after their code: slice 3's first commit, and slice 2's duplicate-refusal test. Slice 3's code was checked by breaking it on purpose.
  - Integration found and fixed one mismatch between slices 3 and 4: the batch record's `specs` is keyed by path.

  P1 is left as `p1-brief.md`, for a session opened in the client project.
