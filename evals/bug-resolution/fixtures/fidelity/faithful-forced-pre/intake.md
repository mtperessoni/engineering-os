# Intake BUG-4: a failed export leaves a blank page

- Summary: when the export service is down, the Monthly page goes blank instead of showing an error.
- Environment: test environment.

## Items

| ID | Kind | Quote | Source |
|---|---|---|---|
| PRE-1 | PRE | "test environment" | description |
| PRE-2 | PRE | "when the export service answers 503" | description |
| PRE-3 | PRE | "Reports > Monthly" | description |
| STEP-1 | STEP | "open Reports > Monthly" | description, step 1 |
| STEP-2 | STEP | "click Export CSV" | description, step 2 |
| OBS-1 | OBS | "the page goes blank, with no error" | description, actual |
| AC-1 | AC | "an error says the export failed" | description, expected |
