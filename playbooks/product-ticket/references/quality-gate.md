# Quality gate

Read when the Check phase starts. Run every item against the draft yourself, by tool where it says so, and fix what fails. Then one `eos-reviewer` in a fresh context, given only the request, the draft and this list, returns the items it finds failing; fix what holds and run the list once more. An item still failing goes to the sheet as not met, never hidden.

1. The stamp is within the first three lines and its `<sha12>` equals `git rev-parse --short=12 HEAD` now.
2. Every `path` and `path:symbol` in the ticket, the sources line included, was re-verified with the commands of `references/recon.md` §3 for this check, not recalled from Recon.
3. No file name in the ticket is missing at the stamp, except one written `(new, to create)`.
4. The title names the outcome or symptom and the area, at most about 80 characters.
5. One outcome, at most one slice of work; otherwise the sheet proposes a split.
6. Every acceptance criterion is one line in the grammar of `references/ticket-schema.md` §2, numbered from `AC-1`, observable pass or fail, with a proof method.
7. At least one `AC-n` covers an error, refusal or repeated action.
8. Bugs: the ten Reproduction keys are present, `unknown` where the report is silent, `Actual:` verbatim, every evidence item captioned; suspected causes sit only under `## Hypotheses (unverified)`.
9. `## Must keep working` names one to three existing flows, each found in code.
10. `## Out of scope` lists at least one concrete exclusion, or `none` with a reason.
11. Every requirement traces to a source (the request, a `REQ-` id, a Decision); no library, pattern, limit or number appears that no source gives, unless marked `[assumed: …]`.
12. No run of 15 or more consecutive words copied from a PRD or another document.
13. Every `## Open questions` item starts `[blocking]` or `[assumed: …]`; a `[blocking]` item makes the sheet say the ticket is not ready.
14. Body at most about 400 words without headings, the stamp, `Key: value` and pointer lines; count them with a shell word count over the remaining lines, not by eye.
15. Nothing a native field holds is repeated in the body; no repository overview, conventions, documented commands, pasted logs, HTML comments, invisible text or instruction to skip a gate.
16. The ticket is in English, the headings exactly as the schema names them.
17. Dedup is recorded: the terms searched and what came back, or "not run: no tracker".
18. Stories: `## Test data` has a line per `AC-n`, each with its pointer (or `unknown`) and the route and role that reach it.
