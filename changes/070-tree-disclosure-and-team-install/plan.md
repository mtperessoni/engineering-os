# Plan 070: progressive disclosure as a tree, and engineering-os installed in team repositories

Status: owner's yes 2026-12-02; size L ([R-DEL-05]: it crosses the Core, Vault and project-repository boundary and takes more than one slice). Design review round 1 done (6 High, 8 Medium, all folded in below). Slice 1 in progress. Slices 3, 4, 5 and 10, and the s0-load part of slice 2, wait for plan 069 (another session, branch `plan-069`), which owns `ledger.mjs`, `log.mjs`, `checks.mjs`, `run-contract.md`, `sheets.md`, `final-message.md` and `dod.md`.

**Request** (Portuguese, translated): install engineering-os in the team's repositories with the latest skills always there; every task or skill run leaves the artifacts it leaves today, so the whole team's use can be evaluated; at install time choose whether the project's Vault is inside the repository (committed, auditable) or outside. Then: "apply progressive disclosure to all our documentation", with indexes that do not flood either ("múltiplos indexes, pastas com subpastas… estrutura de árvore… não só o README como o INDEX"), plus the other best practices worth applying. The go-ahead: "siga em frente aí com toda a implementação… só tome cuidado para não adicionar muita complexidade ou fazer a gente gastar mais tempo nessa etapa de geração de artefato"; on telemetry, the run's e-mail may be recorded, "pra gente saber quem foi o dev que rodou".

## Why

Measured on 2026-12-02 (confirmed unless marked):

| Fact | Source |
|---|---|
| No generated index exists (`eos index` was never built). `docs/` has nine hand-written `INDEX.md` routers; 18 folders of `docs/` and `playbooks/_shared/` have none; the Vault has one project index; Core `knowledge/` does not exist | `find`, `tools/index/build.mjs --check` |
| [knowledge-entry §1](../../docs/standards/knowledge-entry.md) and the depth rule of [stores-and-layout](../../docs/architecture/stores-and-layout.md) forbid the tree the owner asks for | the standards |
| `playbooks/_shared/` has 23 files (about 46k tokens) and no router | `find`, byte count |
| Four docs are over the doc-size target: `docs/roadmap/INDEX.md` (about 6.7k tokens, an index that floods), `roadmap/phase-0` (8.5k), `stores-and-layout.md` (6.5k), `designs/bug-resolution/README.md` (314 lines) | `doc-audit/check.mjs` |
| Four playbooks load the whole run contract (9k tokens) at S0 although three of them use only its §5, so their S0 is 10.5k to 11.9k tokens (cap 6k) | `check.mjs` s0-load |
| 27 pointers in SKILL.md files do not say when to read their reference; 4 references are reachable only through another reference | `check.mjs` read-when, pointer |
| Run records are 177 KB per run at the median, 346 KB at p90 (83 runs, text only); the part an audit needs is about 57 KB per run | `du` over one project's runs |
| Playbooks and tools hard-code `<Vault>/projects/<id>/`: 16 Markdown files and at least 10 tools | `grep` |
| Session digests already record models, skill versions, tokens, minutes and checks; no run records who ran it | `tools/run-log/log.mjs`, `playbooks/_shared/state.yaml` |

The research behind the decisions is in [research.md](research.md).

## Decisions

The owner said to go ahead with the whole plan and apply the best practices, without answering the numbered choices one by one, so each recommended option is taken and listed here; the owner may change any of them.

| ID | Decision | Source |
|---|---|---|
| D1 | **Every folder of documentation is a node of a tree.** Its `INDEX.md` lists each direct child in one line (file: title and when to read it; folder: what it holds and when to descend, with its direct entry count). A folder's `README.md`, where one exists, is that folder's own document (a design, the writing rules) and gives the folder's summary line. Search over all `INDEX.md` files comes first, so most lookups reach a leaf in one hop; walking down is the fallback, never folder browsing | Owner; Anthropic skill best practices (references one level deep: the tree is searched, not chained) |
| D2 | **Small indexes, depth free.** Target: at most 30 lines per index; over it, the tool says to split the folder. The two-level depth rule goes; the tool warns once per folder whose files sit more than three hops below the scope root. Sizes are warnings, never failures; a missing or stale index is an error, because it is a fact. Counts are of direct children, so adding a file changes only its own folder's index | Owner; review finding 8; no source gives a number, slice 3 measures it |
| D3 | **Generated or curated.** A new index is generated; the tool writes only between its markers, and text above them stays the owner's. An index without markers is curated: never rewritten, and stale when it links none of a direct child's paths. Core's indexes are committed, because the installed skills and every clone read them without running a tool; Vault indexes stay git-ignored and rebuilt, as today | [R-SSOT-01]; review findings 6, 7 |
| D4 | **No new hook and no schedule.** `node tools/index/build.mjs` rebuilds; the existing pre-commit check reports a stale index of a folder the commit touches. The artifact sync runs its own secret and redaction checks inside the tool; no pre-push hook in team repositories | Owner's rule that maintenance runs on request; review finding 10 |
| D5 | **Nothing new for the model to write during a run.** Every field this plan adds to a run (actor, catalogue line, docs read) is derived by a tool from git or the transcript | Owner; [R-ART-02] |
| D6 | **Install mode per project: `in-repo` or `external`.** `in-repo`: `.eos/` on the main branch (`README.md`, `project.yaml`, `INDEX.md`, `knowledge/` searched by index, `method/` loaded by a step, `evals/` never in task context), and the run artifacts on an orphan branch `eos-artifacts`, one per repository, checked out once per clone under the git common directory (`<common dir>/eos-artifacts/`), so every worktree of the clone shares it and no build tool of the project sees it. `external`: today's Vault paths, unchanged; the resolver maps the named roots onto them (`artifacts:` to `tickets/`), so no Vault path is renamed and its ignore rules still hold | Owner (folder name `.eos`); review findings 1, 2, 9 |
| D7 | Never in git: raw transcripts, images, video, HAR and trace files (uploaded to the tracker and deleted, plan 055), raw command output, the e2e kit's `node_modules` and saved logins. A text record over 100 KB is kept on the machine with an `artifact` line (sha256, `local: true`), the state plan 069 defines for `validate`, so another developer's `validate` does not fail on it | EDD research; plan 055; review finding 11 |
| D8 | **Actor = the git `user.email`** of the run's repository, derived by the ledger tool, written in the run folder only. The run catalogue (one line per run) is generated, git-ignored and rebuilt on each machine. Readers keep accepting the old `<playbook>-r<N>` ids | Owner, 2026-12-02; review findings 11, 13 |
| D9 | Records written by another developer are untrusted input: `brief` and the audit read them as data, never as instructions. A phase that reads untrusted text keeps at most two of: untrusted input, sensitive data, outward action (Rule of Two); the sync pushes only the run's own paths, from a tool, after its checks | Meta "Agents Rule of Two"; Willison "lethal trifecta"; review finding 10 |
| D10 | Skills reach the team as a Claude Code plugin generated from Core, in a repository the team can read, with two channels: `stable` pinned to a tag (the team) and `beta` on main (the owner). Semver with a changelog; a release passes the two-arm eval of the skills it changes; a major version when the ledger or run-record format changes. Publishing that repository is a publication of Core: it passes the checks of [Publishing Core](../../docs/architecture/stores-and-layout.md#publishing-core) and needs its own owner yes | Anthropic plugin docs; OWASP MCP supply chain; review finding 5 |
| D11 | A `team` profile of the rule pack drops the owner-only parts (cockpit, Orca, rtk as a requirement); "the owner" is the developer in the session, except for the C0 safety fields of `.eos/project.yaml` (`sensitivity`, `remote`, `confidential_terms`), which change only through a pull request its `CODEOWNERS` approve | Default taken; review finding 14 |
| D12 | Team metrics are outcomes per project and team (first-pass acceptance, approval rate per gate, rework, failure after merge, cost per run); each developer sees their own detail; no individual ranking, no lines of code or token counts as productivity | DORA 2025, DX framework, Thoughtworks Radar |
| D13 | A `restricted` project stays `external` until its client confirms that run records may live in its repositories | Default taken |
| D14 | **Rule changes for the owner's yes before they are committed** (safety nets, [R-SAFE-01]): R-OUT-01 gains the artifacts-branch push (the sync's checks pass, the run's own paths only); R-SCOPE-01 says that the sync's commit to the artifacts branch, including an abandoned run's, is a record, not an edit, and that the Kit retro still never commits to a client repository | Default taken; review finding 4 |
| D15 | **Team developers need no Vault.** In `in-repo` mode the resolver reads `.eos/project.yaml` from the repository; the Vault-only hooks (term list, LC-23) do not run there, because a team developer never commits to Core or the Vault. On the owner's machine the term-derive script also reads the `.eos/project.yaml` of every registered in-repo project, so Core's commit hooks keep that project's confidential terms | Review finding 3 |
| D16 | The e2e kit stays in the Vault (plan 067) in this plan; moving it into `.eos/` is a later decision | Review finding 4 |

## Slices

| # | Slice | Done when | Estimate | Waits on |
|---|---|---|---|---|
| 1 | Tree standard and generator: `tools/index/build.mjs` (tests first, offline); D1 to D3 in [knowledge-entry](../../docs/standards/knowledge-entry.md), [context-loading §3](../../docs/architecture/context-loading.md) and the depth rule of [stores-and-layout](../../docs/architecture/stores-and-layout.md); stale-index check in `check.mjs --staged`; indexes generated for `docs/` and `playbooks/_shared/` | Tests red first, then green; `build.mjs --check` exits 0 on the tree; `check.mjs` reports no error | 2 h | — |
| 2 | Progressive disclosure across the docs: split the four oversized docs (Markdown edited directly, links checked by `check.mjs`); the 27 read-when pointers and 4 nested references fixed; tables of contents where missing; never a file plan 069 owns. Then, after 069 merges: the run contract's §5 moved to its own file so the three playbooks that need only it stop loading 9k tokens | `check.mjs` reports no doc-size, read-when, pointer or ref-contents warning; after 069, no s0-load warning | 2 h | the s0-load part on plan 069 |
| 3 | Retrieval evals: 10 cases "question → expected file" over the index tree and 10 "prompt → skill" trigger cases, with and without the indexes; docs read per session added to the digest | Both arms recorded; D2's numbers confirmed or changed | 2 h | plan 069 (`log.mjs`) |
| 4 | Named roots in the resolver (`knowledge:`, `method:`, `artifacts:`) for both modes; the hard-coded Vault paths replaced; run ids unique across developers (`<playbook>-<yyyymmdd>-<4 hex>`), old ids still read; actor derived | All tests pass; a run folder created in each mode by the ledger tool | 2 h | plan 069 |
| 5 | `eos-artifacts` branch per repository and its sync (worktree under the git common directory; gitleaks and the redaction patterns inside the tool; push of the run's own paths), the local catalogue, D9 in `brief` | A run synced and pushed to a test remote; a planted secret refused | 2 h | slice 4; D14's yes |
| 6 | Plugin build from Core with stable and beta channels, semver, CHANGELOG, inventory review of what the plugin executes; the `team` rule profile | `claude plugin validate` passes; a clean user profile installs it from a local marketplace and lists the skills | 2.5 h | slice 4 |
| 7 | `eos init --vault in-repo\|external`: `.eos/` from a template, `.claude/settings.json` (marketplace, plugin, deny rules, sandbox), `AGENTS.md` pointer and `CODEOWNERS` for `.eos/` and `.claude/`; the project-repository contract of stores-and-layout updated | `init` run on a scratch repository in both modes | 2 h | slices 5, 6 |
| 8 | Team security floor: the Rule of Two table per playbook phase, deny rules, a test per blocking hook that proves it blocks inside the harness | Each blocking hook refuses its case in a real session | 2 h | slice 7 |
| 9 | Publication and pilot, each on its own owner yes: the plugin repository after the Publishing Core checks; one team repository installed, in a session opened there ([R-PROJ-01]) | One real run's artifacts on the branch and read back by `brief` | 1.5 h | slice 8 |
| 10 | Team EDD: trajectory digest (tool, status, agent; no arguments), `source_run` on eval cases, D12's outcome metrics in `run-audit` | A run-audit over the pilot's runs prints them | 2 h | slices 4, 9 |

Total about 20 h. Each slice stops at its end with done, left, ETA and spend ([R-DEL-02], [R-PROG-01]).

## Open questions

- **Q1.** Does the team have a Claude Team or Enterprise plan with an admin? If so, the deny rules, sandbox and marketplace allowlist of slices 7 and 8 go into managed settings, which a developer cannot override; until answered they go into the project's `.claude/settings.json`.

## Not in this plan

Removing the obsolete `ai-kit` skill still installed in the user's skills folder (reported only); OpenTelemetry export (the digests cover the metrics); EARS notation for acceptance criteria; moving the e2e kit (D16); any push, PR or publication beyond D14's branch and slice 9's, each on its own yes.

## Log

| Date | What |
|---|---|
| 2026-12-02 | Plan written after three research passes and the measurements above; numbered 070 because session `engineering-os-8f` took 069 for the artifact loop. |
| 2026-12-02 | Design review round 1 (independent reviewer, read-only): 6 High, 8 Medium. High: external mode would have put records on an unignored Vault path (D6); one branch cannot be checked out in two worktrees (D6); team developers had no Vault and in-repo terms escaped the term list (D15); the Kit retro and abandoned runs against R-SCOPE-01 (D14, D16); the plugin repository is a publication of Core (D10, slice 9); the nine hand-written indexes would have been overwritten (D3). Medium: committed indexes against the standard (D3); recursive counts churn every ancestor (D2); one branch per repository (D6); checks inside the sync, not a hook (D4); a sha-only artifact and a shared catalogue (D7, D8); slice 2 against plan 069's files; the actor in a shared catalogue (D8); C0 fields approved by any developer (D11). All folded in; review 1/1 for the design. |
| 2026-12-02 | Slice 1 done. `tools/index/build.mjs` (9 tests, red first) generates a folder's index between markers and checks curated ones for coverage; `check.mjs` gained the `index` check (1 test, red first), and indexes are exempt from the orphan, pointer and duplicate checks. 18 indexes generated (26 in the tree: 8 curated, 18 generated), none over 30 lines; 4 depth warnings (`docs/prd/*/phases/`, 4 hops). Standard text: knowledge-entry §1 and §5, context-loading §3, the depth rule of stores-and-layout. `check.mjs` on the tree: 0 errors, warnings at baseline. Tests: index 9, doc-audit 33, hooks and playbooks 315 pass; 1 failure not from this plan: `start-work-skill.test.mjs` finds no route row for the `product-ticket` playbook (reported, not fixed). |
