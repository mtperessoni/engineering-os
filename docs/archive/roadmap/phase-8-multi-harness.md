# Phase 8 — Multi-harness (trigger-gated)

> Load when the trigger below fires, or to run the cross-model review experiment. Until then, portability is guaranteed by format (spec-only skills; adapters generated once a second harness exists), not by built adapters. Design: [../architecture/adapters.md](../architecture/adapters.md). Decision IDs: [ADR-0012](../decisions/ADR-0012-plan-decisions.md).

**Trigger (canonical definition):** Codex, Cursor or another harness is used for real work in ≥ 3 sessions per week for 2 consecutive weeks, or the owner asks for cross-model review. · **Size:** M · **Depends on:** Phase 4 · **Estimate:** 660 min (11 h), not in the committed total · **Run tokens:** ≤ 26.4M at the caps

| Slice | What | Min | Run tokens | Acceptance items (checks) | Done when (predicate) |
|---|---|---|---|---|---|
| 8.1a Codex adapter | `~/.codex/AGENTS.md`, `~/.agents/skills`, `.codex/agents/*.toml`, SessionStart and PreToolUse hooks, emitted by `eos sync`. | 120 | — | 1. Generated only. 2. Hooks carry the owner's yes ([R-SAFE-01](../../../rules/index.md)). | ADP-02, ADP-04 and ADP-06 pass in Codex |
| 8.1b Codex driver and LL suite | A `codex exec --json` driver in `eos eval`. | 90 | ≤ 4.1M | 1. Same result-record format. 2. Caps apply; LL cases are gate cases and run 3 trials (R2-D10). | Every case of the LL suite ([../architecture/context-loading.md](../architecture/context-loading.md) §7) passes 3 of 3 in Codex |
| 8.2a Cursor adapter | `sessionStart` hook bootstrap, `.cursor/agents`, `.mdc` path rules. | 120 | — | 1. Generated only. 2. ADP-01 resolved. | A Cursor session lists each skill once (no duplicate listings) |
| 8.2b Cursor driver and LL suite | A headless driver for Cursor. | 90 | ≤ 4.1M | Cases a headless run cannot load are marked `not-applicable-headless` with a reproduction note; the others run 3 trials (R2-D10). | Zero LL cases fail in Cursor; every non-passing case is marked `not-applicable-headless` with its note |
| 8.3 Link strategy | Settle ADP-01 and ADP-02 on Windows across the harnesses; choose copies or links per harness. | 60 | — | Decision recorded as an ADR. | `eos sync` uses the chosen strategy and `eos doctor` is clean |
| 8.4a Second-vendor reviewer | An optional second-vendor `reviewer` inside `code-review`. | 90 | ≤ 0.2M | Same finding format. | It runs on one fixture PR and returns findings in the format |
| 8.4b Cross-model comparison | Compare on the Phase 4 replay set: recall, precision and cost per vendor and for the pair; the recorded 4.3b arm is reused, so only the second vendor and the pair run. | 90 | ≤ 18M | Records in Vault `metrics/evals/`. | The report is recorded and the owner's decision on pairing is recorded |

**Exit criteria (all true):** the triggering harness passes the ADP tests and the LL suite; the link strategy ADR is applied.
