# Harness adapters

> Load this when you build or debug how Claude Code reaches the canonical stores. Only Claude Code is in use. The columns for Codex, Cursor, Gemini CLI, Copilot and OpenCode are kept in [the archived copy](../archive/architecture/adapters.md). Everything here is **generated** by `eos sync` from Core and Vault; nothing here is canonical content.

## 1. Strategy
- **Skills and playbooks are spec-only Agent Skills folders**; custom data lives under `metadata` as strings. The generator copies them into the harness's discovery path and emits agent and rule files from neutral sources.
- **The global bootstrap is thin.** `~/.claude/CLAUDE.md` is only a few `@` imports of the Core rule files (R2-D2 in [../decisions/ADR-0012-plan-decisions.md](../decisions/ADR-0012-plan-decisions.md)). Written by hand in Phase 0; from Phase 1 `eos sync` writes it and lists it in the manifest. No hash header, because it holds no generated content.
- **AGENTS.md is the portable always-on file of a solo project.** `eos init` generates it small, and Claude Code gets a stub `CLAUDE.md` importing it (`@AGENTS.md`), because Claude reads AGENTS.md only when no CLAUDE.md exists. Team repos keep their own files.
- **A manifest of written files.** `eos sync` records what it wrote, where, and from which source hash; `eos doctor` diffs it against disk and reports stray, stale and hand-edited files.
- **Copies by default, links where verified.** Generated copies carry a source hash (a header comment, or `metadata.eos-source-sha256` in a `SKILL.md`, which must begin with its frontmatter). Links are enabled only after ADP-02 passes.

## 2. What Claude Code receives
| Concern | Claude Code |
|---|---|
| Global bootstrap (L0) | `~/.claude/CLAUDE.md`, an `@`-import file |
| Project bootstrap | Team-owned; for solo repos `AGENTS.md` plus a `CLAUDE.md` stub from `eos init` |
| Skills | Global (profile `core`) in `~/.claude/skills/<name>`; project skills in `<repo>/.claude/skills/<name>` |
| Path-scoped rules | `.claude/rules/*.md` with `paths:` |
| Agents | `.claude/agents/<name>.md` (model, tools, `skills:` preload) |
| Session-start context | `SessionStart` hook: `eos doctor --quick` plus the active project line |
| Guardrails | `PreToolUse` hook plus `permissions.deny` |
| Auto memory | Machine-local in `~/.claude/projects/<proj>/memory/`, never synced through the Vault; the weekly triage reads it as an inbox (R4-D12). Only if slice 2.7 is built: `autoMemoryDirectory` points a repository's worktrees at one folder |
| Headless (evals) | [../standards/evaluation/formats-and-runner.md §3](../standards/evaluation/formats-and-runner.md) |

Personal project skills and agents are written into the project's harness folders but listed in `.git/info/exclude` (local, never committed). `eos lint` fails a sync that would shadow a team skill of the same name. Every new worktree needs `eos sync --project`.

## 3. Known risks and the adapter tests that settle them
| ID | Risk | Test (run in the slice that first needs it; see [../roadmap/INDEX.md](../roadmap/INDEX.md)) | Fallback |
|---|---|---|---|
| ADP-02 | Junctions/symlinks not followed on Windows | Create a junction skill and check it is listed and activated | Generated copies (default) |
| ADP-03 | Extra working directories multiply skill listings (≈ 600 duplicated entries seen with many worktrees) | Count listing entries with and without `--add-dir` worktrees | Open the worktree as its own session |
| ADP-04 | Claude truncates each listing entry at 1,536 chars | Description lint; LL-07 measures the listing | Profiles keep the OS-installed set within the L1 budget ([context-loading.md §1](context-loading.md#1-loading-tiers-and-budgets)) |
| ADP-05 | SessionStart text phrased as instructions can trip injection defences | Keep hook output factual ("Active project: …; 2 stale adapters") | Move instructions to the bootstrap file |
| ADP-06 | Headless runs load user config and contaminate eval baselines | Run evals with an isolated config dir | Dedicated eval user profile |
| ADP-07 | Only if slice 2.7 is built: worktrees get separate memory folders | Write a memory entry in two worktree sessions and check both land in the one folder | Leave memory per worktree; the weekly triage reads every folder |
| ADP-08 | Claude Code's Grep skips git-ignored files, so a local-only project's Vault paths can be silently unsearchable | In slice 0.1c and after any change to the Vault's ignore files: a seeded local-only entry is found by Grep rooted at its scope directory, and not from another project's scope | The Vault `.ignore` file re-includes the project-keyed paths; searches are rooted at the scope directories ([stores-and-layout](stores-and-layout.md#vault-remote-and-the-project-boundary) rule 5) |
