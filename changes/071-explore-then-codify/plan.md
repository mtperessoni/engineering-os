# Plan 071: explore live with the Playwright MCP, then write the spec once

Status: the owner said yes on 2026-12-03 ("corrija e aplique o plano"), with the recommended answer to each open question. Size L ([R-DEL-05]): it changes the agents, the shared method, five playbooks, the e2e kit template and a rule, and crosses the Core and Vault boundary. The design review ran before slice 1 ([Design review](#design-review)). Done: Core slices 1 to 4 ([Slices 1 to 4 log](#slices-1-to-4-log)). Open: slices 5 and 6, in project `a`'s own session. Slice 6's measure was read on 2026-12-12 by plan 088 (result P088-S1, [baseline](../088-e2e-speed-from-research/baseline.md)); EFF-36 is now another rule (plan 076), so the standards entry this plan promised is not added.

**Request** (Portuguese, translated): audit the e2e part of every run and skill, because the test step feels slow; the owner suspected the write, run, fail, fix, rerun loop. Compare the Playwright MCP with specs written step by step, research best practices, then "use the MCP to the maximum to explore, search, reproduce, and only after finding it write the spec and use it"; a recheck only reruns the spec. Make every skill that tests follow the same method, with shared docs loaded by progressive disclosure ("know how to do a thing in the system without searching") and a rule, so that any request to test follows this format.

## Why

Measured on 2026-12-03 over 64 runs with a browser phase (feature-development, ticket-tester, bug-resolution, projects `a` and `c`), from ledgers and transcripts. [M] measured, [E] heuristic. The parser and its aggregate are kept in `measure/` (`analyze.mjs`, `report.mjs`, `agg.json`), so slice 6 reruns the same classification.

| Fact | Value |
|---|---|
| E2e phase, median / p75 [M] | 42 / 64 min; about 50% of a run's busy time (53% in the last 25 runs) |
| Spec executions per run, median / p75 [M] | 12.5 / 19; 889 in all, half red (442) [E] |
| Red followed by a spec edit and a rerun [E] | 64% of reds, about 4.4 per run |
| Throwaway discovery or probe spec executions [E] | 28% of executions (247, 329 min) |
| Duration of one execution, median [M] | red 79 s, green 43 s: a red waits out long timeouts (specs set 90 to 600 s; Playwright's `actionTimeout` and `navigationTimeout` default to no limit) |
| Fixed cost of one execution [E] | 20 to 26 s to launch, log in and navigate |
| Where e2e agent-time goes [M] | inside spec processes 45%; before the first run (setup, reading, first spec) 25%; gaps after a red 9% (median 21 s); after the last run 11% |
| Other e2e costs [M; category E] | run records 13% (22% in the last 25 runs); reading and parsing test output about 19%; login, env and port checks 9% |
| Red causes, first error line [E, about 60% agreement with a hand check of 44] | assertion or value 154 (intended reds included), locator 101, login or tenant 59, timing 19, data 14 |
| Playwright MCP inside a run [M] | 2 of 64 runs; 0 of the last 25 |

Why the MCP is not used (confirmed unless marked):
1. The rules prescribe a discovery spec: `ticket-tester/references/checks-and-proofs.md` §2 and `_shared/qa.md`; only `bug-resolution/references/reproduction.md` §2a names the MCP, as an option.
2. The user-level MCP server runs `--headless` without `--isolated`: one browser profile per machine, so a second session gets "Browser is already in use".
3. Nothing hands a saved login to the MCP, and a typed credential is forbidden.
4. Probable: `eos-executor` and `eos-investigator` list their tools, without `mcp__playwright`, so the subagents that run every e2e phase cannot reach it. Slice 1 checks it.

Plan 068 already measured the context side (51.8% of e2e calls were lookups; the kit's eval: 4.1 against 11.7 min, 1 against 3 reds). This plan keeps that context and changes how a run reaches a screen and how fast a spec fails.

## Research

Two reports (`<scratchpad>/playwright-research.md`, `<scratchpad>/best-practices-2.md`), each claim with its source:
- **Hybrid wins.** MCP alone pays model cost on every verification (Slack, about 200 runs: 5 to 8 min and $15 to 30 per run, about 20% identical paths) and leaves no regression. Specs written blind failed 8% to 48%, mostly on locators and wrong assumptions about the UI. Exploring live and then writing the spec is how Playwright's own generator works (it performs each step and writes the code it recorded). https://slack.engineering/agentic-testing-where-agents-fit-in-the-e2e-testing-stack/ , https://playwright.dev/docs/test-agents
- **MCP over the Playwright CLI for us.** With Claude Code's deferred tool loading and the MCP's snapshots written to files, tokens are about even (Checkly, July 2026); in Slack's runs the CLI was slower and less reliable. https://www.checklyhq.com/blog/mcp-vs-cli-token-efficiency/
- **Every MCP action prints the Playwright code it ran**; `browser_generate_locator` (caps `testing`) gives a stable locator; `browser_find` and a scoped snapshot (`target`, `depth`) are far cheaper than a full tree. https://playwright.dev/mcp/snapshots
- **Isolation and login**: `--isolated` keeps the profile in memory; `--storage-state` or `browser_set_storage_state` (caps `storage`) loads a saved login; subagents that name a configured server share the parent's connection, while an inline `mcpServers` definition in the agent gives it its own. https://playwright.dev/mcp/configuration/options , https://code.claude.com/docs/en/sub-agents
- **Fail fast**: set `actionTimeout` about 10 s, `navigationTimeout` about 20 s, `expect` 5 s, test 30 to 60 s; `-x` while authoring; `--last-failed`; `--no-deps` while a saved login is fresh; `reuseExistingServer`. https://playwright.dev/docs/api/class-testoptions , https://playwright.dev/docs/auth , https://playwright.dev/docs/test-webserver
- **The tool writes the evidence**: a reporter of about 40 lines writes per test the AC tag, status, duration, first error line and artifact paths, from documented reporter fields. https://playwright.dev/docs/api/class-reporter
- **Read a failure without a browser**: `error-context.md` (the page's aria snapshot at failure), then `npx playwright trace actions|action <n>` (1.59+). https://playwright.dev/docs/release-notes
- **Rules**: a short rule that points to a doc with the checklist; hooks only for what has no exception. https://code.claude.com/docs/en/best-practices
- **Journey docs from successful runs** raised web-navigation success by 51% relative in one study. https://arxiv.org/abs/2409.07429
- Not found: a benchmark of explore-then-write against write-run-fix. Slice 6 measures ours.

## Decisions

| ID | Decision |
|---|---|
| D1 | **One method, four moves**: context (kit brief, recipe, product map; the app's source last), explore live with the MCP, write the spec once from the code the session printed, revalidate by rerunning the spec. Exploring proves nothing; the spec run is the proof, and every existing gate stays (red on the assertion at the base, N of N with `--repeat-each`, flag off, console and network). |
| D2 | **The MCP, not the CLI.** Pinned version (0.0.83), started through one launcher, `tools/browser/mcp-server.mjs` (`--isolated --caps=testing --output-dir <tmp>/eos/mcp/<pid>`, plus `--headless` unless `EOS_BROWSER_HEADED=1`). Each `eos-*` agent that tests defines its own server inline, so parallel agents never share a browser; the user-level server uses the same launcher. The `storage` caps stay off: they add tools that read cookie and storage values into the transcript. `config-check` fails a Playwright MCP definition without `--headless` ([R-OPS-03]) or `--isolated`. |
| D3 | **Login by file, never typed.** The kit's `npm run session -- <identity>` reuses or renews the saved login, writes an init script (page prep, session keys) and prints the paths and a login code; the MCP's run-code action runs that code, which names file paths only (`browser_set_storage_state` refuses files outside the workspace roots). No credential, token or storage-state content enters the context. A project without a kit gets the code from `mcp-server.mjs --login-code <state.json>` over the probe's login (`_shared/ac-verify.md` §2, One login per identity). |
| D4 | **Exploration discipline**: act on a known locator, else `browser_find`, else a snapshot scoped by `target` and `depth`, a screenshot only for a visual defect; each action reaches a new state, the same state twice means the path is not understood; requests are saved to a file for waits and API data; the session's printed code and `browser_generate_locator` give the locators, never an element ref (`e42`); a few lines in `exploration.md`. |
| D5 | **Fail fast, rerun little**: the kit config, the one home of timeouts, gets `actionTimeout` 10 s and `navigationTimeout` 20 s; `expect` stays 10 s and the test 60 s; authoring runs with `-x` and by file and line; a red is read through the evidence file, then `error-context.md`, then the trace CLI; a red on a locator or a wait goes back to the MCP for that step, never a third blind edit. |
| D6 | **The tool writes the e2e evidence**: a kit reporter writes `evidence.json`; the run cites it instead of parsing logs or writing per-test records by hand. The ledger side stays with plan 069 (`ledger.mjs`, run contract), which this plan does not touch. |
| D7 | **Docs that guide**: a recipe per "how to do X" (goal, entry route, steps with their locators, data, the visible expected result, the spec that proves it, the date), written by the Kit retro from a successful exploration, reached by `npm run brief -- <area>`, then the recipe, then the product map. |
| D8 | **One rule, R-TEST-05** in `delivery.md` (R-TEST-04 is a merged ID, never reused), pointing to the method doc, so a plain "testa isso" outside a playbook follows it. Shown as today vs proposed ([R-DEL-06]). Kept after slice 6 only with a measured gain of about 10% ([EFF-29]). |
| D9 | **Not adopted**: Playwright's healer agent (it may change assertions, against [R-TEST-03]); the Playwright CLI; hooks (the kit's `npm run check` refuses `waitForTimeout`, `networkidle` and element refs instead). Plan 068 slice 4 (screens and the exploring guide) is absorbed here; its slice 7 is checked against this plan before it runs. |
| D10 | **Fallback**: a discovery spec only when the MCP is unavailable, named as a deviation in the run's report. |

## Slices

| # | Size | Store | What | Done when |
|---|---|---|---|---|
| 1 | M, 75 min | Core + user config | D2, D3: inline MCP in `agents/eos-executor.md` and `eos-investigator.md`; the user-level entry (owner's yes); `config-check` rule; the kit's login-state command | an `eos-executor` explores a fixture page signed in through the MCP with no credential in any file or transcript; two agents at once each get their own browser, or the limit is recorded; `config-check` tests pass |
| 2 | M, 120 min | Core | D1, D4, D5, D10, D8: `_shared/browser-testing.md` as the one home of the method, with a table per moment (reproduction, AC proof, QA hunt, re-test, PR fix, plain request); R-TEST-05 and its index row; `reproduction.md` §2a, `checks-and-proofs.md` §2, `qa.md` loop guards, `ac-verify.md` §2, `feature-development/references/tests.md`, `ui-traps.md` and the kit's `writing-a-spec.md` and `red-triage.md` point to it | no playbook prescribes a discovery spec while the MCP is available, pinned by a playbook test; the budget test passes |
| 3 | M, 120 min | Core | Each playbook at its moment: bug-resolution P1 (explore, red spec, G1 unchanged), P4 and P6 (the same spec green N of N, verification reruns it); feature-development Tests (each AC flow explored then written, the hunt by MCP, a fix reruns only the failed spec); ticket-tester P2 to P4 (rows explored then written, base batch and re-test rerun specs only); pr-feedback (its e2e exception reruns existing specs); e2e-kit retro (exploration to recipe); the briefs name the method doc within their 5 paths | the playbook tests pin each moment; the suite passes except known failures |
| 4 | M, 60 min | Core | D5, D6 in the kit template: timeouts, `-x` guidance, `reuseExistingServer`, `--no-deps` on a fresh login, `support/evidence-reporter.mjs`, `run.mjs` prints the evidence summary, `check-kit` refuses `waitForTimeout`, `networkidle` and element refs; a doc section with the same settings for a tracked suite (nothing written in a client repository) | on the fixture a missing element fails in 15 s or less; `evidence.json` lists AC tag, status, duration, first error line and paths; template tests pass |
| 5 | M, 90 min | project `a`, its own session | The kit upgraded to the template; recipes for the most-tested areas from past explorations; the MCP checked against the TEST target | `doctor` green; each new recipe cites a green spec |
| 6 | S, 60 min + runs | project `a` | Three to five real runs measured against the baseline above | each target recorded met or not; EFF-36 added to `efficiency.md` with the result |

Order: 1, then 2 and 4 (independent), then 3, then 5 and 6. Core total about 6.5 h; project `a` about 2.5 h.

## Goal and measures

Baseline is the table in Why (64 runs). Targets for slice 6:

| Measure | Baseline | Target |
|---|---|---|
| E2e phase, median | 42 min | 25 min or less |
| Spec executions per run, median | 12.5 | 6 or less |
| Discovery spec executions | 28% | 0 where the MCP is available |
| Red execution, median | 79 s | 30 s or less |
| Reds on a locator, login or wait per run | about 3 | 1 or less |
| Runs with a UI that explore through the MCP | 2 of 64 | all |

## Out of scope

- The ledger and run-record cost outside the e2e evidence file: plan 069.
- Setup before the first run beyond the login (server start, env checks): reported, a later plan if slice 6 shows it still dominates.
- Writing in a client repository's tracked suite: settings are proposed as a doc, never applied.

## Questions, answered

The owner's go-ahead took the recommended answer to each (2026-12-03):
1. D2: this plan changes the user-level Playwright entry. Done in the three user configs (`~/.claude.json` and each Orca profile's), each backed up as `.bak-2026-12-03-plan-071`.
2. D9: plan 068 slice 4's exploring guide is absorbed here; its seeds and the doctor's staleness check stay with 068, and its slice 7 is checked against this plan (logged in plan 068).
3. D8: R-TEST-05 is always loaded, one line in `delivery.md`.

## Design review

One round before slice 1, 13 findings, each folded in:
1. Subagents list their tools: `mcp__browser__*` added to both agents, with an inline server each. The plugin's agents may ignore `mcpServers`: gap 1.
2. A saved login loses what page prep and session keys add: the kit's `mcpInitScript` restores them in the MCP browser.
3. Tokens: the `storage` caps are off, the method forbids reading cookies, storage and auth headers, and housekeeping C4 prunes `<tmp>/eos/mcp/<pid>/`.
4. Plan 068 slice 2 owned timeouts and the proof command: this plan delivered the timeouts and `evidence.json`; plan 068's log records it.
5. Measurement: the parser and baseline are kept in `measure/`; slice 6 needs 8 runs or more and notes which other plans changed the runs.
6. Output dir per process, and `config-check` scans the user configs and the agents' inline servers.
7. The MCP browser is the harness's: no `process` line (method §2).
8. EFF-29: the rule was asked for by the owner; its gain is checked at slice 6.
9. Timeouts have one home, the kit config; `expect` stays 10 s.
10. LC-13: the method names capabilities, not tool names, where it can.
11. Feature-development keeps no red run (method §5).
12. Housekeeping prunes MCP output; pr-review needs no change; start-work is covered by R-TEST-05.
13. One name, "recipe", for the how-to docs (D7 said "journey or recipe").

## Slices 1 to 4 log

2026-12-03, one session.
- **Slice 1.** `tools/browser/mcp-server.mjs` (pinned install under `%LOCALAPPDATA%/eos/playwright-mcp/0.0.83`, `--login-code`) with 5 tests; `eos-executor` and `eos-investigator` get `mcp__browser__*` and an inline server (started through `node -e` on `EOS_CORE`, since agent frontmatter does not expand variables); `config-check` `browserMcpFindings` and `browserMcpEntries`; the three user configs use the launcher. Evidence (confirmed): a fresh `claude -p` session lists the `playwright` tools without storage tools; a real `eos-executor` navigated a fixture page with its own `browser` tools and printed `await page.goto(...)`; the login code loaded a saved state (`cookie:present`), and no value appeared in the output.
- **Slice 2.** `_shared/browser-testing.md` (the method, a table per moment, the fallback as a deviation); R-TEST-05 in `delivery.md`, its row in `rules/index.md`, `keep` in `profiles/team.yaml`; the discovery-spec wording replaced in `reproduction.md`, `p1-reproduce.md`, `checks-and-proofs.md`, `test-plan.md`, `qa.md`, `ac-verify.md`, `tests.md`, `ui-traps.md`.
- **Slice 3.** `p6-verify.md` reruns the reproduction's spec; `pr-feedback` reruns the existing spec; the agents' body points to the method; housekeeping C4 prunes MCP output. The retro's recipe step was already in `e2e-kit/references/retro.md` (a flow the spec wrote becomes a recipe, from the run's records, which now include `exploration.md`). No brief changed: every e2e phase runs in an `eos-*` agent whose body names the method.
- **Slice 4.** Kit template: `actionTimeout` and `navigationTimeout`, `support/evidence-reporter.mjs` (`evidence.json`), `run.mjs` prints the failures from it, `npm run session` with `setup/session.setup.ts`, `check-kit` refuses a fixed sleep, network idle and element refs; `writing-a-spec.md`, `red-triage.md`, `README.md` and `architecture.md` updated.
- **Tests.** `tools/playbooks/explore-then-codify.test.mjs` (12) pins each moment; 9 older tests updated where they pinned the discovery-spec wording or the rule counts. Full suite: see the hand-back.
- **Deviation.** The two agent files were edited by a node script, against [R-EDIT-01]; later Markdown edits were direct.

**Final review, round 1** (`eos-reviewer`, over commit `2faefea`): no Critical or High; 4 Medium and 3 Low, each a defect inside this diff, fixed with its test first except the last:
- the first start's `npm install` had no lock: it now installs into a folder of its own and renames it into place;
- `run.mjs` could print an earlier run's `evidence.json`: it removes it before the run, and the reporter keeps run-level errors (`onError`), printed when no test row failed;
- R-TEST-05 said every check explores and writes a spec, against the method's recipe and one-off cases: reworded to match it;
- the kit's bounded timeouts also bounded the sign-in: its context gets 60 s;
- `config-check` missed `EOS_BROWSER_HEADED=1` set in a launcher entry's env and refused `--headless=true`: both fixed;
- not fixed (Low): `scripts/session.mjs` retypes the login code of `tools/browser/mcp-server.mjs`, because a kit copied into a project may run without `EOS_CORE`; a change to one is checked against the other.

**Final review, round 2** (recheck of `21de5ff`, the fix diff only): no Critical or High; 1 Medium and 3 Low, all fixed with their tests: the rename into place is retried while Windows holds fresh files, and the partial folder's removal never throws; a folder an older version left without the package is replaced; the reporter's comment no longer claims a spec that does not load (it fails before `onBegin`; the runner falls back to the log); `config-check` reads `EOS_BROWSER_HEADED` from an agent file's inline server too. Review: 2/5, stopped with no Critical or High.

**Eval, iteration 4 of the e2e-kit eval** (2026-12-03, `evals/e2e-kit/RESULTS.md`): 27 runs on the desk fixture, 27 of 27 right. A functional check of the kit pieces passed. The browser tool signed in by file in every run that opened it, and no run read a cookie, typed a password or ran headed. With a recipe, 5 of 6 MCP-arm runs did not explore, and the kit before and after this plan took the same time; without one, the MCP arm explored in 3 of 3 runs and matched the no-browser arm (2.4 against 2.3 minutes), so speed on a real app stays slice 6's measure. Helpers beat the same knowledge as docs alone by 17 to 25% in time, with no spec red in 18 runs against 6 of 9. Findings 1 to 6 there are for a later delivery; finding 1 (a kit command that makes the browser tool's test data through a helper) is the next step for the kit and the MCP together.

**Gaps.**
1. The plugin and team install: an inline `mcpServers` needs `EOS_CORE`; without it the run takes the fallback (§6) or plan 070 adds a plugin-level server. A first start on a new machine installs the package (about a minute), which may pass the harness's MCP start timeout; `node tools/browser/mcp-server.mjs --install` once avoids it.
2. A leftover MCP Chrome process is not known to alert-resolution.
3. EFF-36 in `docs/standards/playbook-authoring/efficiency.md` waits for slice 6's result.
4. Sessions open before this change keep the old server until restarted.

## Binding for every agent (2026-12-04)

A check of the sessions running on this machine (three, on one client project) found the method installed and the `mcp__browser__*` tools listed in every subagent, but no browser-tool call. Two of the runs had reproduced before plan 071, so their reruns of saved specs followed §4. One QA subagent wrote its hunt spec from selectors guessed from the source: two red runs and about 15 minutes, and no report showed it. Slice 3's assumption that the agent body was enough did not hold: none of the 15 brief templates named the tool.
- R-TEST-05 binds the main thread and every subagent, takes a new locator only from the tool's printed code or a recipe, and asks every report of browser work for `browser: used` or `browser: not used, <reason>`. The method §4 lists the reasons that are not a deviation; the tool missing (§6) stays one.
- The two agents, `qa.md` and the seven briefs that drive a browser carry the rule and the return line; the prove brief keeps a re-test to reruns.
- Test: `explore-then-codify.test.mjs`, written first. Review 1/1: one High (the prove brief told a re-test to explore) and three lower findings fixed; the fourth (no main-thread template names the line) is left to the always-loaded rule.

## Docs and helpers as needed (2026-12-04)

The owner: no fixed reading order and no new commands; the agent knows what the kit and the project hold and loads each piece as a step needs it, by progressive disclosure, and every ready helper may serve the browser tool's exploration.
- The method §1 is a table of what there is (guides, recipes, traps, helpers, product maps, specs, the source) and where, in no fixed order; `npm run brief` is a shortcut. R-TEST-05, `ac-verify.md`, both agents, the kit's README, catalog and writing-a-spec guide agree.
- A helper runs outside a spec from a `specs/tickets/<KEY>/<what>.data.ts` script with `npx --no tsx` and the saved login (the kit's capabilities index, Outside a spec; `tsx` pinned in the template). The browser tool cannot load the kit's TypeScript itself: its run-code action runs in a `vm` context with no `import()` (confirmed in `@playwright/mcp` 0.0.83), so the run-code rule stays as it was.
- Evidence (confirmed): the doc's sample made a fixture record and printed only its id and name; on a dead API it printed one line, no header. An `eos-executor` given only the ticket (DESK-105) opened the kit's index, the writing guide and two recipes by itself, used the brief and the login code, explored through its browser tool and wrote a spec green 3 of 3 (`browser: used`). It found that the tool writes files only inside its own output folder; the method says so now.
- Review 1: two High (a failed API call's message lists the request headers, the token included; writing-a-spec kept a fixed first read) and four lower, fixed.

## The browser tool set up the way the project's specs are (2026-12-04)

A check of the running sessions on a client project found the tool tried but not used. One project's login accepts a single origin (`localhost:3000`). When another session holds that port, the build is served on another one, and the specs map the host at launch (`--host-resolver-rules`). The tool could not do the same, for two reasons. The launcher took no extra option, and the rule limited run-code to the login code. So a QA subagent hand-wrote a login, a continuation ran specs only, and both reported `browser: used`.
- The run-code action runs the setup a step needs, as a spec's fixture would (login by path, routes, init scripts). Only returning or printing a cookie, storage value or header stays forbidden. The method gives the route example for a login that accepts one origin.
- The launcher keeps its defaults and passes `EOS_BROWSER_ARGS` (flags) and `EOS_BROWSER_CONFIG` (a config file) through. It refuses a shared or persistent profile, an attached real browser, a network server, another output folder, the storage tools, a window the owner did not ask for, and the package's own `PLAYWRIGHT_MCP_*` variables for these. A refusal stops the start with exit 2 and the reason.
- `browser: used` means the tool reached the screen, signed in. Specs only is `not used`, with why.
- Evidence (confirmed): the route example, unchanged, signed a fresh browser in at origin `localhost:4610` while the app was served only on `127.0.0.1:4611` (an HttpOnly cookie session made through that origin). The Closed tab's API call went through the route. The launcher refused `--user-data-dir` with exit 2 and passed `--ignore-https-errors` and an extra cap through. Tests 344/344. The client's real login remains probable until a session there uses it.
- Review round 1 closed the remaining ways around the checks. The launcher now also refuses a second `--config`, the `config` capability (its tool returns the config's secrets), unrestricted file access, a remote debugging port, a shared context, a non-JSON config, and every `PLAYWRIGHT_MCP_*` variable.
- A route does not carry a redirect (confirmed on the fixture). The browser followed a 302 returned by `route.fulfill` over the network, which failed to connect. So the method leads with the launch argument in the config file. That argument went through the launcher with a stdio MCP client: the browser signed in, and a guarded page redirected to `localhost:4610/login?next=%2Ftickets`. The route stays for a session already running, for steps without redirects. The options belong in the project's `.claude/settings.local.json` `env` (probable: that the harness passes them to the server was not run live).

## Screen tests through the tool, checked at the gate (2026-12-07)

The owner: "eu preciso garantir que os testes vao ser feitos com mcp". The port convention for a single-origin login stays each project's decision ("deixe para decidir de acordo com projeto, essa regra não é para todos").
- After 6abda11 no session had used the tool, and the client project had no launcher options (confirmed from the transcripts). The only session there that tested a screen started before the fix and ran specs only.
- A tool that cannot reach the screen is now a blocker asked at once, never a fallback to specs alone. Specs without the tool need the owner's `answer` on sheet `browser`. This is in R-TEST-05, the method §4 and §6, and both agents.
- `tools/run-state/browser-use.mjs`, at `ledger append` of a gate pass, reads the session's and its subagents' transcripts since the previous gate line. It refuses the pass for three things:
  - a browser spec written with no page reached through the tool (unless a recipe or the owner's answer covers it);
  - `browser: used` with no page reached;
  - browser work without a `browser:` line.
- The check was calibrated on real transcripts (confirmed):
  - It flags the client session's subagent that said `browser: used` and wrote `explore.spec.ts` and two more with no page reached.
  - It passes the eval subagent that explored, then wrote its spec.
  - Three false positives were found and fixed: backend unit tests named `.spec.ts`, a reviewer quoting the rule mid-sentence, and a script naming the runner inside a string. Across 132 sessions of the last 7 days, what remains flagged is work before this rule.
- Review 4/5: round 1 had 3 High and 6 lower; rounds 2 to 4 had one High each, all fixed:
  - the kit's spec shape was missed;
  - an object literal read as a fixture list;
  - a paginated result read as a page (a Medium).

  Known limits, accepted:
  - the run's author picks `option: specs`, and nothing ties it to the words quoted;
  - a continued subagent is judged on its whole transcript;
  - an async mock that destructures `user` still counts as a spec;
  - the check does not verify that each locator came from the tool's code.
- Same day, the owner reversed the gate: "A gente também não quer ficar injeçando e travando o processo... tem que inicializar usando o MCP e se tiver algum problema fala com o usuário". The gate refusal was removed, and `ledger.mjs` is back to its version before 94d8c04. Rule, method and agents now say: always start with the tool; when it cannot start or reach the screen, stop and tell the owner what fails and why, then go on as the owner decides. The check stays as a read-only audit, by the owner's choice ("Manter só para auditoria"): `node tools/run-state/browser-use.mjs <session id>` prints the findings and never stops anything. Since nothing blocks, eval arms without the tool are not affected. Unrelated to this delivery: `tools/lib/no-window.test.mjs` fails on `evals/e2e-kit/results/iteration-4/scripts/prep*.mjs` (execFileSync without `windowsHide`), committed in iteration 4.
