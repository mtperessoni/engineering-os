# Resume: pick a run up in a new session

Read when: `ledger.mjs new` prints `open:`, the previous run closed `partial` or `abandoned`, or the opening request names a run folder for an evaluation.

What the run left is its ledger, `state.yaml` (`status`, `next`, `repos`, `handoff`; `shared/state.yaml` explains each key), its files and git; these win over recollection. The goal is to go on from the last thing they prove, repeating nothing already done.

## 2. What it means

- **A run another session may still hold.** The last ledger line is under 30 minutes old and carries another session's ID (`append` warns about it): ask the owner before taking it over, because two sessions on one run repeat its work; after a yes, the first line you append carries `takeover: true`. With nobody to ask (`--hyper`, a scheduled job), leave the run and stop with that fact as the blocker.
- **Resume point.** `next` when it names a phase of this playbook; else the phase after the last one whose file exists.
- **A gate waiting.** Print its sheet as recorded and wait; rewrite it only when the ticket or the code moved since. Never write a second sheet over an unanswered one.
- **Commits on a branch this run created.** A commit there that no ledger of this run or a `previous:` one has, or a recorded one git lacks: ask now ([R-ASK-01]). Uncommitted changes are this run's work in progress: never discard them. In a tree the run did not create, commits and changes belong to their author.
- **A subagent cut off** (its return has no closing line, `report: done` or `review: done`: the harness limit cuts it silently) continues by the ID its dispatch returned (`agent_id` when a `step` line holds it); from another session a new one takes its state file, never over a run it left in flight. A review round with no `review` line runs again as the same round.
- **A process** with a `started` line and no `stopped` one (`ledger.mjs open <run>` lists them): stop it by its PID only when that PID still runs the recorded `command`, since a PID can be reused; otherwise append its `stopped` line ([R-OPS-01]).
- **A standing answer** for the push and the PR holds only in the session that recorded it (`shared/delivery-contract.md` §5).

## 4. A previous run closed partial or abandoned

It hands over its record, never its authority. Its `side_effect` lines count, and those of the runs its `previous:` names while they closed the same way: check them before repeating an action. Its decisions go under Defaults taken and answer no gate of this run. Its results stand until a tracked file they reach changes.

## 5. Evaluation override

When the opening request names the run folder for an evaluation, that folder is `<run>`, whatever its name, and the run writes no Vault file outside it. The standing answers of such a request are `shared/delivery-contract.md` §5's.
