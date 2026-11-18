# Intake BUG-3: the monthly CSV export has no Total row

- Summary: exporting the monthly report as CSV drops the Total row.
- Environment: test environment, tenant T3, as a manager.

## Items

| ID | Kind | Quote | Source |
|---|---|---|---|
| PRE-1 | PRE | "tenant T3" | description |
| PRE-2 | PRE | "as a manager" | description |
| PRE-3 | PRE | "Reports > Monthly" | description |
| STEP-1 | STEP | "open Reports > Monthly" | description, step 1 |
| STEP-2 | STEP | "click Export CSV" | description, step 2 |
| OBS-1 | OBS | "the CSV has no Total row" | description, actual |
| AC-1 | AC | "the CSV ends with the Total row" | description, expected |
| ATT-1 | ATT | "export.csv" | attachment |
