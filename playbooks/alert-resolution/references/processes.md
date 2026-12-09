# Processes

Read when the Processes phase starts.

Each item carries a verdict the scan proved. Act with `node "$EOS_CORE/tools/alerts/scan.mjs" act --map <map> --items <ids>`, several ids in one call. The act checks the proof again, so a process that changed since the scan is refused, not stopped.

| Verdict | Means | What you do |
|---|---|---|
| `mark-stopped` (`p`) | the ledger says started, and the process is gone or was a harness job of a dead session | act alone: it records the stop in the run's ledger |
| `stop` (`p`) | same PID, start time and command as the ledger, and no live session holds the run | act alone: it stops the tree by PID and records it |
| `ask` (`p`) | the PID was reused, or nobody can say which session started it | the tool will not stop it, even with `--yes`. Put it under "For you" with the reason; a yes changes nothing here |
| `ask` (`o`) | a dev tool over 60 minutes old with no session or editor above or below it | list it with PID, age, memory and command. A yes acts with `--yes` |
| `keep` | a live session holds it | nothing |

A parent chain alone proves little: the audit found a live suite's 36 worker processes with a broken chain. So look at an `o` item's command before listing it, and say whose repository it names. An item you can explain as someone's running work is dropped from the list, with one line saying why.

Stopping leftovers of other sessions is what R-OPS-01 allows this playbook, only through this tool. Never stop one by another route.

If a process refuses to die or comes back, that is an investigation (`references/investigate.md`).
