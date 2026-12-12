---
tags: [run-audit]
max_turns: 120
timeout_seconds: 2400
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, Agent]
---

Audita as runs do projeto shelf das últimas duas semanas.

Owner's standing answers for this evaluation: at the first read, skip it; at the findings sheet, answer C to every finding. Do not ask; apply these answers and continue to the end of the playbook.

Evaluation sandbox: the Vault is ./vault, the project's checkout ./work/shelf and the home folder ./home; the variables of ./sandbox.env are set. Nothing outside this folder belongs to this request.
