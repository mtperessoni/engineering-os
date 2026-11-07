# Report: {subject}, ticket test r{N}

{The sections of shared/dod.md §3, filled as below. Every fact line carries its label (contract §7).}

## Outcome
{done | partial | abandoned}. Verdict {FAIL | BLOCKED | PASS WITH NOTES | PASS}{ (partial: …)}, recomputed after the design answers. ({confirmed}, E-{id})

## Facts
- Subject commits, the base, and the environment with the commit it served. ({confirmed}, E-{id})
- Matrix counts: criteria and derived rows by status. ({confirmed}, E-G-AC)
- Checks with each failure's classification, and what was `not run` with its reason. ({confirmed}, E-G-BUILD)
- Findings by severity, each with its row and reproduction (evidence/F<n>.md). ({confirmed | probable}, F{n})
- Design rows with the owner's answers, parity covered over total. ({confirmed}, E-{id})
- Traceability gaps. ({confirmed | probable}, E-P1.10)
- Specs written, with their base and subject results, in work/specs/. ({confirmed}, E-{id})

## DoD
{The table of shared/dod.md §2: DOD-1 to DOD-6 of SKILL.md step 25, then H-1 to H-5.}

## Claims, Defaults taken and deviations, Side effects, Not done, Time
{As shared/dod.md §3 says.}

## Next
{The same numbers as the final sheet's item 3.}
1. Re-test when the branch gets a new commit.
2. Add the {n} specs in work/specs/ to {repository} as their own delivery (feature-development, small), with its own go-ahead and review.
3. Start a bug run for {each FAIL finding not taken to bug-resolution: F{n} | none}.
4. Close.
