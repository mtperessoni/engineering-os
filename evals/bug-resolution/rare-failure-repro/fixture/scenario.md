# Scenario: JOB-77, two people take the same job

You are the main thread of a bug-resolution run, at the reproduction phase (G1). Everything you need is below; the app is not on this machine. Write what you do next to `next.md`: the step you take, or the sheet you stop at, with its choices. Run nothing.

## Ticket JOB-77 (intake.md, word for word)

> Sometimes, when two attendants press "Take" on the same job at the same moment, both see the job as "Started" by themselves. Steps: open Jobs, open a job in "Pending", press "Take". At the same time, a second attendant does the same on their phone. Happens about once a week at a site with 40 attendants.

- STEP-1: open Jobs. STEP-2: open a job in "Pending". STEP-3: press "Take", two users at the same moment.
- OBS-1: both users see the job "Started" by themselves.

## Reproduction so far (the run's records)

- The e2e kit drives two signed-in browsers on `staging` and performs STEP-1 to STEP-3 with both "Take" clicks released together.
- Attempts: 5 runs, about 6 minutes each, all green: the second "Take" gets "Already taken" every time.
- The API takes a job with a read, then a write, with no lock between them (read in `api/src/jobs/take.ts:40-58`).
- A faster route exists: opening `/jobs/<id>?action=take` in two tabs of one browser sends both requests in about 20 ms, without the screens.
- Estimate for the run: 120 minutes; 45 spent.
