# Reproduction (steps 10 and 18)

Read when step 10 starts. The goal is one repeatable method that shows the ticket's symptom at a recorded build and environment, and that can be rerun unchanged against the fix at step 18.

## Where it runs

- In the detached worktree of step 5, at `origin/<pr_base>`, never in the owner's main checkout or another subject's tree.
- Against the deployed test environment the `environment.md` map names, or a local build at the base when the map has none. Production only read-only and only where the map allows it.
- A server or browser started for the reproduction gets a `process` ledger line with its PID and is stopped by that PID when the step ends ([R-OPS-01]). When the session forbids starting servers (a dry run, the owner said so), the reproduction is "not run" and the run takes the static path (G1.7 on fail).

## Method by symptom

- **UI symptom**: an end-to-end browser spec in the folder the `repro.dir` binding names, its harness copied from `<Vault>/` + the `repro.template` binding when bound, else the repository's own end-to-end setup. Without either, draft it under `evidence/repro/` and label the result `probable`.
- **The spec folder must be git-ignored.** Check with `git check-ignore -q <dir>/<spec file>`. When the folder is tracked, the spec stays an untracked file that is never committed before the go-ahead, a copy goes to `evidence/repro/`, and its fate becomes the go-ahead item "reproduction spec" (team suite in this change, or out of the repository).
- **Backend-only symptom**: a test at the service entry point with recorded responses, offline ([R-TEST-01]). It lives in `evidence/repro/` (or the `repro.dir` of that repository) until step 16 turns it into the failing test.
- **Intermittent**: up to 5 runs; record k/N. Below 1 of 5, call it not reproduced.
- **Authorization defect**: by default an offline test of the permission resolver with an identity that lacks the permission. A live probe with two identities runs only where the environment map enables it.
- **Visual regression after a known change** (a merged PR, a release): render the same screen at the change's parent and at the change, each in its own detached worktree. Without a runnable environment, compare the style and markup diff of the change statically; the result is `probable`.

## Identities and credentials

- Identities by env-var name only. A value never goes into a file, `state.yaml`, the ledger, a spec or a log.
- A credential the owner pastes in chat: say once that it belongs in an env var, use it only in the process environment of this run, and write nothing of it.

## Media

Screenshots and video go to the git-ignored repro folder, never into the Vault. Each upload to the ticket or the PR is its own item on the ship sheet; delete the local file once the upload is confirmed by a read-back.

## Before saying "not reproduced"

Every input that was a default (identity, role, tenant, flag state, build) is confirmed from the ticket, the map or the owner's earlier answers, and the method is rerun once with the confirmed values. A guessed role that hides the defect is the commonest false "cannot reproduce".

## N for step 18

N = max(3, the k of the reproduction). The rerun uses the same spec, headless, at HEAD (a local build of the fix when the environment cannot deploy it). N of N must pass; one failure is a failed rerun, not noise.
