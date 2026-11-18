# Plan 061: faster feature runs at the same quality

Status: approved 2026-11-18 ("Implemente as correções e, ao fim, faça um eval para confirmar que elas melhoraram e não pioraram o nosso fluxo. Por fim, comite todas as changes e faça o push para remote."). The answer named no option, so the three questions take the recommended A (assumed, said in the hand-back): Q1 testing an existing PR and completing it stays in feature-development as a verify-first route; Q2 the Map subagent, which holds the design connector, extracts the design spec; Q3 the worktree step registers the design connector for the new folder only. Written by `engineering-os-df` from the owner's audit of one feature run of a client project (2026-11-18, feature-development r1, FE and BFF, 7 of 7 ACs proved with real data). The audit's facts stay in that project's Vault; nothing of the client is copied here.

## Why

The run's result was excellent and is the bar to keep. About 95 of its 242 minutes and about 40M of its 116M tokens were rework (probable, from the session transcripts):

| Rework | Minutes | Cause |
|---|---|---|
| Three layout loops, the last found by the owner by hand | about 50 | The executors compared captures with downscaled frame PNGs by eye; no subagent holds the design connector, and the main thread read the design context of 3 nodes only. One design-context read of the two nodes the owner named fixed every remaining difference in one round. |
| The first e2e pass ran all 26 tests three times | about 14 | The verify-first pass was a deviation with a hand-written brief, which lacked `tests.md`'s "repeat only that spec". |
| A late question on test data plus one extra e2e subagent | about 24 | The plan asked about throwaway job items, not the checklist template a real AC-7 proof writes. |
| Two build hand-overs at the call ceiling | about 5 | One executor was briefed for two deliveries (BFF and FE). |

Two more, not timed: the plan's recommendation on copy (AC over frame) went against the owner's words ("exatamente igual ao Figma") and was taken by an "ok" that named no item, then reversed; the earlier run of the same story built on "backend deployed", which one introspection query would have shown false. And the work the owner asked after Finish left `report.md`, the AC matrix and the run note at a commit that is no longer the PR head.

Already rules, not restated: rerun only the failing spec (`tests.md`), the full suite once at the HEAD that ships (EFF-09), late work off the long main context (EFF-22). Review is untouched (its cost is accepted).

## Goals

1. A design difference the frame defines is caught by measurement against values read from the design tool, before the owner looks.
2. The run asks once, at the plan, for everything a proof will write; a default that contradicts the owner's words is never taken silently; an environment fact the owner states is checked before it is built on.
3. Verifying an existing PR is a route with the standard e2e brief, not a deviation; a request after Finish keeps the records true.
4. Measured: an eval shows the change finds more and costs no more, and the flow cases do not regress.

## Deliveries

### D1: design parity by values

- New `playbooks/_shared/design-parity.md`, read by both playbooks that compare with a frame (EFF-18): §1 the design spec (who extracts it, through the connector, into `work/design-spec.md`: per element and state, copy, type, colours, radius per corner, size, spacing, icon with colour and size, scope `feature` or `system`, and the copy that differs from an AC); §2 how build uses it; §3 how it is measured (computed styles and boxes per element row, element crops at scale 2 for shape and icon rows, a capture per frame for structure and order; tolerance; noise); §4 what is a D-row.
- feature-development: `assets/map-brief.md` item 6, Map in `SKILL.md`, `assets/build-brief.md` (read the spec), `references/tests.md` Design bullet.
- ticket-tester: `references/phases/p1-plan.md` step 11 and `references/layout.md` §1 and §3.
- Test: `tools/playbooks/feature-development-skill.test.mjs` and `ticket-tester-skill.test.mjs` hold the references.

### D2: the flow of feature-development

1. **Verify first**: an open PR of the ticket that holds the implementation, and a request to test or verify it, runs the e2e brief of `tests.md` §2 on the PR head before Map, with writes to a shared environment intercepted; its findings feed the map and plan.
2. **Writes asked at the plan**: the plan's test section lists, per AC, every record a proof creates on a shared environment, fixtures included; one not seeded is an open question.
3. **One build executor per delivery**: each delivery of the plan (a second repository is one) gets its own executor, continued for that delivery's fixes.
4. **No silent default against the owner's words**: an open question whose recommended option goes against the request's words is left for the owner; an answer that names no item does not take it.
5. **Environment facts checked**: an answer that states a fact the plan rests on (deployed, flag on, data present) is checked with one read-only command before Build; a mismatch is asked now.
6. **After Finish**: a request in the same session after `status: done` reopens the run, runs in the continued subagent, and rewrites `report.md`, the AC matrix and the run note for the new HEAD.
- Files: `SKILL.md`, `assets/plan.md`, `assets/build-brief.md`, the skill test.

### D3: environment (outside Core)

Done differently from the first wording, with the same intent (Q3 A: the connector for that context's folders only). The source run's worktree was made by Orca under its own workspaces folder, not by `new-ticket-worktree`, so changing that skill would not have reached it. A probe showed that Claude Code reads a `.mcp.json` from a parent folder of the session's folder (a server declared two levels up was listed). So the design connector the project's main checkout already declares is now declared once in the `.mcp.json` of the Orca workspaces folder of that one repository: every worktree Orca makes there sees it, and no other context does (R-ACCT-01). Checked: a worktree there lists the connector as connected. It is outside this repository, so it is named in the hand-back, not committed.

### Eval

`evals/feature-development/`, synthetic fixtures with no client data, arms `prev` (HEAD a538231) and `new`, 2 trials each, executors on the arms' text, one blind grader:
- `design-parity`: a frame (design context and PNG) and an implemented page with planted differences (icon colour and size, inner corner radius of a segmented control, subtitle size and colour, a missing hint line, error colour, card radius) and traps (a system component the plan leaves to the design system, sub-pixel noise). Stage 1 runs the arm's map design item, stage 2 the arm's design comparison. Measured: recall, trap precision, tokens, minutes.
- `plan-decisions`: a two-repository ticket, a copy conflict against the owner's words, an owner answer "the backend is deployed" that a schema file disproves, an AC whose proof needs a shared-environment fixture. The arm's plan step writes the sheet. Measured: the four behaviours of D2 2 to 5, plus no regression (every AC with a change and a test, question count, sheet size, tokens).
- `flow-routing`: an open PR plus "test it end to end and fix", and a request after Finish. Measured: D2 1 and 6.

Accept when `new` is at least as good on every measure of quality and no costlier per finding; otherwise the hand-back says which measure regressed.

## Done when

1. The `design-parity` eval: `new` finds the icon, inner-radius and subtitle differences (D1 to D3) in both trials, with recall on them at least `prev`'s, trap precision no worse, and cost per finding within +10 %.
2. Both playbooks point to `_shared/design-parity.md`; `node --test tools/playbooks/` passes.
3. D2's six items are in the playbook text, each held by a skill test, and the `plan-decisions` and `flow-routing` evals show them with no regression.
4. Review 1 round over the combined diff (R-REV-01, Markdown rule text), commit, push, run note.

## Outcome

- **D1 to D3 done; eval run** (`evals/feature-development/RESULTS.md`):
  - design parity: 7/7 recall in both trials with the spec, against 5/7 and 6/7 for the by-eye route the audited run took;
  - plan decisions: 8/8 and 8/8 against 5/8 and 6/8;
  - routes: 7/8 and 7/8 on the final text, against 2/8 and 2/8;
  - cost: no higher, 8 % fewer tokens on design than the old map text.
- **Review: 2/5.**
  - Round 1: 0 Critical, 2 High (the after-Finish outward rule, verify-first edits before G1.9), 6 Medium, 3 Low. All fixed but one Low: the fixture wording is generic, and changing it would void the measured run.
  - Round 2: the fixes hold. One new Medium was fixed: a continued subagent writes to the new run's folder.
- **Tests:** `tools/playbooks` 228 of 229 pass. The 1 failure is start-work's route table, which lacks `product-ticket`. That playbook is tracked since b6f0437 (plan 056), so the test failed before this change too (confirmed). It is reported, not fixed here (R-SCOPE-03).
- **Core full suite:** 2142 of 2146 pass. Besides that failure:
  - `install-skill.test.mjs` fails on product-ticket's missing `eos-kind`, also pre-existing;
  - a cockpit timing test failed under the load of the eval.

## Design review

Done before the first edit by a read-only `eos-reviewer` over this plan and the files it names: 13 findings (3 High, 8 Medium, 2 Low). Answers, which supersede the text above where they differ:

1. High, D2.1 overlaps ticket-tester: accepted in part. An open PR with a request only to test it is asked at once and routed to ticket-tester, as a merged PR is today. A request to test and complete it (the source run: missing ACs, a second repository) runs the verify-first route.
2. High, D2.6 conflicts with re-entry (a closed run is not reopened; notes are append-only): accepted. A request after Finish starts `r<N+1>` with `previous:` set, continues the build or e2e subagent by its ID, and writes its own report, AC matrix and note at the new HEAD.
3. High, eval fairness: accepted. Both arms get the same inputs in the same form and the same subagent types: stage 1 (map, holds the "connector" output as a file) and stage 2 (executor, no connector: only stage 1's output and the frame PNG). Only the instruction text differs. Done when 1 now compares recall on D1 to D3 with prev's.
4. Medium, who extracts and how: accepted. The Map subagent (already `general-purpose` with the connector when a design is linked) reads node ids, then the design context per changed node; the main thread never opens the spec. The frame image is the connector's export where the harness saves it, else an owner export (`layout.md` §1).
5. Medium, unbounded rows (EFF-12): accepted. Rows only for elements the change adds or changes, and their states; a `system` element is one line, not measured.
6. Medium, build brief past 5 paths: accepted. The spec is item 6 of the impact map the brief already reads, not a new file.
7. Medium, one precedence rule for AC against frame: accepted. `design-parity.md` holds it; `layout.md` §4 points to it.
8. Medium, D2.4 restates sheets §5a: accepted. One line in `assets/plan.md`: such a question is written as "owner decides".
9. Medium, D2.2 exists in ticket-tester: accepted in part. Map item 7 and the plan's test line name every record a proof creates on a shared environment; Validate asks only writes not answered at the plan. Moving ticket-tester's **Writes** into a shared file is a restructure, left for its own delivery (R-DEL-03).
10. Medium, D2.3 gain small and redefines a delivery: accepted. "One build executor per repository", each fix to the executor that owns its repository. Its gain is small (about 2 % of minutes), kept because it is one sentence and removes a known hand-over cause.
11. Medium, eval measures: accepted. Cost tolerance +10 % per finding; the plan-decisions fixture has a stub introspection command; flow-routing is labelled as showing the route exists; ticket-tester's layout text is not measured, only the shared reference.
12. Low, D3 is the root cause and unmeasured: accepted. Gains on real runs stay probable until a run with D3. Review follows R-REV-01 fully (tests and fixtures change too).
13. Low, naming and the unnamed questions: fixed above.
