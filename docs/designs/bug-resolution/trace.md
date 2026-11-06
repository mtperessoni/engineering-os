# Trace: `bug-resolution`

> Load this when you need to know which owner habit a step of the bug playbook encodes, and why. Step IDs refer to [README.md](README.md) §3. The brief's 24-step and 14-output coverage tables, the REQ-U1 element map and the cited-rule table were cut on 2026-11-06 (copy in the Vault `os-plan/cut-2026-11-06/designs/bug-resolution/trace.md.before`); the v1 build slice regenerates the habits table against v1's step IDs (R2-D17).

## 3. Owner habits encoded

Source: Vault os-plan/research/historical-pattern-analysis.md, cited as "history §N" for its sections; pattern IDs stay valid.

| Owner behaviour | Evidence | Encoded as |
|---|---|---|
| Reproduce first with e2e on TEST, diagnose, validate, fix with tests, rerun | P01: 8 sessions, ≈21 prompts, typed verbatim in 2; backlog #1 | P1 → P4 order; G1.7 before any diagnosis; v0 (README §1) |
| Plan and validate before code, autonomy after "go ahead", numbered answers | P03: ≈34 prompts in 16 of 30 sessions; P25 | One go-ahead sheet (G2.8); no human gate between G2.8 and G5.4 |
| Reviewer before the PR; posts only after the owner's OK; a comment rendered "undefined" | P05, P06, P18 | Ship sheet G5.4 after S5.1 and S5.2; S5.3 render check |
| "Was the problem really ours?"; "the BFF is still ours" | P17: 4 sessions | S2.3 attribution; S2.9 prepares a second repository with its own conventions |
| "Are we 100% green on all ACs?"; "prove what is not proven" | P02: 7 sessions, ≈19 prompts | G4.4 computes coverage from the AC matrix |
| Test users, tenants, flags and permissions re-asked | P09 and history §5 item 1: ≈28 prompts in 6 sessions | `overlay:environment.md` at S1.2; log source in the same map (no question) |
| PR opened on the wrong base for a related service | history §5 item 2 | Base read per repository at S2.9; DOD-8 |
| Watches a first reproduction; reruns headless | owner feedback, round-1 EF-16 | S1.6 headed first run; S4.1 headless |
| Work on another subject's tree | history §5 item 4 | S1.1, S2.9 |
| "What is left?" pings | P14: ≈15 prompts in 5 sessions | S0.3 scope line; progress lines at the points R-PROG-01 names |
| Heavy pipelines abandoned; acceptance agents used once in 210 sessions | history §8 | v0 as one file; one session; reviewer only inside `code-review` |

"Done" for the owner (history §6): reproduced, fixed, proven in the target environment, every AC, root cause with attribution, minimal change.
