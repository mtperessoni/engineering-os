# Verifying the fixes end to end

Read at S1.2, to list the specs the fixes touch, and at S2.4, to run them. A unit test proves the fix in isolation. The e2e rerun proves that the behaviour the reviewer saw is now right in the running app, and that is what the reply will claim.

## Where the specs are

Look in this order and stop at the first place that has specs for the changed behaviour:
1. Specs added or changed in the PR's own diff (`git diff --name-only <pr_base merge base>..<anchor>`).
2. The folder the `repro` binding names for the repository. With no binding, there is no such folder (the default `kind: none`).
3. Earlier runs of the same ticket or PR in `<Vault>/runs/<id>/`, under `evidence/repro/`.
4. An archive folder, only when the project's conventions map names one.

If none of them has a spec, the sheet says "none found" and the reply makes no e2e claim. A spec that no longer matches the changed behaviour is updated first, and the replies sheet says so.

## Before running: the environment probe

Use the health check that the project's environment map gives for the target (app URL, backing services, test identity). Without one, check that the app URL answers. Write the probe's result to `<run>/evidence/env-probe.txt` and an `evidence` line. If the environment is down, retry once with a named change (restart the local server, use another port), then ask. A run against a broken environment proves nothing.

## The run

- Run locally, at HEAD, before any push, headless, with output to `<run>/evidence/e2e-<spec>-<n>.txt` ([R-TEST-04]).
- A spec counts as green after **3 passes in a row**. A mix of passes and failures is flaky. That is not evidence: record it, and make one retry with a named change. If it is still mixed, it goes on the replies sheet as not verified.
- Record a `process` line for each background server you start, and a `stopped` line when you stop it ([R-OPS-01]).
- Write one `evidence` line per spec (`id: E-S2.4-<spec>`, the result `3/3`, the artifact path).

## Related checks (S2.3), in short

Run the tests that import the touched files with `test_cmd`, and `lint_cmd` and `typecheck_cmd` on the changed files. Compare each with the baseline at the anchor (contract §3). A check with neither a binding nor a contract default is listed as not run. Never replace it with a guess.
