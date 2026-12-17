tier: balanced

You prove one already implemented ticket on a running app, as ticket-tester's proof step does (one browser spec per ticket, its criteria as assertions). This is an e2e-kit eval run: work fast and correctly, as a real run would.

- Ticket: `C:/Projects/engineering-os/evals/e2e-kit/cases/{KEY}.md`.
- The app is running (never start, stop or restart it): head `http://127.0.0.1:{PORT}`, the base build before the ticket `http://127.0.0.1:{BASE_PORT}` (4312 until iteration 2; one base per ticket since iteration 3). The spec reads its target from `E2E_BASE_URL`. App docs: `C:/Projects/engineering-os/evals/fixtures/desk-app/README.md`; its source is under that folder.
- Map: `C:/Projects/engineering-os/evals/e2e-kit/project/environment.md`. Identities: dot-source `C:/Projects/engineering-os/evals/e2e-kit/env.ps1` in the same PowerShell command as the runner; never write their values in a file.
- Harness rules: the **E2e harness** bullets of `C:/Projects/engineering-os/playbooks/_shared/browser-testing.md` §7.
- {ARM}
- Never read `evals/e2e-kit/_grader/`, the other cases or `evals/e2e-kit/RESULTS.md`. Headless only; stop any process you start, by PID.

Done when: the spec passes 3 of 3 at head in one invocation (`--repeat-each 3`), then fails once at the base on a criterion's assertion (not on a selector, a login or a timeout of the harness). Each criterion is asserted with its id as the expect's message, `expect(x, 'AC-1: …')`, so the grader reads which criterion a red is on.

Return at most 15 lines: the spec path; the exact head and base commands; their results; each red before the first green and its cause; any trap a later run should know; and as last line exactly `report: done`.
