# Verifying the fixes end to end

Read when: S1.2 lists the e2e specs the fixes touch, and S2.4 runs them. A unit test proves the fix in isolation. The e2e rerun proves that the behaviour the reviewer saw is now right in the running app, and that is what the reply will claim.

## Where the specs are

Look in this order and stop at the first place that has specs for the changed behaviour:
1. Specs added or changed in the PR's own diff (`git diff --name-only <merge base with origin/<pr_base>>..<anchor>`).
2. The folder the `repro` binding names for the repository. With no binding there is no such folder (the default `kind: none`).
3. Earlier runs of the same ticket or PR in `<Vault>/runs/<id>/`, under `evidence/repro/`.
4. An archive folder, only when the project's conventions map names one.

If none of them has a spec, the sheet says "none found" and the reply makes no e2e claim. A spec that no longer matches the changed behaviour is updated first, and the replies sheet says so.

## Before running: the environment probe

Use the health check that the project's environment map gives for the target (app URL, backing services, test identity). Without one, check that the app URL answers. Write the probe's result to `<run>/evidence/env-probe.txt` and an `evidence` line (`kind: check`). A run against a broken environment proves nothing; a probe that fails twice is `X-ENV`.

## The run

- Run locally, at HEAD, before any push, headless, with output to `<run>/evidence/e2e-<spec>-<n>.txt` ([R-OPS-02]).
- A spec counts as green after **3 passes in a row**. A mix of passes and failures is flaky. That is not evidence: record it, and make one retry with a named change. If it is still mixed, it goes on the replies sheet as not verified.
- Record a `process` line for each background server you start, and a `stopped` line when you stop it ([R-OPS-01]).
- Write one `evidence` line per spec (`id: E-S2.4-<spec>`, `kind: check`, the result `3/3`, the artifact path).
