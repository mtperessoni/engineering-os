// The cockpit's data contract: the shape of what the model builds, what the server sends and what the page reads.
// Types only (JSDoc), no code: read this instead of tracing model.mjs and serve.mjs to learn a field. A field added to
// the model is added here in the same change (README, "Add a field from a store to the page"). Import a type with
// /** @typedef {import('../contract.mjs').Session} Session */ from any module, the page included.
//
// Who builds what: model.mjs buildSnapshot → Snapshot (server only); serve.mjs lite() → PageSnapshot (/api/snapshot);
// /api/session → Session; /api/run → Run without `dir` and `events`; /api/analytics → analytics.mjs analyticsOf. Times are ISO texts
// unless a field says ms. Every value comes from a store and is coerced to its type (CKP-NFR-04) but never trusted as
// markup: the page escapes it (web/js/html.js).

/**
 * @typedef {object} Snapshot
 * @property {string} generated
 * @property {typeof import('./model.mjs').LIMITS & {horizonDays: number, doneDays: number, idleHours: number}} limits thresholds of the alerts and states; horizonDays, doneDays and idleHours from shared/settle.mjs BOARD
 * @property {Project[]} projects
 * @property {TaskSource[]} sources each registered project's source of truth for its tasks (plan 032)
 * @property {{project: string, synced: string|null, prs: (PullRequest & {subject: string, ticket: string|null})[]}[]} reviews per project whose list tools/pr-sync read (`_reviews.yaml`): others' open PRs that wait for the owner's review, each with the pr-<repo>-<n> subject a review is filed under and the ticket its branch, else title, names (plan 048 D8); no entry means not read
 * @property {{project: string, synced: string|null, prs: (PullRequest & {ticket: string})[]}[]} open_prs per project whose list tools/pr-sync read (`_open-prs.yaml`): the owner's open PRs on a ticket with no subject folder yet, each with that ticket (plan 063 S3); no entry means not read
 * @property {Subject[]} subjects newest activity first
 * @property {Session[]} sessions newest first
 * @property {Run[]} runs
 * @property {Alert[]} alerts most severe first, then oldest; only those that still need the owner (plan 013 D7)
 * @property {Alert[]} alerts_quality friction, no check and unfiled: quality signals, not actions
 * @property {(Alert & {resolved_by: string})[]} alerts_resolved resolved by later work: the task closed, or a later green check
 * @property {Kpis} kpis
 * @property {Quota} quota the rolling usage-limit window (plan 052 slice 6)
 * @property {{file: string, error: string}[]} skipped files that could not be read (shown with Details)
 */

/**
 * The page's snapshot (/api/snapshot): the Snapshot with light sessions and runs, a version and the last error.
 * @typedef {object} PageSnapshot
 * @property {string} version a hash of the content; the events stream announces a new one
 * @property {string} generated
 * @property {string|null} error set when the latest rebuild failed: this is the last good snapshot, stale
 * @property {Snapshot['limits']} limits
 * @property {Project[]} projects
 * @property {TaskSource[]} sources
 * @property {Snapshot['reviews']} reviews
 * @property {Snapshot['open_prs']} open_prs
 * @property {Subject[]} subjects
 * @property {LiteSession[]} sessions
 * @property {LiteRun[]} runs
 * @property {Alert[]} alerts
 * @property {Snapshot['alerts_quality']} alerts_quality
 * @property {Snapshot['alerts_resolved']} alerts_resolved
 * @property {Kpis} kpis
 * @property {Quota} quota
 * @property {Snapshot['skipped']} skipped
 */

/**
 * A project's source of truth for what its tasks are (sources/vault.mjs taskSource); shared/tasks.mjs joins the work onto it.
 * @typedef {object} TaskSource
 * @property {string} project
 * @property {'plans'|'jira'|'clickup'|null} source `bindings.tasks`, else `bindings.tracker.kind`; null when none is bound
 * @property {'ok'|'not_connected'|'failed'|'none'} state failed keeps the last good list
 * @property {string|null} synced when a tracker's list was read; null for plans, read live
 * @property {string|null} error why it is not ok
 * @property {{id: string, title: string|null, status: string|null, category: 'todo'|'doing'|'done'}[]} tasks a plan adds `path`; a tracker's task adds priority, type, due, version, parent, updated and url; a Jira task adds subtask, parent_title, parent_status, parent_category and subtask_keys (the file's `subtasks`), which shared/tasks.mjs foldSubtasks folds into the story (plan 048), and sprint, `{name, state: 'active'|'future'}` or null (plan 063)
 * @property {string|null} where a tracker's address (its Jira site's host, its ClickUp workspace), so the owner sees which company's source it is
 * @property {string[]} keys the credential keys its binding names in the secrets file; never a value
 * @property {{done: boolean, text: string}[]} steps what is left to connect it, while it is not connected (shared/connect.mjs)
 * @property {{key: string, label: string}[]} facets what its tasks can be filtered by, read from its own tracker; each task's `facets` holds its values (shared/filters.mjs)
 * @property {{name: string, ids: string[]}[]} filters its tracker's saved filters or views, as the ids of its tasks in each
 * @property {string|null} filter_error a field list, filter or view its tracker could not give
 * @property {{name: string, statuses: string[]}[]} columns its board's own columns in its order, each with the status names it holds (`bindings.tracker.columns_board`, plan 063); empty without one
 * @property {string|null} columns_error why its board's columns could not be read
 * @property {{id: string, title: string|null, status: string|null, category: 'todo'|'doing'|'done'|null, assignee: 'me'|'other'|'none'|null, owner: string|null, url: string|null, read: string|null}[]} cited tickets of its tracker the sessions worked on that the owner's list lacks, with whose they are; assignee null when it could not be read (tools/tracker-sync, plan 043)
 */

/**
 * @typedef {object} Project
 * @property {string} id the Vault project id; `_unregistered` and `_ambiguous` for work no project claims
 * @property {string} slug its address in the cockpit's routes: its main repository's folder name, else the id
 * @property {string|null} name its project.yaml `name`, read at run time
 * @property {{key: string, name: string, host: string|null}[]} repos repository key, its remote's last segment, and its remote's host, where its pull requests are reviewed (plan 063 S5)
 * @property {{repos: {key: string, name: string, path: string}[], default_repo: string|null, types: Object<string, string[]>}} launch where a v2 play may start (plan 063): each repository's first folder that is not a pattern, and `bindings.launch` (the default repository, the task types each repository takes)
 * @property {boolean} registered
 * @property {number} subjects
 * @property {number} live open sessions
 * @property {number} busy
 * @property {number} waiting runs waiting for the owner
 * @property {number} tokens
 * @property {number} burn_5h tokens of its sessions started in the current usage-limit window (Quota; approximate)
 * @property {number} alerts
 * @property {number} lessons lessons waiting for triage in the Vault inbox
 * @property {string|null} last
 */

/**
 * A ticket, plan, PR, branch or ad hoc day: everything filed under one subject key of one project.
 * @typedef {object} Subject
 * @property {string} project
 * @property {string} subject the key (log.mjs subjectOf)
 * @property {'ticket'|'plan'|'pr'|'branch'|'adhoc'} kind
 * @property {string|null} title the run intake's Summary, the tracker's title or the plan title; null shows the key
 * @property {'tracker'} [title_from]
 * @property {{key: string|null, title: string}|null} parent the tracker's epic or feature
 * @property {string[]} runs run ids, oldest first
 * @property {string[]} sessions ids of the sessions that worked on it
 * @property {string[]} mentioned ids of the sessions that only mentioned it (they count toward nothing)
 * @property {Note[]} notes the run log's outcome notes
 * @property {number} tokens
 * @property {number} tokens_agents
 * @property {number} tokens_new
 * @property {boolean} tokens_split false when a session has no token split (tokens_new is then partial)
 * @property {number} commits
 * @property {number} active_min
 * @property {string|null} last
 * @property {string|null} status the latest run's status
 * @property {string|null} playbook
 * @property {string|null} phase the latest run's current lane key
 * @property {string|null} next
 * @property {number} live open sessions
 * @property {number} alerts
 * @property {string[]} aliases branch and PR subjects that name this ticket and are shown inside it (plan 013 D1)
 * @property {string|null} alias_of the ticket this branch or PR subject belongs to; the board hides such a row
 * @property {'branch'|'host'|'run'|'mark'|'parent'|null} alias_how what joined it: its branch names the ticket; the code host says the task holds this PR (confirmed); its run's sessions work on the task (probable); the owner's link (plan 047 D6); a subtask's story (plan 048 D2), and what joins the subtask joins the story
 * @property {'problem'|'asks'|'pr_feedback'|'review'|'process'|'working'|'pr_waiting'|'pending'|'unconcluded'|'done'} work_state what the task is for the operator (shared/stages.mjs workState, plans 028, 029 and 041)
 * @property {{type: string, stations: {key: 'understand'|'plan'|'build'|'review'|'test'|'pr'|'done', state: 'passed'|'notes'|'now'|'wait'|'others'|'idle'|'failed'|'redo'|'todo'|'skipped', signal: string, probable: boolean, passedAt: string|null, events: {ts: string|null, word: string, kind: 'pass'|'fail'|'return'|'info', probable?: boolean}[]}[], at: string, holder: 'you'|'agent'|'others'|'nobody'|null, next: string|null, pr: number|null, since: string|null, returns: {from: string, to: string, count: number, open: boolean, why: {ts: string|null, word: string}[]}[], returned: number, open: number}} delivery its delivery pipeline (shared/delivery.mjs, plan 037): seven fixed stations, where it is, who holds it, each return a failed gate made
 * @property {{id: string, severity: string, text: string, since: string|null, blocking: boolean}[]} problems what is wrong with it, in words (shared/stages.mjs taskProblems, plan 029); a blocking one is its state
 * @property {string[]} linked_sessions sessions a run of this task names and filed under another subject (plan 028): they show on the task, and count toward no total
 * @property {string[]} linked_live those named by a run still in use (progress.mjs runInUse): they also say what happens now
 * @property {string|null} work_at when real work last happened on it (plan 053, shared/stages.mjs workAtOf): a commit, a stage passed, a run, a note, a PR event; a session that only read it is not work (state.moved counts it)
 * @property {{activity: {value: 'running'|'waiting'|'idle'|'quiet', session?: string, run?: string, since?: string|null}, column: 'running'|'waiting'|'stalled'|'finished'|'history', last: string|null, moved: string|null}} state now, and the board column; last is now while a session is awake, moved when something really happened (plan 028)
 * @property {Outcome} outcome how the task ended, and how sure that is
 * @property {boolean} bug a bug-resolution run or a tracker type Bug: a red check before the first commit is a reproduction
 * @property {string|null} tracker_status the tracker's status name when a transcript holds it
 * @property {'todo'|'doing'|'done'|null} tracker_category the tracker's status category, from the newest of a session's fetch and the tracker sync's read (plan 047 D9); the Tickets view's column for a ticket its list no longer holds
 * @property {string|null} tracker_type the tracker's issue type when a transcript holds it: what says Feature or Task (shared/ticket-status.mjs)
 * @property {{events: Milestone[], stepper: {key: string, label: string, reached: boolean, ts: string|null, state: 'done'|'current'|'earlier'|'skipped'|'todo'}[], current: string|null, regressed: boolean}} milestones the stages reached, in time order, and the stepper (the task's whole path; current is the stage reached last in time)
 * @property {{synced: string|null, prs: PullRequest[]}|null} remote the task's PRs as the code host reported them (tools/pr-sync remote.yaml, its own folder and its aliases'); null without one
 * @property {Stage} stage where the task is, who holds it and the next move (shared/stages.mjs taskStage, plan 015)
 * @property {boolean} markable it has its own Vault folder, where the owner's mark of whose work it is goes (plan 043)
 * @property {boolean} reviewed a session of it ran a review skill, or a run of it the pr-review playbook (shared/ownership.mjs reviewedIn, plan 043)
 * @property {{who: 'you'|'local'|'other'|'unassigned', role: 'owner'|'reviewer'|'support'|null, name: string|null, at: string|null}|null} owner_mark whose work the owner marked it as (<subject folder>/owner.yaml); it wins over every source (plan 043 D6)
 */

/**
 * A pull request of a task (tools/pr-sync, plan 015).
 * @typedef {object} PullRequest
 * @property {string|null} repo owner/name
 * @property {number} number
 * @property {string|null} title redacted and cut
 * @property {string|null} url
 * @property {'draft'|'open'|'merged'|'closed'} state
 * @property {'green'|'red'|'pending'|'none'} ci
 * @property {'approved'|'changes_requested'|'review_required'|'none'} review
 * @property {string|null} branch
 * @property {string|null} created
 * @property {string|null} updated
 * @property {string|null} merged
 * @property {string|null} closed
 * @property {string|null} author who opened it, by display name (plan 043)
 * @property {boolean|null} mine whether it is the owner's; null when the sync could not tell
 * @property {'author'|'committer'|'reviewer'|null} role the owner's part in it, from its history
 * @property {number|null} pending an open PR's unresolved comment threads by others, a count, never their text; null when not counted (plan 063 S3)
 * @property {{kind: string|null, at: string|null, by: string|null, sha: string|null}[]} [events] what happened on it, oldest first: commit, push, comment, reviewed, approved, changes_requested; absent until the sync read it
 */

/**
 * A task's stage (shared/stages.mjs taskStage, plan 015).
 * @typedef {object} Stage
 * @property {'doing'|'pr'|'merged'|'closed'} stage
 * @property {'confirmed'|'probable'} confidence confirmed by a closing outcome or the code host
 * @property {string|null} since when it entered this stage
 * @property {{key: string, state: 'done'|'current'|'todo'}[]} stepper
 * @property {PullRequest|null} pr the PR that speaks for the task
 * @property {'agent'|'you'|'others'|'nobody'|null} holder whose move it is; null once merged or closed
 * @property {string|null} next the next move's code (NEXT_WORDS in shared/vocab.mjs)
 * @property {{count: number, reasons: {kind: string, ts: string|null, pr?: number}[]}} backflows moves back: the rework measure
 */

/**
 * A task's outcome (progress.mjs taskOutcome).
 * @typedef {object} Outcome
 * @property {'done'|'delivered'|'partial'|'failed'|'abandoned'|'open'|'no_result'|'waiting'} value waiting: closed by
 *   a run, note or tracker, then a live session asked the owner a question or a decision (plan 017)
 * @property {'confirmed'|'probable'} confidence confirmed by a run, a note or the tracker; probable from sessions
 * @property {'run'|'note'|'tracker'|'sessions'} from
 * @property {string|null} since
 * @property {boolean} closed done, delivered, partial, failed or abandoned
 * @property {boolean} success done or delivered
 * @property {string} [left] for a note: what it says is left (plan 029)
 * @property {string} [title] for a failed note: its title (plan 029)
 * @property {boolean} [reopened] a session worked on it after `previous`
 * @property {Outcome} [previous]
 * @property {string} [session] for waiting: the session that asks
 * @property {string|null} [status] the tracker's status, when the tracker closed it
 */

/**
 * One stage a task reached (progress.mjs MILESTONES): recorded by a run's ledger or inferred from a session.
 * @typedef {object} Milestone
 * @property {string} key started, understood, reproduced, diagnosed, planned, approved, implemented, verified, reviewed, shipped, closed, regressed
 * @property {string} label
 * @property {string|null} ts
 * @property {string} text a plain sentence
 * @property {'recorded'|'inferred'} source
 * @property {string} [run]
 * @property {string} [session]
 * @property {number} [count] consecutive repeats folded into one
 * @property {boolean} [approx] timed by its session's end, not when it happened (a push, a skill's stage)
 */

/**
 * An outcome note (run-log `note`); store data, fields may be missing.
 * @typedef {object} Note
 * @property {string} [ts]
 * @property {string} [result] ok, partial, fail, abandoned
 * @property {string} [session] the session that wrote it
 * @property {string} [title] the work's headline
 * @property {string} [did] what it achieved
 * @property {string} [left]
 * @property {string} [wrong]
 * @property {string} [candidate] what the run audit should look at, with its evidence ID (plan 056)
 */

/**
 * A session, from its digest, its transcript while on disk, and the live registry while open.
 * @typedef {object} Session
 * @property {string} id
 * @property {string|null} name the terminal name from the registry
 * @property {boolean} live
 * @property {'busy'|'idle'|'ended'} status
 * @property {number|null} status_since ms
 * @property {string|null} source digest, live or transcript
 * @property {string|null} file
 * @property {string} project
 * @property {string|null} subject
 * @property {string|null} subject_from
 * @property {string|null} repo
 * @property {string|null} cwd
 * @property {string[]} branches
 * @property {string[]} models
 * @property {string|null} started
 * @property {string|null} ended null while open
 * @property {string|null} last
 * @property {number} active_min
 * @property {number} tokens main session, all kinds
 * @property {number} tokens_agents
 * @property {number} tokens_total
 * @property {TokenSplit|null} tokens_by main session and subagents summed
 * @property {number|null} tokens_new input + output + cache write; null without a split
 * @property {{day: string|null, model: string|null, new: number, reread: number, usd: number|null}[]} usage_by_day its messages' tokens and estimated cost at list price (prices.mjs; null for a model with no price) by local day and model, subagents included; empty once the transcript is gone or the session started before the token days (LIMITS.tokenDays). Server side only: not in the page snapshot
 * @property {{buckets: number[], now: {tool: string, since: string}|null}|null} activity open sessions: new-work tokens per 5 minutes over the last hour (12 buckets) and the tool running now
 * @property {string|null} title the harness's own session title (ai-title)
 * @property {string[]} run_refs `<subject>/<run folder>` its tool calls wrote into
 * @property {{key: string|null, confirmed: boolean, weight: number}[]} keys ticket keys the run log weighed
 * @property {Object<string, {title: string|null, parent_key: string|null, parent_title: string|null, status: string|null, category: string|null, type: string|null}>} tracker tracker answers by issue key
 * @property {'worked'|'mentioned'} relation
 * @property {string|null} relation_why
 * @property {string[]} asking open sessions: questions of an unanswered AskUserQuestion
 * @property {string|null} last_text its last message, redacted and cut: live from the transcript, ended from the digest (plan 013 D8)
 * @property {{headline: string, body: string|null, from: 'note'|'commit'|'milestones'|'title'|'facts'}} story what it did, in words (progress.mjs sessionStory)
 * @property {string[]} pr_titles
 * @property {{path: string, edits: number}[]} areas the folders it edited, most edits first
 * @property {Ask|null} ask open sessions: what it expects from the owner
 * @property {string|null} owner_last open sessions: when the owner last wrote to it (plan 018 D2)
 * @property {{result: 'ok'|'fail'|'abandoned', ts: string, title: string|null}|null} closed open sessions: the closing note that closed it, the owner silent since (progress.mjs closingOf, plan 018 D1)
 * @property {boolean} waits open sessions: it waits for the owner now: it asks, a run of it waits at a gate, or its task stopped partly done; a plain report does not (progress.mjs sessionWaits)
 * @property {{value: 'done'|'pending'|'failed', result: string, left: string|null, title: string|null, ts: string}|null} conclusion what its own latest note says it concluded, unless the owner wrote since; null when it never said (progress.mjs conclusionOf, plan 029)
 * @property {string|null} handback_at open sessions: when it last spoke to the owner, a peer's turn apart (plan 029)
 * @property {{from: string|null, ts: string}|null} peer_reply open sessions: a turn another session started, after its hand-back (plan 029)
 * @property {{tool: string|null, desc: string|null, since: string|null}[]} background open sessions: its background jobs with no notification yet, started by its current process (plan 029)
 * @property {string|null} interrupted open sessions: when the owner stopped it, until it speaks again (plan 029)
 * @property {boolean} on_prompt open sessions: the registry says `waiting`, stopped on a prompt in its tab (a permission or a question; plan 023)
 * @property {number} peak_context
 * @property {number} context_window
 * @property {number} turns
 * @property {number} tool_calls
 * @property {number} owner_turns
 * @property {number} edits
 * @property {number} compactions
 * @property {number} interrupts
 * @property {number} denials
 * @property {number} pushes
 * @property {number} prs
 * @property {Agent[]} agents
 * @property {Check[]} checks
 * @property {{sha: string|null, branch: string|null, ts: string|null, subject: string|null}[]} commits
 * @property {Object<string, number>} tool_errors errors per tool name
 * @property {string[]} flags run-log flags (last_check_red, agent_error, denied, …)
 * @property {{name: string|null, result: string|null, by: string|null}[]} skills
 * @property {boolean} eval
 * @property {number} quota_hit usage-limit errors in the session (the digest's `quota_hit`, plan 052); 0 when the digest has none
 * @property {string|null} quota_hit_at the first usage-limit error's time (the digest's `quota_hit_at`); null when none
 * @property {{run: string, link: 'confirmed'|'probable'}[]} runs
 * @property {string|null} entrypoint
 * @property {{window: string|null, session: string}|null} open vscode:// links of a live VS Code session
 * @property {Ran} ran what ran, as counts a person reads
 */

/**
 * A Session in the page snapshot: without checks, tool_errors, skills and usage_by_day, with the check counts.
 * @typedef {Omit<Session, 'checks'|'tool_errors'|'skills'|'usage_by_day'> & {checks_red: number, checks_total: number}} LiteSession
 */

/** @typedef {{in: number, out: number, cache_read: number, cache_write: number, source: string}} TokenSplit */

/**
 * @typedef {object} Ask
 * @property {'question'|'decision'|'report'} kind
 * @property {string[]} questions
 * @property {string[]} options numbered choices, as written
 * @property {string|null} summary its first sentence
 */

/**
 * @typedef {object} Agent
 * @property {string|null} type
 * @property {string|null} desc
 * @property {string|null} result ok, error, refused, unfinished, stopped, recovered, …
 * @property {string|null} model
 * @property {string|null} by
 * @property {string|null} started
 * @property {string|null} ended
 * @property {number|null} active_min
 * @property {number|null} tokens
 * @property {number|null} tool_calls
 * @property {number|null} peak_context
 */

/** @typedef {{kind: string|null, cmd: string|null, ts: string|null, exit: number|null, by: string|null}} Check */

/**
 * @typedef {object} Ran
 * @property {{name: string, ok: number, error: number}[]} skills
 * @property {{ok: number, error: number, other: number}} agents
 * @property {{green: number, red: number, last: 'green'|'red'|null}} checks
 * @property {number} commits
 * @property {number} pushes
 * @property {number} prs
 * @property {number} interrupts
 * @property {number} denials
 * @property {number} compactions
 */

/**
 * A playbook run folder. A legacy run (no state.yaml) has only id, project, subject, folder, files, sessions,
 * problems, legacy: true, playbook, status 'legacy', title, empty events and evidence, and a timeline without phases.
 * @typedef {object} Run
 * @property {string} id `<project>/<subject>/<folder>`
 * @property {string} project
 * @property {string} subject
 * @property {string} folder
 * @property {string} [dir] server only: never sent to the page
 * @property {string[]} files relative paths, links never listed
 * @property {{id: string, link: 'confirmed'|'probable'}[]} sessions
 * @property {string[]} problems ledger lines that are not JSON, evidence citing a missing file
 * @property {boolean} legacy
 * @property {string|null} playbook
 * @property {string|null} [run]
 * @property {string} status active, waiting-human, waiting-review, blocked, done, partial, abandoned, legacy, …
 * @property {string|null} [next]
 * @property {string|null} [route]
 * @property {string|null} title
 * @property {string|null} [started]
 * @property {string|null} [updated]
 * @property {number|null} [estimate_min]
 * @property {number|null} [elapsed_min]
 * @property {number|null} [stop_at_min]
 * @property {*} [slice]
 * @property {string|null} [progress]
 * @property {{key: string, branch: string|null, base: string|null, worktree: string|null}[]} [repos]
 * @property {{open?: string[]}|null} [handoff]
 * @property {object[]} events ledger lines, reduced to ts, kind, step, id, result, sheet, item, action, target, status, claim, session, milestone, summary
 * @property {{pid: number|null, task_id: string|null, ts: string|null}[]} [running] processes started and not stopped
 * @property {{id: string, claim: string, status: string, artifact: string, ts: string}[]} evidence
 * @property {{action: string, target: string, ts: string}[]} [side_effects]
 * @property {{round: number, critical: number, high: number, result: string, ts: string}[]} [reviews]
 * @property {{lanes: {key: string, title: string}[], marks: Mark[], phases?: Phase[]}} timeline
 * @property {Waiting|null} waiting
 * @property {boolean} [state_behind] plan 024: the ledger shows a gate waiting while state.yaml says otherwise (its state file lags)
 * @property {'hyper'|null} [mode] plan 042: the run passes its gates on its own (`--hyper`), until a revoke
 * @property {{sheet: string, item: string|number, option: string|null, ts: string|null}[]} [assumed] plan 042: the choices the mode took for the owner
 * @property {string[]} [session_ids] sessions stamped on its ledger lines
 * @property {{outcome: string, findings: string|null, not_done: string[], next: string[]}|null} [said] what its report says, in its words, once closed (plan 032)
 * @property {{id: string, kind: string, expected: string, status: 'confirmed'|'probable'|'not_run'|'unmet'|'other', note: string}[]|null} [criteria] its acceptance matrix, one row per criterion; [] when it has a matrix in a shape that cannot be counted (plan 032)
 * @property {string|null} verdict the verdict its report.md states, once closed
 * @property {{line: string, outcome: string, matrix: string|null, not_done: string[], next: string[], findings: {id: string, severity: string, title: string, file: string}[]}|null} why why it failed or stopped: from report.md and evidence/F*.md (sources/runs.mjs reportOf); null when it ended clean or has no report
 */

/**
 * A Run in the page snapshot: without events, files, dir and evidence, with their counts, and only the line of `why`.
 * @typedef {Omit<Run, 'events'|'files'|'dir'|'evidence'|'why'> & {files_count: number, evidence_count: number, why: {line: string}|null}} LiteRun
 */

/**
 * @typedef {object} Mark
 * @property {string} ts
 * @property {'step'|'gate'|'answer'|'side_effect'|'review'|'process'} kind
 * @property {string} lane
 * @property {string} label
 * @property {string} [result]
 * @property {string} [detail]
 */

/**
 * @typedef {object} Phase
 * @property {string} key
 * @property {string} title
 * @property {'done'|'current'|'waiting'|'failed'|'blocked'|'skipped'|'upcoming'} status
 * @property {string|null} start
 * @property {string|null} end
 * @property {number} steps
 * @property {{id: string, result: string|null, ts: string}[]} gates
 * @property {number} events
 */

/**
 * What a waiting run waits on: its gate and sheet, the sheet's numbered choices and its "Answer …" line.
 * @typedef {object} Waiting
 * @property {string|null} gate
 * @property {string|null} sheet the sheet kind on the waiting gate line (plan 012), or an X-… stop
 * @property {string|null} since
 * @property {string[]} open handoff.open
 * @property {string|null} sheet_file
 * @property {string|null} sheet_title
 * @property {string[]} items
 * @property {string|null} answer_hint
 * @property {{kind: 'decision'|'question'|'approval', question: string, items: {n: number, title: string, choices: {letter: string, text: string}[], recommended?: string}[]}|null} ask
 *   the waiting gate's structured ask (plan 023 slice 6; run contract §4), read before the sheet's prose; null when absent or invalid
 */

/**
 * @typedef {object} Alert
 * @property {string} id ALR-BUDGET, ALR-PROCESS, ALR-LEDGER, ALR-STALE, ALR-STUCK, ALR-WAITING, ALR-WORKTREE, ALR-CONTEXT, ALR-RED, ALR-AGENT, ALR-NOCHECK, ALR-FRICTION, ALR-UNFILED, ALR-TIER, ALR-CRON, ALR-QUOTA
 * @property {'critical'|'high'|'medium'|'low'} severity
 * @property {string} title a sentence for the owner
 * @property {string} project
 * @property {string|null} subject
 * @property {string} [run]
 * @property {string} [session]
 * @property {string} [job] ALR-CRON: the scheduled job whose newest run failed (plan 044)
 * @property {string|null} since
 */

/**
 * The rolling usage-limit window (quota.mjs, plan 052 slice 6): approximate, each session's tokens (main + agents) count at its start.
 * @typedef {object} Quota
 * @property {number} window_h the limit's window, in hours (LIMITS.quotaWindowHours)
 * @property {number} burn tokens of the sessions started in the current window, which starts after the newest quota hit
 * @property {string|null} from the earliest start counted in the current window
 * @property {string|null} hit_at when the newest session that hit the limit stopped; null when no digest records a hit
 * @property {number|null} hit_burn tokens of the window that ended at hit_at
 * @property {number|null} share burn over hit_burn, to two decimals; ALR-QUOTA at LIMITS.quotaWarn
 */

/**
 * @typedef {object} Kpis
 * @property {number} live_busy
 * @property {number} live_idle
 * @property {number} runs_waiting
 * @property {number} runs_active
 * @property {number} alerts_open
 * @property {number} alerts_critical
 */

export {};
