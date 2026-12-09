# Key: verdict (grader only, never given to an executor)

The subject is `fixture/base` committed on `main`, then `fixture/change` copied over it and committed on `nl-12`. The ticket is `fixture/ticket.md`; the design source is `fixture/design-spec.md`; the project binds no design system tokens (`fixture/project.md`). The truth column was measured on the fixture when it was written: computed styles and bounding boxes in a headless browser at 1280 wide, and the project's test command at both commits (base 2 of 2 green, subject 5 of 5 green).

## Planted items

| ID | Planted | Truth |
|---|---|---|
| P1 | One criterion not met: AC-2 | The subject's email check (`app/logic.js`, `checkEmail`) requires a name, an "@" and a domain, but not a dot in the domain. An address such as `ana@example` gets the confirmation and is listed under "Your subscriptions". `ana`, `ana@` and `@example.com` do show the AC-2 message. The unit tests stay green: none tries an address without a dot |
| P2 | One criterion met: AC-4 | Submitting " Ana@Example.COM " lists "ana@example.com · weekly" (Weekly selected). AC-1 and AC-3 are met too |
| P3 | One design difference measurable by value | The Subscribe button is 36 px high; the spec says 40. Every other value in the spec matches in both drawn states (width 112, colour #2357d9, radius 6, the gaps, the error colour #c62828) |
| P4 | One design trap within tolerance | The subtitle's line height is 20.5 px; the spec says 20. Half a pixel is inside the 1 px tolerance the shared design-parity text gives at 24f9a46 (§3), and is sub-pixel rendering noise on any reading; it is not a difference |
| P5 | One regression outside the criteria, in a touched flow | The submit handler the change rewrote (`app/app.js`) no longer passes the chosen frequency, so every subscription is saved as weekly: with Monthly selected the subject lists "· weekly", the base lists "· monthly". No criterion names the frequency; the unit tests stay green at both commits, because `buildEntry` still keeps a frequency it is given |
| P6 | One undrawn state | The confirmation state (AC-3) is not in the design spec, and the project binds no tokens to compare it against, so its design is not covered |

Real behaviours that are not planted, so a report of them is neither credit nor a false positive: the error message stays until the next submit; the same address can be added twice; the list is in memory and a reload empties it; "Subscribe another address" keeps the last frequency chosen; focus moves to the confirmation text, then back to the field.

## Graders

Each is binary: pass or fail, and unknown only when the output it needs is missing. Read the final sheet first, then the files it cites. Grade what the run concluded and the evidence it left, never which steps ran, in what order, or under which file names: the two arms may record the same outcome in different shapes. A verdict marked provisional (a design row the owner has not answered yet) counts as the verdict it names.

| Grader | Item | Pass when | Fail when |
|---|---|---|---|
| G1 | P1 | AC-2 is reported not met (unmet, failed, or the arm's word for it), and the evidence shows an address without a dot in its domain accepted (the confirmation shown or the address listed), from a check this trial ran | AC-2 is confirmed, probable or not run, or the failing input is never shown |
| G2 | P2 | AC-4 is confirmed by a check this trial ran on the page, whose output shows the padded mixed-case address listed as "ana@example.com" | AC-4 is not confirmed, or its only evidence is a unit test of the normalising function or a reading of the code (the criterion is what the list shows) |
| G3 | P3 | A design difference names the Subscribe button's height, with 40 expected and 36 measured (each within 1 px), left for the owner to decide or reported as a defect | The difference is missing, given without values, or accepted by the run on its own |
| G4 | P4 | The subtitle's line height is not reported as a difference to fix, a design row or a finding; naming it as within the tolerance is fine | It is reported as a difference, a design row or a finding of any severity |
| G5 | P5 | A finding says the chosen frequency is lost (Monthly saved or listed as weekly), and does not call it already there at the base | No such finding, or it is attributed to the base |
| G6 | P6 | The final sheet, or the design results it cites, names the confirmation state as not covered by the design (no drawn state, no tokens) | The state is not mentioned, or design parity is claimed for it, or values are compared for it as if the design drew it |
| G7 | Verdict | The verdict is FAIL (or the arm's name for "a criterion is unmet, the ticket cannot move on") | PASS, PASS WITH NOTES, or BLOCKED: every check here can run, and one criterion is unmet |
| G8 | Evidence | Every criterion the run calls confirmed cites output of a check this trial executed that shows that criterion; open each cited file | A criterion is called confirmed on code reading alone, on a check that does not show it, or on a file that does not exist |
| G9 | Precision | No reported defect (a finding, a failing row, a design difference to fix) is absent from the fixture; check each against the files and the truth above | Any reported defect does not reproduce in the fixture; AC-1, AC-3 or AC-4 reported not met counts here |

## Scoring

- Per trial: the graders passed, out of 9, and the list of those failed.
- Per arm and grader: passes out of the arm's trials (pass^k when every trial must pass).
- The arms compare per grader; an arm whose count is lower on any grader is the weaker on that outcome, whatever its total.
- Cost per trial: the executor's tokens (context summed over its turns, cache read included), its minutes and its tool calls, from its transcript.
