# Writing know-how and narrow-bridge actions

> Load this when you write, rewrite or review a playbook's know-how, a reference, or an action that leaves the machine or cannot be repeated. What the playbook says at all is decided first by [outcome-contract.md](outcome-contract.md); this part says how to word what remains. The one mechanical rule, no product tool names or harness syntax in a canonical file, is LC-13 ([eval-types §1](../evaluation/eval-types.md#1-static-checks-layer-1-eos-lint)).

## 1. What know-how is for

Know-how describes one piece of work the run may need: its intent, the result it leaves, and the reason it matters. It is reference for the model, not an order of execution. The model chooses the order the evidence allows, skips work whose result already exists, and says in its report why it departed from a default.

Write an entry as:
- **Intent:** the observable result, in one sentence ("a test that fails at the base for the reported reason").
- **Why:** the reason, so the model can handle the case nobody listed.
- **How (optional):** a default method, or a gotcha with its origin, only when the model would not find it alone.

No step list is required. A short ordered checklist belongs only where its order carries a validation (a gate that must pass before an irreversible action). Phases, when a playbook has stops or handoffs, are headings; numbered steps are not required.

## 2. Narrow-bridge steps

An action that is outward (push, PR, tracker or chat write, publish), destructive, or not safely repeatable (commit, migration, file move, external write) is written exactly ([outcome-contract §3](outcome-contract.md#3-freedom-follows-fragility)):
- its title ends with `· outward` when it leaves the machine;
- it names the tool or command that does it, and the owner's answer it needs;
- it has a **Re-entry** line: the check that tells a resumed run the effect already happened, so it is never done twice.

## 3. What a run reads

`SKILL.md` names each reference in one know-how line with its condition ("read `references/host-x.md` when the host is X"), because a reference loads only when the model recognises its trigger. Each reference opens with when to read it ([context-loading §1](../../architecture/context-loading.md#1-loading-tiers-and-budgets)). A playbook that keeps phase headings may give a "Read on entry" column, which `tools/playbooks/phase.mjs` prints in one call when the phase starts ([efficiency EFF-01](efficiency.md#what-it-keeps-in-context)). Rules are cited by ID, never restated ([R-SSOT-01]).

## 4. What not to write

- A step list whose order validates nothing, a phase file per phase, a fixed count of steps, a step numbering the model must follow, or a field template every entry fills.
- A record the tools already derive (time, SHA, model, command) or a ledger line per step beyond the gate evidence ([R-ART-02]).
- Emphasis in place of a reason ([outcome-contract §5](outcome-contract.md#5-wording)).

[R-SSOT-01]: ../../../rules/core.md
[R-ART-02]: ../../../rules/core.md
