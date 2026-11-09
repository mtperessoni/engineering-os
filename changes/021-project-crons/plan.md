# Plan 021: scheduled jobs that belong to each project

Status: slices 1–3 done (2026-11-08); slice 4 registered (A1's job `\Claude Crons\<A1>\pr-review`, first start Monday 09:00); slice 5 prepared in project a's Vault (`extensions/crons/`). Next: A2 in a session opened in that repository.
Size: L (a runner installed into other repositories, the Windows Task Scheduler, a cockpit view, a skill, two project jobs). Owner yes: 2026-11-07, "Siga em frente", recommended answers taken for D1–D5; the triage rule (T1–T6) is the owner's. 2026-11-08: window changed by the owner (D4); "implemente e siga em frente" taken as yes to slice 1 with D6 and D7 as recommended.

## Why

The owner wants recurring Claude runs per repository, for example: every 3 hours from 09:00 to 18:00, scan Bitbucket and review the team's open PRs, with a review skill in project a's repository A1 and an agent reviewer in its repository A2. Project a's names, paths and accounts are in its Vault, `extensions/crons/jobs.md`. The jobs must belong to the project and keep running without Engineering OS; they must be easy to register and visible in the cockpit.

What exists today (checked 2026-11-07, confirmed unless marked):

- No scheduling in Core. Claude Code's `CronCreate` and `/loop` are session-only and expire after 7 days; `/schedule` runs in the cloud on a GitHub clone, without the local repositories, the Vault or local MCP servers. A job that survives the session needs the Windows Task Scheduler.
- `claude -p` takes `--permission-mode`, `--allowedTools`, `--disallowedTools`, `--max-budget-usd`, `--agent` and `--append-system-prompt`; a user-invoked skill (`/review-pr`, even with `disable-model-invocation`) expands in `-p`. The cockpit already runs `claude -p --output-format stream-json --verbose` hidden and stops it by PID tree, and `findClaude` resolves the executable without a shell (`tools/cockpit/control.mjs`).
- A1's review skill: committed on `dev` and feature branches, not on the main checkout's current branch. It takes one PR id, posts a summary and inline comments without asking, has `--no-post`, reads `BITBUCKET_USER`/`BITBUCKET_TOKEN` or `~/.netrc`, runs `bash .claude/pipeline/scripts/scope.sh`, creates the worktree `<out>/head`, dispatches subagents and may call the Atlassian MCP. It has no way to list PRs.
- A1's personal reviewer agent lives only in A1 (in `.git/info/exclude`), hard-codes A1's repository and stack, and approves PRs. A2 has no skill or agent.
- Bitbucket API, read with the owner's token: `GET /pullrequests?state=OPEN` gives `draft`, `author.nickname` and `uuid`, `source.commit.hash` and `participants[].state` (`approved`, `changes_requested`); lists are paginated. The comment list has no `resolution`; one comment's `GET` returns it, and an unresolved inline comment returns none (probable: confirm against a resolved one in slice 1). On 2026-11-07 all 4 open A1 PRs and both open A2 PRs were the owner's, so a run that day would review nothing.

## Design

The job is the project's; Engineering OS installs it and shows it.

| Where | What |
|---|---|
| Project, git-excluded (`.git/info/exclude`) | `.claude/crons/<job>.json`, the definition; `.claude/crons/run.mjs`, a self-contained runner (Node standard library only, no import from Core, version stamp in its first line); `.claude/crons/state/<job>.json`, per PR the reviewed head and the attempts; `.claude/crons/runs/<job>/<started>.json`, one record per run, with a copy of the run's drafts |
| Windows Task Scheduler | one task per job, `\Claude Crons\<project>\<job>`: `conhost.exe --headless node.exe <repo>\.claude\crons\run.mjs <job>`, working folder the job's `cwd`, Interactive token (only while the owner is logged on; S4U is the fallback if `conhost --headless` shows a window). Trigger `ScheduleByWeek` with the job's `DaysOfWeek`, start `from`, repetition `every` for `to − from + 1 min`. Settings written explicitly: `MultipleInstances=IgnoreNew`, `StartWhenAvailable=true`, `DisallowStartIfOnBatteries=false`, `StopIfGoingOnBatteries=false`, `ExecutionTimeLimit=PT2H` |
| Core | `tools/cron/`: the runner's source, the installer and registrar (`install`, `sync`, `list`, `pause`, `resume`, `remove`, `run-now`); the `/cron` skill to register by conversation; a Crons view in the cockpit |

Removing Core leaves every task, runner and job working. The Task Scheduler is where a job is registered; the job file is its definition; `sync` derives the task from the file and `list` reads both and reports drift. The registrar refuses a job whose arguments or file hold a secret: the runner and its children read Bitbucket credentials as the owner's other tools do (user environment variables `BITBUCKET_USER`/`BITBUCKET_TOKEN`, else `~/.netrc`), never from the task.

Job file (A1 example; `allowedTools` is completed in slice 4 from the skill's real commands):

```json
{
  "every": "3h", "from": "09:00", "to": "18:00", "days": "mon-fri",
  "cwd": "<A1's dedicated review worktree>",
  "check": { "source": "bitbucket-prs", "repo": "<workspace>/<A1>", "me": "<the owner's account uuid>", "max": 3 },
  "run": { "prompt": "/review-pr {id} --no-post", "cleanup": [".pipeline/review-pr/{id}/head"] },
  "permissionMode": "acceptEdits",
  "allowedTools": ["Bash(node *)", "Bash(git *)", "Bash(bash .claude/pipeline/scripts/*)", "Read", "Grep", "Glob", "Write", "Task", "mcp__atlassian-rovo__getJiraIssue"],
  "maxBudgetUsd": 3,
  "timeoutMin": 30,
  "publishes": false
}
```

`run` takes `prompt` (a skill call) or `agent` plus `prompt` (`claude -p --agent <agent>`). `{id}` is the PR id from the check. `cwd` is a dedicated worktree on the branch that has the skill, so the owner's checkout stays untouched (project a already has one such worktree per repository: probable, checked in slice 4); before the first item the runner fast-forwards it (`git fetch` then `git merge --ff-only`) and skips the run with a reason when it cannot.

### A run

1. Re-check the window and the day: a start the Task Scheduler made up after wake or logon (`StartWhenAvailable`) outside them exits at once.
2. Take the machine-wide lock `~/.claude/crons/lock` (PID and start time; a lock whose PID is gone is taken over), so two jobs never review at the same time, and the owner's interactive session shares the subscription with one job at most.
3. `check`. With nothing to do, write the run record and exit without starting Claude: an idle run costs nothing.
4. For each item, oldest `updated_on` first, up to `max`: `claude -p` hidden in `cwd` with the job's flags, `--output-format stream-json --verbose`, the job's guard (Safety) and the unattended note (D6); a per-item timeout kills the process tree (R-OPS-01). Record session id, exit, turns, cost, denials and the PR's head commit; copy the item's drafts into the run record.
5. After each item, whatever its outcome: remove each `cleanup` worktree that still exists and run `git worktree prune` (a killed review never ran its own clean-up).
6. State: a success stores the reviewed head. A failure adds one attempt for (PR, head); after 2 failed attempts on the same head the PR is skipped with T7 until its head changes.
7. Write the run record.

### Triage of `bitbucket-prs` (the owner's rule)

`me` is the account uuid (a nickname can change). Lists are read page by page. For each open PR of `repo`:

- T1. Skip a draft.
- T2. Skip a PR whose author is `me`.
- T3. No earlier review by `me` (no root comment by `me`, no `approved` participant `me`, no state entry): review it.
- T4. A root inline comment by `me` that is still open (not deleted, no `resolution`, not `inline.outdated`): skip; the author has not addressed the review yet. A comment on a line the author has since changed is outdated and counts as addressed.
- T5. Everything addressed and the head differs from the reviewed one (state; without a state entry, the head is newer than `me`'s last root comment or approval): review it again.
- T6. Otherwise skip.
- T7. Skip a PR whose current head already failed twice (A run, step 6).

Replies never count; root comments by `me`, whether a job or the owner wrote them, do. The record lists every PR with its reason (T1–T7) so the cockpit can show why a PR was or was not reviewed. Resolution needs one `GET` per root comment of `me`; only PRs that pass T1–T3 pay that.

### Safety

- Never approve, request changes or merge, and post only when `publishes: true`. Enforced by tools, not by prompt text: the runner always passes `--disallowedTools` for Bitbucket approve, request-changes and merge calls, and in draft mode also for the posting commands (`post.mjs` without `--dry-run`, any `curl` to the API). Deny rules win over the owner's user allow rules. After each item in draft mode the runner reads the PR's comments again and marks the run `breach` if a comment by `me` appeared during it.
- `publishes: true` lets a job post comments. R-OUT-01 asks for the owner's request in the session; a job file the owner set to `publishes: true` would stand for that request. That changes R-OUT-01's text and is made only with the owner's explicit yes (D1).
- Headless runs load the owner's user CLAUDE.md, rules, hooks and settings. Without D6, R-SCOPE-01 would make a run stop at a decision sheet before review-pr's subagents.
- Every process hidden (R-OPS-03), stopped by PID tree on timeout (R-OPS-01), and no worktree left behind (A run, step 5); `maxBudgetUsd` and `timeoutMin` cap an item, `ExecutionTimeLimit` the whole run.

## Decisions

Recommended answers taken (the owner can change any at a slice start):

- D1. Post or draft: start with `publishes: false` for a few days, read the drafts in the cockpit, then turn on posting per job after the R-OUT-01 amendment is approved.
- D2. Approval: never by a job, enforced by `--disallowedTools`.
- D3. A2's reviewer: an agent adapted from A1's personal reviewer (repository, stack facts, no approval), kept personal in A2; the alternative is porting A1's review skill.
- D4. Window (owner, 2026-11-08): Monday to Friday, every 3 hours from 09:00 to 18:00 inclusive (09, 12, 15, 18), at most 3 PRs per run, one job reviewing at a time (machine-wide lock). A start with nothing to review starts no Claude (A run, step 3; owner: "se não tiver o que revisar, não revise").
- D5. Registration by the `/cron` skill. The cockpit shows the jobs (read-only); its run now, pause and resume buttons change Task Scheduler state, which CKP-PRIN-01 does not allow, so they come only with the owner's yes to amend it (slice 2 asks); without it the view shows the `/cron` command to run instead.

Taken 2026-11-08 (recommended answers):

- D6. Unattended runs and the rules: the runner appends one note to the system prompt: "This is an unattended scheduled job the owner registered; the job file is the owner's standing yes for this run (R-SCOPE-01); do not write a decision sheet, progress report, inbox lesson or run note; report what you could not do at the end." This is an exception to R-SCOPE-01, R-PROG-01 and R-LEARN-01 for scheduled jobs and goes into `rules/core.md` with the owner's yes (slice 1 asks), together with D1's R-OUT-01 amendment.
- D7. T4 as the owner said it keeps a PR skipped while any comment of `me` is open, even when the author pushed fixes without resolving it; only outdated comments (the line changed) count as addressed. Recommended: keep it so, and see in the cockpit how often PRs stay skipped.

## Slices

| # | Slice | Session | Estimate |
|---|---|---|---|
| 1 | `tools/cron/`: runner (window re-check, lock, check, run, clean-up, state, records, guard), `bitbucket-prs` with T1–T7, registrar (Task Scheduler XML), installer; tests with fake `spawn`, fake `schtasks` and fake HTTP; D6 and the R-OUT-01 text to the owner | Core | 120 min |
| 2 | Cockpit Crons view: jobs by project, next start, last run, items with their T-reason, drafts, link to each session; buttons only after the CKP-PRIN-01 answer | Core | 90 min |
| 3 | `/cron` skill: add, list, pause, resume, remove, by conversation in any project | Core | 45 min |
| 4 | A1 job with its review skill: worktree checked, `allowedTools` built from the skill's commands, first real windows in draft mode | A1 | 60 min |
| 5 | A2's reviewer agent and the A2 job | A2 | 60 min |

Slices 4 and 5 run in sessions opened in those repositories (R-PROJ-01).

Done when (slice 1):

- `node --test "tools/cron/*.test.mjs"` passes offline (a folder argument fails on Windows), with a test for each of T1–T7, the lock takeover, the window re-check and the clean-up after a killed item.
- A dry `check` against A1's real repository lists every open PR with its reason.
- `install` + `sync` of a test job creates the task in `\Claude Crons\` with the settings above, `run-now` writes a run record without opening a window (`conhost --headless` checked), and `remove` deletes the task.

Done when (slice 4) also needs one real review in draft mode with zero permission denials and no `breach`.

## Log

- 2026-11-07: plan written after a read-only look at A1 and A2 (asked by the owner) and the Bitbucket API.
- 2026-11-08: design review 1/5 folded in: tool-enforced draft and no-approval guard; `allowedTools` from the skill's real commands; D6 for unattended runs under the user rules; failed items capped (T7) and ordered; outdated comments count as addressed; weekly trigger with explicit battery and time-limit settings; worktree clean-up after each item; credentials never in the task; machine-wide lock; CKP-PRIN-01 amendment made explicit (D5). Open, checked in slice 1: `conhost --headless` under an Interactive task, the `resolution` and `outdated` fields on real comments, the 18:00 repetition edge.
- 2026-11-08: owner changed the window to every 3 hours, 09:00 to 18:00 (D4), and said "implemente e siga em frente": slice 1 built, D6 (one sentence in R-SCOPE-01) and D7 (recommended) taken.
- 2026-11-08 slice 1: `tools/cron/runner.mjs` (runner v1) and `cron.mjs` (install, sync, check, list, pause, resume, remove, run-now), 20 tests. Confirmed live: the dry check lists A1's 4 and A2's 2 open PRs (all T2); a test job registered in `\Claude Crons\`, started by `schtasks /run`, ran `conhost` + `node` with no visible window, read the credentials from the user environment, wrote an `idle` record (task result 0), released the lock, and `remove` deleted it. Bitbucket: `resolution` appears only on resolved comments and `inline.outdated` exists; across 21 sampled inline root comments only 3 were resolved, so under T4 a PR mostly leaves the skip list when the commented lines change (D7). Comments also carry `pending` (an unpublished draft): those are no review. Draft mode denies every `post.mjs` call, the skill's `--dry-run` preview included, so slice 4 counts guard denials apart from real ones. Not checked: the 18:00 edge (the trigger is built as 09:00 + 9h01m), a real `claude -p` item (slice 4).
- 2026-11-08 slice 1 code review 1/5 (0 Critical, 2 High, 5 Medium) fixed: no item starts that could outrun the task's 2-hour limit, and `check.max × timeoutMin` ≤ 110 min (so the example is 3 × 30); a review's state and record are written before the breach check, which may fail as `unknown`; the breach check also reads approval and request-changes and stops the run; the job is validated again at every start (`validateJob` moved into the runner), refusing `publishes: true` until D1, `bypassPermissions`, an empty `allowedTools`, a `me` without braces, unbounded budget, timeout or max, and an unsafe job name; the lock is a leftover when older than the task limit (PID reuse), an empty young lock is held, and a leftover is moved aside atomically; after a timeout kill the run ends on `exit` plus 5 s; git and claude run with `GIT_TERMINAL_PROMPT=0` and `GCM_INTERACTIVE=never`; drafts are copied before the clean-up and only when written by this run; the draft guard also denies `curl -XPOST`, `--json`, `-F`, `-d@` and PowerShell web calls. Left: `node -e` with `fetch` cannot be denied without denying `node`, so the breach check is the net; an owner comment made during a run counts as a breach.
- 2026-11-08: owner, leaving: "Rode em hyper mode ... deixe tudo pronto pra mim. Rode todos os slices". Slices 2 and 3 built; slices 4 and 5 are edits in other repositories, so they are prepared, not done (bootstrap rule, R-PROJ-01).
- 2026-11-08 slice 2: `sources/crons.mjs` reads every `\Claude Crons\` task, its job file and its last 10 run records; `/api/crons` serves them read-only, kept 30 s (`?fresh` reads again); `#/crons` shows each job's schedule, mode, last start with every PR and its reason (words in `CRON_REASON`, `CRON_OUTCOME`), the session link and cost of each review, and the recent starts. Buttons (run now, pause, resume) are not built: CKP-PRIN-01 waits for the owner (D5); the page names the `/cron` command instead. `list` now reads the tasks through `Get-ScheduledTask` (English states, dates as ISO): `schtasks /query` printed the localized state in the console code page. Confirmed live: the real server's `/api/crons` listed a registered test job with its `idle` record and the view rendered it.
- 2026-11-08 slice 3: `playbooks/cron/SKILL.md` (0.1.0, draft, so reached by `/cron` only) and `cron.mjs whoami` (the account uuid from `/2.0/user`, else from the PRs the nickname authored). The skill passes the v0 playbook checks; its S0 load (7.8k with the run contract) is over the 6k warning cap, as housekeeping's.
- 2026-11-08 slices 2–3 code review 1/5 (0 Critical, 0 High, 4 Medium): fixed: a failed read of the tasks is kept 30 s like an answer (server and page); `breach: 'unknown'` reads "draft check failed", not "posted"; `sync` refuses to replace a task whose runner is in another repository with the same folder name; the page names the drafts' folder; `whoami` says where the uuid came from, for the owner to confirm. Left: the read of the tasks is a blocking `spawnSync` (0.3 s per read, at most every 30 s); drafts are named, not served; the card shows the job file's schedule, not the registered trigger (an edit without `sync` looks live).
- 2026-11-08 slice 4: the owner could not see the A1 cron and asked for it to run ("das 09 às 18h de 3h em 3h, só revisando se não tiver review que não foi endereçado"). Registered from this session: none of it changes a tracked file of A1 (a new worktree `cron/pr-review` tracking `origin/dev`, the runner and job under the git-excluded `.claude/crons/`, one Task Scheduler task), and the owner asked for it in the session. `check`: 4 open PRs, all T2. The owner's cockpit server (started 2026-11-07 23:54) predates the Crons view and must be restarted to show it. Checked on the registered task: weekly trigger, `DaysOfWeek` 62 (Monday to Friday), every 3 h for 9 h 1 min from 09:00, `conhost.exe --headless`. A headless `/review-pr` on a merged teammate PR, with the job's exact flags, loaded the skill, ran `pr.mjs` with no denial and posted nothing; the skill stops on a PR that is not open, so the full review (subagents) waits for an open teammate PR. That run cost $0.89 for two turns (each `claude -p` start pays the whole context), so `maxBudgetUsd` is 15 in both jobs: 3 would cut a full review and turn it into a T7 skip. Silent mode confirmed: a temporary task of the same shape started `claude -p` with a shell call; claude, bash, git, node, powershell and the hooks' tools ran with no visible window (task removed after).
- 2026-11-08 slices 4–5 prepared: job files for A1 and A2 validated by `validateJob` with the owner's uuid, an A2 reviewer agent drafted (no approval, no posting, writes `review.md`), and a paste-ready prompt per repository; each job gets a new worktree tracking the remote branch (the existing `*-pr-agent-context` worktrees lack the skill).
- 2026-11-09 D1 taken (owner: "precisamos dessa cron postando o que encontrar"): R-OUT-01 now says a job file with `publishes: true` is the owner's request for its comments; `validateJob` accepts it; in posting mode the breach check counts only an approval or a request for changes. The A1 18:00 run on #5890 exited 0 with 16 denials and no review: the owner's `rtk hook claude` rewrites `git fetch …` as `rtk git fetch …` before the permission check, so no `Bash(git …)` rule matched, and the runner stored the head as reviewed (T6). Fixed: `claudeArgs` adds the `rtk` twin of every shell rule (allow and deny; a rule starting with `*` already matches both); a job that names `drafts` counts as reviewed only when this run wrote one, else it fails and is retried. `RTK_DISABLED=1` does not stop the hook's rewrite (tried). Review 1/5: 0 Critical, 0 High; 2 Medium and 3 Low left: a decline is not detected by the breach check (no shell rule reaches the API outside the post script); a posting run that wrote no draft is retried and posts again (the post script replaces its own earlier comments); only `rtk <cmd>` gets a twin, not `rtk proxy <cmd>`; `*approve*` and `*/merge*` also deny a post whose command text contains them; `run.drafts` is not validated.
