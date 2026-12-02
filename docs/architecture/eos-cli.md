# The eos CLI — the one command list

> Load this when you need what an `eos` command does; which slice builds it is in [../roadmap/INDEX.md](../roadmap/INDEX.md#cli-commands-and-the-slice-that-builds-them).

## The `eos` CLI — the one command list
Every command exists only because a roadmap acceptance item needs it. This table says what each command does. Which slice builds it is listed once, in [../roadmap/INDEX.md §CLI commands](../roadmap/INDEX.md#cli-commands-and-the-slice-that-builds-them). Other documents link to these two tables instead of listing commands.

| Command | Does |
|---|---|
| `eos sync` | Generates harness bootstrap, skill installs, agent files and rules from canonical sources; writes the manifest; `--harness <name>`, `--project`, `--rollback`, `--mode constitution` |
| `eos which` | Resolves the edited repository to a project ID and prints its scope directories (SessionStart) |
| `eos lint` | Schema, budgets, links, `Load:` targets, duplicates, confidential terms |
| `eos index` | Catalogs, folder and root knowledge indexes, `dist/graph.json` |
| `eos scan` | Weekly session scan: counts patterns across transcripts and writes candidate cards ([knowledge-lifecycle §7](knowledge-lifecycle.md#7-session-scan--counting-patterns-across-sessions)) |
| `eos doctor` | Drift between manifest, generated files and sources (`--quick` at session start) |
| `eos audit` | `git log` of C0/C1 paths since the last reviewed tag |
| `eos spend` | Sums token usage from the session transcript for the progress line |
| `eos eval` | Runs eval suites headless and appends results to the Vault |
| `eos promote --check`, `eos trace` | Promotion check and provenance resolution |
| `eos init` | Bootstrap for solo repos (successor of the ai-kit installer) |
| `eos metrics` | The existing run-metrics extractors, ported: field metrics from archived run states and the generated monthly report |

Struck until a phase needs them: a search command (trigger T1) and a move command.
