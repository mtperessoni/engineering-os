# e2e-kit eval (plan 067 slice 4; iterations 2 and 3, plan 068; iteration 4, plan 071)

Does a project's e2e kit make a browser proof faster and no less right? Plan 067's audit found the time lost before the first run (reading code and old specs, writing a harness) and in fix-and-rerun loops, not in the runner. This eval measures both on a fictional app, since replaying client runs needs their environment.

**Success measure**: with the kit, a run's spec is right (green 3 of 3 at head, red at base, `grade.mjs`) in no more wall minutes, tool calls and failed runner invocations than the cold arm (`metrics.mjs`); results in `RESULTS.md`.

| Part | What it is |
|---|---|
| `../fixtures/desk-app/` | the app: a sign-in of about a second, two roles, a pager, a virtualized list, a drawer whose "Close" collides with "Close ticket", a confirm, a short-lived toast; `--base` serves the build before the cases |
| `project/environment.md` | the project's map: targets, identities by env-var name, data |
| `history/` | three past run folders (specs and notes) with the app's traps, as a project keeps them |
| `cases/` | eight merged tickets to prove: a write with its own data (101), two roles (102), a match on a later page (103); since iteration 2, a site switch with a ticket of its own (104), a record found by its state (105), and a write by one identity seen by another (106); since iteration 3, a reassignment seen in two identities' Mine tabs (107) and a close by one identity of a ticket assigned to another (108) |
| `run-brief.md` | the one brief every run gets; `{ARM}` is the only line that differs |
| `env.ps1` | the fixture's identities (fictional, local) |
| `_grader/` | reference specs, one per case: green 3 of 3 at head, red at base on each case's assertion; never read by a run |
| `results/` | each iteration's evidence: the grader's output, the metrics per run, the login counters |
| `metrics.mjs` | the audit's measures from a run's subagent transcript; `--since` and `--until` (ISO times) measure one part of it, such as a Kit retro |
| `grade.mjs` | the grader's verdict per criterion: every criterion asserted by its id, green at head on each repeat, red at base on a criterion's assertion |

**Arms.** `cold`: an empty work folder with Playwright installed, plus the history (today's state of a project without a kit). `kit`: a fresh clone of the kit that `/e2e-kit build` made from the same history (itself measured), with its saved logins on the shared state folder, as reuse across runs would have them. Each arm targets its own head server, so the fixture's sign-in counter (`/api/debug/logins`) gives each arm's logins; the base server is shared. Iteration 2 splits `kit` into `kit v1` (iteration 1's kit, unchanged) and `kit v2` (a fresh build at the current Core), and the fixture gained two sites, a Mine tab and an admin's reassignment. Iteration 3 measures the kit's evolution: `static` (a fresh clone of kit v3 for every run) against `retro` (the same kit, where each learning run, 104 to 106, ends with the Kit retro of `playbooks/e2e-kit/references/retro.md`, continued in the run's agent, and each later run clones the evolved kit); both arms then prove 107 and 108 twice. Each case has its own base server (`--base <key>`), red only on its own change. Iteration 4 (plan 071) compares `A` (the kit before plan 071, no browser tool), `B` (the kit with its helpers and the agent's own Playwright MCP) and `C` (the same knowledge as docs split by context, no helper code, the MCP), on 106 to 108, then again with the cases' flows removed from kit and docs.

**Per run.** Wall minutes, tool calls, calls and minutes before the first runner invocation, runner invocations, failed ones, failures before the first green, reads, tokens, and since iteration 4 the browser-tool calls and the red and green durations of a runner call (`metrics.mjs`); logins (the server's counter, before and after); right (the run's spec green 3 of 3 at head and red at base on an assertion, rerun by the grader).

Results: `RESULTS.md`.
