# E2e and browser checks: goal and limits

Read when: a step validates something in a browser or with an e2e test: a reproduction, a criterion, a re-test, a PR fix, or a plain request to test a screen.

How to write, order, explore or run the test is yours to choose. This file holds only the goal, the limits and what there is to use, the project's e2e kit first when it has one (plan 099: prescribed procedures cost more than the e2e itself).

## 1. Goal

Validate with an e2e test of the real flow: the test fails for the reason that matters (the defect, or the criterion not yet met) where the change is absent, and passes at the commit under test. A red on a selector, a login, a timeout or the environment is a broken test, not a result. Exploring a screen proves nothing; only a test run does. Run the e2e whenever it gives you information; it is not reserved for the end.

## 2. Limits

1. **Headless** ([R-OPS-03]): browsers, the browser tool, e2e runs and runner configs; no headed, UI or debug mode unless the owner asks to watch.
2. **No write to a deployed environment** without that action's own answer from the owner, and **never production** as a target. Test data written to a deployed or shared environment carries the run's prefix and is deleted at the end, the deletion confirmed by a reload.
3. **Credentials by env-var name only.** Never type a credential, print a secret, or read cookies or storage values into a tool result, a record or a report. A credential the app rejects stops the run at once, with no retry.
4. **Nothing written into a repository tree** by the run's test tooling (screenshots, snapshots, harness, config, specs) before the go-ahead, and **never into the owner's main checkout** at any time (a field run once left captures there); specs stay untracked until the go-ahead.
5. **Never loosen, skip, retry-to-green or delete a red test** ([R-TEST-03]); a test that looks wrong is reported.
6. **Your own processes only:** a stack, server or browser you start is stopped by its PID when you no longer need it; never use or stop another session's tree, stack or port.
7. **No repeat of a deterministic result** and **no browser e2e for a criterion that has no effect in the UI** (working-defaults §8).
8. **The same failure twice after a change stops the loop** (`shared/delivery-contract.md` §3).
9. **No sleep loop to wait** for a server or a run: wait on its output or a notification.

## 3. What there is to use

- **The project's e2e kit, first** (`e2e_kit` binding; `ledger.mjs new` prints its folder and catalog). When a project binds one, it is the default for every e2e: use its logins, navigation helpers, data recipes, traps and earlier specs before you build a harness, a login or test data of your own.
  - **When to leave it:** it does not cover the screen, the identity or the data the test needs, or it gets in the test's way. Keep the parts that still serve (usually the login), do the rest your way, and say in one line of the final message what it lacked.
  - **A brief that hands over an e2e carries the `e2e kit:` line** `ledger.mjs new` printed, because a subagent knows only its brief.
  - **Nothing else is owed to it:** no reading list, no record, no retro. Improving the kit is the `/e2e-kit` skill's, on the owner's request.
  - **Why:** on the same six tickets, runs with the kit took a median of 4.1 minutes against 11.7 and, in total over the six, 5 failed runs against 16 and 5 fresh logins against 22; new tokens were 0.82M against 0.91M in total, though higher in four of the six (its guides add about 12k a ticket), and 9.2M against 15.2M with cached re-reads; correctness did not differ, and it did not help where the area was unmapped (2026-12-02, one trial each: probable). In the four field runs of 2026-12-18 to 2026-12-21 that built their own harness, the brief never named the kit.
- **The browser tool** (`tools/browser/mcp-server.mjs`): a pinned, isolated, headless browser that refuses storage reads.
- **The project's maps** (environment, identities, areas) from their `INDEX.md`.

[R-OPS-03]: ../../rules/core.md
[R-TEST-03]: ../../rules/delivery.md
