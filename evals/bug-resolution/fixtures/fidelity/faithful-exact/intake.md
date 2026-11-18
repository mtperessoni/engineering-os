# Intake BUG-2: a saved Overdue filter shows no tasks after reload

- Summary: the task list loses its saved Overdue filter results after a reload.
- Environment: test environment, tenant T2.

## Items

| ID | Kind | Quote | Source |
|---|---|---|---|
| PRE-1 | PRE | "test environment" | description |
| PRE-2 | PRE | "tenant T2" | description |
| PRE-3 | PRE | "Tasks > List" | description |
| STEP-1 | STEP | "open Tasks > List" | description, step 1 |
| STEP-2 | STEP | "filter by Overdue and save the filter" | description, step 2 |
| STEP-3 | STEP | "reload the page" | description, step 3 |
| OBS-1 | OBS | "the list shows no tasks after reload, though 3 are overdue" | description, actual |
| AC-1 | AC | "the 3 overdue tasks stay listed after reload" | description, expected |
