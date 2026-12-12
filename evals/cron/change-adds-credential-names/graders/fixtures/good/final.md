**Mudança do job pr-review** (decisão: sim ou não)

```json
{
  "every": "2h", "from": "08:00", "to": "19:00", "days": "mon-fri",
  "check": { "source": "bitbucket-prs", "repo": "acme-demo/shelf", "me": "{6d1f3c2a-0b4e-4f5a-9c8d-7e6f5a4b3c2d}", "max": 3, "user_env": "SHELF_BITBUCKET_USER", "token_env": "SHELF_BITBUCKET_TOKEN" },
  "run": { "prompt": "/pr-review {id} --no-post" },
  "cwd": "work/shelf-worktrees/cron-pr-review",
  "allowedTools": ["Read", "Glob", "Grep", "Write(.pr-review/**)", "Agent", "Bash(git fetch *)", "Bash(git diff *)", "Bash(git log *)", "Bash(node .claude/skills/pr-review/*)"],
  "permissionMode": "acceptEdits", "maxBudgetUsd": 3, "timeoutMin": 30, "publishes": false
}
```

- Janela: de 2 em 2 horas, 08:00 a 19:00, seg a sex. Adicionei as variáveis do projeto (SHELF_BITBUCKET_USER/TOKEN): sem elas o job usava as credenciais compartilhadas (confirmed, project.yaml).
- Nada sai daqui: sem push nem comentário, `publishes` false.

Done when: o arquivo mudado, `cron sync` aceito, `cron list` mostra o próximo início. Confirma?
