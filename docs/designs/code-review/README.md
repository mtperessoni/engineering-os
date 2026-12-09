# Design: independent code review (`code-review`)

> Load this when you build, change or evaluate the `code-review` playbook, the `review-findings` skill or the `reviewer` role (roadmap [Phase 4](../../roadmap/phase-4-code-review.md)), or when another playbook calls a review. It is an intent page, not a playbook draft: the 300-line draft was cut on 2026-11-06 (copy in the Vault `os-plan/cut-2026-11-06/designs/code-review/`), and slices 4.1 and 4.2a–c re-derive the steps from field runs ([R2-D17](../../decisions/ADR-0012-plan-decisions.md)). Rules are cited by ID from [rules/index.md](../../../rules/index.md); decisions `R1-D…`, `R2-D…` are in [ADR-0012](../../decisions/ADR-0012-plan-decisions.md). Open gaps: [gaps.md](gaps.md). Project values: Vault os-plan/designs/code-review/bindings.md.

**Status: *Candidate*.** The v0 playbooks `playbooks/pr-review/` and `playbooks/pr-feedback/` exist ([Phase 4](../../roadmap/phase-4-code-review.md)); this page keeps the intent of v1, since review is the largest share of the owner's sessions ([use-case scan](../../research/use-case-scan.md)), even though its steps are not maintained.

## 1. Scope

One change set: a PR on a host, a local branch against its base, or one commit range per repository (reviewed as one combined diff, boundary fields checked from both sides). Read-only toward the code. Routes `local` (no host, or called by another playbook; no human gate), `pr` (ship gate G6.4 before any post) and `follow-up` (re-check each earlier finding at the new head, review the delta only, never repost an open finding).

Out of scope: fixing findings (the caller's fix step), whole-codebase security audit (Phase 7, trigger-gated), proving ACs in a running UI (`ac-verification`), pre-existing defects (at most 3 "adjacent observations", never blocking).

## 2. Execution model (R1-D6, model b)

- The **main session runs `code-review`**, whether the owner asked or another playbook reached it through `Calls:` (HO-05). It records every gate, dispatches, and does every outward step.
- The `reviewer` subagent never loads the playbook. It loads `skill:review-findings`, the lens references and the selected project lens files, works read-only, writes under `review/` and returns per [R-AGT-02](../../../rules/index.md).
- The refuter is a **second `reviewer` spawn dispatched by the main session** (depth 1). It sees only claim, location and hunk, never the finder's reasoning, and defaults to `refuted`. Only Critical and High candidates go to it.
- Independence by default: a fresh `reviewer` when a playbook reviews its own diff; in-session when the owner asks for a read-only review of someone else's change. A different model is proposed only if a cross-model comparison (archived Phase 8, on trigger) shows a recall gain worth about twice the cost.
- Phases: Scope (diff anchored at two SHAs in a detached checkout; the diff is always local, never the host's diff API), Context (intent, project facts, change map), Lens passes, Refute, Classify and rank, Review and publish.

## 3. Finding format and severity (spec of `review-findings`, slice 4.1)

Fields: `id` and `fingerprint` (stable across rounds), `lens`, `class`, `severity`, `location` (path:line, side, `in-diff` or `adjacent`), `evidence` (at most 5 quoted lines plus the trace), `problem` (one sentence), `impact` (must meet the severity criterion), `recommendation` (a concrete change or a question, no patch over 10 lines), `verdict` (stands, refuted, unclear; `by:` self, fresh or other-model). Only `stands` is reported. An optional security block is reserved so Phase 7 is a MINOR change.

- **Class:** bug (Critical–Low), relevant risk (High–Low), optional improvement (never blocks), style preference (Low, cites a written convention, never blocks).
- **Severity:** Critical = data loss, exploitable hole, wrong tenant sees data, outage on a main path, safety guardrail bypassed (request changes). High = does not do what an AC asks, regression, changed logic guarded by a test that cannot fail (request changes). Medium = bounded real defect, missing test for changed logic. Low = maintainability with a stated cost.
- **No artificial findings:** a finding names a reachable failure path or it is a question (at most 3) or dropped; evidence from code read at the head SHA in this run; every candidate gets a refutation attempt; "clean" is a valid result; no quota; unchanged code is not a finding; preference-only and linter-enforced items are dropped; one finding per root cause; at most 10 inline comments, the rest in the summary.
- Claim status: inspection is `probable`; a test or command of this run is `confirmed` (R-EVID-01). The metric "refuted share" and the grader-judged valid-finding ratio measure these rules.

## 4. Lenses and extension points

Core lens cards (questions plus facts, not checklists): Correctness (including AC delivery in code), Architecture (placement, duplication, boundary fields from both sides, flags per R-DEL-04), Code quality, Security (owned by the Phase 7 design, archived in the Vault `os-plan/archive/designs/security/`), Performance, Testing (R-TEST-03), and Design (size-L design reviews only, the R-DEL-05 checks). An open pass asks how this particular diff fails: run twice, arriving late, called by the caller nobody checked.

**EP-lens:** a project declares lenses in its overlay (`review-lenses/<name>.md`, listed in `conventions.md`): `triggers`, `facts` ("X does Y, so Z breaks"), `questions`, `severity_defaults` (raise-only), `do_not_flag`. Core never holds them. A domain-safety lens (project C) lives here, not in a new role.

## 5. Host interface and traps

Host procedures are host facts, kept once per host in Core `playbooks/_shared/host-<pr_host>.md` (the host's REST API or its command-line client); an overlay keeps only repo slug, auth env-var names and base branches. Bodies are files rendered before any post, checked by a render gate, sent as UTF-8 bytes built by a script, and re-read after posting. Known traps the design answers: "undefined" placeholders in a posted body; shell-built JSON with literal `\n`; a host's resolve call with a content type and no body (400); comment list omitting `resolution`; diff endpoint 403 without read scope (hence local diff); parallel reviewers overwriting payload files (per-PR folder); a token-saving shell proxy corrupting patch output; anchors outside the diff; approving one's own PR (comment only).

Verdicts: no standing Critical or High and no blocking question → approve (or with comments); any Critical or High → request changes; a question only an outsider can answer, or reviewer equals author → comment only. A posting policy counts only when stated in the acting session's request (R2-D8). Rounds follow R-REV-01 and every review carries `review: N/5`.

## 6. History evidence

Projects are A, B, C (R1-D4). The owner's PR reviewer agent is the most used custom asset: 52 dispatches in 24 of 210 sessions, plus 6 one-shot review sessions. A domain-safety reviewer in project C: 25 dispatches in 15 sessions, so domain review survives as a project lens. A posted review came out full of "undefined" although API-trap memories existed, hence render check before and re-read after. External posts only after the owner's OK ("post the findings and approve if fine" is a conditional approval, settled in the same session). A blind run on 34 merged PRs of project A: a reviewer reading a checkout reached precision 0.74, prompt-only bots 0.36–0.46, hence the checkout and reading beyond the hunk. Owner feedback: review is "context plus autonomy", accepted findings were mostly logic bugs no rule names, hence question sets closed by an open pass. Checklist fan-out and a personal review skill: at most 1 session each in 210, so one context runs the lenses in sequence. The owner's finding validator refutes without the reviewer's reasoning and defaults to refuted: it became `review-findings#refute`.

## 7. Open gap CR-GAP-11: the receive side

The design covers giving a review, not answering one. In [use-case-scan](../../research/use-case-scan.md), 12 of project A's 106 sessions in 30 days addressed review comments on the owner's own PR: median 4 owner turns and 28 active minutes, 15.3 h in total (about 15 h a month), with no playbook. Candidate: a receive phase (triage comments, fix or answer each with evidence, re-request review). Open: the owner decides at Phase 4 start from field data; no slice until then. Other gaps: [gaps.md](gaps.md).
