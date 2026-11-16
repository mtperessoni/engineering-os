// The words of the cockpit, shared by the server and the page: run states, statuses, kinds of work, playbooks, tools,
// the text files a run may show. One place: a new playbook, status or file type is one edit here.

/** A lookup table keyed by store values, without a prototype, so a value like "constructor" finds nothing. */
export const table = (o) => Object.assign(Object.create(null), o);

/** Run states: closed (the run ended) and waiting (it waits for the owner or a reviewer). */
export const CLOSED = new Set(['done', 'partial', 'abandoned']);
export const WAITING = new Set(['waiting-human', 'blocked', 'waiting-review']);
/** Alert severities, most severe first; the sort order of every alert list. */
export const SEVERITY = ['critical', 'high', 'medium', 'low'];
/** Run files the page links and the server serves, as plain text. */
export const TEXT_FILE = /\.(?:md|txt|yaml|yml|json|jsonl|log|csv|cjs|mjs|js|ts|tsx|patch|diff)$/i;

/** Every status a session, run, note, check, evidence or gate can have: [css class, icon, words]. */
export const STATUS = table({
  busy: ['busy', '●', 'working'], idle: ['wait', '⏸', 'waiting for your reply'], dormant: ['', '☾', 'quiet'], ended: ['', '■', 'finished'],
  active: ['busy', '▶', 'in progress'], 'waiting-human': ['wait', '⏸', 'waiting for your answer'], 'waiting-review': ['wait', '⏸', 'waiting for a review'],
  blocked: ['bad', '⛔', 'blocked'], done: ['ok', '✓', 'done'], partial: ['partial', '◐', 'partly done'], abandoned: ['', '✕', 'abandoned'], legacy: ['', '▤', 'old-format run'],
  ok: ['ok', '✓', 'ok'], fail: ['bad', '✕', 'failed'], error: ['bad', '✕', 'error'], unfinished: ['partial', '◐', 'unfinished'], launched: ['busy', '●', 'running'], recovered: ['ok', '↻', 'recovered'], refused: ['', '⊘', 'never started'], stopped: ['', '■', 'stopped'], unknown: ['', '?', 'unknown'],
  confirmed: ['ok', '✓', 'confirmed'], probable: ['partial', '≈', 'probable'], unverified: ['', '?', 'unverified'], refuted: ['bad', '✕', 'refuted'],
  pass: ['ok', '✓', 'passed'], waiting: ['wait', '⏸', 'waiting'], prwait: ['prwait', '⋯', 'PR waiting'],
});
/** Why a scheduled PR review did or did not review a PR (plan 021 triage). */
export const CRON_REASON = table({
  T1: 'draft', T2: 'yours', T3: 'never reviewed by you: reviewed', T4: 'your comments are still open', T5: 'changed since your review: reviewed again',
  T6: 'nothing new since your review', T7: 'failed twice on this commit', 'over max': 'over the per-run limit: next window',
});
/** How a scheduled job's start ended: [status for the pill, words]. */
export const CRON_OUTCOME = table({
  idle: ['ok', 'nothing to review'], ran: ['done', 'reviewed'], failed: ['fail', 'a review failed'], breach: ['error', 'posted in draft mode'],
  busy: ['waiting', 'another job was running'], skipped: ['partial', 'skipped'], 'outside window': ['stopped', 'outside its window'], error: ['error', 'error'],
});
/** Alert severity letters for the badge. */
export const SEV = table({ critical: 'C', high: 'H', medium: 'M', low: 'L' });
/** Kinds of work (log.mjs subjectOf naming): [label, icon], and what each means. */
export const KIND = table({ ticket: ['Ticket', '◆'], plan: ['Core plan', '▣'], pr: ['Pull request', '⇄'], branch: ['Branch work', '⑂'], adhoc: ['Ad hoc', '◌'] });
export const KIND_HELP = table({
  ticket: 'Work on a tracker ticket (its key named the session).',
  plan: 'Work on an engineering-os change plan, changes/NNN-… in Core (this cockpit is plan 010).',
  pr: 'Work on a pull request (review or feedback).',
  branch: 'Work on a git branch with no ticket or plan named.',
  adhoc: 'Sessions with no ticket, plan, PR or branch, grouped per day.',
});
/** Playbooks by their folder name, as the owner names them. */
export const PLAYBOOK = table({ 'bug-resolution': 'Bug fix', 'feature-development': 'Feature', 'pr-feedback': 'PR feedback', 'pr-review': 'PR review', 'doc-audit': 'Doc audit', 'ticket-tester': 'Ticket test' });
/** Where a skill or a subagent comes from (consumers.mjs): [word, what it means]. */
export const ORIGIN = table({
  ours: ['ours', 'A playbook of engineering-os.'],
  project: ['project', "From the repository's own .claude folder."],
  personal: ['personal', 'From your ~/.claude folder.'],
  plugin: ['plugin', 'From an installed plugin.'],
  'built-in': ['built-in', 'Comes with Claude Code.'],
  other: ['other', 'No file on disk says where it comes from: built into Claude Code, or from a folder that is gone.'],
});
/** Skills as what they achieved, for a ticket's story. A skill not listed here stays in the technical details. */
export const SKILL_VERB = table({
  'new-ticket-worktree': 'workspace prepared', 'write-tests': 'tests written', 'create-pr': 'PR opened', 'review-pr': 'PR reviewed',
  'acceptance-criteria-verify': 'acceptance criteria checked', 'bug-resolution': 'bug investigated with the playbook',
  'feature-development': 'feature built with the playbook', 'pr-feedback': 'PR feedback handled', 'pr-review': 'PR reviewed with the playbook',
  'doc-audit': 'docs audited', 'ticket-tester': 'ticket tested',
});
/** A playbook run as a pipeline (shared/pipeline.mjs): [css class, icon, word, what it means]. */
export const PIPELINE_WORDS = table({
  waiting: ['wait', '⏸', 'Waiting for you', 'It stopped at a gate and waits for your answer.'],
  failed: ['bad', '✕', 'Failed', 'Its verdict is a failure, or it is blocked.'],
  stalled: ['partial', '◷', 'Stalled', 'It says it is in progress, but no session has worked on it for a while.'],
  running: ['busy', '▶', 'Running', 'Its state says in progress, and it was updated recently.'],
  partial: ['partial', '◐', 'Partly done', 'It stopped with work left.'],
  notes: ['partial', '✓', 'Passed with notes', 'Its verdict is a pass, with something left to look at.'],
  success: ['ok', '✓', 'Success', 'It ended with nothing wrong recorded.'],
  abandoned: ['', '✕', 'Abandoned', 'It was given up.'],
  unknown: ['', '?', 'Status unknown', 'Its state file says nothing this page can read.'],
  legacy: ['', '▤', 'Old format', 'Written before the run contract: it has no phases to show.'],
});
/** What a session is doing, from the tool it is running. */
export const TOOL = table({ Bash: 'running a command', PowerShell: 'running a command', Read: 'reading a file', Edit: 'editing a file', Write: 'writing a file', Grep: 'searching the code', Glob: 'looking for files', Agent: 'waiting on a subagent', Task: 'waiting on a subagent', WebFetch: 'reading a web page', WebSearch: 'searching the web', Skill: 'loading a skill', Workflow: 'running a workflow' });

// --- task stages (plan 015, shared/stages.mjs) -------------------------------------------------------------------------
/** The flow board's columns (plan 032): [label, what it means]. */
export const FLOW_WORDS = table({
  pending: ['Pending', 'Nobody started it'],
  doing: ['In progress', 'Work on it, no pull request yet'],
  review: ['Code review', 'A pull request is open'],
  done: ['Merged / Done', 'Merged, or closed with nothing left'],
});
/** Work's Tickets view (plan 047 D2): its columns are the source's own categories, [title, what it holds]. */
export const LANE_WORDS = table({
  todo: ['To do', 'Waiting to start, as its source says'],
  doing: ['In progress', 'Under way: its tracker says so, or work happened lately'],
  review: ['Code review', 'Your PR is open, or its source says it waits for a review'],
  waiting: ['Waiting review', 'Others\' pull requests that ask for your review'],
  done: ['Done', 'Finished, as its source says, or merged'],
});
/** What a card says that its lane does not (plan 053, shared/tasks.mjs badgesOf): what we know, never a move. */
export const BADGE_WORDS = table({
  merged: (b, source) => `PR #${b.pr} merged, move it in ${source}`,
  idle: (b, source, quiet) => `no activity for ${quiet}`,
  paused: (b, source, quiet) => `quiet ${quiet}`,
  agent: () => 'agent working now',
});
// --- the delivery pipeline (plan 037, shared/delivery.mjs) -------------------------------------------------------------
/** Its stations: [name, what lights it]. */
export const STATION_WORDS = table({
  understand: ['Understand', 'A bug: reproduced and its cause found. A feature: requirements clear and criteria written. Other work: started.'],
  plan: ['Plan', 'A plan approved; a plan only made is probable. None on small work is skipped.'],
  build: ['Build', 'The code: its commits. Every return lands here.'],
  review: ['Review', 'The review rounds; a round that leaves a Critical or High open sends it back to Build.'],
  test: ['Test', 'The test verdict and the criteria it proved; a failure or a regression sends it back to Build.'],
  pr: ['Pull request', 'The PR on the code host, its CI and its approval; red CI, changes requested or a close without merge send it back to Build.'],
  done: ['Done', 'Merged; work with no pull request, closed by its note.'],
});
/** A station's state: [icon, words]. */
export const STATION_STATE_WORDS = table({
  passed: ['✓', 'Passed'], notes: ['!', 'Passed with notes'], now: ['●', 'An agent works here'], wait: ['⏸', 'Waits for you here'],
  others: ['◷', 'Waits on CI or a reviewer here'], idle: ['○', 'Here, nobody on it'], failed: ['✕', 'Its gate failed'],
  redo: ['↺', 'Passed before a return: must pass again'], todo: ['', 'Not reached'], skipped: ['–', 'Passed over: nothing recorded'],
});
/** Who holds the work, for the pipeline's tags: [css class, icon, words] (HOLDER_WORDS is the stage pill's). */
export const DELIVERY_HOLDER_WORDS = table({
  you: ['wait', '⏸', 'Waits for you'], agent: ['now', '●', 'Agent works'], others: ['others', '◷', 'Waits on others'], nobody: ['idle', '○', 'Nobody on it'],
});
/** The owner's next move in a few words, for a tag (NEXT_WORDS says it in full). */
export const NEXT_SHORT = table({
  answer: 'answer', check: 'check its result', conclude: 'read and close', finish: 'continue or close', fix_problem: 'fix a problem',
  fix_ci: 'fix CI', answer_review: 'answer the review', address_comments: 'address the comments', ready: 'mark the PR ready', merge: 'merge', pick_up: 'pick it up',
});
/** A return to Build, by the station that sent it back. */
export const RETURN_WORDS = table({ review: 'review sent it back', test: 'test sent it back', pr: 'the PR sent it back' });

/** A project's source of truth for its tasks (plan 032). */
export const SOURCE_WORDS = table({ plans: 'Plans in the repository', jira: 'Jira', clickup: 'ClickUp' });
/** The four stages of a task's card: [label, what it means]. */
export const STAGE_WORDS = table({
  doing: ['Doing', 'Agents and you work on it: from the first session to a pull request.'],
  pr: ['PR', 'A pull request is open: CI, review and changes.'],
  merged: ['Merged', 'The pull request is merged. A closing note is optional.'],
  closed: ['Closed', 'A run closed or a note recorded how it ended.'],
});
/** Who holds the task now: [css class, words]. */
export const HOLDER_WORDS = table({ agent: ['busy', 'an agent is on it'], you: ['wait', 'your move'], others: ['', 'waiting on others'], nobody: ['bad', 'nobody is on it'] });
/** The next move, in one sentence; {pr} is the PR's number. */
export const NEXT_WORDS = table({
  watch: 'An agent is working; nothing for you yet.',
  answer: 'Answer the question or decision that waits for you.',
  check: 'A session finished its turn with a result: check what it did, then continue or close.',
  conclude: 'A session stopped without saying whether it finished: read it, then continue or close.',
  finish: 'A session stopped with work left: continue it or close it.',
  wait_process: 'A session waits on its background job.',
  fix_problem: 'Something went wrong: see what, then fix it or send an agent.',
  fix_ci: 'CI is red on PR #{pr}: fix it or send an agent.',
  answer_review: 'Changes were requested on PR #{pr}: answer them.',
  address_comments: 'PR #{pr} has new comments: address them, or continue its session from the Chat tab.',
  ready: 'PR #{pr} is a draft: mark it ready for review.',
  wait_ci: 'CI is running on PR #{pr}.',
  merge: 'PR #{pr} is approved: merge it.',
  wait_review: 'PR #{pr} waits for a review.',
  pick_up: 'No session is on it: resume the last one or close it.',
});
/** What a task is for the operator (plan 028, shared/stages.mjs workState): [css class, icon, word, what it means]. */
export const WORK_STATE_WORDS = table({
  asks: ['wait', '?', 'asks you', 'Only you can move it: a question, a decision, red CI, requested changes or a merge.'],
  pr_feedback: ['wait', '✎', 'PR feedback', 'Its pull request has something to address: new comments, requested changes or red CI.'],
  working: ['busy', '●', 'working', 'An agent or a process of the cockpit is running on it now.'],
  pr_waiting: ['prwait', '⋯', 'PR waiting', 'Its pull request is open and waits on CI or a reviewer; nothing to address.'],
  review: ['wait', '◎', 'to review', 'A session finished its turn: read what it did, then continue or close.'],
  problem: ['bad', '!', 'problem', 'Something is wrong: a failed outcome, a red check, a job with no news, a process left running.'],
  process: ['busy', '◷', 'on a job', 'A session waits on its own background job.'],
  pending: ['partial', '◐', 'work left', 'It stopped and said work is left: continue it or resolve it.'],
  unconcluded: ['', '?', 'no conclusion', 'It never said whether it finished: read it, then continue or close it.'],
  done: ['ok', '✓', 'done', 'Merged, or closed by a run or a note with nothing left.'],
});
/** A move back, as one phrase. */
export const BACKFLOW_WORDS = table({ regressed: 'tests went red after a retest', pr_closed: 'a PR was closed without merge', changes_requested: 'changes were requested on a PR', reopened: 'reopened after it was closed' });
/** A PR's state, CI and review: [css class, words]. */
export const PR_WORDS = table({
  draft: ['', 'draft'], open: ['busy', 'open'], merged: ['ok', 'merged'], closed: ['', 'closed without merge'],
  green: ['ok', 'CI green'], red: ['bad', 'CI red'], pending: ['wait', 'CI running'], none: ['', 'no CI'],
  approved: ['ok', 'approved'], changes_requested: ['bad', 'changes requested'], review_required: ['wait', 'review needed'],
});

// --- orchestration (plan 016, shared/orchestrate.mjs) ------------------------------------------------------------------
/** What a session needs now (orchestrate.mjs LIGHTS): [css class, icon, short label, what it means]. */
export const LIGHT_WORDS = table({
  waiting: ['wait', '!', 'stopped on a prompt', 'It stopped on a prompt in its tab (a permission or a question) and waits for you there.'],
  question: ['wait', '?', 'asks you', 'It asked you a question and waits for the answer.'],
  decision: ['wait', '⚑', 'wants your decision', 'It wants your decision, or its run waits at a gate.'],
  problem: ['bad', '!', 'problem', 'Its note says it failed, or its background job gave no news for too long.'],
  check: ['wait', '◎', 'check the result', "It finished its turn with a result: a PR it opened, or its task's PR is green or approved."],
  pending: ['partial', '◐', 'work left', 'Its note says work is left: continue it or close it.'],
  report: ['', '?', 'no conclusion', 'It stopped and never said whether it finished: read it, then continue or close it.'],
  busy: ['busy', '●', 'working', 'It is working now.'],
  process: ['busy', '◷', 'on a job', 'It waits on its own background job, which reports back when it ends.'],
  seen: ['', '◌', 'seen', 'You marked it seen; it comes back as soon as its state changes.'],
  dormant: ['', '☾', 'quiet', 'Idle for hours without a conclusion; it no longer counts as waiting for you.'],
  closed: ['', '✔', 'closed', 'Its closing note says the work ended with nothing left, and you have not written to it since.'],
  ended: ['', '■', 'ended', 'It ended today.'],
});
/** What there is to answer, by kind, in Now's header (plan 023, shared/inbox.mjs): [one, many]. `gate`: a run waiting at a
 *  gate that no open session carries. */
export const NEED_COUNT = table({
  waiting: ['stopped on a prompt', 'stopped on a prompt'], gate: ['run at a gate', 'runs at a gate'],
  question: ['question', 'questions'], decision: ['decision', 'decisions'], move: ['ticket move', 'ticket moves'],
});
/** What there is to review, by kind, in Now's header: [one, many]. */
export const REVIEW_COUNT = table({ problem: ['problem', 'problems'], check: ['result to check', 'results to check'], pending: ['with work left', 'with work left'], report: ['with no conclusion', 'with no conclusion'] });

/** What a note says is left, or null when it says nothing is (plan 029). Whole wordings only: "Nothing pushed yet; slice 2 to do" is work left. */
const NOTHING_LEFT = /^(?:(?:nothing|none|nada|nenhum|nenhuma|no work|n\/a)(?:\s+(?:left|remains|remaining|pending|pendente|else|more|to do))?\s*(?:[.!]\s*|[:—–]\s*.*)?|-+)$/i;
export const leftOf = (n) => { const t = String(n?.left ?? '').trim(); return !t || NOTHING_LEFT.test(t) ? null : t; };
