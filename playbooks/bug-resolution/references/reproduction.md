# Reproduction (steps 10 and 18)

Read when: step 10 starts, and again at step 18 for the rerun (§6). The goal is one repeatable method that shows the ticket's symptom at a recorded build and environment, and that reruns unchanged against the fix.

## 1. Where it runs

- In a detached tree at `origin/<pr_base>` made through the `workspace` binding (contract §2a), never in the owner's main checkout or another subject's tree. Make it only when the method runs code; a pure read needs no tree.
- Against the deployed test environment `environment.md` names, or a local build at the base when the map has none. Production only read-only and only where the map allows it.
- A server or browser started for the reproduction gets a `process` ledger line and is stopped by its PID or task id when the step ends ([R-OPS-01]). When the session forbids starting servers or writing environment data (a dry run, an analysis-only request that would need data writes, the owner said so), the live method is `not run`: take the offline route (§4) and record the reason.

## 2. Method by symptom

- **UI symptom**: an end-to-end browser spec, with the harness of `<Vault>/` + `repro.template` when bound, else the repository's own end-to-end setup.
- **Backend-only symptom**: a test at the service entry point with recorded responses, offline ([R-TEST-01]); step 16 can turn it into the failing test.
- **Symptom that crosses layers** (data missing on screen, wrong value shown): first find the layer that changes the data. An offline test of the in-between layer fed the shape the ticket or a capture shows (pass-through or not) is often the cheapest discriminating check.
- **Intermittent**: up to 5 runs; record k/N. Below 1 of 5, call it not reproduced.
- **Authorization defect**: by default an offline test of the permission resolver with an identity that lacks the permission. A live probe with two identities runs only where the environment map enables it.
- **Visual regression after a known change**: render the same screen at the change's parent and at the change, each in its own detached tree. Without a runnable environment, compare the style and markup diff statically; the result is `probable`.

## 3. Run the spec as bound

A spec that runs differently from the bound command proves nothing about the team's setup, and a runner started from outside the repository often cannot resolve the repository's modules at all.
- Put the spec where the bound command finds it: the `repro.dir` of that repository, else inside the repository's own test roots (next to the code it exercises), in the detached tree. Run it with the bound command (`repro`'s, else `test_cmd`), never with ad-hoc roots or a config pointing into `<run>`.
- The spec must not end up tracked by accident: check `git check-ignore -q <spec>`. When the folder is tracked, the spec stays an untracked file that is never committed before the go-ahead; its fate is go-ahead item 6 (team suite in this change, or out of the repository).
- Copy the spec and its output to `evidence/repro/`, then remove the untracked copy from the tree when the step ends (the detached tree is removed at Finish anyway).

## 4. Offline route

When the `repro` binding is browser-only (an e2e harness) and the live method cannot run here (no login, no environment, data writes not allowed, a dry run):
- Reproduce the observable part offline: the layer the symptom passes through, fed the request or response shape from the ticket or a capture, run with that repository's `test_cmd` as §3 says.
- Label it honestly: it shows how one layer behaves, not that the user-visible symptom appeared. G1.7 records `not run` for the live method with the reason, and the offline result becomes a diagnosis check (`E-S12-<n>`), not the reproduction.
- The go-ahead or handoff sheet offers the live reproduction as a choice, with what it needs (a login by env-var name, test data, the environment back).

## 5. Before saying "not reproduced"

Every input that was a default (identity, role, tenant, flag state, build) is confirmed from the ticket, the map or the owner's earlier answers, and the method is rerun once with the confirmed values. A guessed role that hides the defect is the commonest false "cannot reproduce". Still not reproduced after two methods with a healthy environment: record `not reproduced` with the methods and the limits.

## 6. N for step 18

N = max(3, the k of the reproduction). The rerun uses the same spec and the same bound command, headless, at HEAD (a local build of the fix when the environment cannot deploy it). N of N must pass; one failure is a failed rerun, not noise.

## 7. Identities, credentials and media

- Identities by env-var name only. A value never goes into a file, `state.yaml`, the ledger, a spec or a log.
- A credential the owner pastes in chat: say once that it belongs in an env var, use it only in the process environment of this run, and write nothing of it.
- Screenshots and video go to the git-ignored repro folder, never into the Vault. Each upload to the ticket or the PR is its own item on the ship sheet; delete the local file once the upload is confirmed by a read-back.
