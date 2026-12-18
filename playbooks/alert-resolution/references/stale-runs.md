# Stale runs

Read when the Stale runs phase starts.

A run says it is in progress and nobody is on it. Only the owner can say whether the work is over, so this process finds out enough to make that one answer easy.

**`ALR-STALE`.** Read the run's `state.yaml` and the last lines of its `ledger.jsonl` (the map's `dir`). The ledger is the truth: `next` in the state can lag behind it. Run `node "$EOS_CORE/tools/run-log/log.mjs" brief <subject>` to see whether another session carried the work on outside the run. Then put one numbered line on the list: what it was doing, where it really stopped, how long ago, and your recommendation:

- **continue** when work is left that still matters: name the session to resume, or say to start a fresh one;
- **close as abandoned** when the work moved on, or the last step left nothing to do.

This playbook has no PR host, so whether a PR moved is probable at best, from git and the session history: say so, and let the owner confirm.

On a yes to close, close that run alone with `node "$EOS_CORE/tools/run-state/ledger.mjs" close <run> abandoned --final <file>` (`shared/dod.md` §5; the file is a one-line final message naming why), which validates it. Never edit `state.yaml` by hand ([R-ART-01]).

**`ALR-STUCK`.** A live session's background job has been silent for hours. List the processes to see whether the job is alive and working. If it is, say so; if it is gone, tell the owner the session is waiting for nothing.

**`ALR-LEDGER`.** Run `node "$EOS_CORE/tools/run-state/ledger.mjs" validate` on the run and report what it says. A broken last line or a cited file that is missing goes on the list with the cause you can see. Never write evidence that does not exist to clear the alert ([R-EVID-01]).
