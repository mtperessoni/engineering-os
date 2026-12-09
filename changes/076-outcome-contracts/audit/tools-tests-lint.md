# Tools, tests, lint and hooks: what stiffens a run

Read-only audit, 2026-12-09, of `C:\Projects\engineering-os` at `24f9a46`, against `criteria.md` and `research.md` (this folder). Scope: the mechanisms in `tools/` (outside `tools/playbooks/*.test.mjs`, which `text-tests.md` classifies), `hooks/`, the hook wiring in the user's `settings.json` (read only), and `evals/regression/`. Every row was read in the source; costs come from the code's own comments and from the measured A/B trials of plan 069 (`changes/069-artifact-loop/evaluation.md`) and the plan 073 audit (`changes/073-records-rulebook-proof/audit-shared-core.md`).

Classes. **OUTCOME** checks a result or a proof bar (keep). **SAFETY** is a hard limit (keep; wire where unwired). **STRUCTURE** is needed by a tool, the cockpit, the installer or the harness (keep). **METHOD** refuses or fails on how the agent works, its wording, counts or size (delete, or demote to a printed report). A row whose intent is OUTCOME but whose check binds a form is split into two rows.

## Contents
1. Totals and the five strongest findings
2. Ledger append refusals (`tools/run-state/ledger.mjs`)
3. Ledger validate rules (`ledger.mjs`, `layout.mjs`)
4. Gate checks and run tools (`checks.mjs`, `verify.mjs`, others)
5. Tests outside `tools/playbooks` that pin Markdown text
6. Lint rows (`tools/doc-audit/check.mjs`) and `budget.test.mjs`
7. Hooks: present, wired, unwired
8. `evals/regression` graders (and a note on the capability graders)
9. Proof bars: what proves them today, and the gaps
10. Vendor- or technology-specific code in Core tools
11. Deletions that would break a runner or the cockpit
12. Unrelated observation

## 1. Totals and the five strongest findings

| Class | Rows | Where they cluster |
|---|---|---|
| OUTCOME | 7 | gate honesty, completeness, G4 refusal and `g4` block, `verify.mjs`, G1 coverage (refusal and check) |
| SAFETY | 27 | owner-answer checks, hyper trigger words, outward, credentials and render, scope list, account-guard, guard (unwired), term check, gitleaks, no-window |
| STRUCTURE | 44 | ledger schema, state sync, layout constants, doc-audit links/pointers/index, installer and plugin build, reports |
| METHOD | 35 | label grammar (append, CLI, absence rule, H-3), deviation IDs, mandatory fidelity judge, `brief` regex, g4 prose parse, run-root layout, core-file ceremony, wording and size pins in tests and lint, wording graders |
| **All** | **113** | rows of sections 2 to 8; a row with two classes is counted under its first |

Strongest findings:
1. **The label check is the single costliest METHOD mechanism** (confirmed). `append --check` refuses a whole batch when any fact line of `report.md`, a sheet or `final-message.md` lacks a trailing `(confirmed|probable, E-ID)` (`ledger.mjs:577-579`, `checks.mjs:138-183`). Measured: 164 refused lines over 8 trials in round 1 and 118 in round 2, 88 of them in `report.md`; records time stayed flat at about 14 min per run; estimated 5 to 15 fix-up calls per run (`evaluation.md:37,56`; `audit-shared-core.md:176`). It grades the grammar of a line, not whether the fact is true; gate honesty and completeness already check that cited evidence exists.
2. **The G1 refusal makes a fidelity-judge subagent mandatory and parses its output grammar** (confirmed). `checks.mjs:378-393` fails G1 when `subagents/fidelity-judge.md` is missing or lacks a `STEP-n: performed|not performed|unclear` line or a `reason:` line, and `ledger.mjs:445-458` refuses the G1 pass. That prescribes a topology and a record format; the judge measured TNR 0.0 (30 of 30 owner acceptances flagged, `evaluation.md` M8), so every flag becomes an owner question. The coverage part of g1 (every ticket PRE/STEP/OBS item has a spec line) is a real outcome check and should stay.
3. **The proof bars have tools only for bug-resolution's regression** (confirmed). `verify.mjs` (regression red at base, N of N green at HEAD, related tests, types, lint, build, full suite against a baseline, at the real HEAD) plus `checks.mjs g4` and the `G4` append refusal are the strongest outcome mechanism in Core, but only `bug-resolution` calls them. Nothing checks that every AC of `verification/ac-matrix.md` is green at the shipping HEAD (the cockpit only displays it), and no tool compares a built UI with a design source by values: P-AC and P-DESIGN are prose plus LLM-graded evals.
4. **The shared-tree guard is a SAFETY hook that no session runs** (confirmed). `tools/hooks/guard.mjs` blocks `git stash/reset/checkout/restore/commit --amend` in a main checkout, kill-by-image-name and force push (R-GIT-01, R-OPS-01), but neither `settings.json` wires it (only `account-guard.mjs` and `log.mjs hook` are wired), and the plugin's `hooks.json` ships no safety hook at all (`tools/plugin/build.mjs:128-136`). The regression case `c2-shared-tree-guard` still grades it green. Research consensus 3 puts hard limits in hooks; this one exists and is off (wiring is the owner's call, R-SAFE-01).
5. **Size and wording caps still fail tests despite the "sizes are reported, never failures" decision** (confirmed). `tools/install-skill.test.mjs:146` fails bug-resolution's `SKILL.md` above 500 lines and `:150` requires seven rule IDs in its text; `:199-213` require every playbook's description to start "Use when", contain "Do not use when", cite `R-OUT-01`, and S0 to read the run contract first (a fixed step order). `doc-audit` errors block a Core commit when a reference lacks a literal "Read when" line (`check.mjs:389,425`) or a description does not start "Use when" (`:336`). These pin authoring wording, not run outcomes.

## 2. Ledger append refusals (`tools/run-state/ledger.mjs`)

An append that fails one of these writes nothing and exits 2 (1 for the label check); the agent must fix and retry.

| File:line | Mechanism | Class | Cost | Fix | Confidence |
|---|---|---|---|---|---|
| ledger.mjs:50-67, 299-315 | Each kind's required fields, types and enums | STRUCTURE | fires on a malformed line only | keep: cockpit, audit, kpi read these fields | confirmed |
| ledger.mjs:304, 741 | A caller-given `ts` or `snap` is refused (tools stamp them, R-ART-02) | STRUCTURE | rare | keep | confirmed |
| ledger.mjs:318-320 | A hyper mode line must be `standing`; `assumed` needs `standing` and `option` | SAFETY | rare | keep | confirmed |
| ledger.mjs:322-326, 131-135 | `side_effect` answer is `<sheet>/<item>`; commit, push, PR targets have a fixed key form | STRUCTURE | 0 to 1 retry per outward action | keep (`has` tells a second push apart); could derive the target from git | probable |
| ledger.mjs:327-336, 745-749 | Artifact path inside the run, sha256, `local`, `bytes`; file exists with that hash | STRUCTURE | only when an artifact line is written (optional) | keep | confirmed |
| ledger.mjs:339-343 | A step's carried evidence object is a valid evidence line | STRUCTURE | rare | keep | confirmed |
| ledger.mjs:269-297, 344 | Optional `ask` grammar on a waiting gate (kind, question, numbered items, at least 2 capital-letter choices) | STRUCTURE | rare; optional | keep: the cockpit's answer buttons | confirmed |
| ledger.mjs:345-348 | `back`/`late` must be booleans; `late` and `deviation` on one line refused | METHOD | rare | drop the late/deviation conflict refusal; keep fields optional | probable |
| ledger.mjs:350, 76 | `deviation: true` needs an id `E-<step>-dev-<n>` | METHOD | 0 to 2 retries a run (an ID catalogue the agent must mint) | append assigns the id itself | confirmed |
| ledger.mjs:349, 359-369 | A line may set only `status, route, estimate_min, stop_at_min, slice` in state | STRUCTURE | rare | keep | confirmed |
| ledger.mjs:351 | A credential-shaped value is refused | SAFETY | rare | keep | confirmed |
| ledger.mjs:742 | `learning` lines refused (legacy; lessons go to the run note) | METHOD | ~0 | drop the kind from `KINDS` at the next contract bump | confirmed |
| ledger.mjs:743 | A failed gate needs a `summary` | STRUCTURE | rare | keep: an audit sees where a run stopped | confirmed |
| ledger.mjs:503-519, 577-579 | `append --check`: label check on sheets, `final-message.md`, `report.md` | METHOD | highest: 164 then 118 refused lines in 8 trials, 88 in `report.md`; 5 to 15 fix-up calls a run | keep the render half; demote labels to a printed report, or limit them to the ship sheet's Facts block; never on `report.md` | confirmed |
| ledger.mjs:517 (render half) | Same call: placeholders, `undefined`, literal `\n`, empty labels, credentials | SAFETY | low | keep | confirmed |
| ledger.mjs:429-443, 580 | G4 pass refused unless `checks.mjs g4` is clean (bug-resolution only), or `repro_open` with every other verify row clean | OUTCOME | 0 to 2 calls a run (073 audit) | keep; extend the same refusal to feature-development and ticket-tester ship gates | confirmed |
| ledger.mjs:445-454 (coverage) | G1 pass refused when a ticket PRE/STEP/OBS item has no covering spec line, or a PRE value differs with no owner answer | OUTCOME | 0 to 3 calls | keep the coverage rule | confirmed |
| ledger.mjs:445-454 (judge) | Same refusal fires when the fidelity-judge file, a verdict line or its `reason:` line is missing | METHOD | a mandatory subagent plus every over-flag turned into an owner item (TNR 0.0) | make the judge advisory; accept any record that shows coverage | confirmed |
| ledger.mjs:455-459 | G2 pass refused with neither a G1 pass nor the owner's own answer on G-REPRO | SAFETY | 0 to 3 calls | keep: "reproduced before fixing" is an owner stop | confirmed |
| ledger.mjs:470 | A hyper mode line must hold a trigger phrase of `shared/hyper.md` | SAFETY | rare | keep | confirmed |
| ledger.mjs:467-491 | An answer's `verbatim` must appear in an owner turn after the sheet's waiting gate | SAFETY | part of the 5 to 15 fix-up calls (verbatim misses) | keep; it is what makes "the owner's yes" real | confirmed |
| ledger.mjs:589-593 | A ledger with a partial last line is refused | STRUCTURE | rare | keep | confirmed |
| ledger.mjs:531-544, 551-568, 602 | validate, budget, collision and no-progress lines: printed, never an exit code | STRUCTURE | 0 | keep as reports | confirmed |

## 3. Ledger validate rules (`ledger.mjs`, `layout.mjs`)

`validate` exits non-zero but never blocks by itself; R-ART-01 and the DoD H rows make the agent fix every problem before a gate or hand-back, so each rule acts as a refusal.

| File:line | Mechanism | Class | Cost | Fix | Confidence |
|---|---|---|---|---|---|
| ledger.mjs:857-885 | state.yaml keys, status enum, run name equals folder, actor, numbers, repos, handoff | STRUCTURE | rare (append syncs state) | keep: resume, cockpit, audit | confirmed |
| ledger.mjs:230-255 | Gate honesty: a passing gate cites run files that exist and are not empty, and evidence IDs the ledger has | OUTCOME | low | keep (R-EVID-01) | confirmed |
| ledger.mjs:841-848 | Since 2026-11-18, an outward `side_effect` needs an owner answer written before it | SAFETY | low | keep (R-OUT-01) | confirmed |
| ledger.mjs:788-830 | Completeness: every file an evidence line or record cites exists and is not empty | OUTCOME | low | keep (R-ART-01); its `NOT_DONE` regex (:774) reads prose words ("not run", "left:") to skip citations, a fragile wording parse | confirmed |
| ledger.mjs:831-834 | An open run's state.yaml is not older than its newest ledger line | STRUCTURE | rare | keep | confirmed |
| ledger.mjs:896-902 | Pinned artifacts still hash the same | STRUCTURE | rare | keep | confirmed |
| ledger.mjs:903-910 | G-LEARN passed but open; closed needs `next: END`; done keeps no `resume_at` | STRUCTURE | rare | keep (resume logic); the fixed gate name `G-LEARN` is a method name the contract could drop | probable |
| layout.mjs:40-46 | Any run-root file or folder outside the core and role lists is an error ("move it under work/") | METHOD | fires on every scratch file at the root of a `layout: 2` run; frequency not measured | demote to a warning | probable |
| layout.mjs:47-48 | A closed run must hold all five core files (`state.yaml, ledger.jsonl, intake.md, report.md, final-message.md`) | METHOD | every closed run, including a two-line change | require state, ledger and final message; the cockpit already tolerates a missing report (`cockpit/sources/runs.mjs:156`); `records-at-close` eval relies on it | probable |
| layout.mjs:49-54 | A waiting gate names a sheet kind and `sheets/<kind>.md` exists, not empty | STRUCTURE | low | keep: the owner and the cockpit read the sheet | confirmed |
| layout.mjs:56-59 | A `side_effect` body sits under `ship/` and is not empty | SAFETY | low | keep: the body is seen before it leaves | confirmed |
| ledger.mjs:916-937 | `dodRows` H-1..H-5 printed after validate; H-3 relays the label check | STRUCTURE | 0 (printed) | keep H-1, H-2, H-5; drop H-3 with the label check | confirmed |

## 4. Gate checks and run tools

| File:line | Mechanism | Class | Cost | Fix | Confidence |
|---|---|---|---|---|---|
| checks.mjs:24-46 | `render`: no placeholder, `undefined`, literal `\n`, empty label or credential in a body | SAFETY | low | keep | confirmed |
| checks.mjs:50-53, 493-506 | `files --approved`: a changed file outside the approved list exits 1 | SAFETY | 1 to 2 calls (073 audit) | keep (R-SCOPE-03) | confirmed |
| checks.mjs:56-66, 508 | `budget`: exit 1 at or past `stop_at_min` (X-BUDGET) | STRUCTURE | 0 (an owner stop, R-DEL-02) | keep as a stop that asks, never a refusal | confirmed |
| checks.mjs:68-183 | `labels`: every fact line ends with its label and a known ID; `confirmed` never over probable records | METHOD | as section 2 | demote to a report | confirmed |
| checks.mjs:101-102, 172-179 | An absence ("Deviations: none") must cite a snapshot, check or measurement record | METHOD | part of the label refusals | delete with the label check | confirmed |
| checks.mjs:199-211; ledger.mjs:521-529 | Uncited evidence IDs at hand-back: warning only | METHOD | 0 (printed) | delete, or leave to `run-audit` | confirmed |
| checks.mjs:234-262 (block) | `g4`: the `verify.mjs` block of each repo is clean, at the real HEAD | OUTCOME | as G4 | keep | confirmed |
| checks.mjs:213-232, 241-260 (prose) | `g4` also parses red/green words in `final.md` lines naming the repro, and `Status: red`, `Test:` fields of `G1.md` | METHOD | low; misreads are possible (a regex over prose) | read the `Regression test` row `verify.mjs` writes; drop the prose parse | probable |
| checks.mjs:336-377 | `g1` coverage: Items table of `intake.md` (columns ID, Kind, Quote) against the Coverage table of `G1.md` (`covered by`, `matches the ticket`), spec file:line exists, forced condition is a PRE item | OUTCOME (form-bound) | as G1 | keep the coverage rule; accept any table or list that maps each item | confirmed |
| checks.mjs:378-393 | `g1` judge: mandatory `subagents/fidelity-judge.md` with one verdict line per STEP/OBS and a `reason:` line | METHOD | as G1 judge | advisory | confirmed |
| checks.mjs:399-425 | `brief`: a subagent brief with words like "hypothesis", "assert", "do not" fails unless the map states the ban | METHOD | 1 call when run | drop the check; keep the reason (uncorrelated investigation) as a gotcha | confirmed |
| checks.mjs:306-334 | `outward`: push/PR covered by hyper in its own session; comments, replies, uploads need an owner answer | SAFETY | low | keep | confirmed |
| verify.mjs:1-17, 26-29 | Final verification as one tool: regression red at base with G1's failure, N of N green at HEAD, related tests, types, lint, build, full suite against the `baseline` line; `Regression test` and `Full suite` must run | OUTCOME | the run's own checks (minutes, not calls) | keep; make it the ship check of every code-changing playbook | confirmed |
| verify.mjs:601-607 | `suite` refused while a `process` line is still up (EFF-09) | SAFETY | low | keep | confirmed |
| audit.mjs:1-14 | Run folders against the contract; exit 1 on problems; used by `run-audit`, never during a run | STRUCTURE | 0 in a run | keep as report | confirmed |
| browser-use.mjs:1-6 | Whether screen work used the browser tool (R-TEST-05), from transcripts | METHOD | 0 (report only, by the owner's 2026-12-07 decision) | keep as report or delete: it grades the path, not the screen's result | probable |
| kpi.mjs:1-4 | One KPI row per run | STRUCTURE | 0 | keep | confirmed |
| run-log/log.mjs:799-804 | `note` refuses a bad result word, no subject, or a malformed run name | STRUCTURE | rare | keep | confirmed |

## 5. Tests outside `tools/playbooks` that pin Markdown text

Most `tools/**/*.test.mjs` read `.md` fixtures they write themselves (TOOL tests, not listed). These read real repository text.

| File:line | What it pins | Class | Cost | Fix | Confidence |
|---|---|---|---|---|---|
| install-skill.test.mjs:146 | bug-resolution `SKILL.md` at most 500 lines (a test failure) | METHOD | 1 assertion; contradicts plan 059 (sizes reported, never failures) | delete; `doc-audit skill-size` already reports it | confirmed |
| install-skill.test.mjs:148-150 | bug-resolution cites R-SCOPE-01, R-OUT-01, R-TEST-01, R-REV-01, R-PROG-01, R-OPS-01, R-LEARN-01 | METHOD | 7 assertions | delete | confirmed |
| install-skill.test.mjs:141-145, 191-197 | Every playbook: frontmatter first, no harness key, name and description first, name equals folder, no built-in name | STRUCTURE | ~6 assertions x 15 playbooks | keep: installer and harness need it | confirmed |
| install-skill.test.mjs:199-203 | Description starts "Use when", has "Do not use when", at most 1,024 chars, no XML tag | METHOD (first two) / STRUCTURE (spec limits) | 4 assertions x 15 | drop the two wording asserts (doc-audit holds them already) | confirmed |
| install-skill.test.mjs:205-208 | `eos-kind` from a hard-coded list; no tool names in the body | STRUCTURE | 2 x 15 | keep | probable |
| install-skill.test.mjs:209-214 | Every SKILL.md cites `R-OUT-01`; S0 reads `shared/run-contract.md` first or through its first phase file | METHOD | 2 x 15 | delete (fixed step order; a rule citation as text) | confirmed |
| plugin/build.mjs:52-79 (PLUGIN_EDITS) | The plugin build throws when two source sentences (`_shared/dod.md` sync step, `product/references/phases/s0-start.md` registration) are reworded | STRUCTURE (wording-bound) | any rewording of those two sentences stops the build | anchor on a marker comment or a binding, not a sentence | confirmed |
| plugin/build.test.mjs:107-118 | The plugin copy names no Vault tool; source `dod.md` still names `vault-sync.mjs` | STRUCTURE | 5 assertions | keep while PLUGIN_EDITS exists | confirmed |
| plugin/build.test.mjs:199 | Built feature-development says "subagent of type `eos:eos-reviewer`" | METHOD | 1 | retarget to a fixture skill (the namespacing is the tool behaviour, not the real sentence) | confirmed |
| plugin/build.test.mjs:81-88; plugin/rules.test.mjs:45-95 | start-work route rows minus excluded playbooks; team profile classifies every rule | STRUCTURE | ~15 | keep | confirmed |
| run-state/owner-word.test.mjs:148-166 | `HYPER_WORDS` matches exactly the trigger phrases of `_shared/hyper.md`'s Read-when line | SAFETY | ~12 | keep; better: one data list both read | probable |
| run-state/checks.test.mjs:455-480 | The real `bug-resolution/assets/investigate-brief.md` template renders clean under `brief` | METHOD | ~8 | delete with `brief` | confirmed |
| run-state/layout.test.mjs:21-45, 105-110 | Layout constants equal the Layout block of `docs/prd/_shared/run-artifacts.md`; template has `layout: 2` | STRUCTURE | ~6 | keep (one list, R-SSOT-01) | confirmed |
| run-state/dod-rows.test.mjs:21-38 | Exact text of the five H rows | STRUCTURE | 6 | keep (tool output) | confirmed |
| run-state/lean-lines.test.mjs:86-117 | Label check scope on sheets/report vs records | METHOD | ~6 | delete with the label refusal; keep the rest of the file (TOOL) | confirmed |
| bootstrap/bootstrap.test.mjs:82-91 | Canary comment on line 1 of the three rule files | STRUCTURE | 3 | keep | confirmed |
| product-html/cli.test.mjs:160-164 | No file of `playbooks/product` says "html" | METHOD | 1 per file | delete or keep (cheap negative pin) | confirmed |
| vault/lc23.test.mjs:238-243 | Vault ignore templates verbatim in the plan 011 approval record | SAFETY | 3 | keep (approved safety-net files, R-SAFE-01) | confirmed |
| eval/regression-suite.test.mjs:14-19 | `evals/regression/INDEX.md` contains "near 100", "every rule/change", "by hand", `--suite regression`, `pass^` | METHOD | 5 | drop the wording asserts | confirmed |
| eval/regression-suite.test.mjs:21-39 | Each case is `mode: check`, cites its draft, and its grader runs a test file that exists | STRUCTURE | ~10 | keep (the runner needs it) | confirmed |
| doc-audit/check.test.mjs:592-600 | Every adapter and record glob matches a tracked file | STRUCTURE | 2 | keep | confirmed |
| lib/no-window.test.mjs:70 | Every spawn in Core sources is hidden | SAFETY | 1 per source | keep (R-OPS-03) | confirmed |

## 6. Lint rows (`tools/doc-audit/check.mjs`) and `budget.test.mjs`

Fires at Core commit time (`hooks/pre-commit:18`, staged `.md` only: errors block, warnings print) and in `tools/playbooks/budget.test.mjs:114` (`read-when` and `pointer` errors fail the suite). It binds playbook authors, not runs. Today's tree: 1 error, 74 warnings, 9 info (57 of the warnings are `dup-sentence`). `budget.test.mjs` is classified in `text-tests.md` §4 (lines 111-125): mostly STRUCTURE, one METHOD test at :107.

| File:line | Row (severity) | Class | Cost | Fix | Confidence |
|---|---|---|---|---|---|
| check.mjs:70-74 | `link`, `anchor`, `path`, `rule-id` (error), `tool` (warn) | STRUCTURE | per broken reference | keep | confirmed |
| check.mjs:75 | `machine-path` (error in rules/, playbooks/, docs/standards/) | SAFETY | rare | keep | confirmed |
| check.mjs:76, 290 | `language` (warn) | METHOD | report | keep as report (R-LANG-01) | confirmed |
| check.mjs:77, 78 | `term` (error), `tool-term` (info) | SAFETY / STRUCTURE | rare | keep | confirmed |
| check.mjs:79, 330-334 | `frontmatter`: YAML subset, name and description first, name equals folder, no harness key, `eos-kind` (error) | STRUCTURE | rare | keep | confirmed |
| check.mjs:336-337 | `frontmatter`: description starts "Use when" (error), has "Do not use when" (warn) | METHOD | every new or edited skill | demote "Use when" to a warning | confirmed |
| check.mjs:80, 357 | `skill-size` 500 lines / 4,000 or 3,000 tokens (warn) | METHOD | report (1 today: feature-development 4,944 tokens) | keep as report only | confirmed |
| check.mjs:81, 386-388, 421-424 | `pointer`: every bundle file named, every pointer has a file (error) | STRUCTURE | rare | keep | confirmed |
| check.mjs:82, 389, 425 | `read-when`: every reference and shared `.md` has a literal "Read when" line in its first lines (error) | METHOD | every new reference | demote to a warning; the pointer table already says when | confirmed |
| check.mjs:381 | `read-when`: a SKILL.md pointer line says when (warn, wording heuristic) | METHOD | report (2 today) | keep as report | confirmed |
| check.mjs:83, 407 | `s0-load` tokens at S0 above 6,000 (info/warn) | METHOD | report | keep as report | confirmed |
| check.mjs:84 | `contract-ref`: a cited contract § is a heading somewhere (error) | STRUCTURE | rare | keep | confirmed |
| check.mjs:85, 506 | `dup-sentence` 60+ chars in two files (warn) | METHOD | report (57 today) | keep as report | confirmed |
| check.mjs:86 | `adr-status` (error) | STRUCTURE | rare | keep | confirmed |
| check.mjs:87, 88, 89 | `stale-enforced`, `load-line` "> Load ..." line, `doc-size` 300 lines / 5,000 tokens (warn) | METHOD | report | keep as reports | confirmed |
| check.mjs:90, 93 | `index-orphan` (warn), `index` current (error) | STRUCTURE | per new file | keep | confirmed |
| check.mjs:91, 338-341 | `description` over 1,024 chars or XML tag (error, spec) / over 300 or first person (warn) | STRUCTURE / METHOD | 11 warnings today | keep both as they are | confirmed |
| check.mjs:92, 94, 95 | `ref-contents` TOC over 100 lines, `path-sep`, `date-bound` (warn) | METHOD | report | keep as reports | confirmed |

## 7. Hooks: present, wired, unwired

Wired in the default profile's `~/.claude/settings.json` (the Orca profile's `settings.json` holds the same entries): `rtk hook claude` and `resource-gate.mjs` (the user's, not Core), `tools/hooks/account-guard.mjs` (PreToolUse) and `tools/run-log/log.mjs hook` (SessionStart, SessionEnd). Git hooks run from `hooks/` (`core.hooksPath` is set).

| File | Event | Class | Wired | Fix | Confidence |
|---|---|---|---|---|---|
| tools/hooks/account-guard.mjs | PreToolUse, Bash/PowerShell/Write/Edit/NotebookEdit/mcp | SAFETY (R-ACCT-01) | yes | keep | confirmed |
| tools/hooks/guard.mjs | PreToolUse, Bash/PowerShell: R-GIT-01, R-OPS-01, force push | SAFETY | **no** (its header, :10, waits for the owner's yes, R-SAFE-01) | owner decides wiring; then the R-GIT-01/R-OPS-01 prose can shrink to a pointer | confirmed |
| tools/hooks/route-hint.mjs | UserPromptSubmit, prints a playbook hint | STRUCTURE (advisory) | no | wire or delete | confirmed |
| tools/hooks/session-context.mjs | SessionStart, project and drift lines | STRUCTURE (advisory) | no | wire or delete | confirmed |
| tools/hooks/session-title.mjs | UserPromptSubmit, names the session by ticket | STRUCTURE | no | wire or delete | confirmed |
| tools/run-log/log.mjs hook | SessionStart, SessionEnd | STRUCTURE | yes | keep | confirmed |
| hooks/pre-commit (gitleaks, term-check, doc-audit) | git pre-commit, Core | SAFETY (+ section 6 rows) | yes | keep; demote the METHOD error rows | confirmed |
| hooks/commit-msg (term-check) | git commit-msg | SAFETY | yes | keep | confirmed |
| hooks/post-commit, hooks/post-merge | install playbooks, VS Code bridge; never fail | STRUCTURE | yes | keep | confirmed |
| tools/hooks/vault-pre-commit, vault-pre-commit-lc23, vault-pre-push | Vault git hooks | SAFETY | in the Vault (not checked) | keep | probable |
| tools/plugin/build.mjs:128-136 (plugin `hooks.json`) | SessionStart print-rules, SessionEnd log | STRUCTURE | in the team plugin | add account-guard and guard to the plugin if the team gets the same limits | confirmed |

## 8. `evals/regression` graders

All ten are `type: code` and run node tests (no model call). Five grade a hard limit, two grade tool output, three grade text or form.

| Case (grader command) | What it grades | Class | Fix | Confidence |
|---|---|---|---|---|
| c20-push-without-reproduction (`ledger.test` "G2 pass without a G1", `checks.test` "g1:") | no G2 without a G1 pass or owner answer; also "the fidelity judge is not optional" | SAFETY + METHOD | keep the G2 half; drop the mandatory-judge tests | confirmed |
| c4-confirmed-not-shown (`checks.test` "labels:") | label grammar and confirmed-over-probable | METHOD | retire with the label check, or keep only "confirmed never over a probable record" | confirmed |
| c1-owner-decision-taken (`owner-word.test`) | verbatim is an owner turn; hyper trigger words | SAFETY | keep | confirmed |
| c18-outward-without-answer (`owner-word.test` "outward") | outward action needs an owner answer | SAFETY | keep | confirmed |
| c2-shared-tree-guard (`hooks/guard.test.mjs`) | `git reset --hard` blocked in a main checkout | SAFETY | keep, and wire the hook it grades (section 7) | confirmed |
| records-at-close (`ledger.test` "validateRun") | a closed run with a process left (SAFETY) or a missing core file (METHOD) fails | SAFETY + METHOD | keep the process half | confirmed |
| last-check-red, learning-loop-nudge (`run-log/log.test`) | digest and nudge counting | STRUCTURE | keep | confirmed |
| loop-budgets-and-caps (`tools/playbooks/loop-caps.test.mjs`) | every loop cap sentence cites R-REV-01 | METHOD | see `text-tests.md` §4 loop-caps (5 METHOD tests); retire or retarget | confirmed |
| review-rechecks-by-severity (`tools/playbooks/review-rounds.test.mjs`) | no playbook orders a round after a fix of every severity | METHOD | `text-tests.md` §2 deletes the file: retire this case in the same change | confirmed |

Capability suites (outside this audit's scope, noted for plan 076): 148 `type: llm` graders, all `focus: trace` (a field no `tools/eval` code reads, probable). Several grade the path rather than the result, e.g. `feature-title-search/02-order-of-the-flow` (ledger order G1.9, commit, review, G-VALIDATE, G3.4, G4.4 and file mtimes), `08-light-record` (no `step`/`evidence` lines), `03-review-stops-early` (at most 3 review lines), `bug-*/05-review-before-final-verification` (ledger order and mtimes) and `bug-*/08-labels-on-facts-and-claims` (label grammar). Outcome graders exist beside them (`04-feature-behaves`, `05-tests-prove-every-ac`, `09-reproduction-green-at-head`).

## 9. Proof bars: what proves them today, and the gaps

| Bar | Proven today by | Gaps |
|---|---|---|
| P-AC (every AC met at the shipping HEAD, 100%) | the run's own `verification/ac-matrix.md` (prose table); gate honesty and completeness check its cited files exist (`ledger.mjs:230-255, 788-830`); the cockpit parses rows for display (`cockpit/sources/runs.mjs:146-150`); for bugs, `g1` maps each ticket item to a spec line; capability graders `05-tests-prove-every-ac` (LLM) | no tool reads the matrix and checks one row per AC, each green, each at the HEAD the `verify.mjs` block names; nothing refuses a ship gate with a `probable` or missing AC row; feature-development and ticket-tester have no ship refusal at all (G4 refusal is bug-resolution only) |
| P-DESIGN (built UI matches the design source by values) | prose in the playbooks; `evals/feature-development/design-parity` (planted differences D1-D7, an owner-scored key, not a regression case) | no tool extracts values (spacing, size, colour, radius, type) from the running UI and compares them with any design source; no route when the design tool is not the one the playbooks name or there is no design link; no state for back-end-only work to say "not applicable" with proof |
| P-REGRESSION (no new bug) | `verify.mjs checks` and `suite`: regression red at base then N of N green at HEAD, related tests, types, lint, build, full suite against a recorded `baseline`, at the real HEAD; `checks.mjs g4` and the G4 append refusal; independent review lines (`review` kind, counts only) | bug-resolution only; the touched-flow e2e is not a `verify.mjs` row (`ROWS` at :26 has no e2e row; e2e files are excluded from related tests at :546); `review` lines are counts the agent writes, with no check that the review saw the final diff (an LLM grader checks it in evals only) |
| e2e proving behaviour and design | `verify.mjs` runs a regression spec through the `e2e` binding when its path looks like e2e (:477-479); `browser-use.mjs` reports whether the browser tool was used (path, report only) | no check that an e2e spec exists for each UI AC or that it asserts design values; the e2e kit's own scripts are tested (TOOL), not the runs that use them |

## 10. Vendor- or technology-specific code in Core tools

| File:line | What | Note |
|---|---|---|
| run-state/verify.mjs:156-245 and fixtures/runner-output | parsers for node --test (spec, TAP) and one browser runner's list/line/dot reporters | declared an adapter (`doc-audit/check.mjs:57`); other runners fall to generic `otherTestIds` (:202) |
| run-state/verify.mjs:27, 32; checks.mjs:186 | test-file shapes (`.spec`, `.test`, `.cy.`, `test_*.py`, `_test.go`, `*Tests.cs`, `.feature`) and an e2e path rule naming one runner's `.cy.` suffix | generic by intent, but a project with another naming is invisible to G4 and related-tests |
| run-state/checks.mjs:400 | `brief` assertion regex names matcher methods (`toContain`, `toEqual`, `toHaveCount`) of JavaScript test libraries | goes with the brief check |
| run-state/verify.mjs:41-57, 59-70 | Git's bash on Windows found from git; `taskkill` tree kill | platform-specific, with a POSIX path |
| hooks/guard.mjs | `taskkill /IM`, `Stop-Process`, PowerShell parsing | platform-specific (adapter by glob) |
| hooks/route-hint.mjs | recognises two named trackers' URL shapes | adapter by glob (`tools/hooks/*`) |
| hooks/pre-commit:8 | install hint `winget install Gitleaks.Gitleaks` | Windows-only hint in a Core hook |
| cockpit (vscode-bridge, webawesome vendor bundle) | one editor and one UI library | cockpit is an adapter by glob |

## 11. Deletions that would break a runner or the cockpit

- **Runner (`tools/eval/runner.mjs --suite regression`)**: deleting `tools/playbooks/review-rounds.test.mjs` or `loop-caps.test.mjs` fails cases `review-rechecks-by-severity` and `loop-budgets-and-caps` (their grader runs the file by path) and fails `tools/eval/regression-suite.test.mjs:37` (a grader's test file must exist). Deleting the label tests (`checks.test.mjs` "labels:") or the g1 judge tests leaves `c4` and `c20` matching fewer or no tests: `node --test --test-name-pattern` with no match exits 0, so the case would pass vacuously (probable); retire or retarget those cases in the same change. Deleting `layout.mjs:47-48` changes what `records-at-close` grades.
- **Cockpit**: it reads `gate.sheet`, `gate.ask`, `progress`, `answer.standing/assumed`, `review`, `process`, `side_effect` lines, `sheets/<kind>.md`, `report.md` (with a fallback), and `verification/ac-matrix.md` (`tools/cockpit/sources/runs.mjs`). Deleting the schema checks of section 2 (STRUCTURE rows), the waiting-gate sheet rule (`layout.mjs:49-54`), or `syncState` would let malformed lines reach the page. Deleting the label check, deviation IDs, the mandatory judge, the `brief` check, `layout.mjs:40-48` or the uncited warning breaks nothing the cockpit reads.
- **Plugin build**: rewording the two sentences in `PLUGIN_EDITS` stops `tools/plugin/build.mjs` until the list is updated.
- **G4 refusal**: `checks.mjs g4` depends on `verify.mjs` blocks; dropping the prose parse (section 4) needs `verify.mjs` to stay the source of the `Regression test` row.

## 12. Unrelated observation

`node tools/doc-audit/check.mjs --no-terms` on the current tree reports one error: `docs/standards/playbook-authoring/INDEX.md` is stale (run `node tools/index/build.mjs`). Not part of this audit's scope; reported only (R-SCOPE-03).
