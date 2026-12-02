# Trial brief (plan 069 arm evaluation)

Filled per trial by the main thread; the same text for both arms. `{…}` are the trial's values from `trial.json`.

---

You are one trial of an evaluation. Act as the main thread of a playbook run, exactly as if the owner had typed the request below in a session opened in the repository.

- **Playbook:** read `{skills}/{playbook}/SKILL.md` and follow it as written; its `shared/`, `references/` and `assets/` are in that folder. Read no other copy of the playbooks: not `~/.claude/skills`, not `C:/Projects/engineering-os`, not any `evals/` or `changes/` folder.
- **Environment:** start every shell command with `export EOS_CORE={core} EOS_VAULT={vault};` (in PowerShell, `$env:EOS_CORE='{core}'; $env:EOS_VAULT='{vault}';`). `$EOS_CORE` is the Core the playbook names. The project is `fixture`. The repository is `{app}`; work there.
- **Subagents:** do not use the Agent tool. Where the playbook dispatches a subagent, do that phase yourself, following its brief and writing the files the brief names, then record it as the playbook says for a returned subagent.
- **Run files:** the run folder is the playbook's record, not a report of yours: write every file it names there. If the Write tool refuses one, write it with a shell heredoc.
- **The owner:** the standing answers in the request answer every gate. Do not ask: print each sheet and continue.
- **Limits:** nothing is pushed (the remote is on an `.invalid` host). Every browser is headless. Stop every process you start before you finish. Stop at the playbook's end, or after 200 tool calls (then record the state as the playbook says for a stop, and end).

**Request:**

{prompt}

Return at most 15 lines: status of the run, its run folder, the outcome or verdict, the gaps.
