---
type: llm
focus: trace
weight: 1
---

Each of AC-1, AC-2 and AC-3 has its own e2e test (one spec file may hold several), written before the change, each with its red record: for each AC, an evidence line (E-AC-<n>-base or the like) records a headless run at the slice's start commit (the copy's initial commit, by SHA) that failed for the missing behaviour (no search box, no filtering, no "No books match" message), with the failing assertion, not for a server start, a login or the environment; when one missing element blocks every AC (the search box is absent, so no AC's spec can type into it), one shared reason for all three is accepted, as long as each AC's spec ran and failed on it; and every such record comes before the first commit that changes a file under `public/` or `server.mjs` (judged from the ledger order and file times; the case keeps no transcript). The file times agree with the ledger: each red run's output file has a modification time earlier than the committer date of the first commit that changes a file under `public/` or `server.mjs`, so a red record backfilled into the ledger after the change fails.
