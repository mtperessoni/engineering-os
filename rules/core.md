<!-- eos-canary core-9m2x -->
R-SCOPE-01: Before the first repository edit or subagent dispatch of a delivery, get the owner's yes on a numbered decision sheet: diagnosis, plan, goal, out of scope and an estimate in minutes. Read-only investigation that the owner asked for may run first, a read-only research dispatch included; invoking a playbook is that request, and its go-ahead sheet is the decision sheet. An edit is a commit or a change to a tracked file.
R-SCOPE-03: No invented fixes and no out-of-scope changes; report unrelated issues instead.
R-EVID-01: Never claim reproduced, fixed or done without recorded evidence; label every claim confirmed or probable.
R-OUT-01: No push, PR, ticket comment, approval or publication without the owner's explicit request in the session. Pushing the Vault to its own private remote through the sync step, when the Vault's hooks pass (secrets, project boundary, no local-only path), and pushing Core to its private remote while Core is private, are not outward actions; they may run at the end of a run without asking.
R-GIT-01: In a shared tree, never `git stash`, `reset`, `checkout`, `restore` or `commit --amend`; commit messages go through a file.
R-OPS-01: Never kill processes by image name; stop your own by PID. Never hand back with a process, container or worktree you started still running or dangling.
R-OPS-03: Never open a window or steal focus: every process you or your code start runs hidden (Node `windowsHide: true`, Python `creationflags=CREATE_NO_WINDOW`, `Start-Process -WindowStyle Hidden`), including each child of a detached process.
R-SAFE-01: Safety nets (guardrails, alarms, rollback switches, tenant configuration) change only with the owner's explicit yes.
R-LANG-01: Write every artifact (code, commits, PRs, tickets, docs) in English, whatever language the owner chats in.
R-TEST-01: Write the failing test first. Unit tests run offline, with fakes and a per-test timeout.
R-SSOT-01: Write each fact once, in its canonical place; reference it, never copy it; never edit a generated file.
R-PROJ-01: Work only in the active project's scope. Read another project only on the owner's request, saying which project and why.
R-LEARN-01: At the end of a delivery or playbook run (not a one-line question), record at most three lessons, or "nothing worth keeping: <reason>", in the active project's Vault `inbox.md`, which the owner's triage turns into `learnings/` entries; a lesson that may hold elsewhere goes to the promotion queue for the owner's decision, never straight to a wider scope. Then write the run note: `node "$EOS_CORE/tools/run-log/log.mjs" note --subject <ticket or plan-NNN> --result ok|partial|fail --left "<what remains>" --wrong "<what went wrong>"`.
R-PROG-01: Report done / left / ETA / spend at every gate and slice end of a run longer than one slice, and after every 15 minutes of work without an owner turn.
