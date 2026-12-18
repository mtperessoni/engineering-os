# Recipes: how to do one thing in this product

Read when: a spec needs a product action that takes more than one step (make a record and see it on its screen, assign it, move it through its states, change a setting and put it back), or `npm run brief -- <area>` names a recipe.

One file per action, named by the action (`close-a-ticket.md`). A recipe tells a run how to do the action through the kit, so the spec makes one call instead of rediscovering the screen. Each is short facts, not prose, and each is used by at least one green spec (its `Proved` line names it). The area's `## Recipes` section lists them, and the area's product map links them.

## Shape

```markdown
# <the action>

Goal: <what the user achieves, one line; `brief` prints this line>
Identity and tenant: <identity name from identities.ts>, <tenant>, and why that one (the role or data it needs)
Steps:
1. `<the helper or page-object call>`, with what each argument means
2. ...
Sync point: <what proves the action landed: an API read-back or a re-rendered value, never a toast>
Cleanup: <how the records it made are removed: `data.record`, a status change, a restore>
Traps: <what cost a run time here, and the locator or wait that works>
Proved: <date, the spec that runs it, the target>
```

## Rules

- A flow of several steps a spec would repeat is one helper (a page-object method or an `api/` function), and the recipe calls it; specs never copy the steps.
- A recipe that writes on a shared environment says how its writes are found and cleaned, and a setting it changes is read first and restored after.
- An action the kit cannot do yet gets no recipe; the report may name it, and a harvest, or a kit retro the owner asks for, adds both the helper and the recipe.
