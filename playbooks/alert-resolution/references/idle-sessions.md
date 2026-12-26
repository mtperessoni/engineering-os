# Idle sessions

Read when the scan prints the idle-sessions route.

Tabs that finished their turn longer ago than the scan's threshold (`IDLE_MIN` in `tools/alerts/scan.mjs`), wait for nobody and have no background job running. Each holds a Claude process and its MCP servers in memory, and its context alert means nothing while it is parked: there is no slice to hand off.

List them under one number: name, repository, idle time, memory. The owner's reply names the tabs ("all", or "s1, s4"). Say what closing them would free in total and how much RAM is free now (the summary's first line); on a machine with plenty free, one line is enough.

A yes applies with `node "$EOS_CORE/tools/alerts/scan.mjs" act --map <map> --items <ids> --yes`. It stops that session's process tree by PID, and refuses a session used since the scan, even if it is idle again. Tell the owner what they keep and lose (the draft in `SKILL.md` Gotchas): `/resume` brings the session back, and its tab in the owner's workspace tool stays open, disconnected.

A busy session, one waiting for the owner or one with a job running is never on this list; its `ALR-CONTEXT` is a "for you" line.
