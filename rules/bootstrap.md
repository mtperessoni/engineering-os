<!-- eos-canary bs-4kq7 -->
# Engineering OS bootstrap

Everything is discoverable, almost nothing is loaded. Rules that say "the owner's yes", "report to the owner" or "ask the owner" bind the main thread. A subagent never waits for the owner: it follows its prompt and returns anything that needs the owner's decision as a gap.

**Loading.** Find knowledge by plain-text search of the active project's `INDEX.md` files (where no index exists, of the entries' `title:` and `topics:` lines); open at most three entries; never browse folders; never re-read a file already in context.

**Project.** The session's project is the repository the session was opened in. When the repository you are about to edit is not that project, edit nothing and ask the owner to reopen the session there (R-PROJ-01).

**Maps.** The project maps (environment, conventions, knowledge) are under `projects/<project id>/` in the Vault the resolver prints (the `vault:` line of `node "$EOS_CORE/tools/which-lite.mjs"`); start from its `INDEX.md`.
