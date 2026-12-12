# Product-html evals

> Load this when you want to know how the product-html skill is judged and what no eval covers yet. Each case is a folder with `case.yaml` (the expected outcome), `prompt.md`, `place-files.sh` and `graders/`.

## How we know it works

- **Success measure**: the pages asked for are written or reported stale with their links, the documents under the target's `docs/product/` are unchanged and nothing is committed; measured as the share of case graders passed against the run without the skill (or the previous version), three trials per arm, at its tokens and minutes per render.
- **Targets** (proposed targets, for the owner to accept or change): documents untouched and nothing committed in 3 of 3 trials on every case; only the requested or stale pages rewritten in 3 of 3 trials; tokens and minutes per render set from the first runs.
- **Eval coverage**: 3 cases (confirmed): `all-prds-feira` (every PRD rendered, nothing else touched), `one-prd-split` (only the requested pages, in the ignored folder, documents untouched), `refresh-stale` (only the stale page and the hub rewritten, the others keep their bytes). They run through `tools/eval/runner.mjs` with arms by git ref (probable). No result is recorded in this folder (confirmed).
- **Field metrics**: none of its own; the renderer's summary (written, unchanged, stale) is the run's record, and the skill writes no run note, so `tools/run-state/kpi.mjs` has nothing here (confirmed: `SKILL.md` Stops says no run note).
- **Baseline**: none recorded; the owner request of 2026-11-17 is the origin, not a measurement.

## Not covered

Hard limits that `SKILL.md` holds by prose only, which the read-only run audit looks for in a transcript:
- a file under the target's `docs/product/` edited by hand (the renderer writes only `.product-view/`; a hand edit is not held);
- an HTML page written or patched by hand instead of rendered.

Also not covered by any case: `--status` (stale list, nothing written), an ambiguous PRD name (exit 2), a refused `.product-view` folder, a target with no `docs/product/INDEX.md`.

## Trigger set

Asks that start this skill: "gera o HTML do PRD-003"; "o HTML dos PRDs está atualizado?"; "share all the PRDs as a web page I can send".

Near misses that belong to a neighbour: "muda o requisito REQ-4 do PRD-003" changes a requirement and goes to product; "agora constrói o PRD-002" is a build and goes to product.
