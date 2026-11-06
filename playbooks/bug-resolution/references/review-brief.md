# Default review brief (step 20)

Read when the project has no `extensions/bug-resolution/EP-review.md`. The reviewer is one read-only subagent (contract §7); it reads and reports, never edits, posts or approves.

Give it:
- the combined diff of every repository of the run, base SHA to HEAD each (contract §3 base);
- the approved acceptance criteria and the root-cause claim with its status;
- `evidence/G1.7.md` and the step-16 test names;
- the project's `review` lenses file when bound, as extra passes.

Ask for these core passes, in order:
1. **Cause**: does the change remove the root cause named in the go-ahead, or only hide the symptom?
2. **Test**: does the new test fail without the fix for the reported reason, and would it catch the same defect coming back?
3. **Scope**: only the approved files; no unrelated refactor, no change to a safety net the sheet did not list.
4. **Regressions**: adjacent flows that read the same data or code path; error and empty states.
5. **Safety**: no secret, credential or personal data in the diff, tests, fixtures or logs; no weakened check.

Return, at most 15 lines ([R-AGT-02]): one line per finding with severity (Critical, High, Medium, Low), `file:line`, what is wrong and a concrete failure scenario; then "no further findings" or the passes not completed. Findings stay `probable` until this session checks each one.
