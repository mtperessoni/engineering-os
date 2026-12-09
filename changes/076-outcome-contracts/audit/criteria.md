# Audit criteria: outcome-contract playbooks (2026 practice)

Source of the standard: research of Anthropic engineers (Boris Cherny, Cat Wu, Thariq Shihipar, Lance Martin), Anthropic engineering posts (building effective agents, context engineering, skill best practices, Claude Code best practices, harness design, demystifying evals) and practitioners (Willison, Hashimoto, Ronacher, Huntley, HumanLayer, Böckeler, OpenAI harness engineering, Thoughtworks Radar "agent instruction bloat").

Consensus: state the goal, the verifiable done criteria, the hard limits (enforced by tools/hooks/permissions, not prose), the known gotchas with their reason, and the few owner stops. Leave the path (order, subagent topology, how to investigate, record format, wording) to the model. Verification is the highest-return investment. Grade outcomes, not the path. Instruction files short, each line earned by an observed failure; aggressive MUST/NEVER wording makes the model over-apply rules. Scaffolding is re-tested and removed as models improve. The plan review is the highest-leverage human checkpoint; process depth scales with risk (a two-line change must not pay a feature-sized ceremony).

## The five pieces every playbook core must have
1. Goal and why: where to arrive and why, in the first lines.
2. Done when: checks the agent runs itself and the evidence each leaves.
3. Hard limits: what must never happen; for each, the tool/hook/permission/check that enforces it, or "prose only".
4. Gotchas: facts the model cannot know and lessons paid for, each with its reason; not as mandatory steps.
5. Stops: where the owner decides (target: the plan/go-ahead and the ship), and what scales the depth.

## Proof bars the owner calls extremely important (must be kept and strengthened, never loosened)
- P-AC: every acceptance criterion of the ticket is satisfied by the code, proven at the shipping HEAD with evidence (test, e2e, or recorded manual check), 100%, no row left probable without being listed.
- P-DESIGN: for front-end work, the built UI matches the design source (Figma or whichever design tool the project or ticket uses), compared by values (spacing, size, colour, radius, type) and structure, on the touched screens and states.
- P-REGRESSION: the change introduces no new bug or regression: regression test red at base then green, related tests, touched-flow e2e, lint/types, full suite at the shipping HEAD against a baseline, independent review.

## What to look for
- Over-prescription: fixed step order, fixed counts/caps, prescribed subagent topology or model per step, record/ledger ceremony, fill-in templates with answer grammar, evidence-ID catalogues, micro-tactics of context use, repeated restatements of rules, contradictions, aggressive tone.
- Words a run must read before real work (SKILL.md plus everything read at entry).
- For each proof bar: where it is stated, whether it is in the done criteria, how it is enforced (script/check name), gaps (missing state, missing route, e.g. design tool other than Figma, no design link, back-end only).
