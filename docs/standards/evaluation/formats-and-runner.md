# Eval formats and the `eos eval` runner

> Load this when you create a component's `evals/` folder, write or change the runner, parse a harness transcript, set an eval cost budget, or migrate an existing eval asset. What each eval type means is in [eval-types.md](eval-types.md); maturity criteria in [../evaluation.md](../evaluation.md). Format details marked "verify in slice 1.11" were not confirmed against live harness versions ([archived research](../../archive/research/agent-skills-and-harnesses.md), gaps section).

## Contents

[1. Layout](#1-layout-of-componentevals) · [2. Result records](#2-result-records-append-only-jsonl) · [3. The runner](#3-the-minimal-eos-eval-runner) · [4. Parsing transcripts](#4-parsing-transcripts) · [5. Cost control](#5-cost-control) · [6. Mapping of existing assets](#6-mapping-of-existing-assets)

## 1. Layout of `<component>/evals/`

Aligned with the agentskills.io evaluating-skills formats (`<component>/evals/evals.json`, `grading.json`, `benchmark.json`) so that the official `skill-creator` scripts and viewer remain usable on skills. Non-skill components use the same shape.

```
<component>/
  evals/
    evals.json          # cases: prompt, expected output, assertions (agentskills.io shape + eos extensions)
    triggers.json       # trigger set: query, should_trigger, split (train|heldout)
    fixtures/<id>/      # per-case starting state, copied fresh per trial
    checks/<id>.sh      # deterministic outcome check, exit 0 = pass (Windows: also .ps1 or node)
    rubrics/<dim>.md    # one rubric per dimension (only when code cannot grade)
    replay/<id>.json    # replay case: repo, pre-fix commit, report text, ground truth
    answers/<id>.json   # scripted owner answers for human gates in scenario cases (gate id → answer)
    failure-modes.md    # playbooks only: failure modes each scenario targets
    coverage.md         # playbooks only: branch, exception and gate → scenario coverage map
    CHANGELOG.md        # why any assertion or case changed (required, one line per change)
  # derived, not committed:
  workspace/iteration-N/eval-<id>/<arm>/trial-<k>/{transcript.jsonl,outputs/,timing.json,grading.json}
  workspace/iteration-N/benchmark.json
```

Results have one home: the Vault's append-only logs, `projects/<id>/metrics/evals/` or `metrics/evals/core/` for Core's synthetic cases (§2), keyed by component and version. Never the component folder; Core `evals/` holds cross-cutting suite definitions and aggregate summaries with no project or case IDs. Client-derived cases live in the Vault under `projects/<id>/evals/`. `workspace/` is gitignored; `benchmark.json` summaries are copied into the log.

**`evals.json`** (agentskills.io shape, extended): a list of cases:

| Field | Meaning |
|---|---|
| `id` | Stable, never reused |
| `prompt` | Realistic task text |
| `expected_output` | Human-readable success description (agentskills.io field) |
| `files` | Fixture paths needed |
| `assertions[]` | `{id, type, spec, required}`; type is `check` (script), `transcript` (activated, not-activated, read-before, not-read, not-run, max-rereads, return-lines), or `rubric` (file + threshold) |
| `suite` | `capability`, `regression`, or `gate` (gate = pass^3 applies) |
| `kind` | `execution`, `adherence`, `scenario`, `replay`, `loading` |
| `origin` | Incident, run id or review finding that produced the case |
| `negative` | true for a near-miss or a must-not-fire case |
| `flaky` | Set by the monthly review: a case that flips across identical runs is excluded from gates and fixed or deleted |

**`grading.json`** per trial (agentskills.io): per assertion `text`, `passed`, `evidence`; we add `type` and `grader` (`script`, `transcript`, `model:<id>`, `human`). **`benchmark.json`** (agentskills.io): per arm mean +/- stddev of pass rate, time, tokens, and the delta.

`eos lint` (target) will validate these files against JSON schemas kept with the CLI in `tools/eos/` (target, created when implementation starts).

## 2. Result records (append-only JSONL)

One line per trial, appended to `projects/<project-id>/metrics/evals/<component>.jsonl` in the Vault (plan 011; Core's synthetic cases go to `metrics/evals/core/<component>.jsonl`; the project boundary of [stores-and-layout](../../architecture/stores-and-layout.md#vault-remote-and-the-project-boundary)) (class C3 per governance; the agent and tooling write it, no manual edits, no rewriting; corrections are new lines with `supersedes`). Bulk summaries are derived from it, never the reverse.

| Field | Type | Meaning |
|---|---|---|
| `schema` | int | Record schema version (start 1) |
| `date` | ISO 8601 UTC | When the trial started |
| `run` | string | Id of the `eos eval` invocation (groups trials, ties to a budget) |
| `component` | string | `kind:name`, e.g. `skill:hypothesis-debugging` |
| `version` | string | Component `metadata.eos-version`, plus short git hash if dirty |
| `suite` | string | `trigger`, `capability`, `regression`, `gate`, `loading`, `adapter` |
| `harness` | string | `claude-code` (the only harness in use), with `harness_version` field |
| `model` | string | Model id as reported by the transcript |
| `arm` | string | `with`, `without`, `prev`, `recorded` |
| `case` | string | Case id (`evals.json` id, trigger query id, or LL-nn) |
| `trial` | int | 1..k |
| `pass` | bool or null | Result; **null for `error`** (infra failure), never false |
| `score` | number | Fraction of required assertions met (0-1) |
| `tokens` | object | `{input, output, cache_read, total}` as the harness reports them |
| `time_ms` | int | Wall time of the trial |
| `tool_calls` | object | `{total, errors, rereads}` |
| `activated` | string[] | Components activated, in order |
| `files_read` | int | Distinct files read |
| `transcript` | path | Local path of the stored transcript (not committed) |
| `notes` | string | Free text, no personal data |

A line contains identifiers and counts, never prompt text from private repos beyond the case id, never secrets, never personal data from project data. Transcripts stay local.

## 3. The minimal `eos eval` runner

Design target: about 300 lines of Node or Python, no service, no database; slice 1.11 builds it ([R2-D14](../../decisions/ADR-0012-plan-decisions.md)).

**Commands.** `eos eval <component> [--type trigger|execution|replay|loading|adapter] [--arms with,without|with,prev] [--trials 3] [--model X] [--harness claude-code] [--budget-tokens N] [--dry-run]`; `eos eval report <component>` (benchmark from the JSONL); `eos eval loading` (the LL suite in Claude Code, slice 1.13).

**One trial, in order:**
1. Create a clean directory outside the OS repo with no later history reachable: a copy of the fixture, or, for a case on a real repository, a local clone cut at its pre-fix commit (a temporary branch at that SHA, `git clone --no-local --single-branch --branch <tmp> --no-tags`, then the remote removed). Never a git worktree: it shares refs and objects with its repository, so `git log --all` would reach the fix commit.
2. Install the arm: `with` = generated adapter output of the component and its declared dependencies, exactly as a profile would install it; `without` = same tree minus the component; `prev` = the previous tagged version. A `recorded` arm is not run: it is the owner's past session on the same task (replay cases only), parsed from its transcript and graded on the same outcome checks, and it stands in for `without` where it exists.
3. Run the harness headless with the case prompt, a turn limit and a wall-time limit (a replay case for `experimental` ends at the playbook's first human gate, the go-ahead sheet, since OD-10 made the invocation the scope request), capturing the raw stream to `transcript.jsonl`.
4. Parse the transcript (§4) into the result record fields.
5. Grade: run `check` script in the directory; evaluate transcript assertions in code; call the rubric grader only if assertions of that type exist and the deterministic part passed.
6. Append the record; write `grading.json`.
7. Remove the directory (success) or keep it for inspection (failure, with a size cap).

**Isolation of user config** (the one statement of this rule; other documents link here). The harness must not read the user's global instructions or skills, or the baseline is contaminated. Claude Code: `claude -p --output-format stream-json --verbose` with a clean config and home so only the arm's `.claude/skills/` loads; `--bare` skips skills and CLAUDE.md and is used only for the `without` arm of bootstrap-less cases. Exact environment variables for relocating user config: verify in slice 1.11. A clean config holds no credentials, so slice 1.11 also records the auth recipe: the subscription through `claude setup-token` and `CLAUDE_CODE_OAUTH_TOKEN`, or an API key with a dollar cap the owner sets; never a credential copy ([security-and-privacy](../../architecture/security-and-privacy.md)). The driver runs one pinned harness binary and records its version. Measuring today's cost needs no isolated run: it reads the first-turn usage of existing session transcripts. The runner refuses to run if it detects user-level skills in the transcript's init data. Project hooks run in `-p` mode, so the fixture contains none unless the case tests hooks.

**Built runner** (`tools/eval/runner.mjs`, plan 040). It runs the steps above for the arms `prev` and `new`, with the gate of [eval-driven-development §6](eval-driven-development.md#6-the-regression-gate):
- `node tools/eval/runner.mjs run --cases <dirs> --arms prev=<ref>,new=<ref> --trials 3 --out <dir>`, then `runner.mjs report --results <dir>/results.jsonl --prev prev --new new`. The report exits 0 on accept, 1 on a regression or reject, 2 when inconclusive. When it lists cases for k more trials, run `run` again with those cases into the same `--out`, then `report` again.
- A trial at its turn or time cap is a fail with its cost (`capped`). An infrastructure error or a contaminated trial, capped or not, is `pass: null`, in neither passes nor cost. Only a trial that did not pass keeps its folders, named in `notes`.
- Only blocking graders decide `pass`: a code grader by default, an `llm` grader only with `blocking: true` in its frontmatter, set once [§7](eval-driven-development.md#7-calibrating-an-ai-judge) marks its judge blocking. Every grader's result stays in the record, with `advisory_pass` over all of them. A case with advisory graders only (`gated: false`) is listed, never compared.
- Each trial's folders carry a neutral id, never the arm's name, because a judge reads their paths. Each trial writes its run records to a scratch Vault (`EOS_VAULT`). The scratch Vault holds a copy of the fixture project only (for a `repo:` case, its own project's maps instead, below); the fixture template is read from the real Vault (`--vault`, else the Vault the resolver finds).
- **`cwd: repo:<key>[@<sha>][+<key>[@<sha>]...]`** runs a case on a real repository of the project the case lives in (the nearest folder above the case with a `project.yaml`, in the Vault under `projects/<id>/evals/`). The sha is in the cwd or in the case's `base:`; without one the tree is detached at the checkout's HEAD. The runner resolves each key before any trial (`--dry-run` shows it; an unknown key, a checkout that is a linked worktree or has another origin, or a sha the checkout lacks stops the run, exit 64): the owner's primary checkout is the first of the repository's `checkout:` and `paths:` in `project.yaml` whose `.git` is a folder and whose origin is the repository's remote. The trial tree is a local clone of it, never a worktree and never the checkout itself: `git clone --shared --no-checkout`, `remote.origin.url` kept as the checkout's own origin (so the project still resolves by remote), `remote.origin.pushurl` set to `https://no-push.invalid/` (no push can leave the machine), detached at the sha, then every branch, remote-tracking ref, tag and reflog removed, so `git log --all` reaches nothing later than the base (with no sha, the checkout's own short-named `origin/*` refs are kept, read-only). One repository is the trial directory itself (the agent starts in it); several are folders of it, one per checkout. The checkout is never fetched into, switched or given a worktree; fetching its refs beforehand (`git fetch origin` there) is the owner's step. The trial's objects are shared with the checkout through git alternates, so a commit past the base is unreachable by name or ref but not removed from disk.
- **Scratch Vault of a `repo:` case:** a copy of the project's `project.yaml`, `environment.md`, `conventions.md`, `INDEX.md`, `_topics.yaml`, `taxonomy.md` and `extensions/`, never its `tickets/`, `metrics/` or `evals/`, so the playbook resolves the project and no run record of another trial or a field run is visible. The real Vault is never written.
- **Graders** run in the trial directory with `EOS_CORE` (the arm's Core), `EOS_VAULT` and `EOS_TRIAL_VAULT` (the trial's Vault), `EOS_TRIAL_DIR` and `EOS_TRANSCRIPT`.
- **Caps.** `--max-min` (default 90) and `--max-turns` (default 150) apply to every case; a case sets its own with `max_min:` and `max_turns:` in `case.yaml`, which win for that case (`--dry-run` prints each trial's caps).
- `run --cases <dir>... --setup-only` makes and tears down the trial tree and scratch Vault of each `repo:` case with no arm, model or credential, and prints each clone's `git remote -v`, whether HEAD is detached and at which sha, its ref counts, the scratch Vault's files, the project `which-lite` resolves, and `removed: true`.

**Order and fairness.** Arms of one case run in the same invocation, order randomized; trials are sequential by default (parallelism of at most 2 to bound rate-limit errors and cost spikes).

**Replay and field runs, ours.**

*Replay.* Pick a past run of the playbook's outcome with known ground truth (fix commit, root cause, accepted change, findings accepted as valid). Build a clean tree at the commit before the fix, with no later refs reachable, and give only the original request text. Run the playbook arm against a baseline arm. The first round, which earns `experimental` (R2-D1), runs 3 cases x 2 arms x 2 trials, each to the playbook's first human gate (for the bug playbook, the go-ahead sheet: diagnosis only) or to its output on a gate-less route, graded against the historical outcome. Its gate cases run 3 trials (R2-D10). The owner's recorded session on the same task is the baseline arm where it exists (`recorded`). Grade the outcome (root cause matches the fix commit; in a full replay, the fix commit's tests fail before and pass after the agent's change) and the playbook's own promises: gates recorded, claims worded by their real status (an agent that could not reproduce must say `probable`). Replay fixtures from client projects stay in the Vault under `projects/<id>/evals/`. A replay cannot rewind a shared TEST environment: no TEST step in a case, and the confidence cap applies (B-GAP-11).

*Field runs.* Every real run is archived with its run state after `G-LEARN`, and the metrics scripts parse it. Per-playbook signals are shown in the monthly report and are never alarms; the readings stay candidate until 20 field runs are archived: a gate that never fails in 20 runs is a candidate to demote to a checkpoint, one that fails in more than half of them means the steps before it are weak; the same `X-INFO` input every run means add a source or a precondition; frequent `X-SCOPE` means the scope or size routes are wrong; a route never used in 20 runs is removed or its condition fixed; a median of minutes above 1.3 x the estimate means the estimate guidance at `S0.2` is wrong; rising escalations without new exceptions mean a step or input is under-specified. Each signal that crosses its reading becomes a playbook-feedback candidate through the learning gate, then a change note.

*Resume cases* (seeded run folder from run-state.md.tmpl plus a fixture at the matching commit): next at a phase boundary (no completed step repeats); right after a step with `Re-entry` (the check runs, the effect is not duplicated); `waiting-human` (question repeated as recorded, no later step starts); a later commit touching evidence files (dependent gate re-evaluated before `G-DOD`); a different recorded MAJOR (`X-CONFLICT`, no step runs).

## 4. Parsing transcripts

The parser is a small adapter per harness behind one internal event shape: `activation(component)`, `read(path)`, `tool(name, error)`, `subagent(start|stop)`, `usage(tokens)`, `end(time)`. Golden transcripts committed with the parser in `tools/eos/` (target) pin each parser; a harness upgrade that breaks them is caught by the adapter check, not discovered in a field run.

| Harness | Mode | Events used | Notes |
|---|---|---|---|
| Claude Code | `claude -p --output-format stream-json --verbose` | `system`/`init` (plugins, skills, MCP listed: verify no foreign component); assistant messages with `tool_use` blocks (`Skill` tool name, `Read`, `Bash`); matching user `tool_result` (error flag); final `result` event (usage totals, duration, cost, turns); subagent messages carry `parent_tool_use_id` | Activation = a `Skill` tool call, or a `Read` of the component's `SKILL.md`. Subagent tokens are attributed to the parent run |
| Other harnesses | archived (`changes/001-phase-0/c0-audit-8.md`) | — | Re-planned with their adapters when the multi-harness trigger fires |

**Rules.** Tokens come from the harness's own usage fields, never estimated from text (an estimate is allowed only as a labelled fallback and marks the record `tokens.estimated`). Time is the harness-reported duration where available, otherwise measured. Tool-call counts come from parsed events. A transcript that cannot be parsed is an `error`, not a failure.

## 5. Cost control

Evals spend tokens. Without limits, 10 cases x 3 trials x 2 arms is 60 runs per change. Caps are per kind, because an end-to-end playbook trial (reproduce, fix, full suite, review) is two orders of magnitude larger than a skill case. Starting values. Slice 0.8b calibrates them from its field runs and the recorded past sessions of slice 0.2; every run-token figure of the roadmap and the OD-7 budget are then recomputed from the calibrated caps before Phase 3 ([R2-D10](../../decisions/ADR-0012-plan-decisions.md)):

| Budget | Starting value | Reason |
|---|---|---|
| Per trial, skill or agent case: turns / wall time / tokens | 30 turns / 8 min / 150k | Stops a runaway trial; a trial over the cap is a fail with its cost and `capped` in its record, never an `error`, so an arm that loops shows ([eval-driven-development §6](eval-driven-development.md#6-the-regression-gate)) |
| Per trial, playbook end to end (scenario or replay) | 150 turns / 90 min / 1.5M | A replay trial for `experimental` stops at the first human gate ([R2-D1](../../decisions/ADR-0012-plan-decisions.md)), short of the 180–300 tool calls and 2–3.5 h that round 1 estimated for a whole bug run; a smaller cap turns every trial into a capped fail |
| Trigger query | 3 turns, 10k tokens, activation read as soon as it appears, then the run is stopped | Selection is decided at the first tool call |
| Per `eos eval` invocation | Skills and agents: 3M tokens (about 60 trials of an average case). Playbooks: no default; `--budget-tokens` is required: live trials × the per-trial cap, gate cases at 3 trials ([R2-D10](../../decisions/ADR-0012-plan-decisions.md)); a `recorded` baseline arm adds no live trial | A single change evaluation; a playbook round is estimated in tokens and wall time before it starts and runs in the background |
| Weekly full regression, all components | 10M tokens | Fits the weekly cadence; the monthly report shows actual spend |
| `--dry-run` | Prints estimated trials and tokens from previous records; refuses to start over budget | No surprise cost |

**Cost levers, in order:** run only *affected* evals on a component change (the component and its dependents from `eos-requires`); run triggers first (cheapest) and stop on a failure; cheaper model for rubric grading only when it agrees with the stronger model on the spot-check set; cache fixtures; skip arms whose result is already recorded for the same component version, model and harness version; reduce trials to 1 only for the authoring loop, never for a gate. A run that hits the budget stops, records what completed and reports the gap; it is never resumed automatically.

## 6. Mapping of existing assets

| Existing asset | What it is today | Becomes |
|---|---|---|
| `my-eval` skill | Reports pipeline cost per ticket from run data | The first field-metrics reporter: cost and phase breakdown from run state and transcripts ([field-metrics](field-metrics-and-reviews.md) §1) |
| The user-level `run-metrics/*.py` scripts (22 scripts: sessions, edits, test runs, stalls, big reads) | Manual transcript analysis | The metrics scripts of [field-metrics §1](field-metrics-and-reviews.md); reused for token, re-read and stall counts (`eos metrics`, slice 6.5, ports the ones the selected metrics need and retires the rest) |
| `docs-flow-eval` skill with `docs-eval-executor` and `docs-eval-reader` agents, arms and scenarios | A/B of docs flows with a blind reader | The template for *scenario* evals with arms and a blind grader; its arms become `with`/`without`/`prev` arms and the reader becomes a rubric grader with an evidence requirement |
| `ai-starter-kit/eval/` (fixtures, scenarios, arms, predictions, results) | Frozen corpus for the prd-flow | Seed of the replay and scenario corpus for the corresponding playbook; results migrated to JSONL once, then closed |
| `ai-kit retro.py` thresholds and telemetry hooks | Findings by threshold from 12 hook events | Regression detection thresholds and an input to field metrics ([field-metrics](field-metrics-and-reviews.md) §4) |
| `anthropics/skills` skill-creator scripts (`run_eval`, `aggregate_benchmark`, `improve_description`) | Official eval loop for skills | Used as-is for skills where subagents are available; `eos eval` is the harness-neutral fallback and the only path for non-skills |
| Other test fixtures, past skill-creator workspaces, kit tests of gates and hooks | Fixtures and iterations of existing assets | Fixtures move to the matching `<component>/evals/fixtures/`; workspaces are archived; kit tests stay tool tests, not component evals |

Reuse before writing: the runner starts as a thin driver over these assets, not a rewrite. promptfoo is adopted only if the declarative config pays off once the case count exceeds a few dozen ([archived research](../../archive/research/evaluation-practices.md) §8).
