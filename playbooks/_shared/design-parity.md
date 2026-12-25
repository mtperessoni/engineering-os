# Design parity: compare with the bound design

Read when: a run changes or tests a user-facing screen (feature-development, ticket-tester, bug-resolution when the symptom or the fix shows in the UI), or a hand-back reports on [R-PROOF-01] P-DESIGN.

**Goal.** The touched screens are compared with the bound design by value (spacing, size, colour, radius, type, copy) and structure, at the states and widths the bound frames show, and each difference is listed for the owner with the design's value and the built one. How the design is read and how the comparison is made is yours to choose; the design source is the one the ticket links or the project binds (the `design` binding), whatever the tool. A design given only as an image supports structure and order only, and the hand-back says the values were not compared.

**Decisions that are the owner's**
- **A criterion that differs from the design** (its copy, or a property it names: size, colour, spacing, state, layout) is a question to the owner that shows both sides: the criterion's wording or value, the design's value and the frame link. It has no recommendation and is marked "owner decides"; the owner's general words ("exactly like the design") name no side, and an answer that names no option does not take it (`shared/delivery-contract.md` §5). Until the owner names a side, nothing is built or asserted for that property; found after the plan or go-ahead, the run stops and asks at once.
- **A user-facing change with no design source** is one question at the plan, with a recommendation (the design system's tokens, a sibling screen, a known good commit, the owner's words). When the owner confirms there is none, the sheets say "no design source" and the verdict is at best PASS WITH NOTES.
- **No user-facing UI** (an API, a job, a library): there is no design bar; the touched flows are still proved by an API or job-level e2e.
