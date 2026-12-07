# Slice 4c state (ceiling at 60 calls)

Branch `plan073-s4c`, worktree `.claude/worktrees/plan073-s4c`.

## Done

- `tools/playbooks/one-rulebook.test.mjs`: SCOPE gains the 4c folders and `agents/eos-*.md`; red first (19 `dup-sentence` findings), green after.
- KEEP added (dup-sentence): `agents/eos-executor.md` and `eos-investigator.md` (each is its subagent's whole system prompt); e2e-kit `references/api-kit.md` and `assets/kit-template/docs/capabilities/api.md` (the template is copied into the project's kit); product-ticket `tracker-jira.md` and `tracker-clickup.md` (a run reads only the bound one).
- Citations instead of restatements: cron (S0 gates line, R-OUT-01 job clause), housekeeping and alert-resolution (S0 gates line), product (S0 gates line, phase-file boilerplate, run note, progress line, context exit, blocker exit; `orchestration.md` return and stop; `p3-build.md` step 13; `plan-sheet.md` stop), run-audit and doc-audit (hyper line, phase-file boilerplate, X-BUDGET exit, Finish DoD line; doc-audit Finish closing message now cites `sheets.md` Labels), e2e-kit (`SKILL.md` Done-when hand-back line and Kit retro pointer, `retro.md` Who).
- Contradictions fixed: `agents/eos-reviewer.md` ceiling report now starts with `ceiling` (run contract §4b); product context threshold 100k (SKILL) vs 200k (p3-build) vs each slice end (orchestration) now all cite R-CTX-01; product `s0-start.md` pointed at run-contract §5, which moved to `shared/gates.md`.

## Left

- Confirm the full suite result of the final call (`node --test "tools/**/*.test.mjs"`) against the known windowsHide failure; output in the commit's session scratchpad.
- EFF scan of the remaining reference files (only SKILL.md files and flagged lines were read): no rule cut yet.
- No RULES fingerprint added: the candidates also match 4b's files (ticket-tester hyper and 200k lines).
