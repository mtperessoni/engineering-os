# Area: sample

An example area file: `/e2e-kit build` replaces it with the project's areas, one file per area. A line under a heading is a fact; the line below it is its proof (`proved: <date> <run|harvest> by <spec or command>`, or `observed: <date> <run>`). Prose like this is not a fact. `npm run learn` writes facts; nothing rewrites a line.

## Routes
- `/` the app's home page
  observed: 2026-12-10 build

## Code paths
<!-- one glob per line, e.g. `- src/tickets/**`; `npm run brief -- --from-diff <base>` maps a change's files to areas by these -->

## Capabilities
- sign-in: `user` signs in per identity (docs/capabilities/sign-in.md)
  proved: 2026-12-10 harvest by specs/smoke.spec.ts

## Identities

## Page objects
- `pages/app.ts` App, the common components and one class per area
  proved: 2026-12-10 harvest by specs/smoke.spec.ts

## Regression specs
- specs/smoke.spec.ts the kit's health check: every identity signed in
  proved: 2026-12-10 harvest by specs/smoke.spec.ts

## Recipes

## Product map

## Data

## Traps

## Retired
