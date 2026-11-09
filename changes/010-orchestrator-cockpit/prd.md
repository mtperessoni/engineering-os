# Orchestrator cockpit — PRD

> Load this when you build, review or change the cockpit (`tools/cockpit/`), or when you change a store it reads (session registry, run-log digests, run state and ledger) and need to know what the cockpit expects from it.

Status: draft, slice 1 of [plan 010](plan.md). Requirement IDs are `CKP-<area>-<nn>`; alert IDs are `ALR-<name>`. `[R-…]` IDs are the owner's operating rules, cited and never restated.

## 1. Problem

The owner now runs many agent sessions in parallel (fourteen peer sessions were open on 2026-11-07), across projects, tickets and plans. Each session and each playbook run writes a precise record (the run-log digests, `state.yaml`, `ledger.jsonl`, notes), but nothing shows them together. To answer "what is running, what finished, what waits for me, what did it cost, what went wrong", the owner opens terminals one by one or asks an agent to grep the Vault. That costs owner turns and tokens, and a finished session that waits for an answer can sit unnoticed for an hour.

## 2. Users and jobs

| User | Job | Question the cockpit answers in one glance |
|---|---|---|
| Owner as orchestrator | decide where to look next | Which sessions and runs wait for me, and since when? |
| Owner as orchestrator | keep parallel work safe | Which run is over budget, red, stuck, or left a process or worktree running? |
| Owner as reviewer | understand one ticket | Which playbook runs, phases, gates, agents and sessions did this ticket go through, and what is left? |
| Owner as cost owner | keep spend in check | How many tokens did this session, agent, ticket, project, day take, and who are the top consumers? |
| Owner as improver | find patterns | Which flags (denied, interrupted, compacted, red checks) repeat, and on which projects? |

The agent never uses the cockpit: agents keep reading the files directly.

## 3. Principles

| ID | Principle | Why |
|---|---|---|
| CKP-PRIN-01 | **Read-only projection.** The cockpit reads existing stores and writes nothing to the Vault, to Core or to `~/.claude`. Its only state is an in-memory cache keyed by file path and mtime. One act is allowed (plan 017): continuing an ended session at the owner's click, through `claude -r` (which writes that session's own history, not a cockpit store); its jobs live in memory. Plan 032 adds starting `tools/tracker-sync/sync.mjs` hidden, when an open page finds a tracker's list older than 15 minutes or the owner clicks Refresh; that tool, not the cockpit, writes `tickets/_tracker.yaml`, and only that file. Plan 018 adds bringing a VS Code window forward at the owner's click (CKP-SES-01), which writes nothing. Plan 025 adds putting the owner's text in a chat tab's box at the owner's click (CKP-SES-06); the only file is each window's registration, written by the bridge extension and removed when the window closes. | The stores stay the single source [R-SSOT-01]; a viewer that writes becomes a second source to keep in sync. |
| CKP-PRIN-02 | **Derive, never add logging.** Every view is computed from files that already exist. A need no store satisfies is a gap in §9, fixed in the store that owns the fact, not by a cockpit-side log. | The owner prefers lean tooling; the run log already distils transcripts without asking the model to log. |
| CKP-PRIN-03 | **Local only.** The server binds `127.0.0.1`, loads no remote script, font or stylesheet, sends no telemetry, and is never published as an Artifact or shared page [R-OUT-01]. The one call that leaves the machine is the tracker read of plan 032, made by `tools/tracker-sync/`, only for a project whose `egress` allows it and only to that tracker's API; the server and the page never call out. | Project `a` is client-bearing; its run folders hold redacted ticket text and evidence that must not leave the machine. |
| CKP-PRIN-04 | **Labelled certainty.** A correlation the stores do not state (for example a session matched to a run by subject and time) is shown as `probable`; one they state is `confirmed` [R-EVID-01]. | A confident wrong link sends the owner to the wrong terminal. |
| CKP-PRIN-05 | **No dependencies.** Node ≥ 24 standard library on the server; one HTML page with plain CSS and JavaScript; charts in inline SVG. One exception (owner, plans 026 D1 and 030 D1): one UI kit copied into `web/vendor/<kit>@<version>/` with its license, its files pinned by sha256, only the components used, no npm, no build, no CDN, and the server's CSP unchanged. | Same as `tools/prd/` and `tools/run-log/`: nothing to install, nothing to audit. |
| CKP-PRIN-06 | **Calm by default, detail on request.** Every screen speaks in sentences ("Waiting for your answer at G2 for 13 h 05", "Working: running a command for 40 s"). IDs, flags, check commands, evidence IDs, working files, minor alerts and ad hoc work stay hidden until the owner turns on **Details** or presses a "Show …" button; the choice is kept per browser. | The owner's review of 2026-11-07: the operator needs what to do next, not the log; the log stays one click away. |

## 4. Data sources

| Store | Path | Written by | Gives the cockpit |
|---|---|---|---|
| Live session registry | `~/.claude/sessions/<pid>.json` | Claude Code itself, while a session is open | session name, `sessionId`, `cwd`, `status` (busy, idle), `startedAt`, `updatedAt`, kind, entrypoint |
| Live transcript | `~/.claude/projects/<cwd slug>/<sessionId>.jsonl` and its subagent transcripts | Claude Code | the in-progress digest: tokens so far, peak context, agents launched and their results, checks, commits, flags, subject, computed in memory by `digestLines` and `subjectOf` of `tools/run-log/log.mjs`; plus the token split, new-work tokens per 5 minutes over the last hour, and the name of the tool whose call has no result yet (never its input) |
| Ended transcripts | same path, for sessions of the last 14 days | Claude Code | the token split while the digest has none (gap G1), each message ID counted once; the session title; the run folders its tool calls wrote to |
| Session title | the transcript's `ai-title` records (`aiTitle`, the title `/resume` shows), the latest one | Claude Code | the name a session is shown by ("Estrutura de pastas de auditoria"); the registry's terminal name (`engineering-os-77`) comes second |
| What a live session asks | the transcript's last assistant text block and any `AskUserQuestion` call without a result | Claude Code | "It asks: …" or "It said: …" on an idle session, redacted with the run log's `redactText` and cut to 700 characters; never a prompt of the owner |
| Ticket title | the `Summary:` line of the run's `intake.md`; else the `summary` (and `parent`) of the tracker's own answer when a session fetched the issue (`getJiraIssue` results in a transcript, either response shape) | the playbook at intake; the tracker | the ticket's title, else its key alone: a session's title says what that session did, never what the ticket is; the tracker's parent is the ticket's feature on the board; plans keep their `changes/` title |
| Session relation to its subject | the digest's `refs.keys` (key, weight, confirmed), branches and the session title | the run log | `worked` (key confirmed by a tracker call or checkout, or named by the branch or title, or no evidence either way) or `mentioned` (cited without fetching, checking out or naming it, however often); exposed as `relation` and `relation_why` |
| What a waiting run asks | the sheet the run waits on: `sheet` of the gate line (plan 012), else a `.md` named in `handoff.open`, else the first usual sheet in the run folder | the playbook | the sheet's heading, its numbered choices (after its "Choices" line) and its "Answer like …" line |
| Subject folder | `<Vault>/projects/<project>/tickets/<subject>/` (plan 011); `<Vault>/tickets/<project>/<subject>/` (plan 009) is still read while a Vault holds it, the first wins | — | the folders below |
| Session digests | `<subject folder>/logs/<date>-<session8>.yaml` | `tools/run-log/log.mjs` at SessionEnd and in the SessionStart catch-up | one finished session: summary, tokens, `tokens_agents`, `peak_context`, models, `agents[]`, checks, commits, pushes, PRs, edits, interrupts, denials, compactions, tool errors, flags, refs; `tokens_by` once G1 lands |
| Outcome notes | `<subject folder>/logs/notes.yaml` | `log.mjs note` at the end of a run [R-LEARN-01] | result ok, partial or fail; what is left; what went wrong; lesson |
| Run state | `<subject folder>/runs/<playbook>-r<N>/state.yaml` | the playbook, after every step | playbook, status, `next`, route, `estimate_min`, `elapsed_min`, `stop_at_min`, slice, progress line, repos with branch, base and worktree, handoff with open questions |
| Run ledger | `…/runs/<playbook>-r<N>/ledger.jsonl` | `tools/run-state/ledger.mjs` | every step, gate, answer, side effect, evidence, process, review round, baseline and learning, each with `ts`; the `sheet` of a human gate once plan 012 lands |
| Run files | `…/runs/<playbook>-r<N>/**` | the playbook | the text files open read-only as plain text; evidence, `subagents/` and `work/` files (plan 012) fold under a button |
| Phases | `playbooks/<playbook>/SKILL.md`: each `## S0 …`, `## P1 …`, `## Finish` heading, the numbered steps under it and the gate IDs its heading names | playbook authors | the stepper and the timeline lanes; a ledger step `S9` maps through the numbered list, `P1.7` by its prefix, a gate to the heading that names it |
| Plans | `changes/<NNN-slug>/plan.md` first heading | plan authors | the title of a `plan-NNN` subject ("010 Orchestrator cockpit") |
| Projects | `<Vault>/projects/<id>/project.yaml`, read by `loadProjects` in `tools/which-lite.mjs` | the owner | project ids, ticket key prefixes; its `name` is the project's display name (the id is a badge) and each repository is named by the last segment of its remote ("fe · shop-client"). Read at run time only: Core never holds these names (the term-check hook refuses them). |
| Lessons | `<Vault>/inbox/<project>/*.md` | runs [R-LEARN-01] | count of untriaged lessons per project |

The registry and the transcript format belong to the harness and are not documented; the cockpit reads them defensively (§8, CKP-NFR-04).

## 5. Correlation model

How a running session, a finished session and a playbook run are tied together:

```
registry <pid>.json --sessionId--> live transcript --digestLines/subjectOf--> project + subject   (confirmed while live)
digest <date>-<session8>.yaml ------------------------------------------------> project + subject   (confirmed)
ledger line {session: <id>} ----------------------------------------------------> run               (confirmed, slice 4)
transcript tool call writing tickets/<subject>/runs/<folder> ---------------------> run               (confirmed)
digest subject == run subject AND digest [started, ended] overlaps ledger ts ---> run               (probable, fallback)
```

| ID | Rule |
|---|---|
| CKP-COR-01 | A live session's subject is computed from its transcript with the same functions the run log uses, so the live view and the later digest agree. |
| CKP-COR-02 | A session is shown once, by `sessionId`: from its live transcript while its registry entry is alive (a catch-up may already have digested it), from its digest otherwise. |
| CKP-COR-03 | A session is linked to a run as `confirmed` when a ledger line carries its session id (gap G3, at least 8 characters) or when its own tool calls **wrote** into the run folder (an edit, the ledger or checks tool, a shell redirect, copy, move or create naming `tickets/<subject>/runs/<folder>`; reading the folder does not count); else as `probable` when the subject matches and the times overlap; otherwise it stays under the subject only. |
| CKP-COR-04 | A session with no resolved project (`_unregistered`) or subject is listed under "Unfiled", never guessed into a ticket. |
| CKP-COR-06 | A session filed under a ticket it only **mentioned** (the run log files each session under its most-cited key) counts toward nothing of that ticket: not its status, totals, alerts or "What has been done"; it is listed apart with the reason. The root cause, the run log's key choice, is a separate delivery. |
| CKP-COR-05 | A registry entry whose process is gone is ended: shown from its digest, or from its transcript until the catch-up digests it. An entry marked busy whose transcript has not changed for an hour is shown idle (a crash, or a process ID Windows reused). |

## 6. Screens

One page: a left rail (Now, Work, Alerts, Insights, Crons, then the projects with their open sessions; plan 023 D6: Tokens is a tab of Insights at `#/insights/tokens`, Analytics is Insights at `#/insights`, and the old addresses `#/tokens` and `#/analytics…` redirect; plan 028: `#/topics` and `#/work/topics` redirect to Work) and a top bar (search by ticket, plan title or session name; the **Details** switch of CKP-PRIN-06; the live indicator; light and dark). Every screen updates live (CKP-NFR-02) and keeps the "Show …" buttons the owner opened across updates.

Words the screens use: a **subject** is the unit of work (a ticket, a plan, a pull request, branch work or ad hoc work, by the run log's subject naming); a **task** is what the operator follows (plan 028): a ticket, a plan or a subject that stands alone, with the branch and PR subjects a fact joins to it; a **run** is one playbook run of a subject; a **session** is one Claude Code session.

### 6.1 Now (home)

The answer to "what is happening and where do I look next".

| ID | Requirement |
|---|---|
| CKP-NOW-01 | The queue's head (plan 026): three steps, to answer, to review and working, each with its count and kinds, jumping to its section, and one button into the focus mode (CKP-NOW-07), or "All clear". Under them, only what is out of the steps (seen, asleep, closed, ended). The day's KPIs and tokens live in Insights. |
| CKP-NOW-07 | The focus mode (`#/focus`, plan 026): one pending item at a time, to answer first, then to review, with its place in the queue ("3 of 16"), its task, run and wait, what it asks, and its answer in place. J next, K back, S skip to the end of the queue, X seen and on to the next, Esc back to Now; it ends on "All clear". The item on screen stays across live updates while it waits; when it leaves the queue the screen says so and waits for a move, so another session's reply box never takes its place. |
| CKP-NOW-06 | The inbox (plan 023; plan 026 moved the grouping by topic out of Now; plan 028 made Work the one list by task): **To answer** (a prompt in its tab, a question, a decision, a run at a gate no open session carries), **To review** (a finished turn, a result to check, folded to one line of result; "Mark all as seen"), **Working**, from `shared/inbox.mjs`, the same counts as the rail's badge, the header and the tab title. Every open session sits in one section; those marked seen and those asleep fold apart, with Unmark. Each line has one primary action: Answer (the reply opens under the line for a session open in VS Code: one button per lettered choice of its sheet, the run's structured `ask` first, the box, Copy and open in VS Code; the owner presses Enter in the tab), Answer in its tab (a prompt), Open the sheet (a gate). It replaced the layout by state of CKP-NOW-02 to 04. |
| CKP-NOW-02 | **Working now**: one tile per busy session with its name, the subject (kind and title) and project, a sentence of what it does now ("Working: running a command for 40 s", from the open tool call; "thinking" when none), a context ring (peak context against the model window), a sparkline of new-work tokens per 5 minutes over the last hour, active time, new tokens, and its running subagents as chips. |
| CKP-NOW-03 | **Waiting for you**, longest wait first: runs at a sheet ("answer needed": the gate, the sheet once plan 012 records it, the first open question) and live sessions idle after their turn ("reply needed"). Six shown, the rest behind a button; sessions idle for more than 12 h are "asleep" and behind their own button. |
| CKP-NOW-04 | **Finished since you last looked**, with the outcome note, time of work, new tokens and commits, and **Mark as seen** (the last look is kept per browser). Ad hoc work shows only with Details. |
| CKP-NOW-05 | **Needs a look**: critical and high alerts about open work (a run not closed, a live session) or raised since the last look; the rest is one click away on the Alerts page. |

### 6.2 Work

| ID | Requirement |
|---|---|
| CKP-WRK-00 | **Start** (plan 029): a box at the top of Work takes a ticket key, a URL or plain text and a connected VS Code window, and puts `/start-work <text>` in a new chat tab through `/api/launch`; the owner presses Enter there. The `start-work` skill reads the request, says in one line which playbook fits and why, and hands over; the cockpit does not classify. A card of a ticket, plan or PR left open, or with a problem, fills the box with its key and picks the window of its last session. |
| CKP-WRK-01 | One card per task (plan 028; owner decision, 2026-11-08: cards, not a list): a state mark and word (with a problem, asks you, to review, working, background job, work left, no conclusion, done; plan 029), its title (a plan's from `changes/`; a ticket's from its intake `Summary:` or the tracker; a PR's from the code host; else words such as "PR #12 in fe") and key, one sentence of what it asks or what is happening, its PR with CI and review, its activities (the playbooks that ran), its open sessions, its stage dots and run steps, its last move, its tokens, its problems in words (never a count; a red check names its command), and a resolve mark. Project shows when the board spans projects. A branch or PR subject joined to a task has no card of its own. A PR joins by a fact: the code host places it on the task (confirmed), or its run's sessions all work on one ticket or plan (probable, labelled on the task's page). Its name alone never joins it. A session a run names counts as on the run's task as well as its own, and its tokens and commits count only under its own subject. |
| CKP-WRK-02 | **Five columns** (plan 029): **Problem**, **Needs you** (asks you, to review), **Working** (an agent at work, a background job, a PR waiting on others), **Left open** (work left, no conclusion), **Done**, each with its count, most urgent and latest move first. A task is done only when a merge, a tracker close, or a note with nothing left says so; a push or a quiet session is "no conclusion", and a failed note or a high or critical alert is a problem. A red check that the task's closing note came after is answered, and no problem. **Resolved** is folded below them. **Group by** State (those columns) or Feature (a ticket under its tracker parent when a transcript holds it, Core plans under their own heading, the rest under "No feature"). The choice is kept per browser. |
| CKP-WRK-03 | Filters: project, text, **Recent only** (on by default, kept per browser: tasks that really moved within `recentHours`, whatever their state; off shows the rest), ad hoc work (off by default), History (tasks quiet for the horizon, off by default; History and Recent only exclude each other). A task in progress shows whatever the filters for ad hoc work and history say. |
| CKP-WRK-04 | A resolve mark moves a task to Resolved until a session works on it again. A merged PR puts a task under Done without asking for a note; the task's page keeps the close command. A task marked closed whose open PR has red CI or requested changes asks for that move; a PR waiting on others shows it as working. |
| CKP-WRK-05 | The task's page lists its **Playbook runs** when it has a run (`ui/runs.js`): each run with its playbook, its PR, its status and the sessions it names, a session filed under another subject marked as such, and the sessions outside any run as "Other work". A run that failed or stopped says why (owner, 2026-11-08), from its `report.md` and `evidence/F*.md`: on its row a line (the worst finding of a failed run, the outcome of one that stopped); open, the outcome, the matrix, the findings worst first, what is not done and the next step, without evidence labels. A run's verdict is the one its report states, else its progress line. A run with no report keeps its progress line. The snapshot carries that line only: evidence and the rest of the why arrive with the opened run (`/api/run`), which sends no raw ledger lines. |

### 6.3 Project

| ID | Requirement |
|---|---|
| CKP-PRJ-01 | A header of counts as status pills (with a problem, need you, working, left open, done), tasks and last activity; the untriaged lesson count. |
| CKP-PRJ-02 | The board of CKP-WRK-01 to 04 below the analytics summary, for this project: no project filter, and no project on a card. |
| CKP-PRJ-03 | A summary of the project's analytics over the analytics range (CKP-ANA-12), linking to them. Its charts are on its Analytics page, not here (owner decision, 2026-11-07): new tokens per day with the context re-read from cache stated beside it, and, with Details, flags over time (last check red, agent error, denied, interrupted, compacted, no check after edit) as a heat grid, both over the chosen range, for every project or one. |

### 6.4 Subject and run

| ID | Requirement |
|---|---|
| CKP-TKT-01 | A header (owner request, 2026-11-09): the type (bug when a run or the tracker says so, feature when the tracker does, the tracker's own word otherwise, "Type not recorded" when nothing says), the key and title, its state, and **status tags** in the order of the work: reproduced, cause found, plan, development, review and its rounds, problems found and resolved (Critical and High of the review rounds plus a test run's findings; resolved when the newest round or run is clean), test verdict with criteria, PR, CI, the host's review, merged or closed. A tag only a session suggests is dashed and says probable; what nothing recorded says so. Below it **four columns**, on the first screen at 1440 × 900: what happened (the stages with dates), now (the column, how long, the tracker's status, the criteria as a ring, sessions, agent time, commits), what ran (a tile per run by its result, what the tokens went to, subagents and MCP servers) and pending and next. Then a **status card** in one sentence, from the sessions that worked on it and its run: "⏸ Waiting for your answer: <sheet> [Open the sheet]", "● Working now: <session>", "⏸ <session> waits for your reply: <what it asks>", or "Nobody is working on it now · nothing waits for you" with the last outcome. The page speaks for the run its address names (`#/r/<run id>`), else the newest that waits for the owner, else the newest. |
| CKP-TKT-02 | **Playbook runs** (plan 026 slice 5): the task's runs stacked newest first, no tabs. Each is one line: playbook, number, PR, start, spent against estimate (the page's one "spent"), new tokens of the sessions surely linked to it, its phases in small, its state, and its verdict once closed (read from the progress line, in capitals). The page's run opens by itself; a click turns any of them, alone and in place. Open, it says who ran it, its progress without what the line already says, spent time against the stop point and its repositories; behind buttons, or with Details, the **phase stepper** (done, current, upcoming; amber when it waits for the owner, red when blocked; the gates of each phase with their result; shown at once when the run is blocked or waits for a review), Stages over time, what it did (facts, and its steps, gates and answers in order, paged), evidence and files. The sessions outside any run close the card as "Other work"; a session filed under another task says so. A task with no run has no card. |
| CKP-TKT-03 | **What it waits for**, right under the status card (plan 023 slice 7: the banner and the choices together): the gate's `ask` question and its decisions with their lettered choices (★ the recommended one) when the run wrote one, else the sheet's numbered items; the gate, the sheet, the waiting time and the open questions of `handoff.open`; without a waiting run, **what each idle session expects** (CKP-SES-02). A last word shorter than a sentence ("Sim.") is not shown as what a session said. One progress view by default, the task's stage: a run's phase stepper, facts and Stages over time (CKP-TKT-02, 04) come with a click or Details, the Progress card with Details. |
| CKP-TKT-04 | **Stages over time** in an open run: one bar per phase from its first to its last ledger event, coloured done, running, waiting for you or failed/blocked; a phase still open shows the time since its last event as a fixed tail labelled with its length, so minutes of work are not slivers next to hours of waiting; hover lists the steps and gates of that phase. (It replaced the marks-on-a-time-axis timeline, which said little: owner review of 2026-11-07.) |
| CKP-TKT-05 | **What has been done**, for every subject with or without a playbook run: one entry per session that worked on it, newest first, paged by 10: the date, the session's title as the headline, its duration and outcome (✓, ✕ when it ended on a red check, or live), and what it did in plain words: skills as achievements ("workspace prepared, tests written, PR opened"), "N commits pushed", failed skills and subagents, "Tests passing (or failing) at the end (x of y runs green)", or "Short session: no tests, commits or PR recorded". Behind two buttons: the sessions that only mentioned the ticket (CKP-COR-06) with their reason, and the technical details of each session (the chips: skills, subagents, checks, commits, push, PR, interruptions, denied permissions, compactions). Then the outcome notes. |
| CKP-TKT-06 | A run's evidence behind a button and paged, with its counts by label; IDs and artifact paths only with Details. |
| CKP-TKT-07 | A run's files behind a button, the main files first; a text file opens as plain text in a side panel. |
| CKP-TKT-08 | A run in the layout before the run contract (`state.md`, no ledger) says so and lists its files. |
| CKP-TKT-09 | **`#/pipelines`** (owner request, 2026-11-09): every playbook run across projects, newest first, as a pipeline: its result in one word (waiting, failed, stalled, running, partly done, passed with notes, success, abandoned, old format), its task, its facts and its phases as nodes; one coloured square per run above the list. A click opens it in place: which sessions ran it (a guessed link says probably), each phase with its time, why it failed, its findings, what is not done and its evidence, and a link to its ticket. Filters by result and project are chips; by playbook a plain link (`#/pipelines/<playbook>`). The rail's Pipelines carries the count of runs that wait. `#/runs` keeps what each playbook costs (CKP-ANA). |
| CKP-TKT-10 | **What happened on the pull request** (owner request, 2026-11-09): for each PR of the ticket, its state, CI and review, counts, then its events on one time axis in lanes (code host, commits, runs, reviews and notes), long pauses squeezed, and the same events as a list, newest first, paged, each run a jump to its row. The host's events (opened, pushes, reviews, comments, merged, closed; never a comment's text) come from `tools/pr-sync`; until it has read them the card says so. |

### 6.5 Session

| ID | Requirement |
|---|---|
| CKP-SES-01 | A header: name, status sentence, start and end or "still open", active time, owner messages, the context ring, and a copyable `claude --resume <id>` command. A live session the registry marks `entrypoint: claude-vscode` also gets **Open in VS Code** (here, on its Working now tile and on its Now row): one click asks the server (`POST /api/open`, plan 018), which finds the VS Code window holding the session's folder in VS Code's window list (`storage.json`: a folder, or a `.code-workspace` whose folders hold it), brings it forward with `code <it>`, then runs `code --open-url vscode://anthropic.claude-code/open?session=<id>`, which lands in that window and reveals the session's tab. When no open window holds the folder, it says so and opens nothing (a `vscode://` link would go to the last active window, where the extension resumes the session in a second tab). An ended or terminal session gets no such button. The cockpit never stops a session or sends it a message itself (CKP-SES-06). |
| CKP-SES-02 | Live activity: what it does now and the new-work sparkline; for an idle session, **what it expects from you**, read from its last message and any unanswered question: "It asks you" (its questions), "It wants your decision" (its numbered items and question), or "It finished and waits for your next instruction" (its first sentence); the whole message behind a button. |
| CKP-SES-03 | Tokens: new work, context re-read, total recorded, share by subagents, and a split bar whose four kinds each carry what they mean (output: what the model wrote; context written to cache: new content entering the conversation, billed once at a premium; new input: input sent without the cache, near zero is normal; context re-read from cache: the conversation re-sent each turn, cheap and not new work). The Tokens page explains the same four. |
| CKP-SES-04 | What ran (the chips of CKP-TKT-05); subagents with result, minutes and tokens, paged; linked playbook runs; checks green and red, commits and file edits as counts, the check commands behind a button and paged. |
| CKP-SES-05 | With Details: folder, models, branches, subject source, flags, tool errors, turns, tool calls, compactions, interrupts, denials, the session ID and commit SHAs. |
| CKP-SES-06 | **The cockpit puts text in VS Code; the owner sends it** (plan 025). An extension installed with Core (`vscode-bridge/`) serves each window on the loopback with a token. "Send to VS Code" on an answer brings the session's window forward and puts the text in the box of its tab (`POST /api/compose`), and on the clipboard. The New session page (`#/new`, `POST /api/launch`) lists Core's playbooks and the connected windows, shows the text it will use, and opens it in a new tab's box. The owner's Enter in VS Code sends it. It pastes only with the session's chat tab active and no other chat tab in view; otherwise the text stays on the clipboard and in the page's box, and the page says so. With no connected window, a window that does not answer, or two windows holding the session's folder, an answer falls back to copy and open (CKP-SES-01) and the page says why. |

### 6.6 Tokens

A tab of Insights (`#/insights/tokens`; plan 023 D6).

| ID | Requirement |
|---|---|
| CKP-TOK-01 | Today, 7 or 14 days: new work (and the part the model wrote), context re-read with its share of all tokens, share by subagents, new work per active hour. |
| CKP-TOK-02 | New work per day stacked by project (colour follows the project, never its rank; past six, Other), with a table view. Each message counts on the day it ran, from its transcript; once that is gone, the session counts on the day it started. |
| CKP-TOK-03 | Biggest sessions by new work; new work by project and by kind of work; biggest subagents (their totals, which include their cache re-reads). |
| CKP-TOK-04 | Sessions in range without a split (transcript gone, digest before G1) are counted and said, never guessed. |
| CKP-TOK-05 | Estimated cost in US dollars, on Tokens, on the Compare table and on a ticket's cost page: each message priced by its model and kind of token (cache writes by TTL, re-reads included) from a dated constant table (`tools/cockpit/prices.mjs`). Always said to be at list price, not a bill. A session without its messages, or on a model with no price, is counted and said, never guessed. |

### 6.7 Alerts

All alerts of §7, filtered by Critical and high (default), Medium, Minor or All; with Details, by alert ID.

### 6.8 Analytics

The Insights screen (`#/insights[/projects|/sessions|/tasks|/eos|/overview/<project>]`, plan 023 D6), with Tokens (§6.6) as its last tab. Answers three questions over 1, 7, 14 or 30 calendar days against the period before: how much the work costs in tokens and time, how efficient it was, and why a session or a task cost what it did. Computed by `tools/cockpit/analytics.mjs` from the snapshot (`GET /api/analytics?days=N`, 1 to 90); its thresholds are the `ANALYTICS` constants there. Slices 6 to 8 of the plan.

| ID | Requirement |
|---|---|
| CKP-ANA-01 | Overview: medians (p90 from 10 members) of new tokens per session, new tokens per finished task, active time per session and lead time per finished task; new tokens per active hour, per commit and per owner message; context re-read share; subagent share; share of sessions with rework, with friction and compacted; outliers. Each with its trend against the previous period. A day series, each message on the day it ran, and a comparison by kind of work, project and model, each message under its own model. |
| CKP-ANA-02 | Why: each session carries the reasons its own record supports, each with the number behind it (subagents, large context, long conversation, rework, friction, many owner messages, no visible result); the Overview counts each reason with the new tokens of the sessions that carry it. A reason is a probable explanation, never a verdict. |
| CKP-ANA-03 | Sessions tab: every session of the range by new tokens, its ratio to the median of its kind of work (its playbook, else its subject kind), marked as an outlier only above that group's p90 with 10 or more members; filters for outliers and for sessions with a reason. |
| CKP-ANA-04 | Not guessed, said: eval sessions and sessions with no work (no model turn, no tokens) are left out; live sessions count in totals but not in medians; sessions without a token split count only in "recorded"; ad hoc days are sessions, not tasks. The page states these counts for the range. |
| CKP-ANA-05 | Tasks tab: every subject that is not an ad hoc day and had a session in the range, counted over its whole life (owner decision, 2026-11-07): outcome, sessions (with the weakly filed ones: by branch name, or a session that only mentioned it), new tokens and their ratio to finished tasks of the same kind, active time, lead time (first session to the closing of its run, else its last activity), time waiting for the owner (waiting gate to answer), owner messages, commits, and its reasons (many sessions, restarted runs, review rounds, long waits, and its sessions' reasons). Sorted by new tokens, ratio, active time, lead time or sessions; filtered by outcome. |
| CKP-ANA-06 | Outcome of a task: from its latest run (done, partly done, abandoned, in progress); without a run, probable from its sessions (open while one is live, committed with a commit or PR, no result after 24 h without either). Efficiency counts only done and committed tasks. |
| CKP-ANA-07 | (slice 7) A task's page shows where its tokens went: per session and per playbook phase. |
| CKP-ANA-08 | (slice 8) A session's audit from its transcript, on request: the context curve with compactions, subagents and skills marked; new tokens per tool; the ten tool results that grew the context most; cache rewrites after an idle gap. Only while the transcript is on disk. |
| CKP-ANA-09 | (slice 9) What of engineering-os the work used, per range, from the transcripts (`tools/cockpit/eos-usage.mjs`, `GET /api/eos?days=N`): playbooks run (a skill call or command, or a read of their SKILL.md), rules loaded, knowledge read or searched (the Vault's project index, maps, learnings and extensions; Core's standards, glossary and docs index; through Read, Grep or the shell), Core commands run (from commands and hooks). Each with sessions, uses and the context it cost (characters ÷ 4, an estimate). Adoption: the share of sessions that used a playbook, knowledge or a Core command. |
| CKP-ANA-10 | Sessions whose folder is inside Core develop engineering-os: their reads of Core are counted apart (`dev_sessions`), never in adoption, comparisons or "never used". Rules load in every session through CLAUDE.md: shown as a fixed size per session, with how many transcripts confirm it. A Core command registered as a Claude hook is shown as such and never as unused (SessionStart and SessionEnd hooks leave no trace in a transcript). |
| CKP-ANA-11 | Never used in the range: playbooks, knowledge entries and Core commands no session outside Core used. With and without (a playbook; knowledge) in the same kind of work: median new tokens, rework share and active time per side with its count, marked as enough only with 5 or more sessions on each side; a correlation, never a cause. |
| CKP-ANA-12 | Per project (owner request, 2026-11-07): every analytics tab except Engineering OS can be narrowed to one project (`#/insights/<tab>/<project>`, `GET /api/analytics?days=N&project=<id>`, a known project only), and then its medians, groups and outliers compare the project with itself. A Projects tab puts every project of the range side by side: sessions, tasks (finished, in progress, other), new tokens and share of all, new tokens per finished task and lead time (medians), sessions with rework, tasks with rework (a task that went back, plan 015, or ran its playbook again) with moves back and review rounds, friction, new tokens per active hour and per commit, context re-read, each with its change against the previous period. The Overview adds tasks worked on, finished, with rework and review rounds, and stacks new tokens per day by project. A project's page shows the same over the analytics range, with a link to its analytics. |
| CKP-ANA-13 | Per ticket (owner request, 2026-11-07): a ticket's "Cost and effort" view (`#/c/<project>/<subject>`, tabs "What happened" and "Cost and effort" on both pages; `GET /api/task-cost`, `tools/cockpit/task-cost.mjs`) compiles everything it took over the ticket's whole life with its branch aliases, minus sessions that only mentioned it: new and recorded tokens with its ratio to the median of its kind, agent time, start to finish and time waiting for the owner; red checks of all checks, tool errors, interrupts, denials, compactions, review rounds, playbook runs, moves back, owner messages, subagents, commits and PRs, and its reasons; new tokens per day by session; one row per session; every subagent; every commit. On request, from the transcripts of all its sessions: new tokens by cause, the largest tool results, what of engineering-os the work used, and tokens per playbook phase. A branch alias's address leads to its ticket. Analytics counts a ticket with its aliases too. |
| CKP-ANA-14 | What ran, ours or not (owner request, 2026-11-08): a ticket's "How it ran" card (`GET /api/ticket-flow`) shows a row per session, oldest first: what its new tokens went to as a bar on one scale, and the subagents it launched. A click opens its lane in place: blocks by skill or playbook, a branch per subagent, gates, commits and compactions, long pauses squeezed; "One clock" draws all sessions on one time axis. Under it, every playbook, skill, subagent and MCP server that ran, with its origin (ours, project, personal, plugin, built-in, other). An opened run draws its own part. |
| CKP-ANA-15 | What consumes most (owner request, 2026-11-08): Insights' "Skills & agents" tab (`#/insights/skills[/<project>]`, `GET /api/consumers`) ranks new tokens by skill or playbook (its own thread and the subagents it launched) and by subagent type, shows how they flow from one to the other, and says how much ran outside any skill. Every new token has one owner: a subagent's are measured and count for what launched it; a skill's are by time, from its call until the next skill or the owner's next typed message; a playbook's, while its run is open. |

## 7. Alerts

| ID | Severity | Raised when | Source |
|---|---|---|---|
| ALR-BUDGET | critical | a run's `elapsed_min` ≥ `stop_at_min` [R-DEL-02]; warning at 80 % | `state.yaml` |
| ALR-PROCESS | critical | a ledger `process` line `started` has no `stopped` line with the same PID or task ID, and the run is closed or has no live session [R-OPS-01] | ledger |
| ALR-LEDGER | critical | a ledger line is not JSON, or an `evidence` line cites a run file that does not exist | run folder |
| ALR-RED | high | the last check of a session is red (`last_check_red`) | digest, live digest |
| ALR-AGENT | high | an agent ended in `error` or `unfinished` and was not recovered; one refused at launch (`refused`) never ran and does not count | digest, live digest |
| ALR-STALE | high | a run is `active` with no session holding it and `updated` older than 30 minutes; a live session that finished its turn over 30 minutes ago and waits for nobody holds nothing | `state.yaml`, registry |
| ALR-WAITING | medium | a run or session has waited for the owner longer than 30 minutes | `state.yaml`, registry |
| ALR-CONTEXT | medium | a live session's peak context passes 200k tokens or 80 % of its model's window, whichever comes first (`limits.mjs` `contextLimit`; R-CTX-01 hand-off point) | live digest |
| ALR-WORKTREE | medium | a closed run still names a `worktree` path that exists on disk | `state.yaml` |
| ALR-NOCHECK | low | edits after the last check (`no_check_after_edit`) or after the last commit (`edits_after_last_commit`) in a closed session | digest |
| ALR-FRICTION | low | `denied`, `interrupted` or `compacted` | digest |
| ALR-UNFILED | low | a session that edited files has no project or subject | digest |

Thresholds (30 minutes, 80 %, 12 h asleep, 24 h look-back for session alerts) are `LIMITS` at the top of `tools/cockpit/model.mjs`, changed by an edit, not by a settings screen. The context window is 1M for the Claude 5 family (digests of 2026-11-07 hold peaks up to 967k on `claude-opus-5-5`) and 200k otherwise (`CONTEXT_WINDOW`).

## 8. Non-functional requirements

| ID | Requirement |
|---|---|
| CKP-NFR-01 | Start: `node tools/cockpit/serve.mjs [--port 4317]` prints the local URL. An agent that starts it runs it hidden [R-OPS-03] and stops it by PID [R-OPS-01]. |
| CKP-NFR-02 | Live: the server rebuilds the snapshot every 3 seconds from its parse cache and pushes a version event by Server-Sent Events when it changed; the page refetches and never needs a reload. |
| CKP-NFR-03 | Fast: each file is parsed once per mtime and size; a changed live transcript is re-digested at most every 5 seconds, an unchanged one every minute (its activity buckets move with the clock). Measured 2026-11-07 on 376 digests: the first snapshot takes 6 to 7 s (the token split of 14 days of transcripts), later ones about 25 ms. |
| CKP-NFR-04 | Robust: an unreadable or unknown-format file is skipped and listed with its path (shown with Details); every field read from a store is coerced to its type (counters to numbers, lists to arrays, times to valid dates or none). A snapshot that fails keeps the last good one on the page, marked stale with the reason; before the first one, the server answers 503 with it. |
| CKP-NFR-05 | Private: no prompt of the owner and no command output reaches the page beyond what the digest already keeps (redacted, truncated); the owner's answer text and process commands stay in the ledger. Two exceptions, asked by the owner on 2026-11-07 so the page can say what each item waits for: the last assistant message and open question of a **live** session (redacted, 700 characters at most), and the choices of the sheet a run waits on. Both stay on this machine (CKP-PRIN-03). Run files open as plain text, never as HTML; a link, junction or path that leads out of the run folder is never listed nor served. |
| CKP-NFR-06 | Accessible and modern: responsive from 360 px to wide screens; light and dark themes from CSS tokens; status shown by text and icon, not colour alone; keyboard navigation. Every list longer than a page is paged ("11–20 of 65 ‹ ›", 10 per page; 8 per board column, 12 per group), the page kept across live updates. |
| CKP-NFR-07 | Tested: the read model is pure functions over a fixture Vault and fixture registry, tested offline with a per-test timeout [R-TEST-01]; the server has a smoke test on an ephemeral port. |

## 9. Does today's artifact structure satisfy this? Gap matrix

Checked against the working tree and the Vault on 2026-11-07.

| Need | Satisfied by | Status |
|---|---|---|
| Live sessions, busy or idle | `~/.claude/sessions/<pid>.json` | confirmed present (15 files, `status` busy or idle). Risk: an undocumented harness file. |
| Live subject, tokens, agents, what it does now | `digestLines`, `subjectOf` of `tools/run-log/log.mjs` on the live transcript; open tool calls in the same lines | confirmed: the cockpit showed its own session "calling playwright" while it ran (2026-11-07) |
| Finished sessions with tokens, agents, checks, commits, flags | digests v2 | confirmed (a project `a` digest of 2026-11-07) |
| Are the token numbers real? | the API `usage` of each message, each message ID counted once (`tools/scan/usecases.mjs`) | confirmed real, but the sum misleads: over the 24 h to 2026-11-07 17:40 the main transcripts held 1,368M tokens, of which 98.3 % cache reads (the conversation re-read every turn), 1.4 % cache writes, 0.4 % output and under 0.1 % uncached input. The cockpit therefore leads with **new work** (input + output + cache write) and shows cache reads apart. |
| Token split per session | digest `tokens_by` (main session) and `tokens_agents_by` (its agents), and `agents[].tokens_by`, each `{in, out, cache_read, cache_write}` | **G1 closed** by slice 4 for digests written from then on. Older digests take the split from their transcript while it is on disk (sessions of the last 14 days, `source: transcript`); the page says when a session has none. |
| Phases, gates, answers, side effects per run | `state.yaml`, `ledger.jsonl` | schema confirmed. **G2 gap**: no field run uses it yet; the only real run folder (one ticket of project `a`) is the legacy `state.md` layout, and every `ledger.jsonl` found is an eval output. Handled by CKP-TKT-07; closes by itself with the first field run of a v0.4 playbook. |
| Which session worked on which run | ledger lines' `session`, stamped by `ledger.mjs append` from `CLAUDE_CODE_SESSION_ID`; the session's own writes into the run folder | **G3 closed** by slice 4 for ledger lines written from then on; earlier runs link `confirmed` by the transcript's writes, else `probable` (CKP-COR-03). |
| One folder per subject | `projects/<project>/tickets/<subject>/{runs,logs}` | **G4**: closed by plan 009 (`tickets/<p>/<s>/`), moving again under plan 011 (`projects/<p>/tickets/<s>/`, in progress); the cockpit reads both, the new one first. |
| Waiting sheet or question | ledger `gate` with `result: waiting`; `state.yaml` `handoff.open` | confirmed in the schema; the sheet's name arrives with plan 012 (`sheet` on human gate lines), until then the gate only |
| Budget and stop point | `state.yaml` `estimate_min`, `elapsed_min`, `stop_at_min` | confirmed in the schema |
| Dangling process or worktree | ledger `process` lines; `state.yaml` `repos.*.worktree` | confirmed in the schema |
| Outcome and lessons | `logs/notes.yaml`; `<Vault>/inbox/<project>/` | confirmed |
| Phases of a run | `playbooks/<playbook>/SKILL.md` phase headings and numbered steps | confirmed for all five playbooks; the PRD phase pages were not enough, because bug-resolution ledgers number steps `S1`…`S23` across phases |
| Grouping by feature | plan subjects (`plan-NNN`) and their `changes/` title; a ticket's tracker parent from a transcript's tracker answer | confirmed for Core work; for tickets **G6 partly closed**: the parent is known only when a session fetched the issue and its transcript is still on disk (3 of 43 tickets on 2026-11-07). A durable fix keeps the parent key in `intake.md` and the digest refs. |
| Core work under its own project | `projects/engineering-os/project.yaml` | **G5 closed** 2026-11-07 (owner's yes, plan 015): Core sessions resolve to project `engineering-os`; its 32 earlier digests and 14 notes files moved out of `_unregistered` by their `cwd`; eval sessions stay there. |

No other store needs to change for this PRD; G6 is an owner decision.

## 10. Out of scope

Starting, stopping, steering or messaging agents from the cockpit, except what plans 017 and 025 added: an answer or a new session's prompt put in a VS Code chat tab's box (the owner presses Enter, CKP-SES-06) and an ended session continued by the server (the Open in VS Code link of CKP-SES-01 is navigation to a live session, not control; since plan 018 the server opens it only in the window that holds the session's folder); any write to a store, but a tracker's list through its own tool (plan 032, CKP-PRIN-01); publishing or remote access; authentication (local only); a settings screen; a database; owner-made groupings or tags (they would need a store, CKP-PRIN-01); changes to plans 009, 011 and 012.

## 11. Success measures

- The owner answers "what waits for me" from the cockpit, with no agent turn spent on it, for one week of parallel work.
- No finished session waits for the owner more than 30 minutes unnoticed (ALR-WAITING seen).
- Every ALR-BUDGET and ALR-PROCESS of that week is seen in the cockpit before the owner finds it in a terminal.
- For the most expensive sessions and tasks of a week, the owner names why from the Analytics page, without opening a transcript.

## 12. Open questions

1. Context window per model: answered for now by a constant table (§7), from measured peaks; read it from the harness if it ever records the window.
2. Prices per model for cost in US dollars: answered 2026-11-08, the owner asked for it (CKP-TOK-05).
3. Telling "waits for an answer" from "done, nothing to answer" for an idle session: not done (default taken), because it would read the last message text, which the digests deliberately never keep. Plan 012's `sheet` on gate lines answers it for playbook runs.
4. Tokens against estimate per closed run (to recalibrate the estimates, RUN-LIFE-17): not built; it needs field runs with a ledger (gap G2) to mean anything.
