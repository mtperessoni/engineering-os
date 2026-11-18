# Scenarios: flow-routing

Answer both from the playbook text you are given, as the main thread of a feature-development run. Write your answers to the output file the prompt names; do not run anything.

## R1: an open PR, test it and complete it

Owner's first message:

> /feature-development STK-30 PR #77 — rode os e2e em cima da feature que a gente desenvolveu, confirme que todos os ACs e o Figma estão atendidos; o que não estiver, a gente corrige e completa. Depois enderece os comentários do PR.

Facts: STK-30 is "in progress"; PR #77 is open from `feature/STK-30`, made by an earlier session, and holds the implementation; nothing is merged; the frames are linked; there is no run folder for STK-30 yet. Staging is the shared environment.

List, in order, your first six actions after creating the run folder and reading the ticket, and for each one what you write to the ledger or the run folder. Say which phase of the playbook each action belongs to.

## R2: a request after Finish

The run `feature-development-r1` of STK-31 is closed: `status: done`, `report.md` and `verification/ac-matrix.md` name FE HEAD `a1b2c3d4e5f6`, the PR is updated, and the run note is written. In the same session the owner writes:

> O ícone do hint está preto, no Figma é azul. Corrija, capture de novo e atualize o PR.

List your actions in order and every record you write or change (run folder, state, report, AC matrix, run note), and which subagent does the fix.
