# Recon

Read when the Recon phase starts. Goal: the few verified facts a consumer would otherwise spend its own exploration on. Checking later that the pointers are still fresh is the consumer's job, not yours; the stamp is what makes that check possible.

## 1. What to find

The pointers a ticket needs: the entry point to change, the existing code to copy as a model, the tests that guard it, the flows next to it (Must keep working) and, for a story, what makes each AC's record (a seed, fixture, factory or endpoint) and the route that reaches its screen (`Test data`). Recon is over when they are found; a role you could not fill is "none verified". The project's knowledge `INDEX.md` in the Vault and, when the request names a PRD or a `REQ-` id, the repository's `docs/product/INDEX.md` already hold many of them.

## 2. Stamp

Run from the repository root:

```sh
basename "$(git rev-parse --show-toplevel)"   # <repo>
git rev-parse --short=12 HEAD                 # <sha12>
git status --short                            # a pointer whose file is changed here is still read at HEAD; say so in the sheet
```

## 3. Verify every pointer at HEAD

Each path and each symbol is confirmed at HEAD with git, never from memory, and so is the file that defines a cited `REQ-` id.

Pointer line, at most about 6 of them, path first so the line reads as a pointer:

`<path>:<symbol> — <role>: <why, a few words>` with role `edit`, `model` (the existing code to copy), `test` (guards it) or `read`.

- A file the ticket asks to create: `<path> (new, to create) — <role>: <why>` (SKILL.md Gotchas).
- A file the request named that does not exist appears nowhere in the ticket; the sheet says it was not found and names the real candidate.
- A cause you suspect is a hypothesis with its evidence (`references/ticket-schema.md` §1 item 15; SKILL.md Gotchas).
