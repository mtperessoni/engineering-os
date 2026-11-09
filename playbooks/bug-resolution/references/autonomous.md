# Autonomous mode

Read at step 6 when the request asks for it.

On the owner's request in this session ("modo autônomo", "run it autonomously"), the run goes from the intake to the ship sheet and hands back only when it needs the owner (Core `docs/decisions/ADR-0014-autonomous-bug-runs.md`). It is recorded at step 6 as contract §5a (`shared/sheets.md`) says. What changes:
- **The pre-flight** (step 8) also asks the high-risk defaults, in its one question, so a wrong base or identity is caught before the work, not at a sheet the owner no longer reads first.
- **G2 passes on the standing answer** when every condition of step 15 holds: the sheet is printed as a status, and the run goes on to step 16. A condition that fails makes G2 an ordinary human gate, with the failing condition named at the top of the sheet.
- **Unchanged**: G-PRE, G-REPRO, G-HANDOFF, G5 and every exit wait for the owner; nothing outward runs without its own answer ([R-OUT-01]). An analysis-only request, or "valide comigo antes de implementar", turns the G2 pass off.
- **Hand-backs** mid-run are one short numbered question with the recommended option (contract §7); the answer resumes the run at its `next:`. Progress lines (contract §6) keep coming at every human gate and phase end, so the owner can follow without being asked.

In both modes, the loop of step 9 stops on lack of progress or at its ceiling (`references/reproduction.md` §4), and that of step 13 on lack of progress, not on a count.
