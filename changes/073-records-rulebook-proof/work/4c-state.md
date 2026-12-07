# Slice 4c state (ceiling at 60 calls)

Branch `plan073-s4c`, worktree `.claude/worktrees/plan073-s4c`.

## Done

- `tools/playbooks/one-rulebook.test.mjs`: SCOPE gains the 4c folders and `agents/eos-*.md`; red first (19 `dup-sentence` findings), green after.
- KEEP added (dup-sentence): `agents/eos-executor.md` and `eos-investigator.md` (each is its subagent's whole system prompt); e2e-kit `references/api-kit.md` and `assets/kit-template/docs/capabilities/api.md` (the template is copied into the project's kit); product-ticket `tracker-jira.md` and `tracker-clickup.md` (a run reads only the bound one).
- Citations instead of restatements: cron (S0 gates line, R-OUT-01 job clause), housekeeping and alert-resolution (S0 gates line), product (S0 gates line, phase-file boilerplate, run note, progress line, context exit, blocker exit; `orchestration.md` return and stop; `p3-build.md` step 13; `plan-sheet.md` stop), run-audit and doc-audit (hyper line, phase-file boilerplate, X-BUDGET exit, Finish DoD line; doc-audit Finish closing message now cites `sheets.md` Labels), e2e-kit (`SKILL.md` Done-when hand-back line and Kit retro pointer, `retro.md` Who).
- Contradictions fixed: `agents/eos-reviewer.md` ceiling report now starts with `ceiling` (run contract §4b); product context threshold 100k (SKILL) vs 200k (p3-build) vs each slice end (orchestration) now all cite R-CTX-01; product `s0-start.md` pointed at run-contract §5, which moved to `shared/gates.md`.

## EFF scan of the reference and asset files (second agent)

Read: every reference and asset file of alert-resolution, doc-audit, e2e-kit (references and template docs whole; template code by its comments), product, product-ticket and run-audit. cron, housekeeping, product-html and start-work hold only `SKILL.md`, done before.

Cut, one record one reader:
- doc-audit and run-audit `assets/findings-sheet.md`, doc-audit `references/example-findings-sheet.md`: the Facts paragraph "Every line of this sheet that states a fact ends with its label" was printed into every sheet for the owner, who has no use for it; the writer reads it in P3 (doc-audit step 10, run-audit step 8) and `shared/sheets.md` §7 Labels, which also covers `none` lines and answer lines; the template's `{label}` placeholders and `--check` gate it as before.
- product `p1-define.md` step 4: the walking-skeleton scoping, the `planned` map lines, the 4-PRD cut and the grouping question restated `references/prd.md` §1 (At scale), read at the same phase start: now a citation, keeping the buyer example. Step 6: the question rounds restated `prd.md` §4: now a citation.
- product `p3-build.md` step 12: the five escalation conditions restated `references/orchestration.md` §4 and the width restated §3, both read at the same phase start: now citations; which escalation reruns and which replans stays in the step.

Kept, with their reader (17):
1. product-ticket quality gate item 2 (re-verify pointers at Check): Recon records nothing, so this is the only grounded proof; one call.
2. product-ticket quality-gate items that restate `ticket-schema.md`: the reviewer is given only the list.
3. product-ticket tracker read-back after publish: the owner gets any loss.
4. doc-audit example sheet read before the first sheet of a session: one read that saves label-check retries (EFF-05, EFF-17).
5. doc-audit `evidence/p1-command.txt`: E-P1 cites it, written in the checker's call.
6. doc-audit working-tree term check: confidentiality.
7. doc-audit P4 bullets citing R-GIT-01, R-OUT-01, R-SAFE-01: safety.
8. doc-audit and run-audit fresh-context reviewer passes: proof strength.
9. run-audit `work/core-status-s0.txt`: DOD-3 reads it.
10. run-audit judge brief files: run contract §4.
11. e2e-kit `architecture.md` §2 layout table: `e2e-kit-skill.test.mjs` requires every template file named there or in SKILL.md, and `build` reads it.
12. e2e-kit `api-kit.md` §4 and `references/catalog.md` beside the template docs: the template is copied into each project's kit (KEEP before).
13. e2e-kit `retro.md` (no-yes clause, gates, report line plus harvest-log line): the Kit retro stays whole; the report line is the owner's, the log line the kit's evidence.
14. e2e-kit `ui-traps.md` headless line: R-OPS-03.
15. alert-resolution references: each rule feeds the tool's `act` or an owner's yes.
16. product `orchestration.md` vendor evidence: read at plan review, no call cost.
17. e2e-kit template code comments: documentation of the code itself.

Contradictions: none new in the references (p3-build's escalation and orchestration §4 agree once cited).

KB per folder after (all files; HEAD before in brackets): alert-resolution 16.0 (16.0), cron 7.0 (7.0), doc-audit 38.3 (38.6), e2e-kit 182.6, md 94.6 (182.6), housekeeping 11.4 (11.4), product 57.4 (58.0), product-html 3.1 (3.1), product-ticket 25.9 (25.9), run-audit 30.7 (30.8), start-work 5.1 (5.1).

Tests: `node --test tools/playbooks/*.test.mjs` 371 pass, 0 fail; `term-check --repo .` exit 0; no test pinned the cut wording.

Full suite (`node --test "tools/**/*.test.mjs"`, at a46eb82): 2649 of 2652 pass. Fails: the known windowsHide test, and `tools/install-skill.test.mjs` "keeps the v0 contract", which pins `Read shared/gates.md first` in S0. Slice 4c's first commit had cut that line from alert-resolution, cron, housekeeping and product as a dup-sentence. Fixed: each S0 now says only "Read `shared/gates.md` first." (product: then its s0-start file), a pointer under the 60-character dup threshold, so both tests hold and neither is loosened. Bug-resolution's S0 failed the same check; fixed on main by b8534e5 (`p0-start.md` step 0), and `install-skill.test.mjs` passes 17 of 17 at the rebased branch. Review of 4b+4c (round 1): no Critical or High; the Medium (feature-development continued past a failed `validate`) and three Lows fixed in the round 1 commit.

## Left

- No RULES fingerprint added: the candidates also match 4b's files (ticket-tester hyper and 200k lines).
