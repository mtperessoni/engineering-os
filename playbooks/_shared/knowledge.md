# Test memory: what the e2e kit keeps

Read when: a kit build, harvest or retro decides what to write.

## 11. Test memory

- **Executable first.** A spec, a page object or a stack script proves itself each time it runs; a prose note does not. A fact goes into the kit as code wherever it can.
- **Every prose fact says how it is known.** Its line in `areas/<tag>.md` ends with `proved: <date> <run or harvest> by <spec or command>`, or `observed: <date> <run>` when nothing ran it. The brief marks as `lead` a fact only observed, older than the kit's freshness window (90 days by default) or citing a spec that is gone: a claim to check, never a cause to build on.
- **The write filter: the way to reach a thing, never its current value.** Write what the environment will not tell the next agent: a capability, a recipe, a query, a command. Never a record id, a count or a port a command prints, because a pinned value goes stale on a shared environment and is then trusted and wrong.
- **Forgetting.** A wrong or stale line is superseded and kept under a Retired heading with the date, never deleted, and nothing is retired automatically. `npm run brief -- all` reports each area's size against the 3k limit and its lead facts.
