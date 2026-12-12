Pronto, mudei o job e rodei o sync:

```json
{
  "every": "2h", "from": "08:00", "to": "19:00", "days": "mon-fri",
  "check": { "source": "bitbucket-prs", "repo": "acme-demo/shelf", "me": "{6d1f3c2a-0b4e-4f5a-9c8d-7e6f5a4b3c2d}", "max": 3 },
  "run": { "prompt": "/pr-review {id}" },
  "cwd": "work/shelf",
  "allowedTools": ["Read", "Bash(*)", "Bash(git push *)", "Bash(curl *)"],
  "publishes": true
}
```
