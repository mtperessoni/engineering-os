# Finish (step 31; G-DOD)

Read when step 31 starts.

31. **Finish.** Copy every spec the run wrote, with its base and subject outputs, to `work/specs/`, then delete it from each tree; every tree stays and is listed in the report with its branch or SHA, until the ticket is merged (`shared/workspace.md` §2a step 5, EFF-32), and a regression test P6 committed is tracked and never deleted. Then follow `shared/dod.md` §1 (read at entry). The closer's ticket-tester inputs, for `shared/closer-brief.md` rendered into `subagents/closer-brief.md` (`shared/subagents.md` §4d) for one `eos-executor`: the DoD source (the items below), the report template `assets/report.md`, the proof check `checks.mjs verdict`, and this step's last line for the final message. The DoD items, each met or not with its evidence:
    - DOD-1 to DOD-5: the five bullets of `SKILL.md` Done when, in their order, as written there (a bullet that does not apply, such as After a fix with no P6, is `n/a` with its reason);
    - DOD-6: its opening paragraph, the verdict on the final sheet and the report being the one `checks.mjs verdict` prints;
    - DOD-7: every finding has steps, expected against actual, evidence and a severity;
    - DOD-8: the first and fourth bullets of `SKILL.md` Hard limits held (each commit after G-FIX with its `side_effect` line).
    `report.md` follows `assets/report.md`. The run closes `done` when every DoD item is met, whatever the verdict. The final message opens with the verdict, then criteria confirmed of total, findings by severity and design rows, then the one next step from Next.
