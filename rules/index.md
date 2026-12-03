# Rules index

Never imported. The always-loaded files are `core.md` and `delivery.md`, one line per rule (`ID: sentence`); everything else about a rule is here, including the text of the rules that load only on their trigger and the IDs that were merged. The override classes, sets and enforcement were approved with the rule pack (OD-2, ADR-0012 A-D4); the 2026-11-06 cleanup of `changes/002-playbooks-v0.3/rules-changes.md` merged, moved and rewrote rules without changing any class.

**Columns.** Trigger: `always`, a path glob, a `step:` name or a `skill:` name. Class: `invariant` (`override: never`) or `default` (`override: project`), defined in [project-isolation §5](../docs/architecture/project-isolation.md#5-when-projects-differ--the-variance-model). Set: `generic` (the architecture depends on it) or `pack` (the owner's working rules). Enforcement: a hook or a permission rule, or `advisory`. Kit: the ID in the kit rule catalog `ai-starter-kit/rules/core.md` (CR) or the domain file named, `-` where none exists (cross-reference only; mapping the catalog stays in the kit, slice 6.3a). Added: 2026-11-06 for every row.

**Triggers of the delivery rules** are the target from slice 3.1, when `playbook-runtime` loads them. Until 3.1 `delivery.md` is imported with `core.md` in every session (logged R2-D4 exception, see `changes/001-phase-0/c0-0.3-rule-pack.md`).

**Checks that run today.** The commit and push hooks run LC-06 (the client-term check, `tools/hooks/term-check.mjs`), LC-07 (gitleaks) and LC-23 (the Vault project boundary); `tools/doc-audit/check.mjs` runs the mechanical document checks of `/doc-audit`, among them the lint rows LC-02 (description limits), LC-03 (SKILL.md lines, body tokens and S0 load) and LC-24..LC-27, and the Core pre-commit runs it with `--staged` on the staged Markdown files of its default scope, blocking on its errors and printing its warnings; `node tools/doc-audit/check.mjs --list-checks` lists each check with its severity. Known gap: `--staged` reads the working-tree copy of a staged file, not the staged blob. No other rule or standard check is automated yet.

## core.md

| ID | Trigger | Class | Set | Enforcement | Origin | Kit |
|---|---|---|---|---|---|---|
| R-SCOPE-01 | always | invariant | pack | advisory (the go-ahead sheet of each playbook enforces it for that playbook only) | global instructions, "Scope and slicing"; text changed by OD-10; absorbed R-SCOPE-02 on 2026-11-06; autonomous-mode clause on 2026-11-07 ([ADR-0014](../docs/decisions/ADR-0014-autonomous-bug-runs.md)); `--hyper` named as one on 2026-11-10 ([ADR-0015](../docs/decisions/ADR-0015-hyper-mode.md)) | CR01 |
| R-SCOPE-03 | always | default | pack | advisory | memory feedback | - |
| R-ASK-01 | always | default | pack | advisory | memory feedback; `--hyper` clause on 2026-11-10 ([ADR-0015](../docs/decisions/ADR-0015-hyper-mode.md)) | - |
| R-EVID-01 | always | invariant | generic | advisory | P6; history | - |
| R-OUT-01 | always | invariant | generic | partial: user-level `ask` rules for git push, the Bitbucket API and six Jira write tools; the `gh`, ClickUp, Confluence and Drive-share entries are proposed in `changes/002-playbooks-v0.3/settings-proposal.md` | global instructions, "Editing"; text changed by OD-12, by plan 021 D1 (a scheduled job's `publishes: true`) and by plan 042 (`--hyper`: push and PR only, [ADR-0015](../docs/decisions/ADR-0015-hyper-mode.md)) | - |
| R-GIT-01 | always | invariant | pack | advisory; `deny` rules proposed in `changes/002-playbooks-v0.3/settings-proposal.md` | global instructions, "Executing" | CR13 |
| R-OPS-01 | always | invariant | pack | advisory; `deny` rules proposed in `changes/002-playbooks-v0.3/settings-proposal.md` | global instructions, "Executing", "Docker"; absorbed the hand-back clause of R-OPS-02 and R-DOCK-01 on 2026-11-06 | CR12 |
| R-OPS-03 | always | invariant | pack | partial: `tools/lib/no-window.test.mjs` fails on a child-process call without an inline `windowsHide: true` in Core `tools/` and `evals/` sources (test files excluded; bare, aliased, namespace and `require` forms, not `cp.exec`); other projects advisory | owner request 2026-11-07: the detached run-log catch-up opened a Windows Terminal window for each `git` call; owner request 2026-11-24: headed e2e runs and the Playwright MCP opened browser windows | - |
| R-SAFE-01 | always | invariant | generic | advisory | global instructions, "Docs and review" | CR22 |
| R-ACCT-01 | always | invariant | pack | partial: `tools/hooks/account-guard.mjs` (PreToolUse, user level, on the user-level map) blocks commits, pushes, MCP calls and writes that cross contexts or carry a forbidden address, and a claude.ai connector in a context that is not its Claude login's; the login itself is never judged (owner 2026-11-15); the identity itself comes from `~/.gitconfig` includes by remote, with the owner's personal address as the default outside the map (owner decision 2026-11-08). It does not see commands hidden in quotes, and a commit made outside Claude has only the git identity | owner request 2026-11-08: an audit found one work identity on another context's remotes and a forbidden address in a tracked agent memory | - |
| R-LANG-01 | always | default | pack | advisory | memory feedback | - |
| R-TEST-01 | always | default | pack | advisory | global instructions, "Tests" | CR14 |
| R-SSOT-01 | always | invariant | generic | advisory | P2 | - |
| R-PROJ-01 | always | invariant | generic | advisory: no path-scoped Read or Edit permission rule was found in the user settings on 2026-11-06 (project settings not checked); the resolver's exit 1 or 2 stops a playbook at S0 | P5 | - |
| R-LEARN-01 | step: delivery or playbook run end; a session's hand-back after a commit, PR or post on a subject | default | generic | advisory (G-LEARN in playbooks) | knowledge-lifecycle §2; absorbed the bootstrap "Learning gate" paragraph on 2026-11-06; the run note (`tools/run-log`, plan 007) added 2026-11-07, beside the session digest the SessionEnd hook writes; extended to any session that changes a subject by plan 035, 2026-11-09; lessons moved to the run audit by plan 056 (D2), 2026-11-18 | - |
| R-PROG-01 | always | default | pack | advisory | history: "what is left?" pings | CR10 (partly) |

## delivery.md

| ID | Trigger | Class | Set | Enforcement | Origin | Kit |
|---|---|---|---|---|---|---|
| R-DEL-01 | step: slicing | default | pack | advisory | global instructions; history (owner asked for a single PR) | CR02 |
| R-DEL-02 | step: slice end | invariant | pack | advisory | global instructions, "Executing" | CR10 |
| R-DEL-03 | step: audit or review findings | default | pack | advisory | global instructions, "Scope and slicing" | CR03 |
| R-DEL-05 | step: sizing | default | pack | advisory | global instructions, "Scope and slicing" | CR04, CR05 |
| R-REV-01 | step: review | invariant | pack | advisory | global instructions, "Docs and review" | CR20, CR21 |
| R-AGT-01 | step: subagent dispatch | default | pack | advisory | global instructions, "Executing" | CR07 |
| R-AGT-02 | step: subagent dispatch | default | pack | advisory | global instructions, "Executing" | CR08 |
| R-CTX-01 | always (tool calls); step: size L phase end, or a slice end or topic change past ~200k context | default | pack | advisory; the cockpit's ALR-CONTEXT shows the 200k point; the harness auto-compacts near ~390k as the net (user settings `autoCompactWindow`); batching, the 200k hand-off and the net added 2026-11-07 (plan 006 log) | global instructions, "Executing" | CR11 |
| R-TEST-02 | step: handing back a slice | default | pack | advisory | global instructions, "Tests" | CR15 |
| R-TEST-03 | step: test edit | invariant | pack | advisory | global instructions, "Tests" | CR16 |
| R-TEST-05 | always | default | pack | partial: the testing agents' own isolated, headless browser server (`agents/eos-*.md`, `tools/browser/mcp-server.mjs`), `config-check`'s browser-mcp check, and the kit's `npm run check` (no fixed sleep, network idle or element ref); the rest advisory | owner request 2026-12-03, [plan 071](../changes/071-explore-then-codify/plan.md): in 64 runs e2e was about half the busy time, spec runs half red, and the browser tool ran in 2. Its measured gain is checked by plan 071 slice 6 ([EFF-29]) | - |
| R-TOOL-01 | step: test, lint or parsed command | default | pack | advisory | global instructions, "Tests" | CR17 |
| R-EDIT-01 | step: file edit | default | pack | advisory | global instructions, "Editing" | - |
| R-OPS-02 | step: long, background or test command | invariant | pack | advisory | global instructions, "Executing"; absorbed R-TEST-04 on 2026-11-06 | CR12, CR17 |

## Rules loaded on their trigger

These rules are not imported. They apply when their trigger fires: a playbook step or the main thread reads this section at that point. Their IDs stay valid.

R-DEL-04: One code path: a flag decides at the edge. Keeping old and new paths alive needs a written rollback reason.
R-DEL-06: Show a rule change (an OS rule or standard, or a product business rule) as today vs proposed before the code; its commit body says what was decided, and in a project with a PRD the commit also updates the PRD row.
R-AGT-03: A subagent runs on its type's tier, set in `agents/eos-*.md`: deep for the investigator and the reviewer (work that reasons from ambiguity: diagnosis, plans, maps, review, judging), balanced for the executor (settled work: reproduction, builds and fixes from an approved sheet, e2e, checks, proofs). A dispatch to an `eos-*` type never passes `model` or `effort`: a different tier is a different type. The executor and the investigator run the skill a brief names (the reviewer only reads), so a phase takes `general-purpose` only for a connector they lack (a tracker, a design tool), and that dispatch opens its prompt with `tier: deep|balanced` and passes the matching model (`opus`, `sonnet`). The main thread runs on its skill's `eos-main-tier`; on the balanced tier it orchestrates only (intake, sheets, gates, records, dispatches, returns, owner messages).
R-DOCK-01: Build an image only when a test must prove services start together. One-off containers use `--rm`. List other projects' images, never remove them.

| ID | Trigger | Class | Set | Enforcement | Origin | Kit |
|---|---|---|---|---|---|---|
| R-DEL-04 | step: design (the feature playbook's design and slicing steps; project conventions) | default | pack | advisory | global instructions, "Scope and slicing" | CR06 |
| R-DEL-06 | step: rule change (OS rules and standards; product business rules of the projects whose bindings name a PRD) | default | pack | advisory | global instructions, "Docs and review" | CR18 |
| R-AGT-03 | step: subagent dispatch (`collect.mjs` judges it; the cockpit's ALR-TIER alerts on a subagent or a playbook's main thread off its tier, never blocking) | default | pack | advisory | global instructions, "Executing" | CR09 |
| R-DOCK-01 | step: container use, or a change to `**/Dockerfile` or `**/docker-compose*.yml` | default | pack | advisory | global instructions, "Docker and disk" | TS27, TS29, TS33, TS34 |

## Merged IDs

A merged ID is never reused; a citation of it resolves to the rule named here.

R-SCOPE-02: merged into R-SCOPE-01 on 2026-11-06 (the numbered decision sheet).
R-TEST-04: merged into R-OPS-02 on 2026-11-06 (output to a file, only failures and the summary in context).

## Counts

16 core rules, 14 delivery rules, 4 rules loaded on their trigger, 2 merged IDs. 14 invariants (R-SCOPE-01, R-EVID-01, R-OUT-01, R-GIT-01, R-OPS-01, R-OPS-02, R-OPS-03, R-SAFE-01, R-SSOT-01, R-PROJ-01, R-ACCT-01, R-TEST-03, R-DEL-02, R-REV-01), 20 defaults. 6 generic (R-SSOT-01, R-PROJ-01, R-EVID-01, R-SAFE-01, R-OUT-01, R-LEARN-01), 28 pack. Three invariants have a partial non-prompt enforcement (R-OUT-01, R-OPS-03, R-ACCT-01); the other eleven are advisory, which OD-2 accepted.
