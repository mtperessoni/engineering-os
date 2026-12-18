# Quality gate

Read when the Check phase starts. The gate is `references/ticket-schema.md` (its rules are cited here by section and item, not repeated) plus the checks below. Fix what fails; an item still failing after the independent check goes to the sheet as not met, never hidden.

## 1. Mechanical, by tool

When the draft is a file in the repository, run them all in one call: `node "$EOS_CORE/tools/product-ticket/check.mjs" all <repository root> --ticket <the draft's path relative to that root> [<REQ-id> <prd path>]`; it prints PASS or FAIL per check with the reasons (exit 1 when any fails) and, after a failure, the `--only <failed checks>` form, for a recheck of a draft that did not change otherwise (an edit to the draft reruns `all`). A draft held only on the sheet gets the same checks by hand.

1. `stamp`: the stamp line of schema §1 item 2 is within the first three lines, and its `<sha12>` is HEAD now.
2. `pointers`: every path in the ticket, the sources line included, exists at the stamp, re-verified now and not recalled from Recon; a path written `(new, to create)` is skipped.
3. `acs`: every acceptance criterion is in the grammar of schema §2, numbered from `AC-1`.
4. `repro` (bugs): every key of schema §3 is present.
5. `openq`: every Open questions item follows schema §1 item 16.
6. `words`: the body is within the budget of schema §4.
7. `cites <REQ-id> <prd path>`, when the ticket cites a PRD: schema §4.

## 2. Judgment

8. The title (schema §1 item 1) names the outcome or symptom and the area.
9. One outcome, at most one slice of work; otherwise the sheet proposes a split.
10. Every `AC-n` is observable pass or fail with a proof method, and at least one covers an error, refusal or repeated action (schema §2).
11. Bugs: `Actual:` verbatim, every evidence item captioned, `unknown` where the report is silent (schema §3); suspected causes only under `## Hypotheses (unverified)`.
12. `## Must keep working` and `## Out of scope` as schema §1 items 12 and 8 require, each flow found in code.
13. Every requirement traces to a source (the request, a `REQ-` id, a Decision); no library, pattern, limit or number that no source gives, unless marked `[assumed: …]`.
14. Nothing schema §4 keeps out of the body is in it.
15. The ticket is in English, the headings exactly as the schema names them.
16. Dedup is recorded: the terms searched and what came back, or "not run: no tracker".
17. Stories: `## Test data` as schema §1 item 13.

## 3. Independent check

When the draft states a cause, a reader that is not the author then checks the list, because an author misses its own invented facts (a code pointer alone is the `pointers` check's). The default is one `eos-reviewer` in a fresh context, given only the request, the draft and this file; it returns the items it finds failing. Fix what holds; a fix changes the draft, so the mechanical checks run again as `all` (still one call), and of the judgment items only those it named are rechecked.
