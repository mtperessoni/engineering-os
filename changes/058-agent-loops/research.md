# Plan 058 research: agent loops, against our playbooks and runs

> Load this when you need the evidence behind plan 058 or behind [`docs/standards/playbook-authoring/loops.md`](../../docs/standards/playbook-authoring/loops.md). It holds three things: what the public sources say about agent loops (§1), how the 14 playbooks loop today (§2), and what the recorded bug runs measure (§3). §4 covers the run artifacts.

Claims are tagged:
- **confirmed**: read in the file or measured from the records;
- **probable**: from a read-only mapping subagent's report and not re-read here, or an estimate.

Collected 2026-11-18, session `engineering-os-8e`.

## 1. Sources and what they say

### Sources

- [S1] Claude Code team, *Loop engineering: Getting started with loops*, claude.com, 2026-06-30. https://claude.com/resources/articles/getting-started-with-loops [verified-source]
- [S2] Addy Osmani, *Practical Loop Engineering*, 2026-08-14. https://addyosmani.com/blog/practical-loop-engineering/ [secondary]
- [S3] Anthropic Engineering, *Effective harnesses for long-running agents*, 2025-11-26. https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents [verified-source]
- [S4] The "Ralph" loop write-ups: https://humanlayer.dev/blog/brief-history-of-ralph and https://sidbharath.com/blog/ralph-wiggum-claude-code/ [secondary]

### Kinds of loop [S1]

| Kind | Trigger | Stop | Claude Code feature |
|---|---|---|---|
| Turn-based | A user prompt | — | Plain turns |
| Goal-based | — | The goal is met, or a turn cap | `/goal`: an evaluator model checks the goal each time the agent tries to stop |
| Time-based | An interval | — | `/loop`, local to the session; `/schedule` for a cloud routine |
| Proactive | An event or schedule, nobody watching | — | Routines, composed of `/schedule`, `/goal`, skills and auto mode |

Two framing points from [S1]:
- Start with the simplest kind.
- What the human hands off differs by kind: turn-based hands off the check, goal-based the stop, time-based the trigger, proactive the prompt.

### Stop conditions [S1][S2]

- Stop on deterministic criteria.
- Always set a turn cap.
- Add a progress guard: abort after two turns with no improvement.
- A third identical attempt is a signal to stop.
- Vague goals ("until the UI is good") are a poor fit for a loop.

### Verification [S1][S2][S3]

- Give the agent a way to check its own work: a skill, a browser, an MCP.
- Use a separate checker in a fresh context; the maker does not grade its own work.
- [S3] found agents marking features done without end-to-end tests. Its fix: a feature passes only after the agent has tested it like a user would.
- [S2]: do not delegate judgment along with the task.

### State between iterations [S3][S4]

- An initializer session writes:
  - `init.sh`;
  - a progress log;
  - a JSON feature list with a `passes` field that agents may only flip (JSON because a model rewrites Markdown more freely);
  - a first commit.
- Each later session follows the same opening routine: read the progress log and git log, run `init.sh`, run a basic end-to-end check, then work.
- Compaction alone is not enough.
- [S4]:
  - A fresh context per iteration, with progress in files and git, beats one long context.
  - Short prompts beat long ones.
  - Verification runs outside the model.
  - Watch the first iterations before leaving a loop unattended.

### Cost, parallelism and anti-patterns [S1][S2]

**Cost and parallelism:**
- Scripts beat re-derived steps.
- Model and effort choice is the main cost lever.
- Pilot large fan-outs first.
- Match a routine's interval to how fast the watched state changes.
- Parallel work goes in worktrees: about 5 concurrent agents in [S2].
- Watch closely anything that touches auth, security or money.

**Anti-patterns:**
- one-shotting a project;
- declaring done early;
- vague goals;
- loops with no cap;
- multi-agent loops for small tasks.

## 2. How the playbooks loop today

The map below comes from a read-only subagent that read the 14 `SKILL.md` files, their referenced phases, `_shared/` and `agents/`.

Re-read in this session (**confirmed**):
- pr-feedback stops after the push read-back (`SKILL.md:76-80`);
- product's design review says "at most 2 rounds ([R-REV-01])" (`p2-design.md:9`);
- feature-development's Ship ends at the read-back (`SKILL.md:100-104`).

Everything else is **probable**.

### Strengths (aligned with §1)

- **Limits and stops.** One table of loop limits (`_shared/exceptions.md` §3), plus `X-REPEAT` and `X-BUDGET` at 1.5× the estimate.
- **Reproduction keeps going only while it progresses:** each attempt must show a new failure signature. It is capped at 5 attempts or 15 minutes per method (`bug-resolution/references/reproduction.md:63-64`).
- **Diagnosis stops after two rounds** that refute nothing (`diagnosis.md:51`).
- **Goals that a command decides:**
  - G1: a test red at the base;
  - G4: everything green at one HEAD (`ledger.mjs` refuses a G4 pass without the reproduction green);
  - ticket-tester G-GREEN;
  - doc-audit G5.1.
- **Checkers that are not the author:**
  - pr-review's fresh refuter sees only the claim and the code hunk;
  - executors run on the balanced tier and reviewers on the deep tier;
  - product waves run each task's acceptance command themselves, and a task that fails twice escalates to the deep tier.
- **State outside the model:** `state.yaml` with its `handoff` block, the ledger, and a subagent's progress file for a hand-over at its call ceiling (at most 2 hand-overs).

### Gaps

| # | Gap | Where | Status |
|---|---|---|---|
| G-1 | Nothing watches CI or new comments after a push. Each playbook reads the push back once and stops. | feature-development `SKILL.md:104`; bug-resolution `p7-ship.md`; pr-feedback `SKILL.md:76-80` | confirmed |
| G-2 | A review cap cites a rule that says something else. R-REV-01 sets 5 rounds, with exceptions only for feature-development (3) and for Markdown-only rule or playbook text (1 round), yet the product design review says "at most 2 ([R-REV-01])". | `product/references/phases/p2-design.md:9` | confirmed |
| G-3 | Product's design and wave reviews and feature-development's review have no "a round worse than the last" stop. | `p2-design.md`, `p3-build.md`, feature-development Review | probable |
| G-4 | Loops with no cap: the ticket-tester G-ASK re-ask, the product-ticket approve-to-draft cycle, and pr-feedback review rounds (no counter or state between rounds). | ticket-tester `SKILL.md:49`; product-ticket Approve; pr-feedback `SKILL.md:71,77` | probable |
| G-5 | Checks closed by their author: doc-audit's judgment pass, product-ticket's quality gate (one self-check plus one rerun), and pr-feedback's review below its risk threshold. | `doc-audit/references/phases/p1-p2-passes.md:16`; `product-ticket/references/quality-gate.md:3`; pr-feedback `SKILL.md:71` | probable |
| G-6 | Proactive work exists only as the Bitbucket PR review job. Nothing picks up tracker work. pr-review round N+1 waits for the owner, though the job's T5 class already detects a moved head. | `tools/cron/runner.mjs` | probable |
| G-7 | The repeated setup (stack, login, data) is prose in the project's environment map. No script runs it first. | project a `environment.md` (22 KB, Vault) | confirmed |

Maintenance that could run on a schedule (Vault backup, alert scan) stays manual by the owner's decision, so it is not a gap.

## 3. Where a bug run's time goes

**Data:**
- the ledgers of 27 bug-resolution runs in the Vault (project a, 2026-11-07 to 2026-11-17);
- minutes between ledger timestamps;
- scripts in the session scratchpad (`phases.mjs`, `phases2.mjs`), not kept.

**Caveats:**
- The investigation subagent's lines reach the ledger in one batch when it returns. So reproduction and diagnosis cannot be split; the table counts them together as "investigation", from step 8 to G1.
- Tokens are not in the ledger.
- "Active" is the wall time minus gaps over 20 minutes. That undercounts a subagent working for more than 20 minutes without a line.

| Phase | Median minutes | Runs with data |
|---|---|---|
| Intake and pre-flight | 3 | 26 |
| Investigation (reproduction and diagnosis) | 13 | 26 |
| G1 to the go-ahead sheet | 2 | 22 |
| Owner's go-ahead answer | 1 (most runs under hyper) | 21 |
| Fix (from the answer to the first review) | 15 | 20 |
| Review (median 2 rounds) | 4 | 20 |
| Verification (last review to G4) | 5 | 20 |
| Owner's ship answer | 15, with outliers of 17 h and 35 h | 12 |
| **Wall total** | **81** | 27 |
| Active total | about 50 | 27 |

**Findings:**
- **The median reproduction is not the bottleneck** (confirmed). Investigation took about 13 minutes against about 24 for fix, review and verification.
- **The reproduction tail is real** (confirmed):
  - 3 of 27 runs failed G1, and each failure held its run open; one wall reached about 67 hours;
  - one run needed 8 attempts;
  - one investigation reached its call ceiling after 4 setup fixes.
- **The cause of that tail is environment and test data, not the attempt loop** (confirmed from the lessons in the ledgers):
  - the dev server exits silently;
  - one start script fails under `cmd`;
  - the QA login lacks the property;
  - the test environment has no data for the case.
- **The longest walls are waits after the code is done** (confirmed): the ship answer, and 4 runs `waiting-human` at step 22 (the ticket comment hyper leaves for the owner) for up to 6 days.

Plans 056 and 057 measured the main thread independently (in their `research.md`):
- about 47 active minutes per run: tests 26 %, prose 25 %, records 24 %;
- the e2e loop is the largest sink in feature work.

Both agree with the above.

## 4. Run artifacts against §1

**Data** (confirmed):
- 29 bug run folders in project a;
- file patterns and bytes;
- ledger bytes by `kind`;
- samples read from one run of 2026-11-13 and one of 2026-11-17.

**The cost of a record is the call that writes it, not its bytes.** Every call re-reads the context (`efficiency.md`, cost model). Files per run went from 10–15 (2026-11-07), to 70–133 (2026-11-09 to 13), and back to 14–64 (2026-11-16 to 17) after plans 036 and 039.

### Essential and aligned

| Artifact | Its role in a loop |
|---|---|
| `state.yaml` with `handoff` (`next`, `decisions`, `open`, `read_first`; `do_not_redo` is derived by `ledger.mjs`) | The progress file [S3] |
| `intake.md` | A snapshot of the goal |
| `verification/ac-matrix.md` | The feature list with pass status [S3] |
| `evidence/repro/attempts.md`, `work/diagnosis/hypotheses.md` | The memory of the reproduction and diagnosis loops, feeding their progress guards |
| `subagents/*-progress.txt`, `*-id.txt` | Hand-over at the call ceiling, while the run is open |
| Ledger `gate`, `answer`, `side_effect`, `review` | What resume reads; the double-post guard |
| Worktree per ticket with base and anchor SHAs | The git checkpoint [S3] |

### Flood: the fact lives elsewhere

| Artifact | Evidence | Where the fact lives | Owner |
|---|---|---|---|
| `subagents/*-lines.appended-N.txt` (66 files) | Exact copies of lines already appended to the ledger (`run-contract.md:92`) | `ledger.jsonl` | 056 slice 2 (staging line files) |
| `E-S3`, `E-S4`, `E-S5` evidence notes (bindings, ticket read, git footing) | They restate `state.yaml` `repos` and `intake.md` | `state.yaml`, `intake.md` | 056 slice 2 (per-check notes) |
| Ledger `process` lines for foreground commands (398 lines, 10 % of ledger bytes; in the sample, `started` and `stopped` are 8 ms apart) | Only background processes need a line ([R-OPS-01]) | The transcript | 056 slice 2 (`process` only when it outlives the session) |
| Ledger `evidence` lines at 39 % of ledger bytes | Long claims that restate their file | The cited file | 056 slice 2 |
| The story written up to 5 times (`report.md`, `final-message.md`, `evidence/final.md`, `sheets/ship.md`, `ship/ticket-comment.md`); still all 5 in a run of 2026-11-17 despite EFF-28 | — | The hand-back | 056 slice 2, taken on 2026-11-18 and credited to this plan |
| Ship transients (`commit-N.txt`, posted `reply-*.md`, `pr-N-before/after.json`) | — | git, the host | 056 slice 2 (saved outputs) |
| Raw output in old runs (Playwright cache, raw tracker JSON, a 216 KB diff) | Newer runs already send raw output to `%TEMP%` (EFF-33) | `prune.mjs` on closed runs, on the owner's request | done (plan 039) |

### Heavy but essential

- **Subagent briefs.** The fix brief is about 5 KB and the investigation brief about 6.5 KB. 057 declined trimming them: the fix hand-off already costs a median 2.7 minutes and $0.49 to the first edit, below EFF-29's 10 % bar.
- **`report.md`** grew to 8.4 KB in a run of 2026-11-17 (covered by the story item above).

### Missing against §1

1. **A setup script** (G-7, [S3] `init.sh`). The environment map is prose that each run re-derives. 057 slice 1 makes one login and one server per run; a project-level script that a loop runs first is the remaining step.
2. **A closing learning loop.** Project a's inbox holds 145 pending lessons (52 KB) against 20 `learnings/` entries; 056 counts 502 across projects, none promoted. Owned by 056 slice 3 (D2, D3).
3. **State that matches reality.** 14 run folders are `active`, `waiting-human` or `partial` with stale state. Examples: two pr-feedback runs at S2.6 since 2026-11-08, and a bug run `active` with `next: "done"`. A resume from these files would resume wrong. 056 declined it: closing them is a maintenance pass on the owner's word.
