<!-- eos-canary bs-4kq7 -->
# Engineering OS bootstrap

Everything is discoverable, almost nothing is loaded. Rules that need the owner's yes, report or answer bind the main thread; a subagent never waits for the owner: it follows its prompt and returns what needs the owner's decision as a gap.

**Loading.** Find knowledge by plain-text search of the active project's `INDEX.md` files and open only the entries that match; never browse folders, because an index search finds the same entries for a fraction of the context. The caps are `docs/architecture/context-loading.md` §3.

**History.** When the request is about a ticket, a PR or a plan (not a passing mention), first run `node "$EOS_CORE/tools/run-log/log.mjs" brief <ticket key | pr-<repo>-<n> | plan-NNN>`: it prints what earlier sessions left.

**Project.** The session's project is the repository the session was opened in. When the repository you are about to edit is not that project, edit nothing and ask the owner to reopen the session there (R-PROJ-01).

**Maps.** The project maps (environment, conventions, knowledge) are `<knowledge>`, the `knowledge:` line of `node "$EOS_CORE/tools/which-lite.mjs"`; start from its `INDEX.md`.
