# Skill audit after plans 099-103 (2026-12-18, read-only, 3 Opus auditors)

Labels: confirmed = seen in today's code/text, Vault records or measured; probable = cost estimated from text.
No field run exists yet on the current playbooks; costs of delivery/product/review skills are from text unless noted.

## A. Reruns of the same thing at the same state (the verify.mjs family, EFF-49/EFF-40)
1. product build.md:5,22-24,30 - each task's acceptance command runs >=3 times (executor, orchestrator on a header mismatch, after merge with earlier waves, final proof); a review fix = new executor + worktree. Fix: accept the executor's result; rerun only after a merge that reaches it; fix inline.
2. e2e-kit `npm run check` (tsc over the whole kit incl. every ticket spec) as a gate before/after harvest, after migration, at retro. Confirmed (harvest-log 2026-12-09): red on 11 errors in unrelated ticket specs. Same as verify.mjs failing on base errors. Fix: gate only on new errors, or exclude specs/tickets.
3. _shared/workspace.md:10,16 - Prepare (install deps) again after each tree move; detach-to-base then switch -c at the same base = second install. Fix: re-prepare only when lockfile/ignored files differ.
4. _shared/workspace.md:41 (§3.2) - any failing check at HEAD -> new detached base tree + install + run. Fix: skip when the failing file is not reached by the diff; reuse the repro base tree.
5. _shared/watch.md:5-13 - after a push, poll every 5 min up to 30 min, each poll a project-wide pr-sync (all PRs, all repos); run cannot close before. Fix: opt-in, or `gh pr checks <n>` only, close before the watch ends.
6. product-ticket check.mjs - 6-7 separate calls (no `all`), then "run the list once more"; `pointers` re-runs Recon's git checks at the same HEAD. Fix: `check.mjs all`; rerun failed ones only.
7. ticket-tester SKILL.md:51,55 - build/lint/types/tests at a SHA CI already ran; re-proves every row at fix HEAD. Fix: accept green CI at same SHA; re-prove only rows the fix reaches.
8. e2e-kit smoke must pass twice (second only to show login:reused); setup reloads home even when login reused. Fix: read reuse from the next spec run.
9. product PRD readiness judged 3x on the same doc, TRD 2x. Fix: re-check only changed docs.
10. doc-audit - one error finding read 3x (reader, main thread, second reader); checklist re-read per document.
11. log.mjs SessionStart catch-up re-digests live sessions' transcripts, digested again at SessionEnd; 39 EPERM races logged (confirmed). Background only.

## B. Fixed orchestration / ceremony (EFF-41/43)
12. run-audit - "about 5 runs plus every contract fail", one Opus judge each, no cap. Confirmed: r4 11 judges ~0.9M tokens ~80 min; 20261211 10 judges 0.74M ~45 min. Fix: cap ~5, fold contract fails in.
13. product build.md:7,19-21 - planner + one executor subagent per task, each its own worktree, branch and install; contradicts delivery-contract §4. Fix: point to §4.
14. product - separate foundation review + combined review + TRD 2-round review; orchestration.md:58 still lists "review of a wave" (contradiction).
15. pr-review - every Critical to the refuter even when a command already proved it (verdict cannot change). Fix: only probable findings.
16. pr-review finding-and-refuting.md:43 - "read every non-generated file whole, callers, tests, whatever the size". Fix: state the outcome.
17. product-ticket fresh reviewer when the draft names a cause or a code pointer -> nearly every ticket. Fix: stated cause only.
18. feature-development:44 "one executor per repository" (prescribed dispatch).
19. review-brief:10,12 - new reviewer for unfinished checks / disputed finding. Fix: continue the same reviewer.
20. eos-executor/investigator start the browser MCP on every dispatch, incl. pr-review readers. Fix: read-only readers as eos-reviewer.
21. housekeeping C1-C3 transcript checks by hand though cleanupPeriodDays (C5) owns them.
22. e2e-kit retro: worktree, gates, rebase even for docs-only; "~10 min" clock.

## C. Records and format refusals (EFF-42/37)
23. ledger.mjs schema refusals (side_effect target forms, host_id, gate evidence field, evidence kind enum), not in the read path. Confirmed: 35 `fields` refusals in December, 7 in the three 12-17 bug runs. Fix: normalise and warn.
24. outward.md:46-48 - pre-check + act + side_effect + read-back per action: +4-6 calls per ship. Fix: pre-check only on resume; batch side_effects.
25. dod.md §1 (read by pr-review, doc-audit, run-audit at close) still prescribes validate + separate report batch + hand DoD table before close - contradicts review-contract §2 "one call".
26. delivery-contract §4 "a review round is one call" vs review-brief "rides in the ship batch" (EFF-44).
27. workspace.md §2c approved-files.txt + checks.mjs files before each commit (confirmed written in all 3 12-17 runs). Fix: drop; reviewer scope pass covers it.
28. ledger.mjs `new` exits 1 on an open run of the same subject; ~29 stale active runs in the Vault -> resume.md read. Fix: start fresh when the old run is stale.
29. ledger close runs validateRun after closing and exits 1 on old-style errors.
30. `ledger.mjs new` named without path in delivery-contract §4 and SKILL.md (confirmed: up to 3 discovery calls in the 12-18 trials); product/product-ticket name "the run note" with no command.
31. review-contract:15 step line per Default-flow item (7 in pr-review/doc-audit).
32. e2e-kit coverage table + harvest-log lines each run.
33. alert-resolution / pr-feedback full rescan at close + separate run note.

## D. Heavy reads (EFF-47)
34. product: ~19 KB before any stage, ~30 KB before G1.9, ~75 KB at build (workspace.md 15 KB, run-contract 14 KB for the progress line).
35. e2e-kit: ~46 KB before G-KIT (architecture.md 18 KB re-read each harvest).
36. pr-review: ~35 KB (3.2k words at start + 2.5k triggered); finding-and-refuting read whole incl. case-only paragraphs.
37. alert-resolution reads gates.md -> sheets.md + dod.md (~20 KB not applicable); housekeeping/cron read gates.md without gate lines.
38. start-work then the playbook's S0 re-resolve project, history and ticket (2-3 duplicate calls).
39. _shared/workspace.md §2b - delivery specs "by default" in the Vault kit (method + feeds finding 2's red check).

## E. Hooks (measured cheap)
40. 7 hook processes per Bash call, 90-115 ms each in parallel (0.1-0.45 s; account-guard 253 ms on commit, 451 ms on push). account-guard parses 224 KB .claude.json on every call (~10 ms). Low; merge guard+account-guard optional.

product-html: lean, nothing found.
