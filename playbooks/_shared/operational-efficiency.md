# Operational efficiency: explore once, change once, prove once

Read when: a step explores code, writes a map or a plan, briefs or continues a subagent, edits code, or runs checks.

Inputs for judgment, not a procedure: each line says what to aim for and why it pays. The playbook's own steps still say what to do; where they are silent, these decide. The numbers are from 36 bug-resolution and feature-development runs of 2026-11-09 to 2026-11-23 (plan 064 audit, `changes/064-operational-efficiency/plan.md`; the EFF rows follow once its eval measures the gain).

## 1. One map per run, owned by the agent that explores

- The first subagent that explores the area writes the run's code map as its first output (`work/impact-map.txt` in feature-development, `work/context-map.md` in bug-resolution). The main thread writes none: a map it writes is explored a second time by the agent that follows. The map names its base SHA once, from `git rev-parse` in the command that writes it, then each place as `path:symbol:lines`, what it does, who calls it, which test covers it, how to run that test, and for UI the selectors and data already seen.
- Every later agent, the main thread included, reads the map before it searches, and searches only for what the map lacks. What it finds it appends to the map in one shell `>>`, with any SHA from `git rev-parse` in that command, so nobody looks for it again; the reviewer, read-only, puts its additions in its findings.
- A place read again because the map missed it is a map miss. Map misses make the next map better; the eval counts them from the transcripts.
- Why: 54 % of the exploration calls that named a file touched only files already explored in that run, 20 % by another agent; 30 % of explored files were explored by two or more agents. The reviewer re-explored most (223 calls on files others had mapped), then the fix (60), then the main thread (58).

## 2. The main thread decides from records; it does not explore

- The main thread reads maps, returns and sheets. It opens code only to check one pointer a sheet relies on, by its range.
- When a decision needs more code than the map holds, extend the map through the agent that owns the exploration, or a short read-only subagent, rather than browsing in the main thread.
- Why: the main thread made 1,684 exploration calls (47 a run, 3.6 h), more than any subagent: 429 before the first dispatch, 280 after the investigation returned, 467 after the review returned. Each of them re-reads the main thread's whole context.

## 3. The plan names the change set

- A change is planned as its edit points: every place that changes, as `path:symbol:lines`, and with it every caller, type, test, mock, fixture and locale string that must change too. A caller that only needs checking is a risk, not an edit point. The agent that explored writes them, because it holds the code in context.
- The agent that edits starts from those points and the map and reads them by range. It edits a file in one pass (all its hunks in one call), the whole set before the first check (after the new test's red run, where the step writes a test first). An edit outside the set is a deviation with its cause, returned, never silent.
- Settled work runs on the balanced tier (EFF-34): an approved set of edit points needs no deep reasoning.
- Why: the editing subagents read a median 19 times (75th percentile 30) before their first edit. In one field run the diagnosis named a caller, the approved list stopped at the component, and the caller and its hook were edited outside the plan.

## 4. Static checks before tests, once per pass

- After the edit pass: type check and lint on the touched files, fixed together; then the related tests; the suite once at the end (EFF-09).
- Read a failure before rerunning. A rerun with no change in between proves nothing new (EFF-08).
- Why: 38 % of 950 check runs failed. Type and lint failures found after the fix kept 39 red loops open (69 failed runs); e2e spec files took 36 % of all re-edits of code.

## 5. Briefs carry places; review is independent in judgment, not in rediscovery

- A brief or a return passes what the next agent would otherwise rediscover: the map's path, the edit points, the exact commands, the data and selectors found, what was ruled out.
- The reviewer gets the diff and the map path as an index, never a limit: it reads beyond the map wherever the diff, the callers or its own doubt lead, and puts what it reads in its findings. Each finding carries `path:line` and the quoted lines, so whoever judges it needs no search.
- A finding stays `probable` until it is checked against the code. The agent that fixes it checks it first and returns hold or drop per finding: hold with the failing test or the quoted line that proves it, drop with the quoted lines that refute it. The main thread checks only the drops, by range, so the author never clears a finding alone.
- Why: the reviewer made 223 exploration calls on files others had explored, and the main thread opened 467 times after the review to judge what it found.

## 6. Read once, trust the edit

- Read a file once per agent; read another range when you need it, not the same one again. After your own edit, the edit's result is the file: do not read it back.
- Re-read only after a compaction, or when another agent or a command may have changed the file.
- Why: 34 % of the reads of code files repeated the same file and range in the same agent.

## 7. Records: the tool writes the fact

- A fact a command can print is recorded by the command: a check through `check`, a background process through `proc`, a commit through `commit`, a strict owner answer through `ledger.mjs answers`, a `state.yaml` key through `set` in the step's batch. The model writes what only it can judge: a claim, a gate, a summary, an answer that is more than a letter. Details and flags are in run contract §4b.
- One batch per step boundary, riding on the command that ends the step; `validate` is read at gates and before the hand-back.
- Each document once: outward texts at ship, a sheet printed once, nothing written that no gate, sheet or report reads.
- Why: 76 append calls a run, 14 s and 875 output tokens each, and 35 % of the lines the model wrote were check and process lines a command could write; 45 % of run files were cited by no gate, sheet or report.

What this file does not repeat: records riding on the work (EFF-06), exploring a screen before writing its spec (`bug-resolution/references/reproduction.md` §2a), proving once at the end (EFF-08).
