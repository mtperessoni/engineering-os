# Recon

Read when the Recon phase starts. Goal: the few verified facts a consumer would otherwise spend its own exploration on. Checking later that the pointers are still fresh is the consumer's job, not yours; the stamp is what makes that check possible.

## 1. Budget

- Start from what is indexed: the project's knowledge `INDEX.md` in the Vault, and the repository's `docs/product/INDEX.md` when the request names a PRD or a `REQ-` id.
- Then at most about 8 searches or reads, aimed at: the entry point to change, the existing code to copy as a model, the tests that guard it, and the flows next to it (Must keep working). For a story, at most 2 more for `Test data`: the seed, fixture, factory or endpoint that makes each AC's record, and the route that reaches its screen.
- Read files by range; read no whole module to "understand the architecture". Stop when the pointers are found; record "none verified" for a role you could not fill.
- Write nothing in the repository, not even a scratch file.

## 2. Stamp

Run from the repository root:

```sh
basename "$(git rev-parse --show-toplevel)"   # <repo>
git rev-parse --short=12 HEAD                 # <sha12>
git status --short                            # a pointer whose file is changed here is still read at HEAD; say so in the sheet
```

## 3. Verify every pointer at HEAD

Each path, then each symbol, by tool, never from memory:

```sh
git cat-file -e HEAD:<path> && echo ok                 # the file exists at the stamp
git grep -n -w -e <symbol> HEAD -- <path>              # the symbol is in that file
git ls-files | grep -i <part of a name>                # a named file not found: its real candidates
git grep -l -w -e <symbol> HEAD -- <test folders>      # the tests that guard a symbol
git grep -n -e "REQ-<n>" HEAD -- docs/product          # where a requirement is defined, to cite by id (the project's repository, not in Core)
```

Pointer line, at most about 6 of them, path first so the line reads as a pointer:

`<path>:<symbol> — <role>: <why, a few words>` with role `edit`, `model` (the existing code to copy), `test` (guards it) or `read`.

- A file the ticket asks to create: `<path> (new, to create) — <role>: <why>`; the word "new" is what keeps it from reading as a broken pointer.
- A file the request named that does not exist appears nowhere in the ticket; the sheet says it was not found and names the real candidate.
- A cause you suspect is a hypothesis with its evidence (`references/ticket-schema.md` §1 item 15), even when the code makes it look obvious: you read code, you did not reproduce.
