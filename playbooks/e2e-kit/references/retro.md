# Kit retro: what this run lacked goes into the kit

Read when: a run that wrote or ran a browser spec through a bound `e2e_kit` reaches its Finish (`shared/dod.md` §1). Every such run leaves the kit a little better, so the next run on that area reads less and loops less; `/e2e-kit harvest` remains for what a retro could not do.

## 1. Who and how much

- **Who.** The agent `shared/dod.md` §1 names, because it holds what it read and what it missed. It returns at most 15 lines: added, left for the owner, gaps.
- **Budget.** At most 10 minutes. What does not fit is listed for the next harvest, never squeezed in.
- **Scope.** The kit of the active project only, in that project's session ([R-PROJ-01]). A repository with a **tracked suite** as its kit (`dir: e2e`): the retro writes only the catalog, and lists suite changes as items for the owner, because a tracked file changes only in a delivery.
- **A run that closes `partial` or parks at its ship sheet** also runs the spec-commit and catalog parts (§3's run specs and catalog lines, gated as docs and catalog only), and starts no stack for them. A change that needs the code gate waits for a retro with a stack, as a harvest item.
- **Evaluation override** (`shared/resume.md` §5): the retro writes its findings to `<run>/work/kit-retro.md` and touches no kit.
- **No owner's yes needed.** Additions to a Vault kit behind §4's gates are the exception R-SCOPE-01 names for the Kit retro: the owner chose this autonomy on 2026-11-27 (plan 068 D13). It covers the kit's own git only, never a client repository, a tracked suite or the tracker.

## 2. What the run lacked

From the run's own records, never a new exploration:
- the helpers, page objects and traps the run left in its `specs/tickets/<KEY>/` (`shared/ac-verify.md` §2, Bound kit), or, where the run deleted its specs from a tree before Finish, their copies in `<run>/work/specs/` and `<run>/evidence/repro/`;
- a raw locator or an inline wait in the run's spec where a capability or a page object should have been;
- every red that was not the assertion (a selector, a login, data, the environment) and the fix that turned it green;
- the trap and gap lines the run's report, its final message and the spec agent's state file name, each one, even when it cost no red in this run: a later run on the area pays for the trap this one stepped around (plan 068);
- a helper a spec imports from another ticket folder, and a ticket folder still untracked in the kit, each read from what `npm run check` prints and each a harvest item;
- a flow of several steps the spec wrote inline (make, open, assign, move through states, restore), which the next ticket on the area will need again;
- a `CAPABILITY_NOT_ADAPTED` error or a capability the report names as missing from the adapter (`notAdapted`);
- the files of the app's source the run had to read to find a route, a role, a label or a data rule that the catalog or a doc should have given it;
- the run's spec itself, when it proves a behaviour of its area that no regression spec proves.

None of these: report `Nothing to add` in one line, and the retro ends.

## 3. What it adds

**Additive** means that nothing that worked before works differently. It covers:
- a new file, a new method or export, a new line in a doc or the catalog;
- names appended to a catalog row;
- a `notAdapted` stub replaced by the section the run proved: it threw before, so nothing relied on it.

That is applied without asking, behind the gates of §4:
- a trap: a line in `catalog.md` Locator traps (or the capability doc's Traps when it is about a capability), with the locator that worked, the date and the run;
- a data recipe, an area or a route: its `catalog.md` row; what the retro adds to an area is appended to that area's row;
- a doc gap (a doc that left a need unanswered): a new line or section in that doc;
- a helper the run wrote twice or a page object it lacked: a new method on the area's page object, or a new file under `pages/`, `support/` or `api/`, as `references/architecture.md` lays them out;
- a flow the spec wrote inline: one helper for the whole flow and a recipe in the kit's `docs/recipes/<action>.md` (the shape is `playbooks/e2e-kit/assets/kit-template/docs/recipes/README.md`), named in the area's catalog row, with the run's spec as its `Proved` line;
- an adapter section the run had to work around: filled in, its capability doc updated;
- the run's specs in `specs/tickets/<KEY>/`, committed whatever the target. A later run of the same ticket (its ticket test after the dev run, a re-test, the harvest) then finds them in the kit's history and reuses them with their red and green records, never rebuilding them. The committed copies are those in `<run>/work/specs/`: the final versions the run's records cite, with every file of the ticket folder they import. They are only the files those records name, never another session's work in the same folder. Their gate is `npm run check` only, because they ran in the run and their records are its evidence. A later run that must change a committed file of the ticket folder (a re-test that fixed a spec or a helper) never edits the tracked file. It writes the changed version beside it as `<name>.r<N>.<ext>` (a spec imports the new helper), an addition committed the same way, and lists the old file for removal at the next harvest. Runs of a ticket folder name their spec files, never the folder, so a superseded spec never runs beside its `.r<N>`. An existing kit whose `area` script still runs every spec gets the template's path filter at that harvest. (plan 075 slice 9.)
- the run's spec, promoted to `specs/regression/<area>/` only when it proves what no spec of its area proves and the code it proves is already what the map's target serves (a run on merged or deployed code). A spec of a change not merged yet would be red on every other tree: it stays in `specs/tickets/<KEY>/`, and the harvest after the merge promotes it. The promoted spec is rewritten through the new page object, tagged with its area and its writes tagged and swept (`references/harvest.md` §4).

A retro that changes a line of code that exists (a page object that misled, a capability that is wrong, a regression spec that is stale) does not apply it: the change goes to the owner as an item of the report's Next, with its evidence, for a harvest. A gap in Core's kit (the template's `capabilities/`, a capability doc, this skill) is never edited from a project's run: it becomes the run note's `--candidate` (`shared/dod.md` §4), with its evidence.

## 4. Apply, gate, fast-forward

1. **Clone.** `git clone <kit> <tmp>/eos/e2e-kit/<project>/retro-<run name>`, then link the kit's `node_modules` into the clone (a junction on Windows, a symlink elsewhere). Another session's run may be using the kit, so nothing is written in it before step 4.
2. **Write** the additions in the clone.
3. **Gate.**
   - Docs and catalog only: `npm run check` (`npm run typecheck` in a kit built before `check` existed, named in the log line).
   - Any code: `npm run check`, then one invocation over the smoke and each touched area's `specs/regression/<area>/`, by their tags, with the paths of the smoke and of `specs/regression/` as filters: `npm run run -- specs/smoke.spec.ts specs/regression --grep "@smoke|@<area>"` (a `--grep @smoke` alone filters the area's specs out). The path filter keeps committed ticket specs out of the gate, because a spec of an unmerged change is red on every other tree. Its report lists every spec of those areas as passed, the promoted one included. The target is a local stack only: the run's while it still runs, else started once from the run's tree, with its `process` line, and stopped in step 5. A run whose target was a deployed environment applies only docs, catalog lines and its own `specs/tickets/<KEY>/` (gated by `npm run check`), and lists its other code additions for the harvest: a gate's writes on a shared environment are the owner's call.
   - A red is fixed in the clone at most twice. After that, the change is dropped and listed for the owner with the red's one line.
4. **Commit and fast-forward.**
   - Commit in the clone, with a `harvest-log.md` line: `<date> retro <run name>: added …; gated: check, smoke, <areas> on <target>; left: …`.
   - An untracked file in the kit at a path the commit adds would block the fast-forward. Move each such file of the run's own list to `<run>/work/kit-untracked/` only when it is equal to the clone's copy (`git diff --no-index` prints nothing). A file that differs blocks the fast-forward: report it, never move or delete it.
   - Then run `git -C <kit> pull --ff-only <clone> HEAD`.
   - If the fast-forward fails for good, move the files back from `<run>/work/kit-untracked/` and keep the clone; its path goes in the report.
   - If the kit moved meanwhile, redo once on its new HEAD. If it fails again, report the clone's path.
5. **Clean up.**
   - First unlink the clone's `node_modules` link on its own: `cmd /c rmdir <clone>\node_modules` on Windows, `rm <clone>/node_modules` elsewhere. A recursive or forced delete through a junction empties the kit's install for every session (`references/ui-traps.md`, a shared `node_modules`).
   - Check that the kit's `node_modules` is still there, then remove the clone, unless step 4 kept it.
   - Stop every process the gates started, by PID ([R-OPS-01]).

## 5. Record

`report.md` gets one **Kit retro** line: what was added, by file, with the kit's new commit (`git -C <kit> rev-parse --short HEAD`, never typed); or `Nothing to add`; plus what went to the owner and what was left for the harvest. The `harvest-log.md` line is its evidence ([R-EVID-01]).
