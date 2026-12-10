tier: deep
# Diagnosis brief (steps 12 to 15)

Rendered by `brief.mjs` into `subagents/diagnose-brief.md` and dispatched by its path (`shared/subagents.md` §4d, [R-AGT-02]). A new subagent of type `eos-investigator`, started after the G1 pass (or a G-REPRO answer B), from the reproduction's records.

**Goal.** Diagnose the defect of {subject} from the red reproduction, attribute it, and write the fix options the owner decides on. You run steps 12 to 14 as written in the phase file below, then the weighing of step 15 into `work/diagnosis/options.md`. You name causes and weigh options; the main thread only prints them.

**Read** (at most 5 paths), now:
1. `{run}` (the run folder: `intake.md`, `work/context-map.md`, `evidence/G1.md`, `evidence/repro/` with `attempts.md`, `subagents/investigate-report.md` are your inputs; read them before any new search)
2. `{skill}/references/phases/p2-diagnose.md` (steps 12 to 14)
3. `{skill}/references/diagnosis.md`
4. `{skill}/references/phases/p3-go-ahead.md` (step 15's weighing, the first two paragraphs)
5. `{skill}/shared/design-parity.md` (§1 and §5), when the symptom or the fix shows in a user-facing UI; the design binding {design binding, or none}
Named at a step: `references/evidence-records.md`, `shared/workspace.md`, contract sections.

**Settled inputs:** base `origin/{pr_base}` in `{repos}`; the tree {path: the detached one the reproduction subagent made, or the reused session tree}; the fidelity judge's `independent input` verdict {yes | no | unclear: a no keeps the attribution `probable`}; state of an earlier subagent {`subagents/diagnose-state-<k>.md`, when one handed over: do not redo what it lists}; environment {environment}; identity env-var names {identities}; defaults {defaults}; the kit card `work/kit-card.md` the reproducer wrote, when it ran a spec.

**Common blocks.** Read `shared/brief-common.md` of the skill first: its blocks apply here as if written out.

**Ledger lines** go to `subagents/diagnose-lines.txt`.

**Acceptance items.**
1. `work/diagnosis/hypotheses.md` holds the candidates and each round's outcome with its evidence ID; the attribution of step 14 (pre-existing or introduced, layer, repository, owning team), each with an evidence ID.
2. `work/diagnosis/options.md` holds, per fix option: whether it turns the reproduction green, what it can regress, a smaller change when one exists, `partial: yes|no` (a partial fix leaves a quoted criterion unmet), and for every function, component, hook, type or style the recommended option changes, its callers and consumers at `origin/{pr_base}` with the flow each belongs to; the recommended option, with minutes.
3. `verification/design-parity.md` opens with `Design source: <role>: <where>` (its value rows in `work/design-spec.md`, for the elements the fix touches, in each state and breakpoint the design draws or a criterion names), or `Design source: none` with the reference you recommend, or `User-facing UI: no` (`references/phases/p2-diagnose.md` step 13).
4. Every record named in items 1 to 3 exists and holds the output the claim rests on.

**Never**, on top of the common block: change, stage or commit a tracked file.

**Done when** items 1 to 4 hold, or a stop of the phase files fires (two stalled diagnosis rounds; a missing or rejected credential or identity, which you return at once), or you reach 60 calls by your count: the common Ceiling block, with `subagents/diagnose-state-<k>.md`.

**Return** into `subagents/diagnose-report.md` (the common Return block), and:
- cause and attribution, with the candidates refuted, and the loop count as `diagnosis <n>/<n>`;
- the options with the recommended one and its `partial` mark;
- records written, in the order written, each `<evidence id>: <path>`.
