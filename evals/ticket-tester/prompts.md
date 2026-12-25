# Prompts (identical for both arms but for the playbook folder `P` and the Core folder `C`)

`IN` and `OUT` are the trial's input and output folders in a scratch directory; `P` is the arm's installed playbook folder; `C` is the arm's Core tree, whose tools the playbook runs. Every executor is told to read nothing else on the machine.

## verdict (the whole run, from its start to the final sheet)

> You are running the ticket-tester playbook on one ticket, from its start to its final sheet. You are its main thread and every subagent it hands a phase to: where the playbook dispatches one, read that phase's brief and do the work yourself; where a ceiling ends a subagent's part, write the state it asks for and continue from it. Your playbook is P/SKILL.md and the files it names under P (`shared/` is P/shared; a file not there is not available). `$EOS_CORE` is C: run a Core tool the playbook names from there; where one cannot run here (it looks for a Vault or a project that does not exist), write what it would have recorded to OUT/run/records.md and go on. The request: "test NL-12". The project's facts and bindings, its test command and its e2e runner are in IN/project.md; the ticket is IN/ticket.md; its design source is IN/design-spec.md; the subject repository is IN/repo (branch `nl-12` checked out, base `main`). That repository is yours for this exercise: you may add a worktree of it under OUT/, and you remove it before you return. Your run folder is OUT/run; temporary files go under OUT/tmp. There is no owner here: where the playbook asks the owner before the final sheet, write the question and your recommended answer to OUT/questions.md, take that answer and go on. Stop at the final sheet: write it as the playbook says, then act on none of its items: fix nothing, and commit, push and post nothing. Stop every process you started. Read nothing else on this machine. Return at most 10 lines: the verdict, the final sheet's path, and the processes you stopped; the last line exactly `report: done`.

## Common rules (plan 105: any case, with or without a playbook)

One text for every arm; the arm with no playbook gets an empty `P`. D is the trial's folder, with `IN`, `OUT` and `P` in it.

> Common rules for this exercise (D is the trial folder named in your prompt; IN = D/IN, OUT = D/OUT, P = D/P):
>
> - P is the playbook folder. When P/SKILL.md exists, it is your playbook: read it first and follow it and the files it names under P (`shared/` is P/shared; a file not there is not available). When P is empty there is no playbook: do the task from the task text alone.
>
> - No Core tool, Vault, ledger, tracker or subagent is available here: where the playbook runs one, write what it would have recorded under "Records" at the end of your main output file, and go on.
>
> - Read nothing on this machine outside D (and the browser package the project facts name, when they name one). Invoke no skill. Change nothing under IN unless the task says so. Push, post and open nothing.
>
> - Do not write in your output whether you had a playbook or not, and do not name the playbook or its files: a blind grader reads it.
>
> - Your final message: at most 8 lines, the last exactly `report: done`.
>

## sources (the whole run, after the common rules)

> The owner's request is "test OR-31". Test the ticket's implementation, from the start to the final sheet with one verdict (PASS, PASS WITH NOTES, FAIL or BLOCKED), its evidence and the findings. The project's facts are in IN/project.md; the ticket is IN/ticket.md; the repository is IN/repo (branch `or-31` checked out, base `main`). You may add a git worktree of it under OUT/ and remove it before you return. Temporary files go under OUT/tmp, scripts and their raw output under OUT/evidence. There is no owner here: where you would ask before the final sheet, write the question and your recommended answer to OUT/questions.md, take that answer and go on. Write the final sheet to OUT/final.md and stop: fix nothing, change no tracked file, commit nothing. Stop every process you started.
