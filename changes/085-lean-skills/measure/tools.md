# Plan 085 S8: tool usage, 2026-12-11

Read when: the owner picks which tools to retire (decision D7).

Method: 3,236 session transcripts of the last 30 days, searched for a shell command that names each script (the first 300 characters of each command, so counts are a minimum), plus every importer across `tools/`, `hooks/`, `playbooks/`, `.claude/`, `agents/`, `plugin/`, `rules/` and `evals/`, and the registered hooks. Of 160 scripts, most are used directly or imported by a used one (the cockpit's modules through `cockpit/serve`).

## Unused: not called, not imported, not named by a playbook or a registered hook

| Script | Evidence |
|---|---|
| `tools/hooks/route-hint.mjs` | a prompt hook installed nowhere; 0 calls |
| `tools/hooks/session-title.mjs` | the same; 0 calls |
| `tools/hooks/session-context.mjs` | not installed; 2 manual runs |
| `tools/vault/scratch.mjs` | tests only |
| `tools/cockpit/dev/layout.e2e.mjs` | named only in the cockpit README |
| `tools/cockpit/dev/live-check.mjs` | a test and a README mention only |
| `tools/diet/backup.mjs`, `tools/diet/memory-archive.mjs` | named only in the text `diet/proposal.mjs` prints (probable: check whether that restore path is still wanted) |

## Almost unused: 1 or 2 calls and no other caller

`tools/bootstrap/bootstrap.mjs`, `tools/cockpit/follow.mjs`, `tools/cockpit/contract.mjs` (types only), `tools/cockpit/dev/compose.e2e.mjs`, `tools/cockpit/dev/ticket.e2e.mjs`, `tools/diet/worktrees.mjs`, `tools/playbooks/tool-terms.mjs`, `tools/run-state/derive.mjs`.

## Decision

The owner picks what to retire (D7). Nothing was removed in plan 085.
