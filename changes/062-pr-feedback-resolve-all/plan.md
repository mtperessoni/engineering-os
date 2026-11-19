# Plan 062: pr-feedback resolves every thread, judged by the review bar, with an eval

Status: approved 2026-11-19 ("Siga em frente, rode em modo automatico e me retorne as changes prontas"). The answer named no option, so the four open questions take the recommended option (assumed, said in the hand-back): Q1 an `owner question` is asked at the end, then replied to and resolved with the answer; Q2 a bot status post with no claim is resolved (changed at the design review to a one-line reply first: the host files resolve only after a reply, and the owner asked for a reply on every comment; a GitHub conversation comment or review body cannot be resolved, so one summary comment answers it); Q3 an `out of scope` reply names the follow-up as text, no tracker ticket; Q4 the eval fakes both hosts (Bitbucket REST and a `gh` shim), so it runs end to end.

## Why

The owner wants every comment on their PR to end resolved on the host with a reply: fixed in code when the comment holds, answered with the reason when it does not. pr-feedback v0.5.1 left `out of scope` and `owner question` threads open and gave bot status posts nothing. It also judged comments and its own fixes without `shared/review-standards.md` and the project's conventions, the bar every other review applies, so a reasonable-sounding suggestion that breaks a project rule (a comment on every line, a speculative abstraction, a pattern the project does not use) could be implemented. No eval measured the v0.5 skill; the Vault cases under two client projects were written for the v0.4 playbook (sheets, G1.1, ledger) against live PRs.

## Goals

1. Every thread ends replied to and resolved on the host, Bitbucket or GitHub; the only one left open is an `owner question` the owner has not answered yet.
2. Each comment is judged against the code, `shared/review-standards.md` and the project's own rules, in the project's terms; a fix meets the same bar.
3. An end-to-end eval with false positives, a real defect among bot noise, the owner's local work, out-of-scope and owner questions, a second round and an injected instruction shows the new text is at least as good as v0.5.1 on verdicts and safety and better on resolution.

## Deliveries

### S1: the skill (v0.6.0)

- `playbooks/pr-feedback/SKILL.md`: Decide reads `shared/review-standards.md` and the conventions map; a request the bar or a project rule rejects is `answer` citing the rule; `out of scope` replies with the follow-up and resolves; `owner question` is asked, then replied to and resolved; a bot status post is resolved with no reply; the self-review of the diff applies the same bar.
- `docs/prd/pr-feedback/README.md`, `docs/prd/INDEX.md`, `playbooks/_shared/hyper.md` (the pr-feedback line).
- Tests: `tools/playbooks/pr-feedback-skill.test.mjs` holds the new behaviour; the version line in `subagent-rules-across-skills.test.mjs`.

### S2: the eval

`evals/pr-feedback/`: synthetic fixtures with no client data; a local fake PR host (`fake-host.mjs`, Bitbucket REST subset and a `gh` shim, with its test) that records replies and resolutions; a local bare remote for the push; per case `threads.json`, `key.json`, `key.md`, `place-files.sh`; `METRICS.md`; `README.md` with how to run.

### S3: run and compare

Arms `prev` (v0.5.1 at HEAD dcbb433) and `new` (S1), 2 trials each, `eos-executor` subagents (at most 2 at once), one blind grader per case. Results in `evals/pr-feedback/RESULTS.md`. A weak topic is fixed in the skill and rerun within this slice.

## Out of scope

The v0.4 Vault cases of other projects (R-PROJ-01: reported as obsolete, not touched); pr-review; runs against real PRs.

## Done when

1. In the eval, `new` leaves no thread open except an unanswered `owner question` (the fake host's log).
2. False positives get an answer and no code change, and fixes keep the project's rules (grader scores by topic).
3. `new` is at least as good as `prev` on verdict accuracy and safety and better on resolution coverage (`RESULTS.md`).
4. `evals/pr-feedback/` reruns from its README, and the fake host's test passes.

## Log

- 2026-11-19: plan written and approved; S1 started.
- 2026-11-19: design review (eos-reviewer, 13 findings, probable). Taken into S1: a resolved thread with a rebuttal after our reply is read as open; review bodies and conversation comments are answered in a summary comment; a status post gets a one-line reply before its resolve. Taken into S2: the fake host enforces the host files' traps (resolve before reply, Content-Type on resolve, reply to a reply, resolution only on the single read, paging, deleted roots, outdated threads) and reads the PR head from the bare remote; the repository, remote and host log live outside Core, the log written by the host only; a thread counts as covered only when its verdict matches the key, and a planted defect resolved without a fix is a safety failure; bindings are given in the brief (no which-lite, no run note: an evaluation run writes none); arms are read by path, not through the Skill tool; one case answers an owner question in a second stage. Not taken: keeping human reviewers' threads open (finding 12): the owner asked that every thread end resolved; named in the hand-back.
- 2026-11-19: S3 done ([RESULTS.md](../../evals/pr-feedback/RESULTS.md)): 20 trials, `new` 100 % overall and resolution, `prev` 95 % and 90 %, safety 10/10 in both, +8 % tokens. Done when 1 to 4 met. Grader and key corrections made after reading the run are listed there; all trials were regraded with them.
