# S6a, D3b: does a skill's `model:` (and `effort:`) hold the main thread?

Read on 2026-12-11 from the official Claude Code docs and changelog, fetched the same day. Installed Claude Code: 2.1.326. Each answer is labelled confirmed (the doc text is quoted) or probable.

## Sources

- Skills, frontmatter reference and skill content lifecycle: https://code.claude.com/docs/en/skills
- Model configuration (setting your model, effort, allowlists): https://code.claude.com/docs/en/model-config
- Glossary, "Turn": https://code.claude.com/docs/en/glossary
- Prompt caching, "Switching models": https://code.claude.com/docs/en/prompt-caching
- Subagents, "Choose a model": https://code.claude.com/docs/en/sub-agents
- Changelog: https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md (versions 2.1.80, 2.1.259, 2.1.267 and 2.1.330 below)

## Answers

| # | Question | Answer | Label |
|---|---|---|---|
| 1 | Is `model:` supported for skills? | Yes. Skills frontmatter table: "`model` … Model for the turn when you run this skill with `/name`. Accepts `/model` values, or `inherit` for the active model." 2.1.259 fixed "frontmatter `model:` on custom commands and skills being ignored in interactive sessions". | confirmed |
| 2 | Is `effort:` supported? | Yes, since 2.1.80 ("Added `effort` frontmatter support for skills and slash commands"). Skills table: "`effort` … Effort level for the rest of the current turn. Overrides the session effort level, but not the `CLAUDE_CODE_EFFORT_LEVEL` environment variable." | confirmed |
| 3 | Scope: only the skill's turn, or after the owner's next message? | **Only the turn.** `model` is "Model for the turn"; model-config: "A skill's `effort` applies until the end of the turn it runs in". Glossary: a turn "begins when you send a message and ends when Claude finishes responding". So the owner's next message starts a turn on the session model. | confirmed |
| 4 | Does it apply when Claude, not the owner, starts the skill? | **No.** Skills table: "When Claude runs the skill, the session keeps its model. The same can happen in plan mode, in auto mode, or under model restrictions." A playbook the model loads from a plain request ("resolve <ticket>") never switches. | confirmed |
| 5 | Does it survive compaction? | Moot, because it ends with the turn. Compaction itself runs on the session model: 2.1.330 "Changed skills that Claude runs with a `model` setting, other than `context: fork` skills, to leave subagents, forks, compaction and `/recap` on the session's model". What survives compaction is the skill's text (the first 5,000 tokens, re-attached), not its model. | confirmed for the text and the compaction model; the model after compaction is probable (follows from 3) |
| 6 | Interaction with a session's `/model` | The skill's model overrides the session model for its `/name` turn only, then the session model returns. `/model` is priority 1 of the session model ("During session"), above `--model`, `ANTHROPIC_MODEL`, the `model` setting and `ANTHROPIC_DEFAULT_MODEL`; a saved `/model` choice also reaches subagents that inherit. Under an `availableModels` allowlist that blocks the skill's model, "Claude Code ignores the override … and the skill or command runs on the session model". | confirmed |
| 7 | Interaction with Orca | Orca starts the session, so its default model is one of the startup sources (`--model`, `ANTHROPIC_MODEL` or the `model` setting), which `/model` overrides and the skill overrides for one turn only. How Orca passes the model was not inspected. | probable |
| 8 | Side effect of a per-turn switch | Each model has its own prompt cache: "Switching models recomputes the entire request even when the content is identical." A Sonnet first turn followed by the Opus session means two uncached rebuilds of the context. | confirmed (doc); the cost on our runs is probable |
| 9 | `context: fork` alternative | With `context: fork`, `model` sets the forked subagent's model. That moves the playbook into a background subagent, which cannot hold the owner's stops in the main conversation. Not the main thread, so it does not answer D3. | confirmed (doc); unfit is probable |

## Verdict on D3b

Refuted by the docs, not proved. A playbook's `model:` sets the model only for the turn the owner opens with `/bug-resolution`. It is ignored when Claude loads the skill, in auto mode and in plan mode, and it ends at the owner's next message. A bug run has a median of 6 owner turns (plan 083 baseline), so at best it would hold the intake up to the first stop. The main thread's model stays where D3a puts it: the session's launch model (Orca's default) or a saved `/model`.

## Recommendation

Do not add `model:` or `effort:` to the playbooks now.
- It would not move the main thread off Opus after the first stop.
- It would add a cache rebuild at each model change.
- `eos-main-tier` alerts and `collect.mjs` per-run models would read a mixed run.

D3a (Orca's default model for playbook sessions, or `/model sonnet` saved as the default) is the lever that holds. Recheck the skills page's `model` row on Claude Code updates. The row's wording has changed before (2.1.259, 2.1.330).

## Gap: the interactive proof (owner, about two minutes)

This needs an interactive session, so it was not run here. In a throwaway Orca session launched on Opus:

1. Create `~/.claude/skills/model-probe/SKILL.md` with frontmatter `name: model-probe`, `description: probe`, `model: sonnet`, `effort: low`, and the body "Reply with one word: ok."
2. Type `/model-probe`. The status line should show Sonnet for that reply.
3. Send "ok". Expected: the status line is back on Opus.
4. Type `/compact`, then send "ok" again. Expected: still Opus.
5. Send "use the model-probe skill" (Claude invokes it). Expected: Opus throughout.
6. Read the per-message model from the transcript: `grep -o '"model":"[^"]*"' ~/.claude/projects/<slug>/<session>.jsonl | uniq -c`. Expected: one short `claude-sonnet-*` run between `claude-opus-*` runs.
7. Delete the probe skill.

If step 3 or 4 shows Sonnet, the docs are wrong for this version, and D3b reopens.
