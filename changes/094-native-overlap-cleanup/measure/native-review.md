# Native-overlap review of the team corpus (read-only, 2026-12-15)

Repository: the Core checkout at the working tree (uncommitted changes in tools/ included). Nothing edited.
Method: targeted search of the corpus for every N1..N13 mechanism and the harness-prompt instructions (compaction, re-read, Read-before-Edit, parallel calls, background/Monitor/sleep, task list, plan mode, worktree, SendMessage, resume, heredoc, amend/hooks, output size, memory, permissions, description/trigger), then a full read of each hit in context. Not every reference file was read end to end; the keyword sweep covered all of them.

## Findings

| # | file:line | Class | Quote | Native | Why it adds nothing / conflicts | Proposed change | Label |
|---|---|---|---|---|---|---|---|
| 1 | playbooks/_shared/run-records.md:17 | OV | "After a compaction, read again `SKILL.md` and the current phase's file." | N3 | The invoked playbook's SKILL.md is re-attached after compaction (first 5,000 tokens; every team body is 784 to 3,607 tokens, see C1), so re-reading it pays its tokens twice. The phase file is NOT re-attached, so that half does work. | Shorten to "After a compaction, read the current phase's file again (the harness re-attaches `SKILL.md`)." | confirmed |
| 2 | docs/standards/working-defaults.md:45 | DUP | "independent tool calls together" | harness prompt (parallel independent calls) | Restates the harness's own instruction; the rest of the sentence (ranges, text snapshot before screenshot) is project-specific. | Delete the clause, keep the rest. | probable (harness prompt varies by version) |
| 3 | agents/eos-executor.md:17 and agents/eos-investigator.md:17 | DUP | "Before Edit or Write on an existing file, read it with the Read tool: a `cat` or `grep` does not count, and the edit is refused." | N5, harness prompt, Edit/Write tool descriptions | The Edit and Write tools state and enforce this themselves; on newer models N5 may not apply at all, so the sentence can become wrong. The first sentence of the bullet (each file once, when its step starts) is project-specific. | Delete the second sentence. | probable (cost of keeping is ~30 tokens; it may save a refused call) |
| 4 | playbooks/_shared/run-records.md:13 | DUP | "A correction to a written file is an Edit, never a rewrite of the whole file." | harness Write tool description ("For partial changes, use Edit instead") | Same instruction the Write tool carries; no project-specific reason given. | Delete the sentence. | probable (could be read as protecting records; no such reason is stated) |
| 5 | docs/standards/playbook-authoring/outcome-contract.md:17 | MOOT | "It carries the whole trigger, so it is tested with near-miss asks (§6)." | N2 | Every team playbook ships with disable-model-invocation (C2), so its description never reaches the model and triggers nothing. The description is still read by the owner in the / menu and by the cockpit (first sentence), so "Use when" and a short length keep a human purpose. | Drop the trigger and near-miss clause and the "Do not use when ... use <neighbour>" requirement for playbooks; keep a short owner-facing "Use when" line. | probable (holds while no playbook is experimental or above) |
| 6 | docs/standards/playbook-authoring/outcome-contract.md:91 | MOOT | "A model-invoked skill has a set of asks that should start it and near-miss asks that should not; its description is tuned on them." | N2 | Self-scoped to model-invoked skills, and no team playbook is model-invoked. | Delete, or mark it as applying only on promotion past draft. | probable |
| 7 | tools/doc-audit/check.mjs:340-341, 344, 347 | MOOT | "description has no \"Not for\" (or \"Do not use when\") naming the neighbouring skills"; also the >300-character and third-person warnings | N2 | Trigger-tuning warnings on descriptions the model never sees for the 12 playbooks. The 1,024-character and XML-tag errors (343, 345) are spec limits and stay. The checker also covers model-invocable skills, where these warnings still work. | Skip the "Not for" and third-person warnings when the SKILL.md is a draft playbook (eos-maturity draft or eos-kind playbook); keep "Use when" and length as owner-menu wording. | probable |
| 8 | docs/architecture/context-loading.md:16 and :73 | MOOT (partial) | "L1 Discovery ... Name + description of every OS-installed skill, playbook and agent ... ≤ 25 entries and ≤ 2,500 tokens" | N1, N2 | Disabled playbooks put nothing in the listing, so they cost 0 of the L1 budget. The budget still binds the agent types (agents/*.md descriptions are in the Agent listing) and any model-invocable Core skill. | Reword the row to "skills and agents the model can invoke"; drop "playbook". | probable |
| 9 | docs/architecture/context-loading.md:29 | MOOT | "L1 through the native listing; then the agent selects (§3) and loads one L2 body" | N2 | For playbooks the owner selects by /name; the model cannot select a disabled one (start-work SKILL.md:35 says so). | Reword to "the owner invokes a playbook by its command; the model selects only invocable skills". | probable |
| 10 | docs/architecture/context-loading.md:84, :88 | MOOT | "LL-02 ... `bug-resolution` activated"; "LL-06 ... The correct skill is named without activating it" | N2 | LL-02 cannot pass by model activation while bug-resolution ships disabled; LL-06 depends on descriptions in context. | Restate LL-02 as "/bug-resolution invoked, no other skill loaded"; drop LL-06 or scope it to invocable skills. | probable |
| 11 | agents/eos-executor.md:23 and agents/eos-investigator.md:24 | MOOT (partial) | "never a playbook, which runs only on the main thread" | N2 | The Skill tool cannot invoke a disabled playbook, so the ban cannot be broken today. "Only when the brief names it" still binds the repository's own skills. | Drop "never a playbook, which runs only on the main thread" (or keep as a guard for promotion past draft). | probable |

## C1 verdict: confirmed

- playbooks/_shared/run-records.md:17 reads: "After a compaction, read again `SKILL.md` and the current phase's file." N3 re-attaches each invoked skill (first 5,000 tokens, 25,000 combined), so the SKILL.md half is redundant. The phase-file half is not covered by N3 (only up to five recently modified files come back), so only the SKILL.md part should go.
- Body sizes (bytes after frontmatter / 4): bug-resolution 3,367; doc-audit 2,103; e2e-kit 1,553; feature-development 3,607; pr-feedback 2,580; pr-review 1,869; product 1,770; product-html 784; product-ticket 1,332; run-audit 1,564; start-work 1,375; ticket-tester 2,418. All under 5,000. The largest (feature-development) leaves about 1,400 tokens of headroom. A run invokes at most start-work plus one playbook (about 5k tokens), far under the 25,000 combined.
- The corpus already states N3 as a rule: outcome-contract.md:35 caps bodies "because after a compaction the harness re-attaches only the first 5,000 tokens of each invoked skill". run-records.md:17 contradicts that.
- Caveat: the plugin and pack builds prepend `disable-model-invocation: true` to the frontmatter only, so the shipped bodies are the same size.

## C2 verdict: confirmed for the 12 team playbooks, with readers that remain

- All 12 SKILL.md files carry `eos-maturity: "draft"` (line 10 in each).
- tools/install-skill.mjs:54-55: draft (and any value outside experimental, validated or stable) gets `disable-model-invocation: true`.
- tools/plugin/build.mjs:136-143 (`forceManualInvocation`, applied at :244 to every SKILL.md): plugin skills get it "whatever its maturity".
- tools/install/pack.mjs:16, 111: the repository install is the plugin build re-laid out, so it inherits the flag.
- So outcome-contract §1's trigger clauses, check.mjs's trigger warnings (Not-for, third person), the L1 budget as applied to playbooks, and the trigger sets in evals/{bug-resolution,doc-audit,pr-review,product,product-html,product-ticket,start-work,ticket-tester}/README.md (not in the installed corpus) are moot as model triggers.
- What still reads the descriptions:
  - the owner's / menu (N2 keeps /name and the menu entry);
  - the cockpit's playbook list: tools/cockpit/sources/core.mjs:74-83 shows the first sentence of each description;
  - the agent descriptions (agents/*.md), which stay in the model's Agent listing and are NOT moot;
  - model-invocable non-team skills (e.g. practice-watch shows in this session's skill list).
- start-work does not route by descriptions: it uses its own table (start-work SKILL.md:62-78) and prints the command for a disabled playbook (:35). tools/index/build.mjs:50 uses a description as an INDEX "when" line, but its scopes are docs/ and playbooks/_shared/ only (:15), so no SKILL.md description lands there.
- The evals' near-miss sets could be reused as start-work routing cases, which would be a different purpose.

## Counts

OV 1 · DUP 3 (findings 2-4; finding 3 covers two files) · MOOT 7 (findings 5-11; 8 and 11 partial).

## Rejected candidates

- R-GIT-01 "commit messages go through a file", R-OUT-01, R-OPS-02 (output to a file): each is stricter than the harness (a file rather than a heredoc on PowerShell 5.1; PRs, comments and approvals beyond push; a summary far below the 30k spill of N4).
- watch.md:5 "never a foreground sleep": the Bash tool blocks sleep, but the PowerShell tool only discourages Start-Sleep, and runs here use PowerShell.
- run-records.md:14, subagents.md:11, workspace.md:44-45 (Monitor, wait in the same turn, never a harness background task): these add constraints (same turn, 15-minute wakes, outlive the session) that N6 lacks.
- workspace.md §2a (worktrees kept until merge, cut from the PR base), resume.md (records on disk), subagents.md ceiling (continue by ID): these differ from N7 and N12.
- run-contract.md:12 "a compacted view can misreport it": this is the rtk proxy's compaction, not the harness's.
- pr-review SKILL.md:41 "A diff can arrive truncated": a guard against N4 (counts taken by command), not a restatement.
- outcome-contract.md:30 and :35, context-loading §4 Know-how lines: N1 is the rationale for a project rule (conditions in SKILL.md, a size cap below 5,000), not a duplicate.
- eos-reviewer.md:17 "in your final message": a restatement of N7 of a few words that also fixes where the lines go; not worth a deletion.
- review-standards.md:11 and review-brief.md:33 "instructions reach you through the harness": these stop the reviewer from searching for CLAUDE.md, so they save reads.
- check.mjs skill-size (4,000 or 3,000 caps) and s0-load (6,000): these are stricter project budgets, not N3's 5,000.
