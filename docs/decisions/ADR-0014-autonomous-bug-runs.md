# ADR-0014 — Autonomous bug runs: the request is the go-ahead, stops only on blockers

> Load this when you question why a bug run may pass its go-ahead without the owner's answer, or why its loops stop on lack of progress instead of a count.

**Status:** accepted (2026-11-07); superseded in part (note below); the mode itself superseded by [ADR-0015](ADR-0015-hyper-mode.md) on 2026-11-10 · **Date:** 2026-11-07 · **Scope:** bug-resolution only, as a pilot

**Context.** The owner wants to start a bug run and leave it running, stepping in only to clarify: a blocker, a problem, or a question only the owner can answer. Before this decision, bug-resolution stopped at every go-ahead (G2) even when the sheet held no real choice, and an instruction in the opening request answered nothing ([R-SCOPE-01](../../rules/core.md), RUN-GATE-05). Its loops stopped on counts: a broken reproduction test was fixed and rerun once, and the diagnosis stopped after three rounds. Exploring a screen with a browser tool to build the reproduction routinely takes more than two attempts, and a round that refutes two candidates is progress. Owner inputs (credentials, role, tenant, base branch) surfaced only at G2 as defaults, so a wrong default could only be caught there.

**Decision.**
- **Autonomous mode, opt-in per run.** The owner asks for it in the request of the session ("modo autônomo", "run it autonomously"). That request is a standing approval ([GT-03](../standards/playbook-authoring/gates-and-evidence.md)) for the go-ahead only, under a stated condition: none of the go-ahead's stop conditions holds. It holds for the rest of that run, later sessions included, until the owner, `X-SCOPE` or a ticket change revokes it. The sheet is still written and shown; its answers are recorded with `standing: true`. R-SCOPE-01 gains a clause for any playbook that offers such a mode.
- **Still stops:** the reproduction sheet (G-REPRO), the handoff sheet (G-HANDOFF), every exit (X-*), and the ship sheet (G5): outward actions always wait for their own answer ([R-OUT-01](../../rules/core.md), [ADR-0012](ADR-0012-plan-decisions.md) R2-D8).
- **Pre-flight.** Before the reproduction test is written, the run lists every input only the owner can give and asks the missing ones in one batch, so the autonomous part does not stop halfway for a credential.
- **Progress, not counts.** The reproduction loop and the diagnosis rounds continue while each attempt changes something (a new failure, a later step reached, a candidate refuted, a new capture) and stop when the same failure repeats, or a round refutes nothing and adds nothing, twice in a row. The budget stop (1.5 × the estimate) is unchanged.
- **Browser exploration** (a browser tool such as the Playwright MCP) is an explicit step before the test, with token-economy rules; it never counts as the reproduction.

**Alternatives.**
- Autonomous by default, assisted opt-in: rejected for the pilot; the owner keeps the habit of approving until the mode has field evidence.
- Push and draft PR without asking when the request authorizes them: rejected; outward actions keep their own answer.
- Raise the counts (5 rounds, 3 reruns): rejected; a count stops a run that is progressing and lets a stuck one spin.

**Consequences.** On the main path of an autonomous run the owner answers the pre-flight question (only when an input is missing) and the ship sheet. A wrong default the owner would have caught at G2 is now caught by the pre-flight; the high-risk defaults (base, environment, identity, tenant, repository) are asked there or stop the auto-pass. Other playbooks keep the old behaviour until this pilot has evidence. A fixture eval for the mode is a later delivery.

**Note (2026-11-09): superseded in part for the reproduction loop.** Progress alone proved too weak a stop: two audited runs took nine attempts, each with a changed failure, and reached red at 27 and 46 minutes. The loop now also has a ceiling of 5 attempts or 15 minutes per method ([reproduction.md §4](../../playbooks/bug-resolution/references/reproduction.md)). This is not the raised count rejected above, because reaching it does not end the run: it changes the approach, and a second method past its ceiling goes to G-REPRO, where the owner decides. The diagnosis rounds still stop on progress alone.

**Note (2026-11-10): generalised by [ADR-0015](ADR-0015-hyper-mode.md).** `--hyper` is an autonomous mode for every delivery playbook. It passes every non-outward gate, not only G2, and it pushes and opens the PR at ship, which reverses this ADR's rejected alternative for that mode only. On the owner's answer of 2026-11-10, "modo autônomo" is now an alias of `--hyper`, and `references/autonomous.md` is gone. Still in force here: the pre-flight, the progress stops of the loops and the reproduction ceiling.
