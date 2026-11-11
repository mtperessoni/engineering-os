# Hyper mode

Read when: the owner's request in this session asks for the mode (`--hyper` as a flag of the request, or "modo hyper"), or the ledger of the run being resumed has a `sheet: hyper` answer line. A passing mention (a plan, a ticket or a quote that names the mode) asks for nothing. Read it once per session, before the first sheet. Decision: Core `docs/decisions/ADR-0015-hyper-mode.md`.

`--hyper` runs one delivery end to end without asking the owner. Every sheet is still written, checked and printed; it passes on its own unless a stop below holds.

## 1. Where it applies

start-work, bug-resolution, feature-development, ticket-tester, pr-feedback, doc-audit, run-audit, each once its `SKILL.md` names the gates the mode passes (plan 042, slice 2). Until then, and in any other playbook, the run says in one line that it ignores `--hyper` and runs as usual. start-work hands the flag on in the argument of the playbook it starts.

## 2. Record

- **The mode**, once, when the run reads the request: an `answer` line `sheet: hyper`, `item: mode`, the request's words as `verbatim`, `standing: true`. A later session of the same run finds it there; another run never does.
- **Each gate it passes**: one `answer` line per non-outward item, the recommended option, `standing: true`, the mode line's `verbatim`. An outward item gets no `answer` line from the mode, except the push and the PR under §3; it waits.
- **An assumed decision**: an item that is a real choice about how to do the work inside the ticket's scope also gets `assumed: true`. That covers an ambiguous criterion, one approach among valid ones, a default the project maps and the request do not settle, and an open question of a plan. A choice the code, git, the ticket or the project's files settle is not assumed: look first. A decision only the owner can give is never assumed: it is a blocker (§4).
- **Revoked** by the owner's message, `X-SCOPE` or a change to the ticket: an `answer` line `sheet: hyper`, `item: revoked`. From then on, every gate waits as usual.

Every sheet after the first assumed decision, and the final message, list each `assumed: true` line under **Assumed decisions**: the sheet item, the option taken and why it was the recommended one. Write `none` when there is none.

## 3. Outward

The mode line is the owner's request in this session ([R-OUT-01]) for the **push and the PR of this run's delivery**, and nothing else. At the ship gate they run exactly as a PR asked for at the go-ahead does (`shared/sheets.md` §5a, "Push and PR asked at the go-ahead"): the same conditions, counted from the mode line, and the same fallback, under which the run stops at the ship sheet. Their `answer` lines carry the mode line's `verbatim`. A later session of the run asks them at ship as usual (GT-03). An assumed decision recorded at a gate is part of what that gate passed, not a deviation; a departure from it afterwards is one. A playbook with no such ship gate pushes and opens nothing under the mode until its `SKILL.md` names its outward items (plan 042, slice 2). Whether the PR opens as a draft is open question c of plan 042; until it is answered, the PR is a draft.

Everything else outward waits: a ticket comment or transition, a reply to or resolution of a PR comment, another PR's description. Approving, requesting changes and merging never run. The final message offers each waiting item as a numbered choice.

## 4. What still stops

A stop hands back one short numbered question with the recommended option (contract §7). The answer resumes the run at its `next:`, still in hyper mode.

- **Pre-flight**: before the first long step, every input only the owner can give (a credential, an account, a tenant, an environment, the base branch) that the project maps and the request do not settle is asked in one batch, by name and never by value. After it, an input is asked again only when a blocker below makes it so.
- **A blocker** ([R-ASK-01]): a credential missing or rejected, an access only the owner can give, an account guard block ([R-ACCT-01]), a repository of another project ([R-PROJ-01]), a change to a safety net ([R-SAFE-01]).
- **A decision only the owner can give** ([R-ASK-01]): one whose effect reaches past the work itself. That covers deleting or keeping data, which tenant, environment or account to touch, a product or business rule the ticket does not state, a cost, and a change to scope.
- **No progress**: a loop stops by the playbook's own rule.
- **Review**: a Critical or High still open at the playbook's round limit ([R-REV-01]).
- **Budget and slice end** ([R-DEL-02]): at 1.5× the estimate, and when the delivery is done. Hyper never starts the next slice or delivery: the next one runs in the mode only when the owner's yes to it asks for the mode again.
- **Every exit** (`X-*`).

Progress lines ([R-PROG-01], contract §6) keep coming at every gate and phase end, so the owner can follow without being asked.
