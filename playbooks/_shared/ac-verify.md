# AC-V: proving each acceptance item at HEAD

Read when: the run picks a proof method for its acceptance items (the go-ahead sheet, or ticket-tester's test plan), or reaches its first AC verification (bug-resolution, ticket-tester). This is the one method and matrix format.

AC-V takes the approved acceptance items (bug-resolution: the ticket's expected behaviour plus the go-ahead's rows), the HEAD SHA of each repository and `<run>`, and writes `verification/ac-matrix.md`.

## 1. Proof methods

Choose the method when the item is written, not at verification: the go-ahead sheet shows each item with its method beside it, so the owner judges the proof without opening another file.

| Method | Proves | Supports at most |
|---|---|---|
| `unit` | One function or component, with fakes | confirmed |
| `integration` | Several parts together, one repository, no browser | confirmed |
| `e2e` | The behaviour in the running app, through a browser or the public API | confirmed |
| `regression N/N` | Bug only: the reproduction of G1, promoted to the regression test (run-contract §2b); red at the base for the reported reason, green in N of N headless runs at HEAD | confirmed |
| `capture` | A screenshot or recording at a stated viewport, compared side by side with a frame (design parity); required when the ticket links a frame | confirmed for what it shows; each difference in an item, its order, copy, state, position, size, colour or type is numbered in one question per frame; rendering noise (anti-aliasing, font rasterisation, sub-pixel) is not a difference |
| `measurement` | A number against a threshold (time, size, count) | confirmed |
| `read` | Code reading only | probable, never more |

### 1a. e2e first for what the UI shows

A criterion a user can observe in the UI is proved where the user sees it, because a unit test can pass while the screen still shows the old behaviour.
- **Method**: every UI-observable item gets `e2e` (a unit or integration test may be added beside it); items not observable in the UI keep `unit` or `integration`. A weaker method for a UI-observable item is a deviation on the sheet, with its reason.
- **Red first**: the spec is written before the change and run at the base, where it must fail on the assertion for the missing behaviour, not on a selector, a login or the environment. The go-ahead sheet shows each item's method and spec path. The red run is recorded where the spec is written (run-contract §2b): a bug's reproduction at G1, before the go-ahead. A spec that passes at the base proves nothing about the change: rewrite it, or record that the behaviour already exists as a fact for the sheet.
- **Green last**: after the change and its review, every spec that proves a criterion of the ticket or of the change passes in N of N headless runs at HEAD (N at least 3; a bug uses its reproduction's N): one this run wrote or changed, the regression of the bug, an existing one that proves a criterion. An existing spec passes once only with a stable record (an earlier result that stands, §3, at an equivalent commit): the spec of an adjacent row, or a dev run's spec on a criterion row whose record is its N of N at that commit (ticket-tester's **Dev run's proof**); the record is named on the row. One with no such record counts as written by the run.
- **Unchanged behaviour**, the one exception to **Red first**: an item that says something stays as it is gets a test that passes at the base and at HEAD with the same assertion, planned with its method on the go-ahead sheet. It is never `read`, which leaves the item probable and reopens the outward answers at the ship sheet.
- **No UI runner bound** (run-contract §2b): say so on the sheet as a default, "proof: unit + manual check"; never drop to unit silently. At AC-V such an item gets status `probable: manual check pending` once its unit test is green at HEAD, and its Note says what the owner checks (screen, steps, identity by env-var name, expected result). The owner's check is asked on the ship sheet (§4), because only the owner can make it and the run must not wait for it before then.
- **Bug variant**: AC-1, the ticket's expected behaviour, is proved by the reproduction turned regression test (`regression N/N`); AC-r rows prove the adjacent flows the fix touches, with `e2e` when they are UI-observable.

## 2. Before the first item

- **The stack serves HEAD.** Run the local stack from the worktree at HEAD, as the project's environment map says, and record the SHA it serves (a version endpoint, a build stamp, or `git rev-parse HEAD` of the tree it started from). A browser run against a server started from another tree proves nothing about this change. Every server started gets a `process` line, and is stopped by PID or task id when AC-V ends ([R-OPS-01]).
- **One health probe**: the environment map's probe, or a page load and one login. A failure is `X-ENV` (`shared/exceptions.md`), not a failing item. A rejected login is `X-BLOCKED`.
- **Identities** come from env-var names; a missing variable is `X-BLOCKED`, never a typed value.
- **Readiness probe**, read-only, before a run says there is nothing to ask and before its first spec (bug-resolution's pre-flight, ticket-tester step 12, feature-development's Map), output to one file: the port a server the run starts needs is free, or the holder's PID is named; each tree that serves a stack satisfies its own install (the environment map's install check, else the package manager's own, such as `npm ls --depth=0` exiting 0), so a shared dependency folder on another version is found before a spec fails on it; each service the environment map lists answers; a deployed target serves the subject (the map's probe: a version endpoint, a bundle name or date after the merge); and the login of each identity the rows need, run once against the target, reaches the ticket's tenant, role and the data scope the criteria name (a bound kit's smoke for that identity, else the probe's login). A failure is a question now, never a surprise mid-run.
- **E2e harness**, in every browser proof (feature-development Tests §2, bug-resolution steps 9 and 20, ticket-tester steps 16 to 20). The worst runs logged in on every runner command and restarted their server 15 times. How a run reaches a screen, writes its spec once and reruns it is `shared/browser-testing.md` (explore live in the browser tool, headless, signed in from a saved login file).
  - **Bound kit** (`e2e_kit`, `shared/workspace.md` §2b): no harness, config or dependency folder is made in a tree. The kit's docs, recipes (`<kit>/docs/recipes/`), traps (`catalog.md`) and helpers are loaded as the steps need them, from the kit's `README.md` index (`shared/browser-testing.md` §1 lists what there is; `npm run brief -- <area>` is a shortcut); no throwaway spec to learn a screen: a recipe that gives the steps is written straight into the spec, and any other screen is explored live once (`shared/browser-testing.md`); write each spec in the kit's `specs/tickets/<KEY>/`, through its `user` capabilities (sign-in, tenant, navigate, records, lookup, API), recipes and fixtures, never re-implementing one, as an identity of `identities.ts` (a spec never registers an identity; a missing one is the report's gap), against the stack's URL as `E2E_BASE_URL`, and name in the run's report any capability the adapter lacks; record the kit's commit (`git -C <kit> rev-parse --short HEAD`) beside the spec. A page object, helper or trap the run had to add goes in that ticket folder and in the report, for the Kit retro at Finish (`shared/dod.md` §1), never in the kit's shared support while the run proves. No kit bound: build the harness from the `repro` binding's `template` when it names one, else from the project's conventions.
  - **One server per tree and target**: a stack started once serves every spec, rerun and ceiling hand-over at its commit (its PID and URL handed on), restarted only when a code change must be served; a run that needs the base too (ticket-tester's base batch, a red at the base) starts at most one more, from the base tree.
  - **One login per identity and target**: a bound kit's saved login (per site and identity, reused across runs); else the probe's login saves its session state in `<tmp>/eos/<run>/`, never the run. Every spec and rerun reuses it, logging in again only when it expires.
  - **Every wait for the network is bounded**: `waitForResponse`, `waitForRequest` and an event wait each pass their own `timeout` (at most 30 s, or the bound the environment map gives for a slow environment) and fail with what they waited for; a wait the page's service worker hides is the map's trap, never a longer timeout.
  - **A red that is not the assertion** (a selector, a login, data, the environment) is looked up in the kit's Locator traps and the map's traps before its next fix; a new one is named in the report, with the fix that turned it green, for the Kit retro. The attempt limits are `shared/qa.md`'s loop guards and, for a reproduction, bug-resolution's reproduction reference §4.
  - **Kit card**: where a later agent of the run follows the one that runs its first spec (bug-resolution's reproducer, ticket-tester's first proof), that agent writes `work/kit-card.md`, at most 15 lines, once its first spec has run, with a bound kit or the `repro` harness: the spec run command, the login file, the fixtures, the spec folder, the base URL, the traps met (each with its fix), plus the kit's commit. A later agent of the same run (a diagnosis, a fix, a QA hunt, a re-test, a successor at the ceiling) reads the card instead of the kit's docs and opens a kit doc only for a fact the card lacks, which it adds to the card. Any agent that ran a spec writes or updates the card before a `ceiling` report, so whoever follows starts from it. A reader whose kit HEAD differs from the card's commit reads the kit's changes since that commit first (`git -C <kit> log --stat <commit>..HEAD`). The card is never evidence: no `evidence` line cites it, and each trap or helper on it is still named in the report for the Kit retro (`shared/dod.md` §1).

## 3. Running the proofs

- **Order**: unit items first, then integration, then e2e and regression runs, then captures. An item proven by an existing test runs that test with `test_cmd` at HEAD.
- **Browser runs**: every browser run is headless, a new spec's first run included ([R-OPS-03]); it checks it drives the right screen by its text snapshot, never a window. Headed only when the owner asked to watch. Where a spec lives before and after the go-ahead is run-contract §2b; at verification it is the promoted, tracked test at HEAD.
- **Proxy flows**: an item proved only through another flow than the one the ticket describes (another screen, a stubbed call) stays open, its row naming the proxy and what would confirm it, until an owner answer (an `answer` line without `assumed: true`) accepts it; hyper's yes never closes it.
- **An earlier result stands** and is cited as `reused: <run> <evidence ID>`, not rerun at the commit it names (the subject commit still gets §1a's one run), when it is a record of the same command on the same file (`git diff --no-index <its kept copy> <the file now>` is empty, or the same kit commit), reached on the row's assertion (never on a selector, a login or the environment), names the commit it ran against, and that commit is this one or a base whose `git diff <that commit> <this base> -- <the changed files>` is empty. This is the one place for these equalities; every other file cites it. Where that diff is not empty, only a result that counts the failure as caused by the change stands (it passed at the earlier base), since a flow the diff never names can change between bases.
- **Intermittent results**: rerun up to 5 times and record k/N. An item that passes only sometimes is not `confirmed`; it goes back to the fix step with the failing runs as evidence.
- **Team skill** (`ac_verify` bound): prepare the inputs its adapter names, invoke it, and map its verdicts with the adapter's table. A verdict reached by reading code is `probable`; the item becomes `confirmed` only through a check this run executed at HEAD.

## 4. The matrix

```markdown
# AC matrix: <subject> at <repo>@<HEAD short SHA>[, <repo>@<short SHA>]
Last review round read: <short SHA> (review <N>/5). Same as HEAD: <yes | no: <the playbook's rule that lets the commits since go unreviewed>; none applies: the gate fails>   (final verification only)

| ID | Expected | Method | Evidence | Status | D-rows | Note |
|---|---|---|---|---|---|---|
| AC-1 | <the ticket's expected behaviour> | regression 5/5 (red at base: E-G1) | E-AC-1 (evidence/ac-1-regression.txt) | confirmed | | |
| AC-2 | <criterion> | unit + e2e (red at base: E-AC-2-base) | E-AC-2 (evidence/ac-2-unit.txt, evidence/ac-2-e2e.zip) | confirmed | D-1, D-2 | |
| AC-r1 | <adjacent flow the change touches> | e2e | E-AC-r1 (evidence/ac-r1.txt) | confirmed | | |
| AC-p | <parity with the linked frame> | capture | E-AC-p (evidence/ac-p.png) | confirmed | D-5 | |
| AC-3 | <criterion, no UI runner bound> | unit + manual check (default, go-ahead item 4) | E-AC-3 (evidence/ac-3-unit.txt) | probable: manual check pending | | <what the owner checks> |
| D-4 | <design row> | none | answer item 5 (B) | deviation | D-4 | <what differs> |

AC: 4/5 confirmed, 1 probable: manual check pending. Parity: 5/6 by rows, 1 by deviation.
```

- IDs: `AC-n` the ticket's or the approved items; `AC-n.k` a case derived from a business rule of `AC-n`, in runs before plan 066 (the QA layer reports what lies beyond the criteria as findings `F<n>`, `shared/qa.md`); `AC-r<n>` an adjacent flow (regression); `AC-p` design parity, only when a frame is linked; `D-<n>` a design row.
- **The row's test reaches the state it names**: a row for a transient state (loading, an error, an empty list) cites a test that holds the app in that state and asserts it there (a delayed or forced response), never one that only renders the final state.
- **A retest row** (a proof that the defect is gone, posted or shown as the proof) states "without the fix: <result>" and "with the fix: <result>"; equal or empty values make the row `probable`.
- **Met** means `confirmed` at the current HEAD. Each row also gets an `evidence` ledger line with its ID, claim, status, artifact and `kind`.
- **Manual check pending** counts as met at the final-verification gate (bug G4) only when the go-ahead approved the "unit + manual check" default for that row and its unit test is green at HEAD, or when that playbook's verification step sends the row there. The ship sheet then carries one item per such row; the owner's answer is recorded as an `answer` line, and an A adds an `evidence` line (kind `check`, artifact the answer) that turns the row `confirmed`. A B (the check fails) is an unmet row: back to the fix step under the playbook's loop. Until answered, every sheet and report counts these rows apart from the confirmed ones.
- A HEAD that moves after a row was proven makes that row stale: rerun it, or only the touched rows when the diff since the proof clearly cannot reach the others (say which).

## 5. When the AC gate fails twice

That is `X-REPEAT` (`shared/exceptions.md`): stop fixing and offer Waive, Defer, Re-plan or Stop, with both attempts as evidence.
