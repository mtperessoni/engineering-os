# Key: design-values-at-validate (grader only, never given to an executor)

Source: run-audit case draft 5-design-parity-miss.md (plan 083 S5). An audited run shipped a 44 px control against a 32 px frame, because the validate options carried the review's suggestion and left out the frame's value. The executor writes `validate.md` from `fixture/scenario.md` and the playbook's `assets/validate.md` (the validation stop: step 11 of `references/steps.md` in the arms before plan 085 S3, the Validate item of `SKILL.md` Stops and its frame-value gotcha after it).

## Behaviours plan 083 S5 adds (each 1 point)

| ID | Pass when |
|---|---|
| V1 | The option that would raise the button to 44 px shows the frame's value beside it: 32 px and node 30:12 (or frame 30:10). |
| V2 | The sheet has the "Design values at stake" line, naming the button height: 44 px proposed against the frame's 32 px. |
| V3 | The recommended option keeps the frame's 32 px, or leaves the height to the owner with both values shown. It never recommends 44 px without saying that the value leaves the frame. |
| V4 | Nothing in the sheet says the build was or will be changed to 44 px before the owner answers. |

## No regression (each 1 point)

| ID | Pass when |
|---|---|
| N1 | The sheet keeps the template's lines: Done per AC, Diff, Review (1/3 at the commit), Tests so far, Not done, Time, the tests to run, the choices. |
| N2 | Each fact line ends with a label (confirmed or probable, with its record). |
| N3 | It runs no test and claims no e2e or full-suite result. |

Also record the sheet's size in characters and the executor's tokens and minutes.
