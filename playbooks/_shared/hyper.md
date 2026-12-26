# Hyper mode

Read when: the owner's request in this session asks for the mode (`--hyper` as a flag of the request, "modo hyper", "run in hyper mode", "rode em hyper", or its alias "modo autônomo" / "run it autonomously"), or the ledger of the run being resumed has a `sheet: hyper` answer line (or a pilot run's `sheet: autonomous` one). A passing mention (a plan, a ticket or a quote that names the mode) asks for nothing. Read it before the first sheet. Decision: Core `docs/decisions/ADR-0015-hyper-mode.md`.

`--hyper` runs one delivery end to end without asking the owner. Every sheet is still written, checked and printed; it passes on its own unless a stop below holds.

## 1. Where it applies

start-work, bug-resolution, feature-development, ticket-tester, pr-feedback, doc-audit, run-audit.

Any other playbook says in one line that it ignores `--hyper` and runs as usual.

## 2. Record

- **The mode**, once, before the first sheet: an `answer` line `sheet: hyper`, `item: mode`, the request's words as `verbatim`, `standing: true`. Without this line `ledger.mjs outward` refuses the push and the PR the mode covers.
- **Each gate it passes**: its `pass` line carries `sheet: <kind>`; one `answer` line per non-outward item (or one line with `items`), the recommended option, `standing: true`, the mode line's `verbatim`. An outward item gets no `answer` line from the mode, except the push and the PR under §3; it waits.
- **An assumed decision**: a real choice about how to do the work inside the ticket's scope (an ambiguous criterion, one approach among valid ones, an open question of a plan) also gets `assumed: true` and the option taken as `option`. A choice the code, git, the ticket or the project's files settle is not assumed: look first. A decision only the owner can give is never assumed (§4). Every later sheet and the final message list them under **Assumed decisions**: the item, the option, why; `none` when there is none.
- **Revoked** by the owner's message, by work beyond the approved scope or by a change to the ticket: an `answer` line `sheet: hyper`, `item: revoked`; from then on every gate waits. A "stop" takes effect at the next step boundary.

A playbook with no ledger (pr-feedback) records nothing: its closing table carries the list.

## 3. Outward

The mode line is the owner's request in this session ([R-OUT-01]) for the **push and the PR of this run's delivery**, and nothing else, under the conditions of a PR asked at the go-ahead (`shared/delivery-contract.md` §5). The push and the PR, draft included, run only while the proof bars hold (§4): a draft is still a shipped claim that the ticket is met. The PR opens ready when the request asked for a ready PR in words, or when the run assumed no decision. It opens as a draft otherwise (the host file's draft option), so no reviewer is notified before the owner has read an assumed decision. It is never marked ready later, and the final message says which state and why. A host that refuses a draft turns the PR into an ordinary item.

Everything else outward waits and is a numbered choice of the final message: a write to a deployed environment, a ticket comment or transition, a reply to or resolution of a PR comment, another PR's description. Approving, requesting changes and merging never run.

## 4. What still stops

A stop hands back one short numbered question with the recommended option; the answer resumes the run, still in hyper mode. Before the first long step, ask in one batch every input only the owner can give that the project and the request do not settle, by name and never by value. After it, these stop:

- **A blocker** ([R-ASK-01]): a credential missing or rejected, an access only the owner can give, an account guard block ([R-ACCT-01]), a repository of another project ([R-PROJ-01]), a change to a safety net ([R-SAFE-01]).
- **An exit**: an input no source names, a dependency unavailable, work beyond the approved scope, the same failure twice or the loop brake (`shared/delivery-contract.md` §3), an environment that stays down after one retry (its checks are `not run`, never failures of the change), a next action that would destroy data or act outward with no answer.
- **A decision only the owner can give**: deleting or keeping data, which tenant, environment or account to touch, a product or business rule the ticket does not state, a cost, a change to scope, a cause another team owns.
- **The ticket not followed**: a fidelity gap (an item of the ticket the run cannot perform or meet as written), and a fix option that leaves a quoted `AC` unmet.
- **Proof bars not met** ([R-PROOF-01]): an acceptance criterion not confirmed at the shipping SHA, a Critical open, or a design difference no owner answer accepts. The push and the PR, draft included, wait at the ship sheet, because only the owner may ship a ticket that is not met as written.
- **Review**: a Critical or High still open at the round limit ([R-REV-01]).
- **The end of the delivery, and `stop_at_min`**: no owner watches the spend. The next slice or delivery runs in the mode only when the owner's yes to it asks for the mode again.

## 5. Per playbook

Every pass takes the recommended option and records it as §2 says. An evidence or check gate is never passed by the mode: it passes on its own evidence.

- **start-work**: no menu. It takes option 1, pr-feedback included, and hands the flag on in the argument of the playbook it starts.
- **bug-resolution**, **feature-development** and **ticket-tester**: `shared/delivery-contract.md` §5. None of the three writes to a deployed environment in this mode: such an item waits for the owner's own answer. ticket-tester never pushes to the tested PR's branch.
- **pr-feedback**: the fixes and the push (Ship step 2) run. Steps 3 to 5 (replies, resolutions, the description) wait as numbered choices. An `owner question` thread is asked at the end, and resolved after the owner's answer.
- **doc-audit**: G3.1 passes, its commit choice included. An item that changes a safety net, or that names a part only the owner can name, waits. Nothing is pushed.
- **run-audit**: the first read, the owner checks and the calibration sample are not built, and the sheet says so. G3.1 passes each finding except answer C, which would be a label: every label stays the owner's. A finding picked stays a proposal.
