# Rules index

Never imported. The always-loaded files are `bootstrap.md`, `core.md` and `delivery.md`, which the owner's global instructions import in every session, one line per rule (`ID: sentence`) with its intent and reason. Everything else about a rule is here: its class and enforcement, the standing approvals and exceptions the rules point to, the text of the rules that load only on their trigger, and the IDs that were merged or moved. Why and when a rule changed is in git and in `changes/`.

- [core.md](#coremd) and [delivery.md](#deliverymd): the always-loaded rules
- [Standing approvals and exceptions](#standing-approvals-and-exceptions)
- [Rules loaded on their trigger](#rules-loaded-on-their-trigger)
- [Merged IDs](#merged-ids)
- [Moved to the working defaults](#moved-to-the-working-defaults) and [Counts](#counts)

**Columns.** Trigger: `always`, a path glob, a `step:` name or a `skill:` name. Class: `invariant` (`override: never`) or `default` (`override: project`), defined in [project-isolation §5](../docs/architecture/project-isolation.md#5-when-projects-differ--the-variance-model). Set: `generic` (the architecture depends on it) or `pack` (the owner's working rules). Enforcement: a hook, a tool check or a permission rule, or `advisory`.

**Loading.** A rule loaded on its trigger is read from this file at that step.

**Checks that run today.** The commit and push hooks run LC-06 (the client-term check, `tools/hooks/term-check.mjs`), LC-07 (gitleaks) and LC-23 (the Vault project boundary); `tools/doc-audit/check.mjs` runs the mechanical document checks of `/doc-audit`, among them the lint rows LC-02 (description limits), LC-03 (SKILL.md lines, body tokens and S0 load) and LC-24..LC-27, and the Core pre-commit runs it with `--staged` on the staged Markdown files of its default scope, blocking on its errors and printing its warnings; `node tools/doc-audit/check.mjs --list-checks` lists each check with its severity. Known gap: `--staged` reads the working-tree copy of a staged file, not the staged blob. The always-loaded budget (LC-04) is not checked yet. No other rule or standard check is automated yet.

## core.md

| ID | Trigger | Class | Set | Enforcement |
|---|---|---|---|---|
| R-SCOPE-01 | always | invariant | pack | advisory (the go-ahead sheet of each playbook enforces it for that playbook only) |
| R-PROOF-01 | always | invariant | generic | advisory: the agent proves each bar and reports it met or not met; no tool gate |
| R-SCOPE-03 | always | default | pack | advisory |
| R-ASK-01 | always | default | pack | advisory |
| R-EVID-01 | always | invariant | generic | advisory |
| R-OUT-01 | always | invariant | generic | partial: user-level `ask` rules for git push, the Bitbucket API and six Jira write tools, and those `tools/hooks/install-hooks.mjs` adds per profile (`gh pr` create, merge, review, edit and comment; `gh api` with a method or body flag; ClickUp, Confluence and Drive-share writes), which still prompt in bypass mode (a host call a Node script makes, such as `_shared/host-github.md`'s, is seen by none of them); `checks.mjs outward` refuses an outward action with no owner answer, and `ledger.mjs validate` fails its `side_effect` line |
| R-GIT-01 | always | invariant | pack | hook: `tools/hooks/guard.mjs` (PreToolUse, Bash and PowerShell) blocks `stash`, `reset`, `checkout`, `switch`, `restore`, `clean -f`, `commit --amend`, `rebase` and `pull --rebase` in a shared checkout, and anywhere a force push, a forced worktree removal and a forced branch delete; a force push (not `--mirror`) to a repository listed in the user-level, untracked `~/.claude/guard-force-push.json` (`forcePushAllow`, exact host/owner/repo) passes, only as the command's first segment with plain tokens (owner's R-SAFE-01 yes, 2026-12-16); `tools/hooks/install-hooks.mjs` registers it per profile; a command wrapped in another shell is not seen (`docs/architecture/security-rule-of-two.md` §2) |
| R-OPS-01 | always | invariant | pack | partial: `tools/hooks/guard.mjs` blocks a kill by image name (registered by `tools/hooks/install-hooks.mjs`); the hand-back clause is advisory, with `ledger.mjs open` listing a run's processes still up |
| R-OPS-03 | always | invariant | pack | partial: `tools/lib/no-window.test.mjs` fails on a child-process call without an inline `windowsHide: true` in Core `tools/` and `evals/` sources (test files excluded; bare, aliased, namespace and `require` forms, not `cp.exec`); other projects advisory |
| R-SAFE-01 | always | invariant | generic | advisory |
| R-ACCT-01 | always | invariant | pack | partial: `tools/hooks/account-guard.mjs` (PreToolUse, user level, on the user-level map, never a tracked file) blocks commits, pushes, MCP calls and writes that cross contexts or carry a forbidden address, and a claude.ai connector in a context that is not its Claude login's; the login itself is never judged (owner 2026-11-15); the identity itself comes from `~/.gitconfig` includes by remote, with the owner's personal address as the default outside the map (owner decision 2026-11-08). It does not see commands hidden in quotes, and a commit made outside Claude has only the git identity |
| R-LANG-01 | always | default | pack | advisory |
| R-PROJ-01 | always | invariant | generic | advisory: no path-scoped Read or Edit permission rule was found in the user settings on 2026-11-06 (project settings not checked); the resolver's exit 1 or 2 stops a playbook at S0 |

## delivery.md

| ID | Trigger | Class | Set | Enforcement |
|---|---|---|---|---|
| R-REV-01 | always | invariant | pack | advisory |
| R-TEST-03 | step: test edit | invariant | pack | advisory |
| R-OPS-02 | step: long, background or test command | invariant | pack | advisory |

## Standing approvals and exceptions

The always-loaded rules state the intent; the standing approvals and exceptions they point to are these, each written where its playbook or tool also holds it.

- **R-SCOPE-01, standing yeses.** A read-only research dispatch the owner asked for may run before the sheet. `feature-development`'s plan sheet is its decision sheet, and a playbook's definition of done is the "Done when" list. In a playbook that offers an autonomous mode (`--hyper`, `playbooks/_shared/hyper.md`, is one), the owner's request for it is that yes, for the rest of that run until revoked, for each sheet that meets the mode's stated conditions; the sheet is still written and shown, and any other sheet waits for the owner. A scheduled job the owner registered (`tools/cron/`) runs on its job file as that yes and writes no sheet, progress report, lesson or run note. A `/pr-feedback` request is that yes for fixes on the PR's branch, and its closing table stands for the sheet. A kit retro the owner asked for (`playbooks/e2e-kit/references/retro.md`) commits additions to the project's Vault kit behind its gates without a further yes, never to a client repository.
- **R-ASK-01.** Under `--hyper`, what does not block takes the recommended option, recorded as assumed (`playbooks/_shared/hyper.md` §2), while a blocker still stops. A scheduled job has nobody to ask: it stops, with the blocker as its session's last message.
- **R-OUT-01.** `--hyper` is the owner's request for its run's push and PR only, in the session that asked (`playbooks/_shared/hyper.md` §3), and only while the proof bars hold (§4 there). Pushing the Vault to its own private remote through the sync step, when the Vault's hooks pass (secrets, project boundary, no local-only path), and pushing Core to its private remote while Core is private, are not outward actions; they may run at the end of a run without asking. A scheduled job whose job file the owner set to `publishes: true` (`tools/cron/`) has that request for its comments; no job approves, requests changes or merges.
- **R-OPS-01.** `alert-resolution` also stops another session's leftover by PID, through its tool, once the proof passes.
- **R-PROJ-01.** `alert-resolution` covers this machine's projects for processes, worktrees and the run records their alerts name, and edits no tracked file.
- **R-ACCT-01.** Any of the owner's Claude logins may run any context; the tools a session uses (git, MCP, connectors) are the context's (owner, 2026-11-15).
- **R-AGT-01, the phases each playbook hands over** (each playbook says where; independent ones may run in parallel within the project's `overrides:` width, [working-defaults §3](../docs/standards/working-defaults.md#3-subagents)): `bug-resolution`, `feature-development` and `ticket-tester` whatever phase the agent judges noisy (`playbooks/_shared/delivery-contract.md` §4: only the review must be a fresh agent); the agent that wrote a run's browser specs, continued by its ID for a kit retro the owner asked for (`playbooks/e2e-kit/references/retro.md`); a wave of an approved orchestration plan (`playbooks/product/references/orchestration.md`): tasks with disjoint `owns` and finished `depends_on`, each in its own worktree, on the model tier the plan names, the owner's yes on the plan sheet being the yes for the wave.

## Rules loaded on their trigger

These rules are not imported. They apply when their trigger fires: a playbook step or the main thread reads this section at that point. Their IDs stay valid.

R-DEL-04: One code path: a flag decides at the edge. Keeping old and new paths alive needs a written rollback reason.
R-DEL-06: Show a rule change (an OS rule or standard, or a product business rule) as today vs proposed before the code; its commit body says what was decided, and in a project with a PRD the commit also updates the PRD row.
R-AGT-03: A subagent runs on its type's tier, set in `agents/eos-*.md`: deep for the investigator and the reviewer (work that reasons from ambiguity: diagnosis, plans, maps, review, judging), balanced for the executor (settled work: reproduction, builds and fixes from an approved sheet, e2e, checks, proofs). A dispatch to an `eos-*` type never passes `model` or `effort`: a different tier is a different type. The executor and the investigator run the skill a brief names (the reviewer only reads), so a phase takes `general-purpose` only for a connector they lack (a tracker, a design tool), and that dispatch opens its prompt with `tier: deep|balanced` and passes the matching model (`opus`, `sonnet`). The main thread runs on its skill's `eos-main-tier`; whether it works inline or dispatches subagents is its own call, and for the delivery playbooks `playbooks/_shared/delivery-contract.md` §4 decides (the review is the one dispatch that must be a fresh agent).
R-DOCK-01: Build an image only when a test must prove services start together. One-off containers use `--rm`. List other projects' images, never remove them.
R-ART-01: Nothing a run records is lost, empty or stale: every file a record cites exists with its content, partial outputs are kept, the state matches the ledger, and `ledger.mjs validate` passes at every hand-back: each finding `close` prints is fixed or listed under Not done.
R-ART-02: A run authors judgments (items, decisions, proofs, owner answers); tools derive facts (time, models, commands, commits). Every playbook names its items and the proof each needs.
R-TOOL-01: Run test runners, linters and output-feeding commands through the token proxy, writing its `rtk` prefix yourself (`rtk git`, `rtk read` for `cat`, `rtk ls`, `rtk grep`, `rtk diff`, `rtk <runner>`; `rtk hook check "<command>"` shows the form): its hook only catches a missed prefix, and a call it rewrites costs an auto-mode retry. When output looks cut, rerun once through the proxy's passthrough.

| ID | Trigger | Class | Set | Enforcement |
|---|---|---|---|---|
| R-DEL-04 | step: design (the feature playbook's design and slicing steps; project conventions) | default | pack | advisory |
| R-DEL-06 | step: rule change (OS rules and standards; product business rules of the projects whose bindings name a PRD) | default | pack | advisory |
| R-AGT-03 | step: subagent dispatch (`collect.mjs` judges it; the cockpit's ALR-TIER alerts on a subagent or a playbook's main thread off its tier, never blocking) | default | pack | partial: `tools/hooks/tier-check.mjs` (SessionStart, PostModelSwitch and UserPromptSubmit, registered per profile by `tools/hooks/install-hooks.mjs`) prints a one-line note, once per session and model, when a balanced-tier playbook typed as `/name` starts on the deep tier (the mismatch and the recommended model); it never asks and never blocks; a playbook started from plain words or by the model's Skill call is not seen; the rest advisory |
| R-DOCK-01 | step: container use, or a change to `**/Dockerfile` or `**/docker-compose*.yml` | default | pack | advisory |
| R-ART-01 | step: a playbook run's gate or hand-back (a run that keeps a run folder) | invariant | generic | partial: `ledger.mjs validate` fails a cited file that is missing or empty and a state that disagrees with the ledger |
| R-ART-02 | step: writing a playbook run's records, or authoring a playbook | default | generic | advisory; `ledger.mjs` derives time, models, commands and commits |
| R-TOOL-01 | step: test, lint or parsed command, on a machine with the token proxy | default | pack | the proxy's PreToolUse hook rewrites a missed prefix |

## Merged IDs

A merged ID is never reused; a citation of it resolves to the rule named here.

R-SCOPE-02: merged into R-SCOPE-01 on 2026-11-06 (the numbered decision sheet).
R-TEST-04: merged into R-OPS-02 on 2026-11-06 (output to a file, only failures and the summary in context).
R-DEL-03: merged into R-SCOPE-03 on 2026-12-11 by plan 085 (defects first: the smallest fix with its test, restructuring separate).
R-EDIT-01: merged into R-SSOT-01 on 2026-12-26 (never edit a generated file; how to move code and edit prose is the run's call).

## Moved to the working defaults

These process defaults are in [working-defaults.md](../docs/standards/working-defaults.md), read when a section's "Read when" line matches. Each ID stays valid: its line here names its section, and its row keeps its class, set and enforcement; its trigger is the section's "Read when" line. A moved ID is never reused.

R-DEL-01: moved to `docs/standards/working-defaults.md` §1 (slices of about 30 files or 2 hours, one PR per delivery).
R-DEL-02: moved to `docs/standards/working-defaults.md` §1 (a stop at each slice end; past 1.5× the estimate a stop in an unattended mode, a progress line otherwise).
R-DEL-05: moved to `docs/standards/working-defaults.md` §1 (sizes S, M and L; S has no minutes estimate).
R-PROG-01: moved to `docs/standards/working-defaults.md` §1 (a progress line at each gate and slice end; no timed report).
R-AGT-01: moved to `docs/standards/working-defaults.md` §3 (subagents for isolation, in parallel when independent within the `overrides:` width).
R-AGT-02: moved to `docs/standards/working-defaults.md` §3 (the brief, the 15-line return, a state file only on an unfinished return).
R-CTX-01: moved to `docs/standards/working-defaults.md` §4 (context kept small; the 200k hand-off).
R-LEARN-01: moved to `docs/standards/working-defaults.md` §5 (the run note).
R-TEST-05: moved to `docs/standards/working-defaults.md` §6 (validate with e2e; the method is the agent's; the limits in `playbooks/_shared/browser-testing.md` §2).
R-SSOT-01: moved to `docs/standards/working-defaults.md` §7 (each fact once; never edit a generated file).
R-TEST-01: moved to `docs/standards/working-defaults.md` §8 (a behaviour change comes with a test that fails without it).
R-TEST-02: moved to `docs/standards/working-defaults.md` §8 (the tests contract: goal, boundaries T-B1 to T-B10, done).

| ID | Trigger | Class | Set | Enforcement |
|---|---|---|---|---|
| R-DEL-01 | working-defaults §1 | default | pack | advisory |
| R-DEL-02 | working-defaults §1 | invariant | pack | advisory |
| R-DEL-05 | working-defaults §1 | default | pack | advisory |
| R-PROG-01 | working-defaults §1 | default | pack | advisory |
| R-AGT-01 | working-defaults §3 | default | pack | advisory |
| R-AGT-02 | working-defaults §3 | default | pack | advisory |
| R-CTX-01 | working-defaults §4 | default | pack | advisory; the cockpit's ALR-CONTEXT shows the 200k point; the harness auto-compacts near ~390k as the net (user settings `autoCompactWindow`) |
| R-LEARN-01 | working-defaults §5 | default | generic | advisory (G-LEARN in playbooks) |
| R-TEST-05 | working-defaults §6 | default | pack | partial: the testing agents' isolated, headless browser server (`agents/eos-*.md`, `tools/browser/mcp-server.mjs`) and `config-check`'s browser-mcp check; the method is the agent's |
| R-SSOT-01 | working-defaults §7 | invariant | generic | advisory |
| R-TEST-01 | working-defaults §8 | default | pack | advisory |
| R-TEST-02 | working-defaults §8 | default | pack | advisory |

## Counts

13 core rules, 3 delivery rules, 7 rules loaded on their trigger, 12 moved to the working defaults, 4 merged IDs. 16 invariants (R-SCOPE-01, R-PROOF-01, R-EVID-01, R-OUT-01, R-GIT-01, R-OPS-01, R-OPS-02, R-OPS-03, R-SAFE-01, R-SSOT-01, R-PROJ-01, R-ACCT-01, R-ART-01, R-TEST-03, R-DEL-02, R-REV-01), 19 defaults. 9 generic (R-SSOT-01, R-PROJ-01, R-EVID-01, R-SAFE-01, R-OUT-01, R-LEARN-01, R-PROOF-01, R-ART-01, R-ART-02), 26 pack. Six invariants have a hook or a tool check behind part of them (R-OUT-01, R-GIT-01, R-OPS-01, R-OPS-03, R-ACCT-01, R-ART-01); the other ten are advisory.
