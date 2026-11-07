# P5 Recheck

> Load this when you change how a doc audit proves its fixes worked.

## Purpose

Prove that every fixed item is closed and that no fix broke anything: the checker runs again over the same scope and is compared with the first run.

## How it runs

```flow
start: Fixes applied
step: Checker again | the same scope, into its own file
step: Compare with the first run | by check, file and message
step: Re-apply each fixed judgment check | to the changed lines only
check: A script or its tests touched? | | no
  yes -> step: Run the tests of the touched files
check: Fixed findings gone, nothing new? | G5.1 | yes
  no -> loop: Back to that item | at most twice, then X-REPEAT
end: Finish
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| DOC-RECHECK-01 | The checker reruns over the same scope into its own file and is compared with the first run by check, file and message: each fixed item's findings are gone, and no touched file has a new error finding. | A fix that moves the problem is not a fix. | `SKILL.md` step 12 |
| DOC-RECHECK-02 | The judgment check of each fixed judgment item is re-applied to the changed lines only. | A reading finding is closed by a reading, scoped to what changed. | `SKILL.md` step 12 |
| DOC-RECHECK-03 | When a fix touched a script or its tests, the tests of the touched files run [R-TEST-02]. | A documentation audit can still break a tool. | `SKILL.md` step 12 |

## Gates

| Gate | Type | Passes when | On fail |
|---|---|---|---|
| G5.1 | check | every fixed item's findings are absent from the recheck and no touched file has a new error finding | back to that item's fix, at most twice, then `X-REPEAT` |
