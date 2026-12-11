# Cuts of slice S7b: e2e-kit, product, product-ticket, product-html to the target shape

Classes as plan principle 4: restates, history, dead, default (an eval must hold without it), and behaviour moved (it became a gotcha, a stop, a phase line or know-how, so it is kept). No proof bar, hard limit or gate ID was removed: product keeps G1.9, G2.1, G3.1 and the ship stop, and its review caps (2 rounds over the TRDs at G2.1, 3 per build wave, as `shared/review-brief.md` §1 states); e2e-kit keeps G-KIT and the Kit retro (`references/retro.md`, read through `shared/dod.md`, untouched).

`measure/records.md` drop list: only its "every playbook" item applies (no copy of a subagent's answer). None of these four keeps a run folder or copies one. Nothing dropped for it.

| Playbook | `SKILL.md` bytes before | after |
|---|---|---|
| e2e-kit | 11941 | 8074 |
| product | 8321 | 7731 |
| product-ticket | 6889 | 6476 |
| product-html | 3864 | 3915 |

Phase reading (`phase.mjs`): product's four phases printed 45,305 bytes, its know-how files now total about 14k, read on their condition; e2e-kit's Build and Harvest rows printed 52,193 bytes, now Know-how lines with conditions; product-ticket's eight rows printed 18,601 bytes, now four Know-how lines.

## product

| Where it was | What | Class | Where it is now |
|---|---|---|---|
| `SKILL.md` | phase table with "Read on entry" | behaviour moved | Know-how lines with conditions |
| `SKILL.md` | step index 0 to 14 under the phase headings | dead | one line per phase heading (headings and gate IDs kept for the cockpit) |
| `references/phases/s0-start.md` | contract, project check, registration, stage routing | behaviour moved | `references/start.md` (the plugin's anchor sentence word for word) |
| `references/phases/p1-define.md` | notes, decomposition sheet, documents, gaps, the addition path | behaviour moved | `references/define.md` |
| `references/phases/p2-design.md` | gate, architecture and TRDs, review and hand-back | behaviour moved | `references/design.md`, the 2-round cap stated |
| `references/phases/p3-build.md` | grading without a run folder, gate and size, plan, waves, proof | behaviour moved | `references/build.md`, the 3-round cap per wave stated; the grading also a Gotcha (plan 078) |
| same | step numbers, "Read when step N" | dead | none |
| same, and `SKILL.md` | `[R-TEST-01]`, `[R-DEL-05]`, `[R-DEL-02]`, `[R-PROG-01]`, `[R-AGT-02]`, `[R-OPS-02]`, `[R-ASK-01]`, `[R-PROJ-01]`, `[R-LEARN-01]`, `[R-CTX-01]` citations | restates | `[R-PROOF-01]`, `working-defaults.md` §1, or plain words |
| frontmatter | `eos-origin` narrative (baseline figures) | history | one line of plan numbers |
| Gotchas | "Origin: plan 053 baseline" sentences | history | `(plan 053)` tags |
| `references/orchestration.md` §4 | "the wave passes 1.5 times its estimate ([R-DEL-02])" as a stop in every run | default | aligned with working-defaults §1: a stop only in an autonomous or scheduled run; a Gotcha says it is a progress line here (attended, ignores `--hyper`) |
| `SKILL.md` | Progress line and Exits sections; "Size S keeps its proof" | restates | the Finish line; `references/build.md` §1 |
| description | "a web page of the PRDs (product-html)" (a draft) | dead | not added: `tools/product-html/cli.test.mjs` keeps the product folder free of any mention of the renderer |

## e2e-kit

| Where it was | What | Class | Where it is now |
|---|---|---|---|
| `SKILL.md` | phase table, §1 Request, §2 Build steps 1 to 9, §3 Harvest, §4 Doctor, §5 Hand-back | behaviour moved | `references/modes.md` §1 to §5; `SKILL.md` keeps a five-line "Order of a build", because the order validates (the G-KIT sheet before any write, smoke before bind) |
| Hard limits | `[R-OUT-01]`, `[R-OPS-03]`, "(EFF-32)" in the text | restates / history | the mechanism kept; `(EFF-32)` on the gotcha |
| Gotchas | "the field kit's first build left 384 counted and 0 rewritten (2026-12-02)" | history | `(run 2026-12-02)` |
| — | R-TEST-05 (D10: becomes a gotcha in the e2e-kit) | behaviour moved | Gotcha "explore live before the spec" (plan 071) |
| frontmatter | `eos-origin` narrative | history | one line of plan numbers |

## product-ticket

| Where it was | What | Class | Where it is now |
|---|---|---|---|
| `SKILL.md` | phase table and §1 to §8 | behaviour moved | Know-how lines; a five-line "Order" (facts verified before the draft, the gate and the yes before Publish) |
| §2 Dedup | "a match: propose linking or updating it; never edit it" | behaviour moved | Hard limit 1 |
| §5, §8 | verbatim error text; captions, no comment for body content, no attachment | behaviour moved | two Gotchas (plan 054) |
| §2 | "(EFF-04)", reading each hit's title, status, update, link | default | Order step 2 (search words kept; the read fields are the model's call) |
| Gotchas | "Origin: plan 054 baseline" sentences, pointers into references | history / restates | `(plan 054)` tags; Know-how conditions |

## product-html

| Where it was | What | Class | Where it is now |
|---|---|---|---|
| `SKILL.md` | one-row phase table, §1 to §3 | behaviour moved | the Render section (the flag table kept), the exit codes in Stops, the hand-back line in Done when |
| `[R-LEARN-01]` | "no run note" | restates | Stops |

Added in each: a Goal line, an Example, a description that says what it produces and names its neighbour (`Not for`) within 300 characters.

## Tests

| Test | Change | Class |
|---|---|---|
| `feature-development-skill.test.mjs` | the size-S route assertion reads `product/references/build.md` instead of `references/phases/p3-build.md`; same sentence | structure moved |
| `tools/plugin/build.mjs`, `tools/plugin/build.test.mjs` | the plugin's registration edit targets `references/start.md`; same anchor and replacement | structure moved |
| `e2e-kit-review1.test.mjs` | the harvest's never-copied and migrate-catalog assertions read `references/modes.md` instead of `SKILL.md`; same sentences | structure moved |
| `e2e-kit-field-gaps.test.mjs` | `references/modes.md` added to the files that must not teach `npx playwright test` | guard widened |

New: `tools/playbooks/product-and-kit-skills.test.mjs`, structure and guards only: the frontmatter trigger with its neighbour and tier, the contract pieces in order with Know-how and Example, each hard limit's mechanism, every Know-how read on disk, no phase files, `--hyper` ignored, product's three proof bars and both review caps, product's cockpit lanes and gates, e2e-kit's sheet-before-scaffold order and the retro's home, product-ticket's non-author reader and redraft cap. No wording assertion was removed.
