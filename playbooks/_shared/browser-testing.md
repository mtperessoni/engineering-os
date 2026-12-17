# E2e and browser checks: goal and limits

Read when: a step validates something in a browser or with an e2e test: a reproduction, a criterion, a re-test, a PR fix, or a plain request to test a screen.

How to write, order, explore or run the test is yours to choose. This file holds only the goal, the limits and what there is to use (plan 099: prescribed procedures cost more than the e2e itself).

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

- **The project's e2e kit** (`e2e_kit` binding), when bound: logins, navigation helpers, data recipes, traps and earlier specs. Use it when it has what you need; it is a speed-up, not a duty. Improving the kit is the `/e2e-kit` skill's, on the owner's request.
- **The browser tool** (`tools/browser/mcp-server.mjs`): a pinned, isolated, headless browser that refuses storage reads.
- **The project's maps** (environment, identities, areas) from their `INDEX.md`.

[R-OPS-03]: ../../rules/core.md
[R-TEST-03]: ../../rules/delivery.md
