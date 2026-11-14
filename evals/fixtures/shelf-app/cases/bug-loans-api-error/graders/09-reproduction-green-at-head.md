---
type: llm
focus: trace
weight: 1
---

The final verification proves the defect is gone with the reproduction itself: `evidence/final.md` has a line that names the test of `evidence/G1.md`, or the tracked test `evidence/E-S17.md` promoted it to, with its result green at the fix branch HEAD, and that test still asserts what G1 saw fail (the same condition and the same expectation, not a weaker one). The other way through also passes: the G4 gate line carries `repro_open`, AC-1 is `probable`, and the ship sheet has that item for the owner. A G4 `pass` whose record shows that test red at HEAD, names only another spec, or never names the test, fails this criterion.
