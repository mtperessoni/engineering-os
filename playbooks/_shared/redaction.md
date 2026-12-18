# Redaction at capture

Read when: the run first captures external text under `<run>` (a ticket, a PR thread, a log, a network excerpt, quoted code) or drafts a body that quotes it.
Part of the run contract: §4a. The rest of the contract is `shared/run-contract.md`.

### 4a. Redaction at capture

Applies to everything written under `<run>` and every drafted body (ticket text, PR descriptions and comments, logs, network excerpts, quoted code). Replace each match with `<redacted:kind>` and keep the field name: no matched value is recorded, in a run file, an `evidence` line or a draft. `node "$EOS_CORE/tools/run-state/ledger.mjs" append` refuses a credential-shaped value (run contract §4); the rest is prose.
- **Secrets**: `Authorization` values, JWTs (`eyJ` then two dots), private-key blocks, `user:password@` in URLs, cookies, connection strings, the value after a name containing `token`, `secret`, `password`, `passwd`, `pwd`, `key` or `api_key` (after `=`, `:` or as a JSON key), and any other run of 32+ letters, digits and `+/_-=` mixing upper case, lower case and digits (lower-case hex SHAs stay). A hard-coded secret is cited by file and line; a thread or ticket that held one is flagged to the owner, who decides on rotation.
- **Personal data**: e-mail addresses; phone numbers (8 to 15 digits with optional `+`, spaces, dots, dashes or brackets; an ISO 8601 date or time like `2026-09-03` or `2026-09-03T20:35:46Z`, a SHA or a host id is not one); end-user names and identifiers. People fields (reporter, assignee, author, avatars) are dropped, except reviewer handles a re-request needs, kept in `handoff.reviewers` only.
- **Automated authors** (PR comments): before the people fields are dropped, record `bot: true | false` and `bot_by: account | text | none`. A comment is automated when the account type says so (the host procedure names the field) or when its own text labels it as an automated or AI review (a header, signature or disclaimer saying a tool or model generated it), even from a person's account; a person's comment that only mentions or quotes a tool is not. A self-labelled AI review posted from a person's account is triaged as a tool's claim, not as a person's request.
- **Network excerpts**: status, method, path pattern, body shape (keys, counts).
- Then the project's shapes in `<method>/extensions/<playbook>/redaction.md`, when it exists.
- A raw tracker or PR-host response is not saved: the redacted extract is, with the counts per kind in the capture's `evidence` line.
