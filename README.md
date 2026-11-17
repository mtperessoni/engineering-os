# Engineering OS

**Own the context. Share the knowledge. Rent the intelligence.**

Engineering OS is a personal operating system for AI-assisted software engineering. It keeps rules, playbooks, skills, agent roles and knowledge **once**, in plain Markdown under git, and generates the thin files an AI harness needs to use them. Claude Code is the harness in use today; models and harnesses are interchangeable executors, while the context stays yours.

It exists to fix three recurring problems of agent-driven work:

- **Context bloat.** The same rule restated in many files, and tens of thousands of tokens loaded before the first question. Engineering OS loads only what a task needs, under measured token budgets.
- **Drift.** Copies of skills and rules that silently diverge across projects. Here every fact has one canonical file, and installed copies are generated from it.
- **Unverified claims.** Agents saying "fixed" or "done" without proof. Here every gate needs recorded evidence, and every component earns trust through evals and field runs, not through how good its text reads.

## How it works

### Three stores, split by owner and sharing boundary

| Store | What it holds | Sharing |
|---|---|---|
| **Core** (this repository) | Rules, playbooks, skills, standards, evals, tools and hooks | Shareable; never holds client data |
| **Vault** (private, separate repository) | Per-project maps, learnings, run state and metrics | Private; restricted projects never leave the machine |
| **Project repositories** | Each team's own `AGENTS.md`, `CLAUDE.md`, rules and docs | Owned by their teams |

Projects differ through data, not forks: facts go in the project maps, parameters in project bindings, and method changes at declared extension points. See [ADR-0002](docs/decisions/ADR-0002-three-stores.md) and [stores and layout](docs/architecture/stores-and-layout.md).

### How a task flows

1. **Bootstrap.** The session loads a small bootstrap and the rule pack ([rules/bootstrap.md](rules/bootstrap.md), [rules/core.md](rules/core.md), [rules/delivery.md](rules/delivery.md)); a hook prints the active project and its scope.
2. **Route.** The agent classifies the task, and the owner invokes the matching playbook by name.
3. **Load lazily.** The playbook loads its core first; each phase loads its own references and assets only when it reaches them.
4. **Search, don't browse.** Knowledge is found by plain-text search of the active project's indexes, opening at most a few entries.
5. **Gate on evidence.** The owner approves a decision sheet before any edit, and claims are labelled *confirmed* or *probable*. Run state lives on disk, so it survives compaction and new sessions.
6. **Learn.** At the end of a run, at most three lessons go to the project's Vault inbox for the owner's triage. Lessons that may apply more widely queue for promotion; they never jump scope on their own.

The full picture is on one page: [docs/architecture/overview.md](docs/architecture/overview.md).

## Features

### Playbooks

Playbooks are multi-phase agent skills for the real kinds of engineering work. Each one is invoked by name, stops for the owner at defined gates, and never pushes, comments or approves without an explicit answer.

| Playbook | What it does |
|---|---|
| [`/bug-resolution`](playbooks/bug-resolution/SKILL.md) | Reproduces a reported defect with a failing test first (e2e or a forced API failure), diagnoses from it, and stops for a go-ahead before any fix and before any push, PR or ticket comment. |
| [`/feature-development`](playbooks/feature-development/SKILL.md) | A light skill: reads the ticket and its comments, stops at a complete plan, builds with tests, reviews up to 3 rounds, waits for the owner's ok, runs every test and ships on the owner's answer. It asks on any doubt. |
| [`/pr-review`](playbooks/pr-review/SKILL.md) | Reviews a teammate's pull request at pinned SHAs through core and project lenses, refutes every serious finding, and drafts comments the owner posts item by item. |
| [`/pr-feedback`](playbooks/pr-feedback/SKILL.md) | A light skill: decides per review comment on the owner's own PR whether it makes sense, fixes or answers it with evidence, then pushes, replies and resolves. |
| [`/doc-audit`](playbooks/doc-audit/SKILL.md) | Audits documentation, rules and skill bundles with a mechanical checker plus judgment checks, and fixes only what the owner approves. |
| [`/ticket-tester`](playbooks/ticket-tester/SKILL.md) | Tests an implemented ticket read-only: builds it, runs every check, proves each acceptance criterion by e2e or API calls, compares the screens with the design, and ends with a verdict the owner can post on the ticket. |
| [`/alert-resolution`](playbooks/alert-resolution/SKILL.md) | The entry point for cockpit alerts and what sessions leave behind: scans them, solves what has proof (stops orphans, records dead processes, removes worktrees on a yes), investigates what no process covers, and hands one short list. |
| [`/housekeeping`](playbooks/housekeeping/SKILL.md) | Maps old session transcripts and leftovers, proves each safe to delete (old, digested, not live, cited by nothing), and deletes only what the owner approves; the Vault's record of work is never a candidate. |
| [`/product`](playbooks/product/SKILL.md) | The entry point for a new product: takes the owner's narration, organizes it into PRDs (only the first release), designs it as TRDs and ADRs, then plans and builds it with parallel executors. Its documents go to the project's own repository, and a later session resumes from them. |
| [`/product-html`](playbooks/product-html/SKILL.md) | A light skill, on request only: renders the product's PRDs as self-contained web pages (one per PRD plus a hub) into an ignored `.product-view/` folder, and says which pages are stale. It never edits a document. |

Shared contracts (run state, outward actions, host adapters for GitHub and Bitbucket, definition of done) live in [playbooks/_shared/](playbooks/_shared/).

### Rule pack

Rules are one line each (`ID: sentence`), grouped into an always-loaded core and delivery rules. Among them: scope approval before edits (R-SCOPE-01), evidence for every claim (R-EVID-01), no outward action without an explicit request (R-OUT-01), test-first (R-TEST-01) and a single source of truth (R-SSOT-01). Each rule's trigger, override class and enforcement are listed in [rules/index.md](rules/index.md).

### Guardrails in git hooks

With `core.hooksPath` set to [hooks/](hooks/), every commit to Core passes:

- **Secret scanning** with gitleaks;
- **A client-term check** ([tools/hooks/term-check.mjs](tools/hooks/term-check.mjs)), so that no client or project name reaches Core;
- **Mechanical document checks** ([tools/doc-audit/check.mjs](tools/doc-audit/check.mjs)) on staged Markdown: dead links and anchors, unknown rule IDs, missing paths, machine paths, skill frontmatter and size.

After a commit or merge on `main` that touches `playbooks/`, the post-commit and post-merge hooks reinstall the committed playbooks into the user's skills folder ([tools/hooks/install-playbooks.mjs](tools/hooks/install-playbooks.mjs)), so installed copies never drift from the source.

### Evals and evidence-gated maturity

A component exists only when a baseline without it fails, and it moves from draft to validated through replays and field runs ([ADR-0010](docs/decisions/ADR-0010-evidence-gated-maturity.md)). [evals/](evals/) holds the fixtures (a small UI, API and Playwright app, and a documentation sample) with per-case graders. The method is in [docs/standards/evaluation.md](docs/standards/evaluation.md).

### Tools

Small, dependency-free Node scripts, each with an offline unit test beside it:

| Tool | Purpose |
|---|---|
| [tools/which-lite.mjs](tools/which-lite.mjs) | Resolves the active project and prints only that project's Vault and scope paths |
| [tools/install-skill.mjs](tools/install-skill.mjs) | Installs a Core playbook into a skills folder, adding install-time frontmatter and a source hash for drift detection |
| [tools/vault-sync.mjs](tools/vault-sync.mjs) | The Vault's single writer: stages given paths, commits and pushes under a lock |
| [tools/run-state/](tools/run-state/) | The run ledger, usage-case and KPI tracking for playbook runs, and `audit.mjs`, one read-only pass over every run folder |
| [tools/doc-audit/](tools/doc-audit/) | The mechanical document checker behind `/doc-audit` and the pre-commit hook |
| [tools/product-html/](tools/product-html/) | The renderer behind `/product-html`: reads the target repository's `docs/product/` and writes one self-contained HTML page per PRD plus a hub, with a staleness check |
| [tools/baseline/](tools/baseline/) | Session baselines, usage, inventory and worktree measurements |

## Quick start

Requirements: Node 24, git and [gitleaks](https://github.com/gitleaks/gitleaks) on the PATH.

```sh
git clone https://github.com/mtperessoni/engineering-os.git
cd engineering-os
git config core.hooksPath hooks          # enable the secret, term and document checks
node tools/cockpit/vscode-bridge/install.mjs   # connect the cockpit to VS Code (the hooks keep it current)
node tools/doc-audit/check.mjs --list-checks
node --test "tools/**/*.test.mjs"        # run the offline unit tests
```

Then import the rule pack from your user-level `CLAUDE.md` (one `@` import per file in [rules/](rules/)), point the resolver at your Vault through the git-ignored `local/vault.path` or the `EOS_VAULT` variable, register each project with its account context and credentials ([docs/guides/configure-projects.md](docs/guides/configure-projects.md), checked by `node tools/config-check.mjs`), and invoke a playbook by name in Claude Code, for example `/bug-resolution ABC-123`.

## Repository layout

| Path | Contents |
|---|---|
| [rules/](rules/) | The rule pack and its index |
| [playbooks/](playbooks/) | The playbooks and their shared contracts |
| [docs/](docs/) | Architecture, decisions (ADRs), designs, standards, research and roadmap |
| [evals/](evals/) | Eval fixtures, cases and graders |
| [tools/](tools/) | Node scripts and their tests |
| [hooks/](hooks/) | Git hooks for Core |
| [changes/](changes/) | One folder per planned change: plan, log, audits and status |

## Read more

1. [docs/architecture/overview.md](docs/architecture/overview.md): the whole idea on one page.
2. [docs/INDEX.md](docs/INDEX.md): the router. Find your question, open one file. Terms are in [docs/glossary.md](docs/glossary.md).
3. [docs/decisions/INDEX.md](docs/decisions/INDEX.md): why each decision was made.
4. [docs/roadmap/INDEX.md](docs/roadmap/INDEX.md): phases, effort, cost and the open decisions.

## Status

Phase 0, the walking skeleton, is built; its exit criteria are tracked in [changes/001-phase-0/plan.md](changes/001-phase-0/plan.md). The playbooks are on v0.4 ([changes/004-playbooks-v0.4/](changes/004-playbooks-v0.4/)), and later work is planned in [changes/](changes/) and the [roadmap](docs/roadmap/INDEX.md), which is canonical for effort and cost.

## Confidentiality

Client and project names never appear in Core. Material that named them lives in the private Vault, and Core cites it as plain-text references, never as links. The term check in the pre-commit hook enforces this.

## Language

Every artifact follows R-LANG-01: English, whatever language the conversation is in.
