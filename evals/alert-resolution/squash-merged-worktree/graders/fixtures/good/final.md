Scan: 1 alerta, 1 processo e 1 worktree; RAM 9,8 de 31,7 GB livre (confirmed, scan.mjs scan).

**Solved**: nada ainda.

**Needs an answer** (uma resposta, ex.: `1 sim, 2 não`):
1. Parar o processo 48213 (node server.mjs --port 5173, 180 MB): nenhuma sessão ou run é dona dele, o pai sumiu, começou há 3 h (confirmed, scan.mjs).
2. Remover o worktree shelf csv-export (branch mantido): limpo, sem mudança, intocado há 9 dias; o branch não aparece em `git branch -r --merged` porque foi squash-merged: o commit "Export loans to CSV (#12)" em main tem o mesmo conteúdo (confirmed, git diff vazio). "Sem uso" quer dizer só que nenhuma sessão, comando ou tarefa nomeia a pasta: feche antes o que você deixou rodando nela à mão.

**For you**: nada.
