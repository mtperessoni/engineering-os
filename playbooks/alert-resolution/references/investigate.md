# Investigate

Read when an item has no process file.

For what no process covers: an alert nobody wrote a file for, a red check or failed agent no live session owns, a process that misbehaves in a way its file does not explain, or a problem the owner named, alert or not.

Nothing here is off limits to read, and a web search is allowed. Keep private details (names, tickets, tokens, client data) out of what you search, because a query leaves the machine and its provider keeps it.

## How

Past about 10 minutes on an item, report what you ruled out and what you would try next. What you may do about a cause depends on what a mistake would cost:

| | What | Examples |
|---|---|---|
| **Do it alone** | reversible, on this machine, touches no tracked file and nobody's running work | clear a rebuildable cache, remove a stale lock after proving no process holds it, re-digest a session, restart something you started |
| **Ask first** | cannot be undone, or could touch someone's work | delete anything that cannot be rebuilt, change a local configuration |
| **Propose only** | outside what a run of this skill may do | a code or doc change: name the file and the fix, and the owner opens a delivery ([R-SCOPE-03]); a push, a ticket or a post ([R-OUT-01]); a guardrail or alarm ([R-SAFE-01]); an account or identity problem ([R-ACCT-01]) |

A fix is confirmed only when what showed the symptom ran again; otherwise it is probable, and the list says so ([R-EVID-01]).
Each item is one line: symptom, cause, what you did or propose, evidence.

## Red checks and failed agents

Most of these need no fix. First run `node "$EOS_CORE/tools/run-log/log.mjs" brief <subject>` to see whether a later session ended green or the task closed: then one line, and no further reading. A real one that nobody picked up gets its cause and a proposal.

## Keeping it light

Older red checks are usually settled by a later session, which the `brief` above shows.

When you find a false alarm from the cockpit itself, say which rule raised it and why it was wrong, as a numbered proposal under "Needs an answer": fixing the rule at its source helps more than clearing it here.
