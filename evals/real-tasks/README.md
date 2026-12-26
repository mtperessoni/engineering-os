# Real tasks: a skill against no skill on past tickets

> Load this when you want to know whether a delivery skill beats the plain model, or an earlier text of itself, on work that was really done and really came back. Results: `RESULTS.md`; the round-by-round record is `changes/106-real-task-eval-loop/plan.md`.

A case is a past ticket, run again from the commit before its fix, in a clone whose history stops there. It is chosen because its first real delivery had to be fixed again: those later fixes become hidden checks no run sees. The ticket texts, hidden tests, clones and transcripts are client data and live in a work folder outside this repository; the four scripts here are all Core holds.

## Tools

| Script | What it does |
|---|---|
| `run.mjs` | Runs a case under an arm, answers each owner stop with one fixed general "ok", records minutes, turns, tokens and cost |
| `grade.mjs` | Grades a bug or feature by outcome: the hidden tests and `sound` (committed, a test red on the base, own tests, types and lint green) |
| `score.mjs` | One table over the trials: result, escaped defects (`?` when a trial has no grade, or its `grade.json` no `escaped` list), active and wall minutes, cost |
| `clean.mjs` | Frees a finished trial's disk, unlinking the shared dependencies first |

Work folder: `cases/<case>/{case.json,ticket.md,hidden/ or key.md}`, `origins/<name>.git`, `deps/<name>/node_modules`, `arms/<arm>/` (a plugin named `evalskill` with the installed skills, and `arm.json`, whose keys are in the header of `run.mjs`), `vault/` (project files only), `trials/`. A ticket-tester verdict is marked against `key.md` by a fresh reader who sees shuffled labels, never the arm; its `grade.json` has the shape `grade.mjs` writes, with the real defects it missed in `escaped`.

## Rules that keep it honest

- The marks are written in the plan before the first scored run.
- The skill is changed only from what the development cases show. The cases that decide are other tickets, chosen by a rule and keyed by agents that never saw the skill, after its text is frozen; they run once.
- One trial per arm shows only a very large difference: the same text on the same ticket varied up to 1.9 times in wall time. Plan at least three.
- A case where every arm gets the same mark says nothing about which arm is better: replace it.
- Process marks (a test red on the base, which `sound` includes) favour a skill that asks for them: report them apart from the outcome. `plain` also runs without the global rules, so a gain over it is the skill's and the rules' together.
- The blind judge gets each arm's final message beside its diff, or a risk the run reported to the owner earns nothing.
- A change states a general lesson and names no case.
- Before a hidden check counts against an arm, its failure is read once: a check that is wrong is corrected for every arm and every trial is graded again.
- `plain` is the baseline: the bare model with no global rules, since those lead a run to the playbook texts.

## Traps already paid for

- The Vault must be a fresh copy per trial, or a run reads what an earlier run of the same ticket recorded.
- The temp folder must be per trial too: a second run of a ticket found the scratch folder of the first and built inside it.
- The clone needs `core.autocrlf=false` and a forward-slash remote, or it starts dirty and unregistered.
- One hanging command can add ten minutes to any arm: `score.mjs` counts each tool call at two minutes at most, for all arms alike.
- Do not grade while trials run: the graders start test runners that slow them.
- Keep the work folder's path short: a front-end clone passed Windows' path limit until the folder had a two-letter name.
- The deny rule on `cases/` stops the Read tool only, not a shell command: after each wave, search the transcripts for the hidden files before trusting a mark.
- `nx` leaves a daemon behind each trial: stop it by PID when the wave ends.
