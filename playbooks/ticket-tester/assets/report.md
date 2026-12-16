# Report: {subject}, ticket test r{N}

{The sections of shared/dod.md §3, filled as below. Every fact line carries its label (contract §7).}

## Outcome
{done | partial | abandoned}. Verdict {FAIL | BLOCKED | PASS WITH NOTES | PASS}{ (partial: …)}, recomputed after the design answers. ({confirmed}, E-{id})

## Facts
- Subject commits, the base, and the environment with the commit it served, its flags and identities (by variable name). ({confirmed}, E-{id})
- Matrix counts: criteria by status; QA findings by severity and cause. ({confirmed}, E-G-AC; after a fix, E-G-GREEN)
- Checks with each failure's classification, and what was `not run` with its reason. ({confirmed}, E-G-BUILD; after a fix, E-G-GREEN)
- Findings by severity, each with its row and reproduction (evidence/F<n>.md). ({confirmed | probable}, F{n})
- Design rows with the owner's answers, parity covered over total. ({confirmed}, E-{id})
- Coverage gaps and the answer taken (A or B), traceability findings. ({confirmed | probable}, E-P1.10)
- Specs written, with their base and subject results, in work/specs/. ({confirmed}, E-{id})
- {After a fix only} Fix to green: the fix sheet's answer, the fix branch and its commits, each fixed finding with its regression test (red at the anchor, green at the fix HEAD), the touched modules' tests at the fix HEAD against the baseline, the verdict before and after, the push answer. ({confirmed}, E-G-FIX, E-G-GREEN)

## DoD
{The table of shared/dod.md §2: DOD-1 to DOD-8 of `references/closing.md`, then the H-4 row with its evidence ID. H-1 to H-3 and H-5 are not copied: `ledger.mjs validate <run>` prints them.}

Next carries the final sheet's item 3 numbers. The phase timeline, the minutes and the deviations are not written here: `node "$EOS_CORE/tools/run-log/log.mjs" phases <run>`, the ledger's `deviation: true` lines and `ledger.mjs validate <run>`; defaults and side effects are in final-message.md.

## Not done
{Each item, its estimate and where it goes | none}

## Next
1. Re-test when the branch gets a new commit.
2. Add the {n} specs in work/specs/ that the fix did not promote to {repository} as their own delivery (feature-development, small), with its own go-ahead and review.
3. Start a bug run for {each FAIL finding neither fixed by P6 nor taken to bug-resolution: F{n} | none}.
4. Close.
