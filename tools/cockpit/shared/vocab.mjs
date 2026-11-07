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
  busy: ['busy', '●', 'working'], idle: ['wait', '⏸', 'waiting for your reply'], dormant: ['', '☾', 'asleep'], ended: ['', '■', 'finished'],
  active: ['busy', '▶', 'in progress'], 'waiting-human': ['wait', '⏸', 'waiting for your answer'], 'waiting-review': ['wait', '⏸', 'waiting for a review'],
  blocked: ['bad', '⛔', 'blocked'], done: ['ok', '✓', 'done'], partial: ['partial', '◐', 'partly done'], abandoned: ['', '✕', 'abandoned'], legacy: ['', '▤', 'old-format run'],
  ok: ['ok', '✓', 'ok'], fail: ['bad', '✕', 'failed'], error: ['bad', '✕', 'error'], unfinished: ['partial', '◐', 'unfinished'], launched: ['busy', '●', 'running'], recovered: ['ok', '↻', 'recovered'], stopped: ['', '■', 'stopped'], unknown: ['', '?', 'unknown'],
  confirmed: ['ok', '✓', 'confirmed'], probable: ['partial', '≈', 'probable'], unverified: ['', '?', 'unverified'], refuted: ['bad', '✕', 'refuted'],
  pass: ['ok', '✓', 'passed'], waiting: ['wait', '⏸', 'waiting'],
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
/** Skills as what they achieved, for a ticket's story. A skill not listed here stays in the technical details. */
export const SKILL_VERB = table({
  'new-ticket-worktree': 'workspace prepared', 'write-tests': 'tests written', 'create-pr': 'PR opened', 'review-pr': 'PR reviewed',
  'acceptance-criteria-verify': 'acceptance criteria checked', 'bug-resolution': 'bug investigated with the playbook',
  'feature-development': 'feature built with the playbook', 'pr-feedback': 'PR feedback handled', 'pr-review': 'PR reviewed with the playbook',
  'doc-audit': 'docs audited', 'ticket-tester': 'ticket tested',
});
/** What a session is doing, from the tool it is running. */
export const TOOL = table({ Bash: 'running a command', PowerShell: 'running a command', Read: 'reading a file', Edit: 'editing a file', Write: 'writing a file', Grep: 'searching the code', Glob: 'looking for files', Agent: 'waiting on a subagent', Task: 'waiting on a subagent', WebFetch: 'reading a web page', WebSearch: 'searching the web', Skill: 'loading a skill', Workflow: 'running a workflow' });
