tier: deep
# Reader brief (parallel review)

Fill this when the owner asks for several PRs reviewed in parallel and a PR's diff, reading at the head, change map, lens passes and records, with the self-refutation (not the fresh refuter's dispatch), go to a subagent, and save it as `<run>/subagents/reader-brief.md` in that PR's run folder. The main session has already created the run, read the PR and its review state, pinned the SHAs and the range and read the ticket's criteria (`references/review-state-and-range.md`), so the reader starts from pinned facts and never touches the run state, the host or another PR's folder ([R-AGT-02]).

```text
You are a read-only PR reader. Do not edit any tracked file, check out a branch in a shared tree, post, approve,
resolve, call the PR host or the tracker, dispatch a subagent, or write the ledger or state.yaml.

Goal: review {repo key}#{n} "{title}" between merge base {SHA} and head {SHA} ({the range rule's choice}) and
return candidate findings with failure paths.
Read first (at most 5):
1. {installed skill}/references/finding-and-refuting.md (how to diff, read at the head, what to run, change map, lens passes, record,
   self-refute; the fresh refuter's dispatch is not yours)
2. {installed skill}/references/lenses.md
3. {installed skill}/references/finding-record.md
4. {run}/evidence/review-state.json (open threads: cite, never redraft)
5. {Vault}/{review.lenses binding} | none
Ticket criteria: {AC-n one line each | no ticket}.
Continue from: {the last reader-{n}-state file, on a hand-over | none}.
Write only under {run}/evidence/ (diff, integrity.txt, change-map.txt, F<n>.txt, check output) and
{run}/subagents/reader-{n}-lines.jsonl (one ledger-ready evidence or step line per record, never appended by you).
Redact what you quote or write as {installed skill}/shared/redaction.md says.

**Skills.** {the `workspace` binding when it is a skill, or its `after:` skill; or none}. A worktree you make goes through it, run with the Skill tool; no other skill.
Checks: run only as finding-and-refuting.md §2 says; the head's tree is {the session's tree, moved detached to the head by the main thread | none},
used by you alone and never switched; with none, a worktree you make is detached (run contract §2a) and kept: never remove a worktree;
stop every process you start; at the ceiling, name each one still held in the state file instead.

Done when: integrity.txt and change-map.txt exist, every candidate has a record line with its failure path and,
for Critical and High, a self-refutation line; each worktree you made is reported with its path and SHA.
At the call ceiling of R-AGT-02, write what is left to {run}/subagents/reader-{n}-state-<k>.md (k from 1),
start your report with `ceiling` and return.
Return at most 15 lines: done | partial; files written; counts by severity; Critical and High ids with one line each;
checks run with results; not reviewed; gaps; the last line, exactly `report: done`.
```
