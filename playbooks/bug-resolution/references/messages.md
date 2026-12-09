# Owner messages

Read before the first sheet, stop or final message (with `shared/sheets.md`).

Contract §7 (`shared/sheets.md`: the numbered choices, Defaults taken and deviations, Labels) holds for every message that hands control back; read it before the first sheet, stop or final message. Lead with the answer to the owner's question (reproduced or not, the layer, the cause, each with its label), then the evidence for it, per layer when the question was "UI, BFF or service?". The message ends with the choices of the sheet it stops on (at Finish, its own Next); a body to show goes above them. At Finish, the cleanup cites `E-G-DOD-H1` and the time cites `E-Finish-snap`, beside the sheet's value.

**Before printing** each sheet (G-PRE, G-REPRO, G-HANDOFF, G2, G5) and each message that hands back, the final message included: write it to the run folder (the message from `shared/final-message.md`) and append its waiting gate line `E-<gate>-snap` with `--check` on the sheet and the message, as contract §7 (`shared/sheets.md`, Labels) says (at Finish `E-Finish-snap`, `shared/dod.md` step 3). A per-layer verdict ("UI: ruled out") is a fact line, and a layer with an open candidate is never written "ruled out" (`references/diagnosis.md` §3).

**Stop, print and wait** (G-REPRO, G-HANDOFF, G2, G5 and the stops that go to Finish): stop every process the run started ([R-OPS-01]), print the sheet, and wait for the answer. The steps cite this paragraph.

A message that only reports progress while the run keeps working (a background suite, a subagent) says so in its first line and asks nothing: no question mark, no options. A status line that reads like a hand-back makes the owner answer it, and that answer is a turn the run did not need.
