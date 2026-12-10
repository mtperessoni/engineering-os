# Plan 079, project package P1: brief for a session opened in the client project

Read when: the owner opens a session in the client project's repository to run P1 of plan 079 ([R-PROJ-01]: this package edits that project's Vault kit and knowledge, so it runs in that project's session, never from Core's).

**Goal.** The project's e2e kit takes the new template and holds what the replay eval's runs learned, so the next run on the touched areas starts from the kit: stack, logins, data and specs come from it, and nothing is discovered twice.

**Source of each item.** The plan's slice 5 (`changes/079-qa-reuse-and-proof-budget/plan.md` in Core) lists the project facts: the stack's commands, env vars and ports, the data recipe and the specs to harvest. This brief does not repeat them.

## Steps

1. Run `/e2e-kit` in its upgrade mode. `playbooks/e2e-kit/SKILL.md` names the steps:
   - `scripts/` and the docs come from the template;
   - `areas/`, `catalog.md`, `stack.config.json` and `harvest-log.md` are never copied over the kit;
   - `npm run migrate-catalog` runs once, before `brief` is used. It splits the single-table catalog into `areas/<tag>.md` and refuses a line it cannot place.
2. Each migrated line reads `observed: <its date> <its run>` until a run proves it. Check that `npm run check` passes and that `npm run brief -- all` lists every area.
3. Add the code paths (globs, under `## Code paths`) of the areas the eval's ticket touched: the housekeeping list, the job drawer and the timeline. Take them from that ticket's diff, then check that `npm run brief -- --from-diff <base>` names those three areas for that diff.
4. Fill `stack.config.json` from the plan's slice 5. Run `npm run stack -- up`, `status` and `down`. Readiness must be by URL, and every process must be gone after `down`; check by PID.
5. Write the data recipe for inspections by origin as a recipe, never as record ids (the write filter in `_shared/knowledge.md` §11). Add its row to the area file with `npm run learn`.
6. Harvest the eval's ticket specs into the housekeeping and jobs areas' regression specs on `pages/jobs.ts` (`/e2e-kit harvest`), now that the feature is on the project's main branch.

## Done when

1. `npm run check` passes on the upgraded kit, and `npm run brief -- all` reports every area with no line lost by the migration.
2. `brief --from-diff` on the eval ticket's diff names the housekeeping list, job drawer and timeline areas, and their briefs list the harvested specs with their test titles.
3. `npm run stack -- up` brings both servers to ready, hidden, and `down` leaves no process. The run note cites the PIDs.
4. Each change is a commit of the kit's own git, with its `harvest-log.md` line.

Estimate: about 75 minutes. Out of scope: other projects' kits, and splitting `environment.md`.
