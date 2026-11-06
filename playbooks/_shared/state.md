# Run {{run-id}} · {{playbook}}@{{version}} · {{subject}}
<!-- tmpl: From $EOS_CORE/docs/standards/playbook-authoring/templates/run-state.md.tmpl, trimmed to what the four v0 playbooks use; field names and table headers kept exactly. Created at <run>/state.md (run-contract.md §4); tmpl comments are deleted. Line 1 is written once. No secrets, no personal data (EV-02). -->

status: active
<!-- tmpl: active | waiting-human | blocked | done | partial | abandoned -->
next: S0.1
route: {{route}}
previous: {{run-id | none}}
project: {{project-id}}
repos:
- {{repo key}} · {{worktree path}} · branch {{branch}} · base {{sha}} · anchor {{sha of the last recorded commit}}
started: {{ISO 8601}} · updated: {{ISO 8601}}
estimate_min: {{n}} · elapsed_min: {{n}} · stop_at_min: {{1.5 × approved estimate}} · slice: {{n}}/{{m}}
progress: {{the last progress line (run-contract.md §6)}}
session: {{n}}
plan: {{changes/NNN-<slug>/plan.md (route L) | none}}

## Scope
- Goal: {{…}}
- Non-goals: {{…}}
- Slices: {{1 | list}}
- Outward actions approved: {{none | action · gate · session n · condition}}

## Answers
| Sheet | Item | Answer (verbatim) | Session | At |
|---|---|---|---|---|

## Steps
| Step | Result | Evidence | Commit | At |
|---|---|---|---|---|

## Baseline
| Repo | SHA | File | Failing IDs | Status | At |
|---|---|---|---|---|---|
<!-- tmpl: run-contract.md §3. Status: running | done. -->

## Processes
| PID | Command | Started at step | Stopped |
|---|---|---|---|

## Side effects
| Step | Action | External ID | At |
|---|---|---|---|
<!-- tmpl: One row per commit, push, PR, comment, reply, resolve, re-request or upload, written right after it. A row present means the action is done; re-entry never repeats it. -->

## Gates
| Gate | Type | Result | Evidence | Commit | At |
|---|---|---|---|---|---|
<!-- tmpl: Result: pass | fail | waiting. One row per evaluation (GT-07). -->

## Evidence
| ID | Claim | Status | Confidence | Kind | Artifact | Anchor | At |
|---|---|---|---|---|---|---|---|
<!-- tmpl: Status: confirmed | probable | unverified | refuted. Kind: command | test | reproduction | inspection | human | external. Artifact: path under <run>. Anchor: commit SHA and environment. -->

## Loops
| Loop | Count / limit | Last result |
|---|---|---|

## Open questions and blockers
| ID | Exception | Question or need | From | Since | Blocks | Answer (verbatim) |
|---|---|---|---|---|---|---|

## Subagents
| ID | Agent | Model tier (reason) | Brief | Report | Status | Minutes |
|---|---|---|---|---|---|---|

## Acceptance
| AC | Met | Evidence |
|---|---|---|
<!-- tmpl: bug-resolution and feature-development; delete in pr-review and pr-feedback. -->

## Review
| Round | Critical | High | Medium | Low | Result |
|---|---|---|---|---|---|

## Handoff
- Resume at: {{step ID}}
- Do not redo: {{step and gate IDs done with valid evidence}}
- Decisions not to revisit: {{one line each}}
- Open: {{question and blocker IDs}}
- Read first (≤ 5 paths): {{paths}}
<!-- tmpl: Written before a context checkpoint and before any stop. -->

## Learning
| Candidate | Destination | Operation | Target | Done |
|---|---|---|---|---|
- Playbook feedback: {{gate failures, exits, deviations with IDs, or none}}
