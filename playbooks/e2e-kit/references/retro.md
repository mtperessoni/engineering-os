# Kit retro: what this run lacked goes into the kit

Read when: a run that wrote or ran a browser spec through a bound `e2e_kit` reaches its Finish (`shared/dod.md` §1). Every such run leaves the kit a little better, so the next run on that area reads less and loops less; `/e2e-kit harvest` remains for what a retro could not do.

## 1. Who and how much

- **Who.** The agent `shared/dod.md` §1 names, because it holds what it read and what it missed. It returns ([R-AGT-02]) what it added, what it left for the owner, and its gaps.
- **Budget.** About 10 minutes by default, because the retro runs after the run's proof, at its Finish: what does not fit is listed for the next harvest rather than squeezed in.
- **Scope.** The kit of the active project only, in that project's session ([R-PROJ-01]). A repository with a **tracked suite** as its kit (`dir: e2e`): the retro writes only the catalog, and lists suite changes as items for the owner, because a tracked file changes only in a delivery.
- **A run that closes `partial` or parks at its ship sheet** also runs the spec-commit and catalog parts (§3, gated as docs and catalog only), with no stack; a change that needs the code gate waits for a retro with a stack, as a harvest item.
- **The stack.** A run starts the stack with `npm run stack -- up`, checks it with `status` and stops it with `down` (stops by PID, hidden, readiness by URL; the project's commands, ports and env files are in the kit's `stack.config.json`). A project whose config is empty fills it the first time it starts the stack, and that is a fact B5 writes (§2a).
- **Evaluation override** (`shared/resume.md` §5): the retro writes its findings to `<run>/work/kit-retro.md` and touches no kit.
- **No owner's yes needed** for additions behind §4's gates: the Kit retro's standing yes in `rules/index.md` (R-SCOPE-01; plan 068 D13).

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

## 2a. B5: never discover the same thing twice

**Never discover the same thing twice (B5).** What it asks and why is the tests contract of `shared/qa.md`; a fact is written this way:

```
npm run learn -- --area <tag> --kind <kind> --fact "<text>" --proof "proved: <date> run by <spec or command>"
```

- The proof line is `proved: <date> <run|harvest> by <spec or command>` when something ran it, or `observed: <date> <run>` when nothing did. `learn` refuses a fact with no proof line and an area with no file, and it never rewrites a line: it appends the fact and its proof line to `areas/<tag>.md` of the run's kit worktree and commits that file (§4).

**What is worth writing** is the write filter of `shared/knowledge.md` §11 (the way to reach a thing, never its current value), the one home of the test memory's rules: its levels, proof lines, area resolution and forgetting.

## 3. What it adds

**Additive** means that nothing that worked before works differently. It covers:
- a new file, a new method or export, a new line in a doc or the catalog;
- names appended to a catalog row;
- a `notAdapted` stub replaced by the section the run proved: it threw before, so nothing relied on it.

That is applied without asking, behind the gates of §4:
- a trap: one fact line in its area's file (or the capability doc's Traps when it is about a capability), with the locator that worked and its proof line; a trap a run already wrote with `learn` (§2a) is there and is not written again;
- a data recipe, an area or a route: a fact in the area's file (a new `areas/<tag>.md` for a new area, with its routes and code paths); `npm run catalog` regenerates `catalog.md`, which is never edited;
- **Unmapped paths.** A path `npm run brief -- --from-diff <base>` printed as `unmapped` for this run's change goes into the `## Code paths` of the area the run found it belongs to (one glob per line, with its proof line), so the next change to it resolves that area;
- **Superseding.** A line a run proved wrong is not deleted: the retro appends the corrected fact, and moves the wrong one under the area's `## Retired` heading with the date it was retired and why. Nothing is deleted, and `npm run brief -- all` lists the leads and dangling traps a harvest retires the same way;
- a doc gap (a doc that left a need unanswered): a new line or section in that doc;
- a helper the run wrote twice or a page object it lacked: a new method on the area's page object, or a new file under `pages/`, `support/` or `api/`, as `references/architecture.md` lays them out;
- a flow the spec wrote inline: one helper for the whole flow and a recipe in the kit's `docs/recipes/<action>.md` (the shape is `playbooks/e2e-kit/assets/kit-template/docs/recipes/README.md`), named in the area's `## Recipes`, with the run's spec in its proof line;
- an adapter section the run had to work around: filled in, its capability doc updated;
- the run's specs in `specs/tickets/<KEY>/`, committed whatever the target. A later run of the same ticket (its ticket test after the dev run, a re-test, the harvest) then finds them in the kit's history and reuses them with their red and green records, never rebuilding them. The committed copies are those in `<run>/work/specs/`: the final versions the run's records cite, with every file of the ticket folder they import. They are only the files those records name, never another session's work in the same folder. Their gate is `npm run check` only, because they ran in the run and their records are its evidence. A later run that must change a committed file of the ticket folder (a re-test that fixed a spec or a helper) never edits the tracked file. It writes the changed version beside it as `<name>.r<N>.<ext>` (a spec imports the new helper), an addition committed the same way, and lists the old file for removal at the next harvest. Runs of a ticket folder name their spec files, never the folder, so a superseded spec never runs beside its `.r<N>`. An existing kit whose `area` script still runs every spec gets the template's path filter at that harvest.
- the run's spec, promoted to `specs/regression/<area>/` only when it proves what no spec of its area proves and the code it proves is already what the map's target serves (a run on merged or deployed code). A spec of a change not merged yet would be red on every other tree: it stays in `specs/tickets/<KEY>/`, and the harvest after the merge promotes it. The promoted spec is rewritten through the new page object, tagged with its area and its writes tagged and swept (`references/harvest.md` §4).

A retro that changes a line of code that exists (a page object that misled, a capability that is wrong, a regression spec that is stale) does not apply it: the change goes to the owner as an item of the report's Next, with its evidence, for a harvest. A gap in Core's kit (the template's `capabilities/`, a capability doc, this skill) is never edited from a project's run: it becomes the run note's `--candidate` (`shared/dod.md` §4), with its evidence.

## 4. Apply, gate, merge by rebase

**The run's kit worktree.** Every run that uses the kit works in its own worktree of the kit's repository, made at the run's start, or here when the run has none (a harvest, an older run): `node "$EOS_CORE/tools/playbooks/kit-retro-clone.mjs" open <kit> <worktree> --worktree run/<run name>` (`<worktree>` is `<tmp>/eos/e2e-kit/<project>/runs/<run name>`) runs `git -C <kit> worktree add <worktree> -b run/<run name>` and links the kit's `node_modules` into it (the link `close` unlinks at clean-up). The run's agents use it as their kit, so a fact `learn` commits there (§2a) is read by every later agent of the run, and the additions are written there too: another session's run may be using the kit, so nothing is written in the kit's own tree before the merge.

The rest runs in this order, because each part validates the next and the commit, the merge and the removal are not safely repeated: nothing is committed before its gate passes, nothing merges before it is committed, and the worktree is removed only after the merge.

**Re-entry.** A resumed retro first reads where the last one stopped: the kit's own `harvest-log.md` holding the line `retro <run name>` means the merge is done, and only clean-up is left while the worktree's path still exists; that line committed in the worktree alone (`git -C <worktree> log -1 -- harvest-log.md`) means only `close` is left; otherwise it resumes at the gate.

1. **Gate.**
   - Docs and catalog only: `npm run check` (`npm run typecheck` in a kit built before `check` existed, named in the log line).
   - Any code: `npm run check`, then one invocation over the smoke and each touched area's `specs/regression/<area>/`, by their tags, with the paths of the smoke and of `specs/regression/` as filters: `npm run run -- specs/smoke.spec.ts specs/regression --grep "@smoke|@<area>"` (a `--grep @smoke` alone filters the area's specs out). The path filter keeps committed ticket specs out of the gate, because a spec of an unmerged change is red on every other tree. Its report lists every spec of those areas as passed, the promoted one included. The target is a local stack only: the run's while it still runs, else started once from the run's tree, with its `process` line, and stopped at clean-up (step 3). A run whose target was a deployed environment applies only docs, catalog lines and its own `specs/tickets/<KEY>/` (gated by `npm run check`), and lists its other code additions for the harvest: a gate's writes on a shared environment are the owner's call.
   - A red is fixed in the worktree at most twice. After that, the change is dropped and listed for the owner with the red's one line.
2. **Commit, then merge by rebase** (the merge itself is the tool's `close` in step 3).
   - Commit in the worktree, with a `harvest-log.md` line: `<date> retro <run name>: added …; gated: check, smoke, <areas> on <target>; left: …`. The worktree must hold no uncommitted change.
   - An untracked file in the kit at a path the commit adds would block the merge. Move each such file of the run's own list to `<run>/work/kit-untracked/` only when its bytes equal the worktree's copy. A file that differs blocks the merge: report it, never move or delete it.
   - `close` rebases the worktree over what other runs committed to the kit meanwhile (`git -C <worktree> rebase <kit branch>`), then runs `git -C <kit> merge --ff-only run/<run name>`. The kit's `.gitattributes` merges `areas/*.md` by union, so two runs' appended facts both stay and never stop the rebase; a fact two runs learned alike is then in the file twice, and `npm run brief -- all` lists it as a duplicate for the harvest to retire. `close` regenerates `catalog.md` from the area files when a rebase step conflicts in it and again after the rebase, because a generated file is never merged line by line; `npm run learn` regenerates it in the commit that adds the fact.
   - A conflict in any other file stops `close` with the files named and everything in place (exit 1): resolve it in the worktree keeping both sides' lines and run `git rebase --continue`, then `close` again. One that cannot be resolved that way is `git -C <worktree> rebase --abort`, and the worktree's path goes in the report.
   - If the merge fails for good, move the files back from `<run>/work/kit-untracked/` and keep the worktree; its path goes in the report.
   - If the kit moved again meanwhile, `close` again; if it fails again, report the worktree's path.
3. **Clean up.**
   - `node "$EOS_CORE/tools/playbooks/kit-retro-clone.mjs" close <kit> <worktree> --worktree run/<run name>` (with `--keep` when step 2 kept the worktree) merges as step 2 says, unlinks the worktree's `node_modules` on its own, checks that the kit's is still there, then removes the worktree and the run branch. Why: the shared `node_modules` gotcha in `SKILL.md`. An exit 1 is reported with its line.
   - Stop every process the gates started, by PID ([R-OPS-01]).

## 5. Record

`report.md` gets one **Kit retro** line: what was added, by file, with the kit's new commit (`git -C <kit> rev-parse --short HEAD`, never typed); or `Nothing to add`; plus what went to the owner and what was left for the harvest. The `harvest-log.md` line is its evidence ([R-EVID-01]).
