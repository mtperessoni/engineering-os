# Hyper mode

Read when: the owner's request in this session asks for the mode (`--hyper` as a flag of the request, "modo hyper", "run in hyper mode", "rode em hyper", or its alias "modo autônomo" / "run it autonomously"), or the ledger of the run being resumed has a `sheet: hyper` answer line (or a pilot run's `sheet: autonomous` one). A passing mention (a plan, a ticket or a quote that names the mode) asks for nothing. Read it once per session, before the first sheet. Decision: Core `docs/decisions/ADR-0015-hyper-mode.md`.

`--hyper` runs one delivery end to end without asking the owner. Every sheet is still written, checked and printed; it passes on its own unless a stop below holds.

## 1. Where it applies

start-work, bug-resolution, feature-development, ticket-tester, pr-feedback, doc-audit, run-audit.

Each points here from its `SKILL.md`, and §5 says what the mode does at its gates. Any other playbook says in one line that it ignores `--hyper` and runs as usual. start-work hands the flag on in the argument of the playbook it starts. At the start, the run reads this file, records the mode (§2) and says "hyper" on its scope line.

## 2. Record

- **The mode**, once, when the run reads the request: an `answer` line `sheet: hyper`, `item: mode`, the request's words as `verbatim`, `standing: true`. A later session of the same run finds it there; another run never does.
- **Each gate it passes**: its `pass` line carries `sheet: <kind>`, so it is the gate snapshot `E-<gate id>-snap` (run-contract §6a); one `answer` line per non-outward item (or one line with `items`), the recommended option, `standing: true`, the mode line's `verbatim`. An outward item gets no `answer` line from the mode, except the push and the PR under §3; it waits.
- **An assumed decision**: an item that is a real choice about how to do the work inside the ticket's scope also gets `assumed: true` and the option taken as `option`. That covers an ambiguous criterion, one approach among valid ones, a default the project maps and the request do not settle, and an open question of a plan or a go-ahead sheet. A choice the code, git, the ticket or the project's files settle is not assumed: look first. A decision only the owner can give is never assumed: it is a blocker (§4).
- **Revoked** by the owner's message, `X-SCOPE` or a change to the ticket: an `answer` line `sheet: hyper`, `item: revoked`. From then on, every gate waits as usual. A "stop" stops at the next step boundary and reprints the last sheet with what was done since, each commit labelled; a change reopens that gate with the delta, as a scope change does.

Every sheet after the first assumed decision, and the final message, list each `assumed: true` line under **Assumed decisions**: the sheet item, the option taken and why it was the recommended one. Write `none` when there is none. A playbook with no ledger (pr-feedback) records nothing: its closing table says "hyper" and carries that list.

## 3. Outward

The mode line is the owner's request in this session ([R-OUT-01]) for the **push and the PR of this run's delivery**, and nothing else. At the ship gate they run exactly as a PR asked for at the go-ahead does (`shared/sheets.md` §5a, "Push and PR asked at the go-ahead"): the same conditions, counted from the mode line, and the same fallback, under which the run stops at the ship sheet. Their `answer` lines carry the mode line's `verbatim`. A later session of the run asks them at ship as usual (GT-03). An assumed decision recorded at a gate is part of what that gate passed, not a deviation; a departure from it afterwards is one. A playbook with no such ship gate pushes only what §5 names. The push and the PR, draft included, run only while the proof bars hold (§4): a draft is still a shipped claim that the ticket is met. The PR opens ready when the request asked for a ready PR in words, or when the run assumed no decision. It opens as a draft otherwise (the host file's draft option), so no reviewer is notified before the owner has read an assumed decision. It is created in that state and never marked ready later, and the final message says which state and why. A host that refuses a draft turns the PR into an ordinary item.

Everything else outward waits: a ticket comment or transition, a reply to or resolution of a PR comment, another PR's description. `checks.mjs outward` refuses them without an owner answer, and `validate` fails their `side_effect` line. Approving, requesting changes and merging never run. The final message offers each waiting item as a numbered choice.

## 4. What still stops

A stop hands back one short numbered question with the recommended option (contract §7). The answer resumes the run at its `next:`, still in hyper mode.

- **Pre-flight**: before the first long step, every input only the owner can give (a credential, an account, a tenant, an environment, the base branch) that the project maps and the request do not settle is asked in one batch, by name and never by value. After it, an input is asked again only when a blocker below makes it so.
- **A blocker** ([R-ASK-01]): a credential missing or rejected, an access only the owner can give, an account guard block ([R-ACCT-01]), a repository of another project ([R-PROJ-01]), a change to a safety net ([R-SAFE-01]).
- **A decision only the owner can give** ([R-ASK-01]): one whose effect reaches past the work itself. That covers deleting or keeping data, which tenant, environment or account to touch, a product or business rule the ticket does not state, a cost, and a change to scope.
- **The ticket not followed** (the owner's rule, plan 056): a fidelity gap (an item of the ticket the run cannot perform or meet as written), a fidelity judge line `not performed` or `unclear`, and a fix option that leaves a quoted `AC` unmet.
- **Proof bars not met** (P-AC and P-DESIGN, [R-PROOF-01]): an acceptance row of `verification/ac-matrix.md` not `confirmed` at the shipping SHA (probable, proved by proxy, a manual check pending, or proven at an older commit), a design row open, or a deviation no owner answer accepts, or a design source linked with no design row; or `checks.mjs proof` failing at the HEAD that ships, or the proof gate passed with `open` items. The push and the PR, draft included, wait at the ship sheet, because only the owner may ship a ticket that is not met as written; `checks.mjs outward` refuses them while this holds, and only the owner's own answer on the ship sheet lifts it.
- **No progress**: a loop stops by the playbook's own rule.
- **Review**: a Critical or High still open at the playbook's round limit ([R-REV-01]).
- **Slice end** (`docs/standards/working-defaults.md`, sizing and progress): when the delivery is done, and at 1.5× the estimate (`stop_at_min`, `X-BUDGET`), because no owner watches a hyper run; outside hyper, autonomous and scheduled modes that point is only a progress-line note. Hyper never starts the next slice or delivery: the next one runs in the mode only when the owner's yes to it asks for the mode again.
- **Every exit** (`X-*`).

Progress lines ([R-PROG-01], contract §6) keep coming at every gate and phase end, so the owner can follow without being asked.

## 5. Per playbook

Every pass takes the recommended option and records it as §2 says; a human gate not named here passes the same way. An evidence or check gate is never passed by the mode: it passes on its own evidence.

- **start-work**: no menu. It takes option 1, pr-feedback included, and hands the flag on.
- **bug-resolution**:
  - G-PRE is the pre-flight. A high-risk default (base, environment, role, tenant, repository) with a recommended value from the project's maps is assumed (§2) and shown with its source on the G1 fidelity question; a credential, an access, or an item the maps cannot answer still stops.
  - G-REPRO stops: a static diagnosis is a deviation from the ticket only the owner takes.
  - G2 passes unless a hyper stop holds (bug-resolution's `references/go-ahead-to-finish.md` §1), "no design source" for a user-facing fix among them.
  - G-HANDOFF stops.
  - G5 runs the push and the PR (§3: ready or draft), but stops while a proof bar is not met (§4), a visual bug's design rows included; the ticket comment is offered in one line (`shared/outward.md` §2).
- **feature-development**:
  - G-ASK passes, assumed, unless it is a blocker or only the owner can answer it.
  - G1.9 passes with its open questions assumed; work larger than one delivery takes the first delivery.
  - G-VALIDATE passes unless its sheet holds a Critical or High left, a change beyond the plan that adds behaviour, another module, another repository or a contract (a file the change needs inside the plan's modules is listed on the sheet and passes), or a test that would write to a shared environment or change a flag there.
  - G4.4 runs the push and the PR (§3: ready or draft), but stops while a proof bar is not met (§4): an AC row proved only by proxy or a design difference open (`shared/ac-verify.md`) means the ticket as written is not met yet; the ticket comment is offered as above.
- **ticket-tester**:
  - G-ASK passes as in feature-development.
  - G-REPORT passes, except item 1 (the ticket comment), item 4 (the push to the tested PR's branch, which may be another author's PR and is no draft) and the design rows `0.n`, which wait.
  - G-FIX passes.
  - A write to a deployed environment stops.
- **pr-feedback**: the fixes and the push (Ship step 2) run. Steps 3 to 5 (replies, resolutions, the description) wait as numbered choices. An `owner question` thread is asked at the end, and resolved after the owner's answer.
- **doc-audit**: G3.1 passes, its commit choice included. An item that changes a safety net, or that names a part only the owner can name, waits. Nothing is pushed.
- **run-audit**:
  - The first read is skipped and the sheet says "skipped (hyper)"; the owner checks and the calibration sample are not built ("not requested (hyper)").
  - G3.1 passes each finding except answer C, which would be a label. Every label stays the owner's.
  - A finding picked stays a proposal.
