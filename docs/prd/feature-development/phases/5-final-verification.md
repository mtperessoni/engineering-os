# P3 Final verification

> Load this when you change what the feature playbook proves at the final HEAD: stale rows, e2e reruns, the full suite, design parity, or the verify-only form of the gate.

## Purpose

Answer "are we 100 % green on all ACs?" with evidence at the HEAD that ships, after the last review round.

## How it runs

```flow
start: The HEAD the last review read
step: Rerun stale rows | every row proved before this HEAD
step: e2e N of N | every e2e row headless at the final HEAD
step: Full suite once | the baseline's exact command, in the background
check: Rows, parity and suite green? | G3.4 | yes
  no -> loop: Back to the build | acv-return, at most twice
end: On to P4 Ship
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| FEAT-FINAL-01 | Final verification starts only after the last review round has reported; the full suite never starts before that. | A fix the round asks for moves HEAD (RUN-REV-08). | `SKILL.md` step 17 |
| FEAT-FINAL-02 | Every row whose proof predates the final HEAD runs again (only the touched rows when the diff clearly cannot reach the others), and every e2e row's spec passes N of N headless at that HEAD. | Met means confirmed at the HEAD that ships (RUN-VER-08). | `SKILL.md` step 17; `_shared/ac-verify.md` §4 |
| FEAT-FINAL-03 | The full suite runs once per delivery, in the background, with the baseline's exact command, and is compared with the baseline when it ends [R-TEST-02]. | The change is judged only by the failures it introduced. | `SKILL.md` step 17 |
| FEAT-FINAL-04 | When a design inventory exists, every D-row is covered by a confirmed row or by a deviation the owner answered on the go-ahead: parity covered over total, 100 %. | "Does it match the design?" becomes a number. | `SKILL.md` step 17 (G3.4); `references/design-inventory.md` §3 |
| FEAT-FINAL-05 | On the verify-only route the HEAD is the base head, no review round is required, and each e2e row passes N of N there with no red run. | There is no change to be red before. | `SKILL.md` step 17 (G3.4) |

## Gates

| Gate | Type | Passes when | On fail |
|---|---|---|---|
| G3.4 | evidence | the final HEAD is the one the last review read; every row confirmed there (or "probable: manual check pending" under the approved default); each e2e row red at its start commit and N of N green; full-suite failures in the baseline; parity 100 % when a design inventory exists | back to the build under the acv-return loop |
