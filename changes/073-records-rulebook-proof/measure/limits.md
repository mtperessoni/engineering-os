# Plan 073 slice 2a: the subagent limits, measured

What each limit of plan 072 slice 2 cost and bought in project a's runs from 2026-11-24 to 2026-12-07. Also: why runs were off their model tier ([R-AGT-03]), and the owner decision table. This is read-only over the Vault and the transcripts.

## Commands

Every number below names one of these commands.

- **[L§n]**: section n of `node changes/073-records-rulebook-proof/measure/limits.mjs --projects <Vault>/projects --project a --since 2026-11-24 --until 2026-12-07 --agents agents --settings <user settings.json>,<each launcher profile's settings.json>`.
  - It covers 35 runs and 214 subagents, with transcripts for all 35 runs.
  - Its definitions are in the script header:
    - work item;
    - ceiling fired: the agent's last text opens with `ceiling`;
    - successor: the next agent of the same type whose brief cites a `-state-<k>.md`;
    - orientation: the leading calls before the first test, browser, product edit, env or kit-edit call;
    - context of a turn;
    - the continuation estimate.
- **[A]**: `grep -n -i ceiling <run>/evidence/repro/attempts.md` on the 5 runs that [L§4] lists as naming the ceiling, each read by hand.
- **[W]**: a read of the G1 fail line and the next `answer` line in the ledger of the run where the stall stop fired. It prints the wait time.
- **[P]**: `Get-CimInstance Win32_Process -Filter "Name='claude.exe'"`, the command line of the running sessions.
- **[S]**: `stat -c %y` and `grep '"model"'` on the user and launcher-profile `settings.json` and their `.bak` copies.
- **[M]**: `grep -n -i opus` over the auto-memory folder of the client repository's Claude project (`~/.claude/projects/<repo slug>/memory/`). The note it names was then read.
- **[R]**: `grep -rn -i "model: opus|model=opus|pass(es)? .?model" playbooks rules agents` in Core.

Labels: **confirmed** means the command printed it. **Probable** means it is inferred from what the command printed.

## 1. Ceiling of about 60 calls

| Measure | Value | Source | Label |
|---|---|---|---|
| Subagents with a `ceiling` report | 36 of 214 (34 `eos-executor`, 2 `general-purpose`; 0 investigators, 0 reviewers) | [L§1] | confirmed |
| Subagents past 60 calls | 94: 36 with a ceiling report, 58 without | [L§1], [L§5] | confirmed |
| Calls when the ceiling report came | min 62, median 78.5, max 110; median 16.6 active minutes | [L§1] | confirmed |
| Work kinds where it fired | reproduction 11 of 27 items, prove 4 of 12, fix 1 of 15; never on diagnose, plan, review, judge or QA | [L§1] | confirmed |
| Chains of hand-overs that ended `report: done` | 30 of 30 | [L§2] | confirmed |
| Ceiling agents that the main thread also continued by message (owner answers, review results) before their last report | 25 of 36 | [L§2] | confirmed |

**Did it change the outcome?** No work was lost: every chain ended `report: done` (confirmed, [L§2]). The ceiling also fires late:
- about 60 is read as 62 to 110;
- 58 agents went past 60 calls and returned without a ceiling report;
- 47 of those 58 ended `report: done`.

Agents follow the limit loosely, and the harness's `maxTurns` (90) is the only hard stop (probable, [L§1], [L§5]).

**What it cost:** 28 hand-overs with both transcripts ([L§5]):
- 239 orientation calls;
- 7.4M tokens;
- $7.89;
- 18.1 minutes in all.

## 2. Hand-over against continuation

| Per hand-over (median) | Hand-over (successor) | Continuation (estimate) | Source |
|---|---|---|---|
| Context at the start | 27.5k tokens at its first turn | 149.1k, the predecessor's last turn | [L§5] |
| Calls before the first new step | 7 | 0 | [L§5] |
| Tokens before the first new step | 180.9k | 0 | [L§5] |
| Cost before the first new step | $0.24 | $0 | [L§5] |
| Minutes before the first new step | 0.5 | 0 | [L§5] |
| Extra context carried over the next 42 turns | 0 | 4M tokens, $0.78 at the cache-read rate | [L§5] |
| Sum over 28 hand-overs | $7.89 | $27.01 | [L§5] |

Agents that went on past 60 calls without handing over (58; [L§5]):
- context at call 30: 101.6k tokens;
- at call 60: 139.3k;
- at the last call: 168.1k;
- tokens per turn, calls 1 to 60: 101.5k;
- tokens per turn, past 60: 160k (+58%);
- $0.06 per call past 60.

Read this way:
- **The hand-over was the cheaper path in 26 of 28 cases (confirmed by the estimate, [L§5]).** At the median, a successor's orientation ($0.24, 7 calls, half a minute) costs about as much as 4 calls of a continued agent past call 60.
- **What it buys:** each later turn starts about 120k tokens lighter. The estimate assumes a warm cache. A continuation after a cache expiry would also rewrite the whole context once, so it favours the hand-over further (probable).
- **Quality is not measured.** Whether a 150k+ context works worse is not in these numbers.
- **A first dispatch orients too:** median 10 calls, 390k tokens, $0.45 ([L§5] control). So a successor's 7 calls are no worse than a fresh start.

**Recommendation: keep the ceiling at about 60 calls; do not raise it; do not switch to tokens.**
- Raising it adds the context growth above for no measured gain.
- Tokens are not a fit, because an agent cannot read its own context size, while calls are countable. Context at call 60 (139k) already tracks the cost driver (probable).
- Make it fire where it says: the agent counts its calls and stops at 60, not 62 to 110. Plan 073 §2's soft stop before `maxTurns` stays.

## 3. At most 2 hand-overs, then stop and ask

| Measure | Value | Source | Label |
|---|---|---|---|
| Chains with more than 2 hand-overs | 0 of 30; hand-overs per chain: 7 with 0, 18 with 1, 5 with 2 | [L§2] | confirmed |
| Ceiling reports with no successor found | 8 (the run went on another way, or the successor's brief cites no state file) | [L§2] | confirmed |

- **Fired:** never in the period.
- **Changed the outcome:** no.
- **Cost:** none.

Plan 072's whole-Vault count (9 work items past 2 hand-overs, none stopped) shows the limit was not followed when it applied. **Recommendation: remove it** (probable). Two limits already bound a loop with no progress:
- the attempts ceiling, per method (§5);
- [R-DEL-02]'s stop at 1.5× the estimate, which bounds a costly run.

The fallback, if the owner prefers a backstop: keep it, and state it once in contract §4b and in the brief.

## 4. Stall stop (a ceiling while G1 is not red)

| Measure | Value | Source | Label |
|---|---|---|---|
| Fired | 1 run (the audited run of 2026-12-07), with 0 attempts | [L§3] | confirmed |
| Owner wait | 2.2 minutes | [W] | confirmed |
| Owner's answer | the plain hand-over the contract already gives | plan 072 Why (run ledger, G-REPRO answer) | confirmed |

- **Did it change the outcome?** No: the answer was the default.
- **What it cost:** one owner stop.
- **Since then:** slice 1 of plan 072 made the stop need at least one attempt. Under that rule it would not have fired here, and it fired in no other run of the period (probable, [L§3]).

**Recommendation: keep it as amended**, and measure it again at plan 073 slice 5.

## 5. Attempts ceiling (5 attempts or 15 minutes per method)

| Measure | Value | Source | Label |
|---|---|---|---|
| Runs with an attempts file | 15 | [L§4] | confirmed |
| Runs where the ceiling fired | 2 | [A] | confirmed |
| Runs that only mention it ("under the ceiling", "ceiling not reached") | 3 | [A] | confirmed |
| Runs with more than 5 attempt rows | 10 | [L§4] | probable |
| Runs whose first red came after attempt 5 | 1, at attempt 10, after the stop | [L§4], [A] | confirmed |

The rows in [L§4] are counted across methods and owner rounds, so "more than 5 attempt rows" overstates the attempts per method. Its red detector also misses a red written only in a summary line: one run's red at attempts 11 and 12 came after an identity stop.

**What happened where it fired** (confirmed, [A]):
- In one run, the owner answered twice: "the ticket's exact steps", at most 3 more, then 2 more. The red came at attempt 10, at the local base. The stop changed the method, and the outcome followed.
- In the other, it stopped 5 attempts that never went red. The red came later from a forced condition.

So both stops redirected the work (probable that this changed the outcome for the better). The cost: owner stops, 2 answers in the first run.

**Recommendation: keep it.**

## 6. The reproducer before its first test run (input for plan 072 slice 4)

[L§6] covers 27 reproduction items; 26 reached a test run. Before the first test run:
- calls: median 10, which is 17.4% of the reproduction calls;
- wall minutes: median 0.7.

| Time-map category | Calls before the first test run | Share |
|---|---|---|
| records | 151 | 36% |
| product-read | 99 | 23% |
| playbook-read | 60 | 14% |
| git | 53 | 13% |
| kit | 36 | 9% |
| knowledge | 11 | 3% |
| env | 7 | 2% |
| other (shell, edit, wait) | 6 | 1% |

By the call's path or command, among those calls:

| Sub-label | Calls |
|---|---|
| probe | 21 |
| identity or login | 15 |
| map | 13 |
| test data | 3 |

Reproduction items with a hand-over, against those without ([L§6], confounded by difficulty):

| | Items | Active minutes | Calls | Cost |
|---|---|---|---|---|
| With a hand-over | 10 | 42.9 | 143 | $6.06 |
| Without | 17 | 14.6 | 62 | $2.28 |

**Caveat (probable):** "first test run" is the first call the classifier puts in `tests`. A readiness probe run through the kit's runner lands there too (slice 0's `KIT_RUN` gap), so the setup before the first *attempt* is under-counted. In the audited run, plan 072 recorded 69 calls and 0 attempts, while [L§6] counts 25 calls before its first test run.

For slice 4, the direction holds:
- records and reads, not setup, are most of the pre-test calls;
- the probe and identity work is about 36 calls over 27 items.

A sharper cut needs attempt timestamps (the first numbered line written to `attempts.md`). Slice 2b can add them.

## 7. Why runs were off their model tier

| Fact | Value | Source | Label |
|---|---|---|---|
| Main-thread model, by session (most turns) | Opus in 35 of 38 sessions (bug-resolution 14 of 16, feature-development 9 of 10, ticket-tester 12 of 12) | [L§7] | confirmed |
| `/model` commands inside run windows | 1: an owner set `claude-sonnet-5-5` in a ticket-tester session | [L§7] | confirmed |
| `eos-*` dispatches that passed `model` | 166 of 182, every one `opus`; no `effort` passed | [L§7] | confirmed |
| `general-purpose` dispatches | 33, all `opus` (R-AGT-03 allows this with a `tier:` line) | [L§7] | confirmed |
| First dispatch of a session passed `opus` | 25 of 28 sessions | [L§7] | confirmed |
| Effect on `eos-executor` | 91 of 98 ran on Opus against its frontmatter's `claude-sonnet-5-5`; 7 ran on Sonnet, as many as the executor dispatches that passed no `model` | [L§7] | confirmed |
| Agent frontmatter | executor `claude-sonnet-5-5`; investigator and reviewer `claude-opus-5-5` (Core and installed copy alike) | [L§7], `grep '^model:' ~/.claude/agents/eos-*.md` | confirmed |
| Settings | `"model": "sonnet"` in the user and both launcher-profile `settings.json`; the `.bak` copies hold `claude-opus-5-5` or `opus[1m]` | [L§7], [S] | confirmed |
| When the settings moved to Sonnet | 2026-11-19 and 2026-11-24, the mtime of each profile's settings and its `.bak` | [S] | probable |
| Env | no `ANTHROPIC_MODEL` or `CLAUDE_CODE_SUBAGENT_MODEL` in any settings `env` or in the process | [L§7] | confirmed |
| Launcher | the desktop launcher starts each session with `--effort=high --model=claude-opus-5-5`, which overrides the settings' `sonnet` | [P] | confirmed for the sessions running on 2026-12-07; probable for the period |
| Core text | no Core text tells a dispatch to pass `model` to an `eos-*` type. Two playbook steps pass `model: opus` to `general-purpose` (allowed), a pattern a reader may copy | [R] | confirmed |
| Client repository auto-memory | index line: "every subagent must use `model: "opus"` (claude-opus-5-5 high); no exceptions". The note it points to (2026-11-17, before plan 065 put tiers into agent types on 2026-11-24) scopes Opus to plans, investigations, QA and review | [M] | confirmed |
| Main-thread reasoning before dispatches | "memory says subagents must run on opus"; "my memory note says subagents should always run Opus at high effort, but the skill specifies a balanced tier"; "dispatching the fix subagent (Opus, per your standing preference)" | the run transcripts' thinking and text | confirmed (quoted) |

**Cause** (confirmed for both threads):
- **The main thread: a setting.** The launcher's `--model=claude-opus-5-5` overrides `"model": "sonnet"` in settings.
- **The dispatches: an instruction.** The client repository's auto-memory index line, loaded every session, says Opus for every subagent with no exceptions. That overstates its own note, and the main thread weighed it above [R-AGT-03] and the skill.
- **A habit as well (probable):** once a session's first dispatch passed `opus` (25 of 28), the later ones copied it, and the `general-purpose` steps model the same `model: opus` line.

What slice 2b can change:
- **Core:** nothing needs fixing. The frontmatter and [R-AGT-03] are right, and `tiers.mjs` already flags the override.
- **Outside Core:** both causes are, and changing them is the owner's call:
  - the memory line (edit it to the note's scope, or delete it);
  - the launcher's model flag (the main thread's `eos-main-tier`).

## Owner decision table

| # | Limit or question | Recommendation | Measured reason | Label |
|---|---|---|---|---|
| 1 | Ceiling of about 60 calls ([R-AGT-02], contract §4b) | **Keep** at about 60 calls; do not raise; do not count tokens. Make it fire at 60 (today 62 to 110) | A hand-over was cheaper than continuing in 26 of 28 cases: $7.89 against about $27.01 over 2 weeks. Tokens per turn rise 58% past 60 calls. No chain lost work (30 of 30 done) | confirmed numbers; probable recommendation |
| 2 | At most 2 hand-overs, then ask | **Remove** (fallback: keep, stated once in §4b and the brief) | It fired 0 times in 30 chains and changed nothing. Earlier it was passed 9 times without a stop. The attempts ceiling and [R-DEL-02] bound the runaway case | probable |
| 3 | Stall stop (plan 057, as amended by plan 072 slice 1) | **Keep as amended**; measure again at slice 5 | Its one fire had 0 attempts and the owner's answer was the default (a 2.2-minute stop). The amendment removes that case | confirmed (the fire); probable (no other fire) |
| 4 | Attempts ceiling (5 attempts or 15 minutes per method) | **Keep** | It fired in 2 of 15 runs. Both stops redirected the work; one red came at attempt 10 under the owner's new method. It cost owner stops (2 answers in one run) | confirmed (the fires); probable (the effect) |
| 5 | Agent shape ([R-AGT-01]) | **No change from these numbers** | The ceiling fires only on doing work (executor, prove, reproduce), and never on reading or judging work | confirmed |
| 7 | Was Opus on every thread on 2026-12-07 intended? | **No, as a standing policy.** Run each thread on its tier: Sonnet main thread and executor, Opus investigator and reviewer. Remove or rescope the memory line and the launcher's model flag | Settings say `sonnet` since 2026-11-19/24. An owner set `/model claude-sonnet-5-5` in a run. The Core memory of plan 065 says Sonnet for the main thread. The memory note itself scopes Opus to heavy reasoning; only its index line says "no exceptions". The note does record that the owner wanted Opus 5.5 over 4.8 for heavy work, so the owner confirms | probable; the owner decides |

## Gaps

- **The continuation estimate is a model.** It assumes a warm cache and leaves quality out. All runs were mostly on Opus, so the dollars are Opus prices; the ratio holds on Sonnet (probable).
- **"Before the first attempt" is under-counted.** It is measured as before the first `tests` call, and a probe through the kit's runner counts as one (§6).
- **Attempt rows mix methods and owner rounds.** Red detection by text misses reds written only in summaries (§5).
- **The run labels in `limits.mjs` output are `<playbook> #n` by start time.** `--json` maps them to run paths, kept local and not committed.
