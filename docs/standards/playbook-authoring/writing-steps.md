# Writing playbook steps

> Load this when you write, rewrite or review a step of a playbook or a phase file. What the playbook says at all is decided first by [outcome-contract.md](outcome-contract.md); this part says how to word the steps that remain. The one mechanical rule, no product tool names or harness syntax in a canonical file, is LC-13 ([eval-types §1](../evaluation/eval-types.md#1-static-checks-layer-1-eos-lint)).

## 1. What a step is for

A step describes one piece of work the run may need: its intent, the result it leaves, and the reason it matters. It is reference for the model, not an order of execution. The model chooses the order the evidence allows, skips a step whose result already exists, and says in its report why it departed from a default.

Write an open-field step as:
- **Intent:** the observable result, in one sentence ("a test that fails at the base for the reported reason").
- **Why:** the reason, so the model can handle the case nobody listed.
- **How (optional):** a default method, or a gotcha with its origin, only when the model would not find it alone.

## 2. Narrow-bridge steps

A step that is outward (push, PR, tracker or chat write, publish), destructive, or not safely repeatable (commit, migration, file move, external write) is written exactly ([outcome-contract §3](outcome-contract.md#3-freedom-follows-fragility)):
- its title ends with `· outward` when it leaves the machine;
- it names the tool or command that does it, and the owner's answer it needs;
- it has a **Re-entry** line: the check that tells a resumed run the effect already happened, so it is never done twice.

## 3. What a phase reads

The phase table of `SKILL.md` has a "Read on entry" column, and `tools/playbooks/phase.mjs` prints those files in one call when the phase starts ([efficiency EFF-01](efficiency.md#what-it-keeps-in-context)). A file read only on a branch is linked from the step that needs it, with its condition ("read `references/host-x.md` when the host is X"). Each reference opens with when to read it ([context-loading §1](../../architecture/context-loading.md#1-loading-tiers-and-budgets)). Rules are cited by ID, never restated ([R-SSOT-01]).

## 4. What not to write

- A fixed count of steps per phase, a step numbering the model must follow, or a field template every step fills.
- A record the tools already derive (time, SHA, model, command) or a ledger line per step beyond the gate evidence ([R-ART-02]).
- Emphasis in place of a reason ([outcome-contract §5](outcome-contract.md#5-wording)).

[R-SSOT-01]: ../../../rules/core.md
[R-ART-02]: ../../../rules/core.md
