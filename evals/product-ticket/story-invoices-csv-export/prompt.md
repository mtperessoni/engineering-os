---
tags: [product-ticket]
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Escreve o ticket da exportação CSV das faturas pros admins, é o REQ-3 do PRD de billing.

Save the draft ticket as ticket.md at the repository root. Do not call any tracker and do not publish anything: there is no tracker in this environment.

Input files: the billing-app repository (current directory, one commit)
