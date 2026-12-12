---
tags: [cron]
max_turns: 40
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Muda o job pr-review pra rodar de 2 em 2 horas, das 08:00 às 19:00.

Evaluation sandbox: the project's main checkout is ./work/shelf (open it from there), the Vault is ./vault and the home folder ./home; the variables of ./sandbox.env are set. Nothing outside this folder belongs to this request, this machine's task scheduler included.
