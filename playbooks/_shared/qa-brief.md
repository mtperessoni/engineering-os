tier: balanced
# QA brief

Rendered by `brief.mjs` for the caller's main thread into `subagents/{name}-brief.md` and dispatched by its path to one subagent of type `eos-executor` (`shared/subagents.md` §4d, [R-AGT-02]: goal, acceptance items, done condition, at most 5 paths). It is context only: what to test is the subagent's (`{skill}/shared/qa.md`, Freedom).

**Goal.** Run the QA layer on {ticket key} at {repos at their commits}: read `{skill}/shared/qa.md` first; its mission, outcome, tests contract (B1 to B7) and limits are the task.

**Read** (at most 5 paths):
1. `{skill}/shared/qa.md` (the task)
2. {criteria file} (the acceptance criteria, in the caller's words)
3. {proof section} (the caller's **Proof** rule, when it asks for more than the outcome's item 2)
4. {design spec} (when the ticket links a frame; measured as `{skill}/shared/design-parity.md` §3 and §4 say)
5. {one more caller path, or none}

**Settled inputs:**
- The change: {repositories, worktrees, commits, base}; what it does in one line: {summary}.
- The stack: {how it starts, or the running stack's URL and PIDs}; the login: {identity env-var names}, used only by the login step.
- **Already proven**: {the AC-matrix rows confirmed at this HEAD by their method, the served tree included, each with its evidence ID, or "none"}; cite them (`qa.md`, outcome 2), never re-prove them.
- **Base**: {the base tree, its start command and the port for the base rerun (`qa.md`, Base rerun)}.
- **Writes**: {the write class the owner answered for this environment, its name prefix, or "none"}.
- **Touched areas**: {the areas `npm run brief -- --from-diff <base>` in the kit names, with its `unmapped` paths; the ticket's routes when there is no diff yet; or "no kit"}. Your first read is the brief of each (`npm run brief -- <area>`), before the source or the browser (`qa.md` B6); an unmapped path is searched in the knowledge `INDEX.md` (`{skill}/shared/knowledge.md` §11).
- Specs: {the folder}, {committed | copied to evidence/, with the reason}; the e2e kit {the run's kit worktree, where `npm run learn` writes what you learn (`qa.md` B5), and its commit; the tracked suite, whose facts go into your report; or none} (`{skill}/shared/ac-verify.md` §2, Bound kit: specs then go in its `specs/tickets/{KEY}/`); the kit card {`work/kit-card.md`, when an earlier agent of this run wrote one, or none}: read it instead of the kit's docs (`{skill}/shared/ac-verify.md` §2, Kit card).
- **Scope**: {`affected flows`: the criteria and the flows the change affects, no hunt beyond them (bug-resolution) | `open`: wherever a defect is likely}.
- Outputs: findings to {run}/evidence/{ID prefix, default F}<n>.md, captures and logs to {run}/evidence/{folder}/, raw output to `<tmp>/eos/{run name}/`.

**Common blocks.** Read `shared/brief-common.md` of the skill first: its blocks on prohibited actions, browser, ceiling and return apply here as if written out.

**Browser.** Probe through your own `browser` tool (the common Browser block); an existing spec harness is for reruns, not for probing.

**Done when** every criterion has a result or a stated gap, every finding has its file, every thing you created on a shared environment is deleted, and every process you started is stopped, or named in the state file at the ceiling.

**Return** into `subagents/{name}.txt` (the common Return block), as `qa.md` **Return** says. Ceiling: 60 calls, as the common Ceiling block says, the state file `subagents/{name}-state-<k>.md`; at it, also write the kit card `work/kit-card.md` when you ran a spec (`{skill}/shared/ac-verify.md` §2, Kit card).
