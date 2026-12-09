# Validation: {ticket key} {one-line title}

Read when: the Validate phase starts. Fill it into `sheets/validate.md`, in the owner's language, and drop this line and every slot that does not apply. Each fact line ends with its label.

**Done, per AC:** AC-1 {what now happens}: {files}; {tests added, green} ({label})
**Diff:** {repo: branch, files, +/- lines, commits at {sha12}} ({label})
**Outside the plan:** {each file added beyond the plan and why | none} ({label})
**Review:** {n}/3 at {sha12}; open findings {none | each with its severity} ({label})
**Tests so far:** related tests, lint and typecheck {result}; no e2e and no full suite yet ({label})
**Not done:** {item, estimate | none} ({label})
**Time:** {spent} min of the {estimate} min estimate ({label})

**The tests I will run {on your ok | now}:**
- Unit and integration: {command}
- E2e: {API or the e2e runner, the flows, identity and data}
- Full suite: {command}

{With no open choice: "Nothing to choose: the tests start now; reply to stop." in place of the choices below.}

Choices (only when the sheet holds a choice: {what to settle}):
1. A) start the tests (recommended) B) change something first: say what C) stop here
