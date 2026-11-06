# Writing playbook steps

> Load this when you write, rewrite or review a playbook step or a `Load:` line. General instruction-writing is not taught here. The one mechanical rule, no product tool names or harness syntax in a canonical file, is LC-13 ([eval-types §1](../evaluation/eval-types.md#1-static-checks-layer-1-eos-lint)). Gates and decisions have their own blocks ([gates-and-evidence.md](gates-and-evidence.md), [branching-and-exceptions.md](branching-and-exceptions.md)).

## 1. What a step is

The smallest unit a run can complete, record and resume: one action toward one kind of output, with a success predicate an observer can evaluate. Steps are numbered `S<phase>.<n>`; Start steps `S0.<n>`, Finish steps `SF.<n>`. A step with an outward-facing effect (push, PR, ticket write, message, publish) ends its title with `· outward`.

## 2. The step block

```markdown
### S2.3 Adapt each approved breaking change
- Goal: <one sentence: the observable result>
- Load: <targets, see §3>
- Needs: <capability> — fallback: <action> | no fallback → X-DEP        (conditional)
- Inputs: <each with its source: evidence ID, run-state field, G-SCOPE value, overlay file, or the request>
- Action: <imperative, bounded; commands with long output write to a file in the run folder (SW-06)>
- Outputs: <artifacts with location; each consumed by a later step, gate, DoD item or the report>
- Success: <predicate over the outputs, with numbers instead of adjectives>
- Evidence: E-S2.3 (<kind>) | none (checkpoint)
- Advance when: default | <condition> → <target>
- Stop when: standard | <observable condition> → <target>
- On failure: <at most one retry with a named change (SW-12)> → <target>
- Re-entry: <check that tells a resumed run the effect already happened>   (conditional)
```

`Re-entry` is required for every `· outward` step and every step whose effect is not safely repeatable (commit, migration, file move, external write). `Advance when: default` means Success holds and the run state is updated; authors add no "update the run state" lines.

## 3. The `Load:` line

The playbook standard owns this syntax; a skill exposes an entry point to it as a `## Entry points` section.

```
Load: <target>[, <target>] [— only if <observable condition>] [; fallback: <action>]
```

| Target | Loads | Rule |
|---|---|---|
| `skill:<name>[#<entry>]` | The skill body from the entry point | Listed in `eos-requires`; the entry exists |
| `playbook:<name>` | Another playbook's core | Only in a `Calls:` step ([branching-and-exceptions.md §8](branching-and-exceptions.md#8-handoffs)) |
| `assets/<file>`, `references/<file>` | A file of this playbook | One level deep; the file exists |
| `overlay:<file>` | The active project's overlay file | Read only at the steps that name it ([project-isolation.md](../../architecture/project-isolation.md)) |
| `binding:<key>` | The key in the active project's `project.yaml` `bindings:` | Listed in `metadata.eos-bindings`; a missing key → X-INFO, never a guess |
| `find:"<question>"` | The matching knowledge entries only, by the retrieval protocol of [context-loading §3](../../architecture/context-loading.md#3-selection-protocol-part-of-the-l0-bootstrap) | Never browse folders; never another project's scope (R-PROJ-01) |
| `none` | Nothing | |

Rules: load only what the step uses, and cite a skill already loaded instead of reloading it (SW-14). A conditional load states an observable condition and a fallback; an unconditional load whose target is missing triggers `X-DEP` (SW-15). Phase files are never named in `Load:`; they load when their phase starts (SW-16). Start steps load only `skill:playbook-runtime` and what intake needs (SW-17). Every `skill:`, `playbook:` and `agent:` target appears in `eos-requires`, and every entry is used by some step (SW-18). 3 to 8 steps per phase; one step, one kind of output (SW-19, SW-21). A per-item step names the list's source, the per-item success and the loop limit declared in Recovery (SW-22).
