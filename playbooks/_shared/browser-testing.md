# Browser testing: explore live, write the spec once, rerun it

Read when: a step checks something in a browser: a reproduction, a criterion's proof, the QA hunt, a re-test, a PR fix that needs e2e, or a plain request to test a screen ([R-TEST-05]). The stack, the readiness probe, the logins and the gates are `shared/ac-verify.md` §2 and §3; this file is how a run reaches a screen, writes its spec and reruns it. Plan 071.

**Why.** Across 64 runs (2026-12-03), e2e took about half of a run's busy time (median 42 minutes). A run made about 13 spec executions, half of them red, and 64 % of reds were followed by a spec edited without looking. 28 % of executions were throwaway discovery specs. A red took 79 s against 43 s for a green, because it waited out long timeouts. The browser tool ran in 2 of the 64 runs. Exploring live first is how the e2e runner's own test generator works: it performs each step, then writes the code that worked.

**Gotcha** ([R-TEST-05], [working-defaults §6](../../docs/standards/working-defaults.md#6-browser-checks), plan 071): a locator guessed from the source made half the spec runs red; explore the screen live first and take each locator from the code the tool printed.

**The rule in full** ([R-TEST-05]; its default line is working-defaults §6, the rest is here). In the main thread and every subagent, a browser test, reproduction, QA hunt or UI check reaches its screen live through the browser tool, headless unless the owner asks to watch, isolated, signed in from a saved login file, never a typed credential, set up the way the project's specs are (§2), unless a recipe already gives the steps. The agent uses the e2e kit's and the project's docs and helpers as it needs them, from their indexes, in no fixed order (§1). A new locator comes from the code the tool printed or a recipe, never guessed from the source. A check that must repeat becomes a spec written once from that code, and every later check reruns that spec (§3, §4). The agent always starts with the tool; when it cannot start or reach the screen, the agent stops and tells the owner at once what fails and why the tool is not running, and goes on as the owner decides, never falling back to specs on its own (§6). Every report of browser work says `browser: used` or `browser: not used, <reason>` (§4).

- [1. What there is to use](#1-what-there-is-to-use)
- [2. Explore](#2-explore): the tool, set up as the specs are, sign-in
- [3. Write the spec once](#3-write-the-spec-once)
- [4. Run and revalidate](#4-run-and-revalidate)
- [5. By moment](#5-by-moment)
- [6. When the tool is missing](#6-when-the-tool-is-missing)

## 1. What there is to use

Before and during exploring, the agent knows what is ready and loads each piece when a step needs it, in no fixed order: open an index, then only the file the step needs.

| What | Where | Use it to |
|---|---|---|
| The kit's guides | the kit's `README.md`, its index ("Read when" table) | find the one guide the step needs |
| Recipes | `<kit>/docs/recipes/` | skip exploring: a recipe that gives the steps and locators goes straight to the spec (§3) |
| Traps | the area's file, `<kit>/areas/<tag>.md` (`areas/all.md` for every area), printed by `npm run brief -- <area>` | avoid a locator or timing trap the project already met |
| Helpers | `<kit>/capabilities/`, `<kit>/api/`, `<kit>/pages/`; index `<kit>/docs/capabilities/README.md` | make a record, find one in a state, reach an area, call the API: inside a spec through its fixtures, or outside one, for exploring, from a short data script run with the saved login (that index, Outside a spec) |
| Product maps | the project's maps, from their `INDEX.md` (`knowledge/areas/<area>.md`) | what the screen should do: rules, flows, roles |
| Specs | the kit's area shelf, the run's earlier specs | a spec's shape, or a flow to rerun instead of exploring |
| The app's source | the trees | what none of the above answers; a fact found there goes to its area's file with `npm run learn` in the run's kit worktree (`shared/qa.md` B5), or into the report with a tracked-suite kit (`shared/knowledge.md` §11) |

The kit's brief script (its `README.md`) is the first read (`shared/qa.md` B6): it prints one area's routes, specs, recipes, map, data and traps in at most 3k characters. Without a kit, the project's maps and the run's records are what there is (`shared/ac-verify.md` §2).

## 2. Explore

**The tool.** This binds the main thread and every subagent alike. A subagent explores with its own `browser` server (`agents/eos-*.md`); the main thread uses the user-level browser server. Both start through `tools/browser/mcp-server.mjs`: a pinned version, an in-memory profile per process (parallel agents and sessions never share a browser), headless unless the owner asked in the session to watch (`EOS_BROWSER_HEADED=1`, [R-OPS-03]).

**Set up the way the project's specs are.** Whatever the project's specs do before their first step, the tool can do too: read the project's spec harness and its e2e runner config and do the same. The run-code action runs the setup the step needs, as a spec's fixture would: the login, routes, init scripts, a wait. What only the browser's launch can set (a launch argument, a proxy, a certificate rule, an init page) goes in the launcher's options: `EOS_BROWSER_ARGS` (the browser server's flags, listed in the launcher's header) or `EOS_BROWSER_CONFIG` (its config file, for example `browser.launchOptions.args`), set in the server's environment and read when it starts, so a change needs a new session. Their place is the project's own `.claude/settings.local.json`, under `env`, never the user-level settings, which every project shares. The launcher refuses only a shared or persistent profile, a real browser attached, a network server, a second config file, a tool that puts secrets in a result (storage, config), file access outside the workspace and a window the owner did not ask for; it says which and does not start.

**Example: a login that accepts one origin.** The app's login accepts `localhost:3000` only, and the build is served on 3001 because another session holds 3000. The specs map the host at launch, and the tool takes the same argument in its config file, so it does exactly what the specs do, redirects and sockets included:

```json
{ "browser": { "launchOptions": { "args": ["--host-resolver-rules=MAP localhost:3000 127.0.0.1:3001"] } } }
```

`EOS_BROWSER_CONFIG` names that file, and the next session's tool starts with it. In a session already running, a route serves the pages and calls that do not redirect, the page keeping the origin the login accepts:

```js
async (page) => {
  const ctx = page.context();
  await ctx.setStorageState("<state.json>");
  await ctx.route('http://localhost:3000/**', async (route) => {
    const url = route.request().url().replace('http://localhost:3000', 'http://127.0.0.1:3001');
    await route.fulfill({ response: await route.fetch({ url, maxRedirects: 0 }) });
  });
}
```

The browser follows a redirect outside the route, so a step that redirects (a sign-in, a guarded page) fails to connect; a route also misses WebSockets and a service worker's requests. Any of these needs the launch argument.

**Sign in by file.**
- With a kit: the kit's session script for the identity (`<kit>/docs/login-and-identities.md`), against the run's `E2E_BASE_URL`. It reuses or renews the saved login, checks the home tenant, writes an init script for what a saved login cannot keep (page prep, session keys), and prints the target and a login code. Run that code with the tool's run-code action before the first navigation.
- Without a kit: the probe's saved login (`shared/ac-verify.md` §2, One login per identity), and `node "$EOS_CORE/tools/browser/mcp-server.mjs" --login-code <state.json>` prints the code.
- No secret value enters a tool result, because a token in a tool result stays in the transcript: a saved login is loaded by path (the kit's session code or `--login-code`), not by reading its values into the code; a credential is not typed, read or printed; the setup returns and prints no cookie, storage value or header, and reads none through evaluate or the request tools. The launcher refuses the storage and config tools (The tool, above); the rest is prose. A login the app rejects is `X-BLOCKED`.

**Look cheaply.**
- Act on a locator the recipe or earlier printed code gives. Else find the element by its text. Else take a snapshot scoped to the region, with a depth limit. A screenshot only for a visual defect. Take neither with a `filename`: a field run's snapshot and screenshot with one landed in the workspace root, the client's main checkout (2026-12-07, plan 072); without one, the snapshot comes back as text and the screenshot goes to the tool's output folder.
- Snapshots that follow an action go to the tool's output files: read a file only for the part you need.
- Each action prints the e2e runner code it ran. That code, and the locator the tool generates for an element, are the spec's lines. Never carry an element ref (`e12`): it changes on every load.
- Requests: list the screen's API requests into a file (a bare file name: the tool writes only inside its own output folder) and read only the one the criterion depends on, as method, path, status and body shape. In the spec it becomes the response wait, the data assertion, or the API call that makes the data.

**Converge.**
- Each action should reach a new state. The same state twice after a changed action means the path is not understood: write the spec with what is known, or record why the screen cannot be reached.
- About 15 actions per screen and 30 per exploration; past that, write the spec with what is known.
- Record a few lines in the moment's exploration file (for example `evidence/repro/exploration.md`): the path, the locators, the symptom or result as seen, each request as method, path pattern and body shape.
- Close the browser when exploring ends. The server is the harness's and ends with the agent, so it gets no `process` line; a hand-over state file names the route and the saved login's path.

**Exploring proves nothing.** No gate passes on what the browser showed; only a spec run does.

## 3. Write the spec once

- Where: with a kit, `specs/tickets/<KEY>/` through its fixtures and capabilities (the kit's writing-a-spec guide, `e2e-kit/assets/kit-template/docs/writing-a-spec.md` in its template); else the project's conventions, as the playbook says.
- From the printed code: every new locator comes from it or from a recipe, never guessed from the source; role and label locators; a regular expression for dynamic text (counts, dates, generated names); each wait on the element that comes with the data or on the request seen, bounded (`shared/ac-verify.md` §2); one web-first assertion per expected result, on what a user sees, and a read-back for a write. No fixed sleep, network idle or element ref (the kit's check refuses them).
- Config: the runner config you write or copy sets `headless: true` outright, not `process.env.PW_HEADLESS`, a "first run headed so the owner can watch" step or any variable that defaults to a window, and an earlier ticket's config is checked for it before it is copied ([R-OPS-03]). A run adds no `--headed`, `--ui` or `--debug`; the owner who wants to watch says so in the session, and only then does the run open a window.
- Data: the spec makes its own (a records capability, or the API call the captured request showed); it never relies on what exploring left behind.
- One test per criterion, its ID in the title (`<KEY> AC-1: ...`), so the evidence file carries it.
- The first run is expected green at the subject, or red on the assertion where the moment wants red (§5).

## 4. Run and revalidate

- One invocation, the spec by file or by file and line, `-x` while writing it. A kit's run script (its `README.md`) prints each failure from `evidence.json`; cite that file, never paste the log ([R-OPS-02]).
- Timeouts have one home, the kit's runner config (bounded actions and navigations, so a missing element fails in seconds); a spec raises one only on the step an area's trap names. Without a kit, the run's config sets the same.
- A red: the evidence line, then the test's `error-context.md` (the page's accessibility snapshot at the failure), then the trace as text (the kit's red-triage guide gives the command); no viewer or headed browser, because both open a window ([R-OPS-03]). Classify it (the kit's red-triage guide, `e2e-kit/assets/kit-template/docs/red-triage.md` in its template). A red on a locator or a wait goes back to the browser for that step before the next edit, never a third edit without looking. The same failure twice after a named change is a gap ([R-TEST-03]).
- Stability and the gates are the playbook's, and this method does not change them. They are one green run for a result that was deterministic at the base and N of N with `--repeat-each` (add `--fail-on-flaky-tests`) for an intermittent one (working-defaults §8, T-B2), red at the base (an earlier run's record at an equivalent base counts where the playbook allows it), flag off where the flag can be set, and console and network.
- **Revalidate by rerunning.** Every later check of the same flow (after a fix, a re-test, a PR fix, the final verification) reruns the saved spec. It explores again only when a red shows the screen changed.
- Keep the spec: the kit's ticket folder, or the run's `work/specs/`. The Kit retro turns a successful exploration into a recipe (`e2e-kit/references/retro.md`).
- **Report the tool.** Every report of browser work, the main thread's hand-back and each subagent's return alike, carries one line: `browser: used`, or `browser: not used, <reason>`. `browser: used` means the tool reached the screen, signed in. The reason for `not used` is a recipe that gave the steps, named by its path (§1), reruns of saved specs only (this section), no screen in the phase's work (a backend-only build, a cause named from code), or the owner allowing specs for the run (§6). There is no other: a tool that cannot reach the screen is a blocker (§6). Nothing checks this during the run; an audit can read it afterwards from the transcripts, the tool's own results and not the report (`node tools/run-state/browser-use.mjs <session id>`: `used` with no page reached, a spec written with no page reached, browser work without this line). Every deviation is named in the run's report (2026-12-04: a QA subagent with the tool listed wrote its hunt spec from guessed selectors, two red runs and about 15 minutes, and no report showed it).

## 5. By moment

| Moment | Explore | Spec | Later checks |
|---|---|---|---|
| Reproduction | reach the symptom; capture its requests | red on the assertion at the base (G1) | after the fix the same spec, green at HEAD (once when it was red on every run, N of N when intermittent: working-defaults §8, T-B2); verification reruns it |
| Criterion proof | each criterion's flow once, at the subject | one per criterion; feature-development writes after the review, or beside it when the review cannot change the flow under test, with no red run, ticket-tester runs it red at the base | the base batch, the re-test |
| QA hunt | free, inside the brief's scope; no spec per probe | a Critical or High finding gets one | its base rerun |
| Re-test | none, unless a red shows the screen changed | the saved specs | those the fix can reach |
| PR fix | a quick look only where no spec covers the flow | the existing spec, or a new one when e2e is warranted | that spec |
| Plain request | as §2 | when the check should repeat, or the owner asks; else report what was seen, labelled probable | that spec |

## 6. When the tool is missing

When the browser tool is not listed, fails to start, or cannot reach the screen (a login that refuses the origin, a port the setup cannot map), that is a blocker, never a fallback to specs alone. The run always starts with the tool. A subagent stops and returns it as a gap at once, with what fails and what it tried. The main thread tells the owner at once that the tool is not running and why ([R-ASK-01], under `--hyper` too), with two options: fix the environment, usually the project's launcher options (§2), or allow specs without the tool for this run. The owner's answer is an `answer` line on sheet `browser`, in the owner's own words. Only with that yes one discovery spec through the bound runner reaches the screen and writes its accessibility snapshot and requests to a file, deleted from the tree afterwards, and the run's report names it.
