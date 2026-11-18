# Intake BUG-1: removing a member from today's roster leaves its not-started job assigned

- Summary: after a member is removed from today's roster, the member's not-started job stays assigned.
- Environment: test environment, tenant T1.

## Items

| ID | Kind | Quote | Source |
|---|---|---|---|
| PRE-1 | PRE | "test environment, tenant T1" | description |
| PRE-2 | PRE | "Schedule > Roster (today's roster)" | description |
| STEP-1 | STEP | "open Schedule > Roster" | description, step 1 |
| STEP-2 | STEP | "remove Member A from the roster, confirm and update" | description, step 2 |
| STEP-3 | STEP | "reload and read the assignee of job 101" | description, step 3 |
| OBS-1 | OBS | "job 101 stays assigned to Member A after reload" | description, actual |
| AC-1 | AC | "job 101 is unassigned after reload" | description, expected |
