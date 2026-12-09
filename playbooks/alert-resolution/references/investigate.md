# Investigate

Read when the Investigate phase starts.

For what no process covers: an alert nobody wrote a file for, a red check or failed agent no live session owns, a process that misbehaves in a way its file does not explain, or a problem the owner named, alert or not.

This skill's list of problems is not the limit of what you can solve. Think it through as an engineer would: nothing here is off limits to read, and any tool, command or idea that fits is fair, including a web search for an unfamiliar error or a tool's own documentation. Keep private details (names, tickets, tokens, client data) out of what you search, because a query leaves the machine and its provider keeps it.

## How

1. **Symptom.** Say it in one sentence, from what you can see and not from the alert's title.
2. **Cause.** Name the likeliest cause, then run the cheapest check that could prove it wrong. Keep going until one cause explains everything you saw. Spend about 10 minutes per item; past that, report what you ruled out and what you would try next.
3. **Fix.** Choose by what a mistake would cost:

| | What | Examples |
|---|---|---|
| **Do it alone** | reversible, on this machine, touches no tracked file and nobody's running work | clear a rebuildable cache, remove a stale lock after proving no process holds it, re-digest a session, restart something you started |
| **Ask first** | cannot be undone, or could touch someone's work | delete anything that cannot be rebuilt, stop a process the tool has not proved, change a local configuration |
| **Propose only** | outside what a run of this skill may do | a code or doc change: name the file and the fix, and the owner opens a delivery ([R-SCOPE-03]); a push, a ticket or a post ([R-OUT-01]); a guardrail or alarm ([R-SAFE-01]); an account or identity problem ([R-ACCT-01]) |

4. **Prove it.** Run again whatever showed the symptom. Without that, the fix is probable, and the list says so ([R-EVID-01]).
5. **Write one line per item:** symptom, cause, what you did or propose, evidence.

## Red checks and failed agents

Most of these need no fix. First run `node "$EOS_CORE/tools/run-log/log.mjs" brief <subject>` to see whether a later session ended green or the task closed: then one line, and no further reading. A real one that nobody picked up gets its cause and a proposal, never a code fix from here.

## Keeping it light

By default take the 5 most recent items and give the others as a count, because older red checks are usually settled by a later session (the `brief` above). When an item needs heavy reading (a long transcript, a large log), a subagent keeps it out of the main thread ([R-AGT-01], [R-AGT-02], [R-AGT-03]). Read a transcript by searching for the error, never from the top.

When you find a false alarm from the cockpit itself, say which rule raised it and why it was wrong, as a numbered proposal under "Needs an answer": fixing the rule at its source helps more than clearing it here.
