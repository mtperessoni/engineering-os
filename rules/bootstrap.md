<!-- eos-canary bs-4kq7 -->
# Engineering OS bootstrap

Everything is discoverable, almost nothing is loaded. Rules that say "the owner's yes", "report to the owner" or "ask the owner" bind the main thread. A subagent never waits for the owner: it follows its prompt and returns anything that needs the owner's decision as a gap.

**Loading.** Classify the task (question, small change, bug, feature, review, research, operations). If a playbook exists for the kind, load it before acting and run one at a time. Otherwise load a skill only when its description matches the current step. Find knowledge by plain-text search of the `INDEX.md` files of the active project's scope, open at most three entries, and never browse folders. Do not re-read a file already in context.

**Project.** The session's project is the repository the session was opened in. When the repository you are about to edit is not that project, edit nothing and ask the owner to reopen the session there (R-PROJ-01). Read another project only on the owner's request.

**Maps.** The project maps (environment, conventions, knowledge) are in the Vault at `C:/Projects/eos-vault/projects/<project id>/`; start from its `INDEX.md`.

**Learning gate.** At the end of each task, name at most three lessons (R-LEARN-01), in the project's scope by default. A lesson that may hold elsewhere goes to the promotion queue for the owner's decision, never straight to a wider scope.
