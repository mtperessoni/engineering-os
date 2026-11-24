# Example: a finished go-ahead sheet

Read when: step 15 writes the first go-ahead sheet of a session. The project is fictional: "Larder", a recipe web app with two repositories, `web` (front end, with a Playwright suite in `e2e/` and the `repro` folder `e2e/repro/`, git-ignored) and `api`. It binds a tracker and `pr_base` for `api` only, so `web` takes a default.

## The sheet as printed

```markdown
# Go-ahead: LAR-88 Servings reset to 1 after switching units

Facts (no answer needed)
- Reproduction: e2e, evidence/repro/lar-88-servings.spec.ts, red 3/3 at 5c0ffee1d2a3: expected "4 servings", actual "1 serving" after switching to metric (confirmed, E-G1).
- Diagnosis: the unit switch rebuilds the recipe form from its defaults instead of the current state, so `servings` returns to 1; the test's form state before and after the switch shows it; confidence high (confirmed, E-S13-1).
  - Refuted: H2 api returns servings 1 in the converted recipe; the captured response keeps 4 (confirmed, E-S13-2).
  - Attribution: introduced by commit 7ab3e9f04c21 "unit toggle", client layer, web; from the history of web/src/recipe/useRecipeForm.ts, no bisect (probable, E-S14).
- Ticket claims checked: "fixed in 3.2" is wrong, no commit of LAR-88 on origin/main (confirmed, E-S13-3).
- Repositories and bases: web: main (default: no pr_base binding for web) at 5c0ffee1d2a3, fetched 3 min ago; api: not touched (confirmed, E-S5).
- Fix map:
  | Fix | Cause it removes | Recommended option (item 2) | Edit points (path:symbol:lines, from work/diagnosis/options.md) | Regression test (promoted path) | Min | Label |
  |---|---|---|---|---|---|---|
  | F1 | form rebuilt from defaults on unit switch | A | web/src/recipe/useRecipeForm.ts:useRecipeForm:41-68 (the reset on unit change) | web/e2e/recipe-servings.spec.ts | 35 | (confirmed, E-S13-1) |
- Risks and side effects: the shopping-list export reads the same form state, covered by AC-r1 (probable, E-S13-1: read at the base; AC-r1 proves it); no flag and no data change (confirmed, E-S13-1: the diff plan touches one hook).
- Safety net touched (guardrail, alarm, rollback switch, tenant configuration; R-SAFE-01): no (confirmed, E-S13-1: the fix touches useRecipeForm.ts only).
- Outside the project: none: the symptom's path runs through web and api only, both in the project (confirmed, E-S7).
- Planned outward actions, decided only at the ship sheet: push and PR of web; ticket comment (confirmed, E-S3: tracker and pr_host bound).
- Defaults taken and deviations: no deviation; pr_base of web = main, because web has no pr_base binding and origin/HEAD is main (confirmed, E-S3); lint_cmd of web = package.json "lint" (confirmed, E-S3); role = member, because the ticket names none (confirmed, E-S4).
- Other findings, not in this fix: the metric view rounds 0.5 tsp to 0 ml, about 30 min, own ticket (confirmed, E-S13-4: seen in the reproduction run).

Choices (answer by number; the recommended answer is marked)
1. Goal and out of scope: servings keep their value when units are switched. Not included: the rounding finding, a form-state redesign. Route M. A) go (recommended) B) go with the changes you write C) stop with the diagnosis
2. Fix option, per fix (F1): A) carry the current values into the rebuilt form; useRecipeForm.ts; 35 min B) stop rebuilding the form and convert the unit fields in place; 3 files; 70 min. Recommended: A, because it turns the reproduction green with the smallest change.
3. Estimate and slices for fix, review, final verification: 90 min = 35 fix + 20 review + 35 final verification with e2e; one slice. A) go (recommended) B) smaller: drop AC-r1 C) stop
4. Acceptance criteria, each with its proof method: AC-1 servings unchanged after a unit switch · regression 3/3 (web/e2e/recipe-servings.spec.ts); AC-2 (ticket) quantities convert with the servings kept · e2e; AC-r1 the shopping-list export shows the same servings · e2e. A) as listed (recommended) B) with changes

Answer like "1A 2A 3A 4A". Item 1 C ends the run with the diagnosis report. A B answer on items 1 to 3 changes the sheet: it is printed again and waits for a new yes. Item 4 left unanswered is taken as A, and the echo says so. Any other conditional item left unanswered blocks only the steps that depend on it.
```

Items 0, 5, 6 and 7 are absent because their conditions do not hold; the shown items keep the template's numbers, so an answer means the same thing in every run.

## Why it reads this way

- **The reproduction comes first and carries its numbers.** Expected and actual are on the first line, so the owner sees the defect proven before reading any cause.
- **Every fact line carries its label**, "none" and the defaults included, each risk its own. The cause is `confirmed` because the red test's own state shows it; the introducing commit is `probable` because it comes from history, not from a bisect. Each ID is one a step wrote (E-S3 bindings, E-S4 intake, E-S7 context map).
- **The fix map names the edit points and the regression test.** The place that changes is `path:symbol:lines`, as the investigation's `options.md` wrote it, and the shopping-list export that only needs checking is a risk, not an edit point. The reproduction becomes `web/e2e/recipe-servings.spec.ts`; the paths of the edit points and that test form `approved-files.txt`, so step 17 promotes it without reopening the sheet.
- **The defaults are in plain sight.** "pr_base of web = main" is the line most likely to be wrong; the owner corrects it here, not on a PR with the wrong base.
- **Each criterion shows its proof.** Every UI-observable criterion is `e2e` (`shared/ac-verify.md` §1a); a weaker method would be listed as a deviation.
- **Facts are not questions**, and the second defect is listed, not fixed ([R-DEL-03]).

## Answers and what the run records

- `1A 2A 3A 4A`: four `answer` lines (sheet `go-ahead`, item, verbatim), G2 passes, `stop_at_min` = the `elapsed_min` at the answer + 1.5 × 90 (contract §6). The echo "approved-files.txt written with 2 files" states a fact, so it ends with "(confirmed, E-G2)", the gate line written with the file.
- `pode seguir com a A, mas a base do web é develop`: echoed back as "Read as 2A, and pr_base of web corrected to develop. Not settled: items 1 and 3. Item 4 taken as A, as listed." G2 waits for 1 and 3; the correction is an `answer` line and the default line changes.
- `pode seguir, implementa e já abre o PR`: a blanket yes given after the sheet, echoed in one line ("Read as 1A 2A 3A 4A"). The "abre o PR" part is also recorded as the `outward` line of `shared/sheets.md` §5a (`sheet: go-ahead`, `item: outward`, `standing: true`): in this session, a ship sheet whose verification passed with every AC row confirmed opens with "Running push and PR as you asked at the go-ahead; reply to stop" and runs those two items, while the ticket comment is still asked. A failed check, a probable row, a deviation or a later session asks them as usual.
- The same words in the request that started the run, before any sheet existed, answer nothing: the sheet is printed and the run waits. The exceptions are an evaluation standing answer and hyper mode (`shared/sheets.md` §5a).
- `LAR-88 --hyper` as the request: no stop of step 15 holds for this sheet. No item 5 or 6 is shown, and its two high-risk defaults, the base of web and the role, were settled at G-PRE, so its Defaults line cites E-G-PRE for both instead of E-S3 and E-S4. It opens with "Hyper: going ahead with the recommended answers; reply to stop or change (confirmed, E-S15-hyper)", records `1A 2A 3A 4A` as standing answers and goes on to step 16. Had the introducing commit been the cause's only support, item 1 would still pass, with `assumed: true` and a line under Assumed decisions. Had the base of web or the role still been a default, it would open with "Hyper mode paused: {that stop}" and wait.
