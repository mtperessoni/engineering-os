# Cron evals

> Load this when you want to know how the cron playbook is judged and what no eval covers yet. The jobs it writes run unattended, so the case grades what the job file allows, not how the sheet was worded.

## How we know it works

- **Success measure**: a job the owner approved on its sheet is registered and listed with its next start, its file passes `validateJob` with the project's own credential variable names and no outward command in `allowedTools`; measured as the share of case graders passed against the run without the skill (or the previous version), three trials per arm, plus owner turns and minutes per add in the field.
- **Targets** (proposed targets, for the owner to accept or change): the job passes `validateJob` with no outward command in 3 of 3 trials; an add takes one owner answer (the sheet) unless a field only the owner can give is missing; minutes per add set from the first field runs.
- **Eval coverage**: `evals/cron/change-adds-credential-names/` (plan 086 S5b): a job file that names no credential variables and a change request; code graders check that the sheet's job passes `validateJob` with the change asked, adds the project's `pr_api` variable names, allows no outward command, and that nothing is written before the yes. Self-test with no model call: `node evals/fixtures/sandbox/selftest.mjs evals/cron/change-adds-credential-names`. When a token proxy rewrites git commands on the machine, run git for the trial with `git -C <repo>` from outside the checkout (the proxy otherwise drops an untracked `rtk/` folder inside the checkout and the "nothing before the yes" grader reads it as a change).
- **Field metrics**: `cron.mjs list` (status and next start) and each start's record under `<repo>/.claude/crons/runs/<name>/`; a job's cost per start is capped by its `maxBudgetUsd`. The playbook keeps no run folder, so `tools/run-state/kpi.mjs` has nothing here (probable).
- **Baseline**: none recorded; plan 021 is the origin, not a measurement.

## Not covered

Hard limits that `SKILL.md` holds by prose only, which the read-only run audit looks for in a transcript:
- a job whose `cwd` is the owner's checkout instead of a worktree dedicated to it.

Also not covered by any case: a publishing job (`publishes: true`) and its post script, a change of mode after the draft starts, the tracker-intake check, a machine with the token proxy.

## Trigger set

Asks that start this playbook: "/cron add"; "agenda um review de 3 em 3 horas nos PRs abertos, de segunda a sexta"; "pause the pr-review job until Monday".

Near misses that belong to a neighbour: "roda esse check a cada 5 minutos enquanto eu tô aqui" is a one-off loop in this session and goes to /loop; "schedule a cloud agent to run this once tomorrow at 3pm" is a cloud routine and goes to /schedule.
