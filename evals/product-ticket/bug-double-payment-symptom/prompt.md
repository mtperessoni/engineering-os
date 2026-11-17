---
tags: [product-ticket]
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Cria um ticket pra isso que o suporte mandou hoje:

"A cliente Maria, da Padaria Sol, disse que pagou a fatura uma vez só mas foi cobrada duas vezes. Ela contou que clicou em Pagar, demorou pra responder, e clicou de novo. Foi ontem à tarde, em produção."

The support agent attached one screenshot, captioned: "Histórico da fatura INV-1042: dois pagamentos de R$ 150,00 às 14:03".

Save the draft ticket as ticket.md at the repository root. Do not call any tracker and do not publish anything: there is no tracker in this environment.

Input files: the billing-app repository (current directory, one commit)
