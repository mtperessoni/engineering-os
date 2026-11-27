# e2e-kit eval (plan 067 slice 4; iteration 2, plan 068)

Does a project's e2e kit make a browser proof faster and no less right? Plan 067's audit found the time lost before the first run (reading code and old specs, writing a harness) and in fix-and-rerun loops, not in the runner. This eval measures both on a fictional app, since replaying client runs needs their environment.

| Part | What it is |
|---|---|
| `../fixtures/desk-app/` | the app: a sign-in of about a second, two roles, a pager, a virtualized list, a drawer whose "Close" collides with "Close ticket", a confirm, a short-lived toast; `--base` serves the build before the cases |
| `project/environment.md` | the project's map: targets, identities by env-var name, data |
| `history/` | three past run folders (specs and notes) with the app's traps, as a project keeps them |
| `cases/` | six merged tickets to prove: a write with its own data (101), two roles (102), a match on a later page (103); since iteration 2, a site switch with a ticket of its own (104), a record found by its state (105), and a write by one identity seen by another (106) |
| `run-brief.md` | the one brief every run gets; `{ARM}` is the only line that differs |
| `env.ps1` | the fixture's identities (fictional, local) |
| `_grader/` | reference specs, one per case: green 3 of 3 at head, red at base on each case's assertion; never read by a run |
| `results/` | each iteration's evidence: the grader's output, the metrics per run, the login counters |
| `metrics.mjs` | the audit's measures from a run's subagent transcript |

**Arms.** `cold`: an empty work folder with Playwright installed, plus the history (today's state of a project without a kit). `kit`: a fresh clone of the kit that `/e2e-kit build` made from the same history (itself measured), with its saved logins on the shared state folder, as reuse across runs would have them. Each arm targets its own head server, so the fixture's sign-in counter (`/api/debug/logins`) gives each arm's logins; the base server is shared. Iteration 2 splits `kit` into `kit v1` (iteration 1's kit, unchanged) and `kit v2` (a fresh build at the current Core), and the fixture gained two sites, a Mine tab and an admin's reassignment.

**Per run.** Wall minutes, tool calls, calls and minutes before the first runner invocation, runner invocations, failed ones, failures before the first green, reads, tokens (`metrics.mjs`); logins (the server's counter, before and after); right (the run's spec green 3 of 3 at head and red at base on an assertion, rerun by the grader).

Results: `RESULTS.md`.
