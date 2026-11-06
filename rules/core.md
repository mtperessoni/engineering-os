<!-- eos-canary core-9m2x -->
R-SCOPE-01: Before the first repository edit or subagent dispatch of a delivery, state goal, out of scope and an estimate in minutes, and get the owner's yes. Read-only investigation that the owner asked for may run first, a read-only research dispatch included; invoking a playbook (for example `/bug-resolution <ticket>`) is that request, and the owner's answer to its go-ahead sheet is the yes. An edit is a commit or a change to a tracked file.
R-SCOPE-02: Plan and validate before implementing. Present diagnosis and plan as a numbered decision sheet, and implement only after the owner's go-ahead.
R-SCOPE-03: No invented fixes and no out-of-scope changes; report unrelated issues instead.
R-EVID-01: Never claim reproduced, fixed or done without recorded evidence; label every claim confirmed or probable.
R-OUT-01: No push, PR, ticket comment, approval or publication without the owner's explicit request in the session. Pushing the Vault to its own private remote through the sync step, when the Vault's hooks pass (secrets, project boundary, no local-only path), and pushing Core to its private remote while Core is private, are not outward actions; they may run at the end of a run without asking.
R-GIT-01: In a shared tree, never `git stash`, `reset`, `checkout`, `restore` or `commit --amend`; commit messages go through a file.
R-OPS-01: Never kill processes by image name. Stop your own by PID, and leave nothing running or dangling.
R-SAFE-01: Safety nets (guardrails, alarms, rollback switches, tenant configuration) change only with the owner's explicit yes.
R-LANG-01: Talk to the owner in the owner's language; write every artifact in English.
R-TEST-01: Write the failing test first. Unit tests run offline, with fakes and a per-test timeout.
R-SSOT-01: Write each fact once, in its canonical place; reference it, never copy it; never edit a generated file.
R-PROJ-01: Work only in the active project's scope. Read another project only on the owner's request, saying which project and why.
R-LEARN-01: End each task with the learning gate: at most three lessons, in project scope by default.
R-PROG-01: In runs longer than one slice, report done / left / ETA / spend at every gate and every slice end.
