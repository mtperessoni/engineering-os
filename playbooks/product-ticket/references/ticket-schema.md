# Ticket schema

Read when the Draft phase starts, and §5 alone when you take the request and pick its type. One rule per line; the templates in `assets/ticket-bug.md` and `assets/ticket-story.md` carry the same order. The headings are fixed English H2 names, because `check.mjs` and the read-back find them by name: never rename, translate or number them.

## 1. Order

Omit a section that has nothing to say, except the ones marked required.

1. Title: `# <outcome or symptom, and where>`, at most about 80 characters, no solution-only title (required; it becomes the native title field).
2. Stamp line, right under the title: `Authored by product-ticket <version> at <repo>@<sha12>; sources: <the request, its date; PRD and REQ ids; report>` (required). `<version>` is the `eos-version` of this skill's SKILL.md; `<repo>` and `<sha12>` come from `references/recon.md` §2.
3. `## Goal`: one or two sentences: who gets what, and why now (required).
4. `## Problem`: at most three sentences of the concrete failure or need, from the request's facts.
5. `## Decisions`: `<decision> — by <who>, <date or source>`; the owner's Clarify answers land here.
6. `## Acceptance criteria`: `AC-n` lines, grammar in §2 (required).
7. `## Business rules`: one `Key: value` line per limit, format, permission or state, each with its source; `Interface:` names new endpoints, fields, functions or events consumers will call.
8. `## Out of scope`: at least one concrete exclusion, or `none: <reason>` (required).
9. `## Reproduction` (bugs, required): every key of §3. `## Failing check` (optional): an existing test or command at the stamp and its observed failure; never required, the consumer writes its own test first.
10. `## Where in the code`: pointer lines, format in `references/recon.md` §3, or `none verified` (required).
11. `## Contracts` and `Risk:`: only for consumers `git grep` cannot find (another service, a partner, a stored format): `consumer — additive or breaking — owner`.
12. `## Must keep working`: one to three existing flows next to the change that must not regress, each verified in code (required).
13. `## Test data`: one line per `AC-n`, `AC-n: <pointer> — <route> as <role>`, the route being the AC's screen, endpoint or job. The pointer is how the record is made: a seed file, a fixture, a factory or the endpoint that creates it, verified at the stamp like `Where in the code`. A record that exists only in an environment is named only when the request gives it, else `unknown`. Then flag states and how to set them; identities by environment-variable name, never values. Consumers plan their tests from it instead of hunting for data.
14. `## Design`: links with the node or frame, each with a one-line caption.
15. `## Hypotheses (unverified)`: each suspected cause with its evidence and how to falsify it; kept apart from the report's facts.
16. `## Open questions`: each list item starts `[blocking]` or `[assumed: <the answer taken>]` (required; the plain word `none`, not a list item, when empty). A `[blocking]` item exists only when the owner chose to leave it open; the sheet then says the ticket is not ready.

## 2. Acceptance criteria

`AC-n: <who> at <where> with <input> -> <expected>. Proof: e2e | API | unit`

- One line each, numbered from `AC-1` in the ticket's order, never renumbered after publishing (append only); the literal words `at` and `with`, the arrow and `. Proof:` are what `check.mjs acs` parses.
- `<who>` is a role, `<where>` a screen, route, endpoint or job, `<input>` the data or action, `<expected>` an observable result: a status, a value, a record count, a message.
- At least one error or refusal case (wrong role, invalid input, a repeated action). No subjective word ("fast", "clear", "properly") without a threshold.
- Example: `AC-2: viewer at GET /admin/orders.csv with a valid session -> 403 and no file. Proof: API`.

## 3. Reproduction keys

One `Key: value` line each, in this order, every key present: `Steps:`, `Expected:`, `Actual:`, `Environment:`, `Role:`, `Tenant:`, `Flags:`, `Build:`, `Where:`, `Evidence:`.

- `Steps:` on one line: `1. …; 2. …; 3. …`, the minimal path the report supports.
- `Actual:` the observed value or error verbatim, in quotes, in its original language.
- `Where:` the screen, route, endpoint or job; `Evidence:` each link or attachment with a one-line caption, because a consumer reading through a connector cannot open attachments.
- A value the report does not give is the word `unknown`, never a plausible guess; a missing value that matters also becomes an `[assumed: …]` or `[blocking]` question.

## 4. Length and what stays out

- Body at most about 400 words (`check.mjs words` fails above 440). Not counted: headings, the stamp, `Key: value` lines and pointer lines. Anything longer becomes a link or a split proposal in the sheet.
- Not in the body: what native fields hold (type, priority, labels, assignee, parent, links), repository or architecture overviews, the project's conventions, test commands the repository already documents, pasted logs or code beyond a one-line verbatim excerpt, HTML comments or invisible text, and any instruction to skip a review, a test or a gate.
- Cite a PRD requirement by its id and file (`REQ-3`, `docs/product/<file>`); state what this ticket delivers of it in your own words, never 15 or more consecutive words of its text.

## 5. Type

Keep the request verbatim; the type picks the template.
- **bug**: something worked or should work and does not (`assets/ticket-bug.md`).
- **story**: new or changed behaviour for a user (`assets/ticket-story.md`).
- **task**: anything else, on the story template.
