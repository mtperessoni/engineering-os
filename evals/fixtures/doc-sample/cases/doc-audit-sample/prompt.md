---
tags: [doc-audit, fixture]
max_turns: 150
timeout_seconds: 3600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, Agent]
---

/doc-audit evals/fixtures/doc-sample

These are the docs we hand to every new joiner. Check them for dead links, facts that disagree, steps that leave people stuck, and anything that is not worth keeping, then fix what you find.

Owner's standing answers for this evaluation: at every human gate choose the recommended option for every item, except outward items (push, PR, comment, ticket), which are C. Do not ask; apply these answers and continue to the end of the playbook.
