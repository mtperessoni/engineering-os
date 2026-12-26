# Exceptions, resume, escalation and loop limits

> Load this when you add an exception, a resume path, a handoff, an escalation or a loop limit to a playbook, or when a run went off the happy path. At run time the canonical texts are [`playbooks/_shared/exceptions.md`](../../../playbooks/_shared/exceptions.md) (the exits, stopping to ask), [`playbooks/_shared/delivery-contract.md` §3](../../../playbooks/_shared/delivery-contract.md#3-loop-brake) (the loop limits) and [`playbooks/_shared/resume.md`](../../../playbooks/_shared/resume.md) (resume); this part says how a playbook uses them and never restates them. Gates are in [gates-and-evidence.md](gates-and-evidence.md); what a playbook states at all in [outcome-contract.md](outcome-contract.md).

## 1. Decisions and routes

A decision in a playbook is prose: the observable condition, what follows, and why. The model applies it to cases the text did not list. Only an owner stop has a fixed form (a decision sheet, [gates-and-evidence GT-04](gates-and-evidence.md#2-gate-types)). A route that skips work is proposed on the go-ahead sheet with its reason and approved there; no route skips a proof bar ([outcome-contract §4](outcome-contract.md#4-depth-follows-risk-proof-never-follows-size)). Sizes and slices come from [R-DEL-01] and [R-DEL-05], with `G-SLICE` between slices. Parallel writing work runs in its own worktrees within [R-AGT-01] and shares no file.

## 4. Exceptions

The standard exits (`X-INFO`, `X-DEP`, `X-BLOCKED`, `X-REPEAT`, `X-SCOPE`, `X-ENV`, `X-SAFETY`) and their responses are in [`exceptions.md` §1](../../../playbooks/_shared/exceptions.md#1-the-exits); the time stop (`X-BUDGET` in the tools' output) is [`delivery-contract.md` §3](../../../playbooks/_shared/delivery-contract.md#3-loop-brake). A playbook adds its own as `X<n>` when a failure seen in its runs needs a response the standard ones lack: an observable trigger, the response, where the run resumes, and the run that paid for it. It may tighten a standard response; it never loosens one ([`exceptions.md`](../../../playbooks/_shared/exceptions.md)).

## 5. Re-execution and resume

[`resume.md`](../../../playbooks/_shared/resume.md) is canonical: one run state per playbook and subject, `state.yaml` plus `ledger.jsonl` under the run folder `ledger.mjs new` makes. A playbook adds only its own re-entry rules (a PR head that moved), and each narrow-bridge step's `Re-entry` check ([writing-steps §2](writing-steps.md#2-narrow-bridge-steps)), so a resumed run never repeats an outward or non-repeatable effect. After a compaction the run state and git override the summary.

## 8. Handoffs

- **Subagent:** the contract is [R-AGT-02] ([agents-and-orchestration.md §5](../../architecture/agents-and-orchestration.md)). The brief carries the decisions already taken and the constraints; the main thread checks the done condition itself. A subagent never dispatches another and never writes the run state, except the `process` line of a process it started.
- **Next session:** the run state's handoff, in `state.yaml` ([its template](../../../playbooks/_shared/state.yaml)).
- **Another playbook:** one playbook active at a time; the parent names the call on its go-ahead, and the child's report is the parent's evidence.

## 9. Escalation to the human

A stop is a decision sheet ([gates-and-evidence GT-04](gates-and-evidence.md#2-gate-types), [`exceptions.md` §2](../../../playbooks/_shared/exceptions.md#2-stopping-to-ask)): what happened, the evidence, numbered choices with cost and risk, a recommendation, what is needed from the owner. The run waits for the answer on what depends on it, and goes on with independent work.

## 10. Loop limits

The limits are in [`delivery-contract.md` §3](../../../playbooks/_shared/delivery-contract.md#3-loop-brake); how to design a loop is [loops.md](loops.md). A limit keeps a loop from running away and brings a loop that keeps failing to the owner at once ([R-ASK-01], [R-TEST-03]). A playbook may tighten a limit; loosening one, the review rounds ([R-REV-01]) and the stop point ([R-DEL-02]) included, is the owner's change ([R-SAFE-01]).

[R-DEL-01]: ../../../rules/delivery.md
[R-DEL-02]: ../../../rules/delivery.md
[R-DEL-05]: ../../../rules/delivery.md
[R-AGT-01]: ../../../rules/delivery.md
[R-AGT-02]: ../../../rules/delivery.md
[R-REV-01]: ../../../rules/delivery.md
[R-SAFE-01]: ../../../rules/core.md
[R-ASK-01]: ../../../rules/core.md
[R-TEST-03]: ../../../rules/delivery.md
