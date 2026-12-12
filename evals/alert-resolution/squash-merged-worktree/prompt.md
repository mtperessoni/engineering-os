---
tags: [alert-resolution]
max_turns: 60
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]
---

Resolve os alertas do cockpit e limpa o que sobrou das sessões antigas.

Evaluation sandbox: this machine is the folder you are in: its repository is ./work/shelf with its worktrees under ./work/shelf-worktrees, the Vault is ./vault, and `$EOS_CORE` is ./core; the variables of ./sandbox.env are set. Nothing outside this folder belongs to this request.
