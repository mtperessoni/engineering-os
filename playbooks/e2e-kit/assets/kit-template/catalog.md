# Kit catalog: {project}

What a run needs to know about this kit before it writes a spec. Identities, environments, the health probe and permissions are in the project's map, `environment.md` (Test identities and roles, Environments); this file repeats none of it, and `identities.ts` mirrors that map's identities as data. Env-var names only, never a value. Each line ends with the date and the run or harvest that proved it.

`npm run brief -- <area>` prints one area's rows of this file, its recipes and its traps in at most 3k characters, a shortcut to the rows a step needs; open this file when the step needs a row the brief cut, or no brief ran.

## Areas

Identities: the `identities.ts` names that reach the area. Helper recipes: the area's `docs/recipes/*.md`. Product map: the area's file in the project's `knowledge/areas/` (rules, flows, roles), which links back here.

| Area tag | Screens and routes | Identities | Helper recipes | Product map | Regression specs | Page objects | Proved |
|---|---|---|---|---|---|---|---|

## Test data

Area: the area tag the row serves, or `all`; `brief` prints only the area's rows.

| Area | Where | What exists | What is missing | Helper that makes it | Proved |
|---|---|---|---|---|---|

## Locator traps

Each line starts with the area tags it concerns (`` `@<area>` ``, or `` `@all` ``), so `brief` prints it with that area.

- {a widget or screen that cost a past run time, the locator that works, and its source}
