<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-mark-dark.svg">
    <img src="docs/assets/logo-mark-light.svg" width="112" alt="Engineering OS logo: three stacked layers under a check mark">
  </picture>
</p>

<h1 align="center">Engineering OS</h1>

<p align="center"><strong>Own the context. Share the knowledge. Rent the intelligence.</strong></p>

<p align="center">
  A harness kit for AI-assisted software engineering: rules, playbooks, run records and project knowledge as plain Markdown under git, with proof gates and a loop that turns what real runs show into reviewed changes.
</p>

<p align="center">
  <a href="#why">Why</a> ·
  <a href="#the-four-ideas">Ideas</a> ·
  <a href="#playbooks">Playbooks</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#status">Status</a> ·
  <a href="docs/concepts/INDEX.md">Concepts</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

---

Engineering OS keeps what an AI coding agent needs to work well (rules, playbooks, skills, agent roles and knowledge) **once**, in plain Markdown, and generates the thin files a harness needs to use it. [Claude Code](https://claude.com/claude-code) is the harness in use today. The system is built so that your context outlives any one model; Claude Code is the only harness supported today.

## Why

Agent-driven engineering fails in three recurring ways. Each one has a mechanism here:

| Problem | What goes wrong | What Engineering OS does |
|---|---|---|
| **Context bloat** | The same rule restated in many files, and tens of thousands of tokens loaded before the first question | Loads only what a step needs, in five tiers with token budgets (the always-loaded ones are checked by tests) |
| **Drift** | Copies of skills and rules silently diverge across projects | One canonical file per fact; installed copies are generated and hash-checked |
| **Unverified claims** | An agent says "fixed" or "done" with nothing behind it | Every gate needs recorded evidence; claims are labelled confirmed or probable; components earn trust through evals and field runs |

## The four ideas

| | Idea | In one line | Read |
|---|---|---|---|
| 1 | **The harness** | The system configures the agent runtime: lazy loading, guard hooks, a main thread with subagents for noisy phases, a plugin for teams | [Harness](docs/concepts/harness.md) |
| 2 | **Artifacts** | Each run leaves typed files (a decision sheet, a ledger, evidence, a report, a run note) that the owner, the next session and the audits can check | [Artifacts](docs/concepts/artifacts.md) |
| 3 | **Self-improvement** | Audits of real runs, a kit retro, a practice watch and an eval gate turn failures into changes, and a person approves each change to a playbook or rule | [Self-improvement](docs/concepts/self-improvement.md) |
| 4 | **Methodology** | Scope first, test first, three proof bars, independent review, no outward action without a request | [Methodology](docs/concepts/methodology.md) |

The whole system on one page: [docs/architecture/overview.md](docs/architecture/overview.md).

## How a task flows

```
  you ── invoke a playbook ──► decision sheet ── you approve ──► work in slices ──► independent review
                                  (scope, plan,                   (test first, evidence     (fix Critical and High,
                                   "Done when")                    in a run ledger)           capped rounds)
                                                                                                  │
   run note, audits and evals ◄── report: each "Done when" item met or not, with evidence ◄───────┘
        │
        └──► a proposed change to a playbook or rule ── you approve ──► the next run starts better
```

1. **Bootstrap.** The session loads a small bootstrap and the rule pack ([bootstrap](rules/bootstrap.md), [core](rules/core.md), [delivery](rules/delivery.md)); a hook prints the active project and its scope.
2. **Route.** You invoke the matching playbook by name.
3. **Load lazily.** The playbook loads its core first; each phase loads its own references only when it reaches them.
4. **Search, don't browse.** Knowledge is found by searching the active project's indexes and opening a few entries.
5. **Gate on evidence.** You approve a sheet before any edit; run state lives on disk and survives compaction and new sessions.
6. **Learn.** The run writes a note; audits read many runs; changes pass evals and your approval.

## Three stores

| Store | What it holds | Sharing |
|---|---|---|
| **Core** (this repository) | Rules, playbooks, skills, standards, evals, tools and hooks | Shareable; meant to hold no client data |
| **Vault** (a separate, private repository) | Per-project maps, learnings, run records and metrics | Private |
| **Project repositories** | Each team's own `AGENTS.md`, `CLAUDE.md`, rules and docs | Owned by their teams |

Projects differ through data, not forks: facts go in project maps, parameters in bindings, and method changes at declared extension points. See [ADR-0002](docs/decisions/ADR-0002-three-stores.md) and [stores and layout](docs/architecture/stores-and-layout.md).

## Playbooks

Playbooks are multi-phase agent skills for the real kinds of engineering work. Each is invoked by name, stops for you at defined gates, and never pushes, comments or approves without an explicit answer.

| Playbook | What it does |
|---|---|
| [`/start-work`](playbooks/start-work/SKILL.md) | Starts from a ticket, PR, plan or plain text when no playbook is named, shows where the work stands and hands it on |
| [`/bug-resolution`](playbooks/bug-resolution/SKILL.md) | Reproduces a reported defect with a failing test first, diagnoses from it, and stops for a go-ahead before any fix; a push, PR or ticket comment runs only on your answer |
| [`/feature-development`](playbooks/feature-development/SKILL.md) | Reads the ticket and its comments, stops at a complete plan, builds with tests, reviews up to 3 rounds, runs every test and ships on your answer |
| [`/pr-review`](playbooks/pr-review/SKILL.md) | Reviews a teammate's pull request at pinned SHAs, refutes every serious finding, and drafts comments, each posted only on your answer to that item |
| [`/pr-feedback`](playbooks/pr-feedback/SKILL.md) | Decides per review comment on your own PR whether it makes sense, fixes or answers it with evidence, then pushes, replies and resolves |
| [`/ticket-tester`](playbooks/ticket-tester/SKILL.md) | Tests an implemented ticket read-only: proves each acceptance criterion, compares screens with the design, ends with a verdict |
| [`/product`](playbooks/product/SKILL.md) | Takes your narration of a new product, organizes it into PRDs, designs it as TRDs and ADRs, then plans and builds it with parallel executors |
| [`/product-ticket`](playbooks/product-ticket/SKILL.md) | Drafts one tracker-ready ticket, story or bug, published on your yes |
| [`/product-html`](playbooks/product-html/SKILL.md) | On request, renders a product's PRDs as self-contained web pages and says which are stale |
| [`/e2e-kit`](playbooks/e2e-kit/SKILL.md) | Builds, refreshes or checks a project's reusable end-to-end kit (logins, areas, test data, spec catalog) |
| [`/doc-audit`](playbooks/doc-audit/SKILL.md) | Audits documentation, rules and skill bundles with a mechanical checker plus judgment checks, and fixes only what you approve |
| [`/run-audit`](playbooks/run-audit/SKILL.md) | Reads the runs of a period and returns a findings sheet with cost, failures and a proposed test per finding |
| [`/alert-resolution`](playbooks/alert-resolution/SKILL.md) | Scans cockpit alerts and what sessions leave behind, solves what has proof and hands one short list |
| [`/housekeeping`](playbooks/housekeeping/SKILL.md) | Maps old transcripts and leftovers, proves each safe to delete and deletes only what you approve |
| [`/cron`](playbooks/cron/SKILL.md) | Schedules, lists, pauses and runs a project's recurring jobs, which show in the cockpit |

Shared contracts (run state, outward actions, PR-host adapters, definition of done) are in [playbooks/_shared/](playbooks/_shared/). A team install leaves out the four that act on the owner's own machine, Vault or audit trail: `alert-resolution`, `housekeeping`, `cron` and `run-audit` ([plugin](plugin/README.md)).

## Rules, guards and evals

- **Rule pack.** One line per rule (`ID: sentence`), in an always-loaded core and a set of delivery rules; trigger, override class and enforcement are in [rules/index.md](rules/index.md). Examples: scope approval before edits (R-SCOPE-01), evidence for every claim (R-EVID-01), no outward action without a request (R-OUT-01).
- **Guards.** With `core.hooksPath` set to [hooks/](hooks/), every commit to Core passes a secret scan (gitleaks), a client-term check and mechanical document checks. Hooks for the agent block dangerous git commands in a shared tree and keep work contexts on their own accounts ([harness](docs/concepts/harness.md#guards-that-make-rules-mechanical)).
- **Evals.** A component exists only when a baseline without it fails, and it moves from `draft` toward `production` through replays and field runs ([ADR-0010](docs/decisions/ADR-0010-evidence-gated-maturity.md)). Fixtures and graders are in [evals/](evals/); the method is [docs/standards/evaluation.md](docs/standards/evaluation.md).

## Tools

Small, dependency-free Node scripts, most with an offline unit test beside them.

| Tool | Purpose |
|---|---|
| [tools/which-lite.mjs](tools/which-lite.mjs) | Resolves the active project and prints only that project's paths |
| [tools/run-state/](tools/run-state/) | The run ledger, KPI tracking and `audit.mjs`, one read-only pass over every run folder |
| [tools/run-log/](tools/run-log/) | Run notes and the history printed at the start of a ticket, PR or plan |
| [tools/doc-audit/](tools/doc-audit/) | The mechanical document checker behind `/doc-audit` and the pre-commit hook |
| [tools/install-skill.mjs](tools/install-skill.mjs) | Installs a playbook into a skills folder with a source hash for drift detection |
| [tools/plugin/](tools/plugin/) and [tools/install/](tools/install/) | Build the Claude Code plugin and the repository install for a team |
| [tools/cockpit/](tools/cockpit/README.md) | A local web page showing live sessions, alerts and run state |
| [tools/product-html/](tools/product-html/) | The renderer behind `/product-html` |
| [tools/baseline/](tools/baseline/) | Session baselines, usage and worktree measurements |

## Quick start

Requirements: Node 24, git, and [gitleaks](https://github.com/gitleaks/gitleaks) on the PATH. Developed and used on Windows with Git Bash; macOS and Linux are untested.

### Look around and run the checks

```sh
git clone https://github.com/mtperessoni/engineering-os.git
cd engineering-os
node tools/doc-audit/check.mjs --no-terms --list-checks
node --test "tools/**/*.test.mjs"        # offline unit tests; no Vault needed
```

### Use it with Claude Code

Setup follows the maintainer's own layout today, so treat these steps as a map rather than a one-command install:

1. **Rules.** Import the three always-loaded files from your user-level `CLAUDE.md`: [bootstrap](rules/bootstrap.md), [core](rules/core.md) and [delivery](rules/delivery.md). Do not import `rules/index.md`; it is a reference, never loaded.
2. **Playbooks.** Install each as a skill, for example `node tools/install-skill.mjs --src playbooks/bug-resolution --target ~/.claude/skills/bug-resolution` (it also copies the shared contracts and records a source hash for drift detection).
3. **Guards.** Run `node tools/hooks/install-hooks.mjs` from this checkout to register the shell guard and the tier check in your Claude profile's `settings.json` (it keeps the previous file as a backup; `--check` writes nothing).
4. **Vault and projects.** Point the resolver at your private Vault through the git-ignored `local/vault.path` or the `EOS_VAULT` variable, then register each project with its account context ([configure projects](docs/guides/configure-projects.md), checked by `node tools/config-check.mjs`).
5. **Run a playbook** by name in Claude Code, for example `/bug-resolution ABC-123`.

For a team, build the plugin or the repository install instead: [plugin](plugin/README.md) and [install in a repository](docs/guides/install-in-a-repository.md).

### Maintainers: Core's own commit hooks

`git config core.hooksPath hooks` enables the secret scan, the client-term check and the document checks on every commit. It also turns on two side effects: after a commit or merge on `main` that touches `playbooks/`, the post-commit and post-merge hooks reinstall the playbooks into `~/.claude/skills`, and the cockpit's VS Code bridge is installed. The term check reads a private list from the maintainer's Vault and fails closed without one, so it is not meant for outside contributors ([CONTRIBUTING.md](CONTRIBUTING.md)).

## Repository layout

| Path | Contents |
|---|---|
| [rules/](rules/) | The rule pack and its index |
| [playbooks/](playbooks/) | The playbooks and their shared contracts |
| [agents/](agents/) | The three subagent roles: executor, investigator, reviewer |
| [docs/](docs/) | Concepts, architecture, decisions (ADRs), standards, research and roadmap |
| [evals/](evals/) | Eval fixtures, cases and graders |
| [tools/](tools/) | Node scripts and their tests |
| [hooks/](hooks/) | Git hooks for Core |
| [plugin/](plugin/) | The team plugin's version, changelog and release rules |
| [changes/](changes/) | One folder per planned change: plan, log, audits and status |

## Read more

1. [docs/concepts/INDEX.md](docs/concepts/INDEX.md): the four ideas, in four short pages.
2. [docs/architecture/overview.md](docs/architecture/overview.md): the whole system on one page.
3. [docs/INDEX.md](docs/INDEX.md): the router; find your question, open one file. Terms are in the [glossary](docs/glossary.md).
4. [docs/decisions/INDEX.md](docs/decisions/INDEX.md): why each decision was made.
5. [docs/roadmap/INDEX.md](docs/roadmap/INDEX.md): phases, effort and open decisions.

## Status

Early and in daily use by one maintainer. Every playbook is at maturity `draft`, which means it has not yet passed the eval and field-run bar of [ADR-0010](docs/decisions/ADR-0010-evidence-gated-maturity.md); the project says so rather than claiming otherwise. The plugin is at 0.1.0, unreleased ([changelog](plugin/CHANGELOG.md)). Later work is planned in [changes/](changes/) and the [roadmap](docs/roadmap/INDEX.md).

Expect rough edges around setup: much of the tooling assumes the owner's own Vault layout, and the docs for a first outside install are still being written.

## Contributing and security

Issues and proposals are welcome; read [CONTRIBUTING.md](CONTRIBUTING.md) first, since rules, standards and safety nets change only through a maintainer-approved proposal. Report vulnerabilities as described in [SECURITY.md](SECURITY.md), and follow the [code of conduct](CODE_OF_CONDUCT.md).

## Confidentiality

Core is meant to hold no client or project data. A pre-commit term check enforces a registered list of names, and run records, learnings and project maps go to the private Vault, which Core cites as plain-text references, never as links.

## Language

Every artifact is written in English ([R-LANG-01](rules/core.md)), whatever language the conversation is in.

## License

No license has been added yet. Until one is, all rights are reserved.
