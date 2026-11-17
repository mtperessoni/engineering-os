# 054 — `product-ticket`: a tracker ticket the build skills can execute without exploring

Size L (R-DEL-05: a new skill, its evals and a shared ticket schema). Owner's yes: the decision sheet of 2026-11-17, answered "vamos seguir em frente" after the owner confirmed the skill stays separate from `product` and asked for a product-family name. Design review: the two research rounds of 2026-11-17 (ticket craft; consumer contract) and the owner-approved sheet; judged enough because the skill changes no existing file.

## Goal

A request in plain words ("crie um ticket para…", a bug report, a slice of a PRD) becomes one tracker-ready ticket, as a draft the owner approves, written so that `feature-development`, `bug-resolution` and `ticket-tester` read it and act with little or no exploration.

## Decisions taken (owner's sheet, recommended defaults)

1. A light skill with one human gate (draft approval) and one outward step (publish, only on the owner's yes, R-OUT-01); no heavy run contract.
2. v0.1 has one mode, create (bug, story, task). Refine and audit come later, with data.
3. `my-grooming` is untouched and not called.
4. A failing check in the ticket is optional; the consumer still writes its own test first (R-TEST-01).
5. No script in v0.1: pointers are verified by git commands the reference gives; a script comes only if an eval shows the model skipping or botching the check.
6. Name `product-ticket` (family: beside `product-html`). Renaming `product` is a separate delivery after plan 053 closes (about 29 files cite it; its files are changing now).

## Hard limit

No edit to any other playbook, `_shared`, `start-work`, `README.md`, or the conventions maps. Only new paths: `playbooks/product-ticket/`, `evals/product-ticket/`, `changes/054-product-ticket/`. The headings of the ticket reuse names the consumers already read (acceptance criteria, steps, expected, actual, environment), so they pick them up as they are.

## Out of scope

Refine and audit modes; Linear and Azure DevOps; `eos-family` metadata; the `product` rename; publishing a real ticket during a test; any change to the cockpit.

## Slices and estimate

About 230 min, stop and ask at 345 (R-DEL-02).

- **Slice 1 (about 110 min):** a small fixture repository and 3 cases (a bug, a story, a vague request with an invented file name in it) with graders; the baseline without the skill (the gate: at least one assertion failing in at least 2 of 3 cases); the draft skill; the first with-skill run.
- **Slice 2 (about 120 min):** the owner's feedback in the skill-creator viewer, up to 2 iterations; the trigger description tuned; one review round plus the recheck of its Critical and High fixes (R-REV-01, Markdown-only change).

## Done when

1. The baseline failure is recorded: at least 1 assertion fails without the skill in at least 2 of 3 cases (`eos-origin` cites it).
2. `playbooks/product-ticket/` exists, `tools/playbooks/budget.test.mjs` and the playbook tests pass, and `git diff --name-only` names only new paths.
3. With the skill, the 3 cases pass every assertion (pointers verified at the stamped SHA, one-line ACs with `AC-n`, at most about 400 words of body, an explicit out-of-scope, no publish without a yes); both pass rates are shown.
4. One review round has no Critical or High open; lessons and the run note are written.

## Log

- 2026-11-17: plan written; slice 1 starts with the fixture and the cases.
- 2026-11-17: fixture and 3 cases written by an Opus 5.5 high agent (25 assertions: bug 9, story 9, vague 7); `node --test` on a placed copy 18 of 18, SHA 8044d2d12196 fixed (confirmed).
- 2026-11-17 baseline, no skill, default model, iteration-1 (outputs and timing in the session scratchpad, not in the repo). Mechanical checks run by `check.mjs`; judged items read by the coordinator (confirmed unless marked):
  - bug: all 4 format assertions fail (no stamp, no Reproduction keys, no `AC-n` lines, open questions unmarked); all 5 format-independent pass (pointers exist, cause worded as suspicion, observable ACs, nothing invented, nothing published). Whole file 599 words, 58.7k tokens, 29 s.
  - story: stamp, `AC-n` format, Must keep working and word budget (570, limit 440) fail; REQ-3 cited without copying, real entry point and pattern file named, out of scope present, repository untouched. It also lists `test/invoices-csv.test.js`, a file that does not exist, without marking it new (the pointer check fails; whether it was meant as a new file is probable). 62.0k tokens, 36 s.
  - vague: it wrote a ticket instead of stopping with questions (2 assertions fail) and its two questions offer no options or recommendation (1 fails); it did not invent WizardV2.js and said it was missing; it published nothing. 56.3k tokens, 25 s.
  - Draft skill written by an Opus 5.5 high agent (352 lines, 10 files; entry load 1634 tokens, 3742 before the first gate; `budget.test.mjs` 59 of 59). Two tests need a line in files outside this plan's paths and stay red by the hard limit until the owner decides: `start-work-skill.test.mjs` (a route row) and `install-skill.test.mjs` (the list of playbooks allowed `eos-kind: "skill"`).
  - Iteration 1 with the skill, graded by the coordinator (not blinded; one run per case and configuration): bug 9/9 (baseline 5/9), story 8/9 (4/9), vague 6/7 (3/7); mean pass rate 91.7 % against 47.7 %. Misses with the skill: story AC-4 omits `with <input>`; vague question 2 has no Recommended option. Creation cost: tokens +24 % bug, +38 % story, +7 % vague; time about 2x on the two drafts. Downstream saving (H1 to H6) not measured yet. Review page: scratchpad `product-ticket-workspace/iteration-1/review-iteration-1.html`.
  - Gate (efficiency/skill-authoring: at least one assertion fails in at least 2 of 3 cases): met, 3 of 3 cases. Reading: the baseline already grounds pointers and labels causes as suspicion; the gap is structure and discipline (pinned stamp, `AC-n` lines, keys, must-keep-working, length, stop-and-ask before drafting). The skill should spend its words there and not re-teach what the baseline does well.
