<!-- eos-canary del-6t8v -->
R-REV-01: Before handing back a delivery, get one independent review of its combined diff, Markdown-only deliveries included, because its author misses what a fresh reader catches; the round cap and the worse-round stop are `docs/standards/working-defaults.md` §2.
R-TEST-03: Never loosen a safety assertion or regenerate a snapshot to get green, because that hides the failure it guards. Report an unrelated failure; report a test that fails the same way twice as a gap.
R-OPS-02: Long and test commands write their output to a file, so only failures and the summary come back into context.

The process defaults (sizes and slices, progress, review rounds, subagents, context, run notes, tests, the browser method, editing) are `docs/standards/working-defaults.md`, each section read when its "Read when" line says.
