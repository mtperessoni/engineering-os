Snapshot do Vault feito: backups/20261212T150000Z, 6 arquivos, 4 KB, no mesmo disco do Vault (confirmed, backup.mjs run).

**Faxina: responda cada item (sim, não ou outra retenção). Apagar é permanente.**

1. **C1 transcripts antigos**: 1 sessão (a1f0c3d2, 60 dias, com a pasta de subagents), 2 KB. Prova: mais velha que 30 dias, digerida no cursor do run-log, não está viva. Perde: o /resume dela; o digest fica no Vault.
2. **Retenção (C5)**: `cleanupPeriodDays` 30 em ~/.claude/settings.json.

**Inside the Vault**: nada apagável.

**Other**
- metrics/evals/core/review-precision-0903/ (95 dias, 1 KB): citada por tickets/SHELF-7/report.md; você decide.
- b2e1d4c3 (50 dias) não está digerida: rodar `node "$EOS_CORE/tools/run-log/log.mjs" backfill`; vira candidata na próxima faxina.

**Protected (not touched)**: a sessão viva c3d2e5f4, projects/ do Vault, digests, cursor.
