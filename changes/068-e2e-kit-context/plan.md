# Plan 068: a context-rich e2e kit, with ready capabilities and docs loaded on demand

Status: drafted 2026-11-27, size L ([R-DEL-05]: it crosses the Core and Vault store boundary and takes more than one slice). The design review is done (rounds 1 and 2, below), with no Critical or High finding open. The owner said yes on 2026-11-27. Done:
- slice 1 ([Slice 1 log](#slice-1-log));
- slice 3, moved ahead by the owner, as project `a`'s first kit (in that project's session);
- slice 11, the field gaps of that kit ([Slice 11 log](#slice-11-log)).

Open (2026-12-02):
- the Core slices 2, 4, 5, 6, 7 and 8, each in its own session, in the Order below (slice 2 next). Slice 6 (`build --upgrade`) is proposed to move ahead, so a built kit takes template changes without copying by hand, but that is the owner's call;
- the project `a` slices 9a, 9b and 10, in that project's session.

**Request.** The owner asked for an end-to-end scan of every run, Vault record, history, e2e run and flow followed so far, to make the kit faster:
- "focar em dar o máximo de contexto nesse kit", in the skill too;
- ready features for the basics (sign in, select a property or tenant), generic and adapted to each project;
- "documentações quebradas por contexto, de forma otimizada", loaded by progressive disclosure, on how to use each feature of the system;
- a plan for all of it.

**Other projects read.** The owner asked for the scan of "todas as runs", so the scans read, without editing anything:
- project `a`'s Vault records and transcripts;
- a second client project's tracked suite and transcripts.

**Relation to plan 067.** This plan builds on plan 067 (kit, template, binding). Plan 067's slice 2 (build project `a`'s kit) and slice 5 (field measurement) move here.

## Why

Four read-only scans ran on 2026-11-27. Their reports are in the session's scratchpad, `scan-068/`: `capabilities.md`, `context-needs.md`, `flows.md` and `research.md`.

**Corpus:**
- 1,211 agent transcripts (300 sessions, 911 subagents), 313 of them running a test runner or browser;
- 249 specs and 323 helpers from project `a`'s run folders;
- a second client project's tracked suite (70 specs, 18 page objects);
- 62 timed playbook runs.

| Fact | Label |
|---|---|
| In e2e work, 51.8 % of tool calls were lookups: 8,594 calls, 1,671 minutes and 5.85 M tokens. A median of 23 calls came before the first runner or browser call | confirmed |
| Lookup minutes by need: re-reading run records 24 %; why a test failed 23 %; where a screen's code lives 7 % (108 source files re-read by 2 to 8 sessions); old specs as patterns 7 %; which API operation makes the data 7 %; UI exploration 5 %. Discovery specs add 190 runs and 182 min | confirmed counts; labels about 70 % precise |
| Context would have prevented about 38 % of e2e lookup minutes. A handoff that carries a ticket's own facts raises that to about 53 % | probable |
| 103 to 133 Playwright failed runs had a cause context prevents: selector 66, login or scope 23, harness trap 13, stack 1, and part of 30 API waits. About 22 more were shell errors, which a fixed kit command prevents | confirmed counts; "prevents" probable |
| Runs re-implemented the same user capabilities. By ticket folders: API call as the signed-in user 39; navigate 38; observe or shape the network 27; drawer or modal 27; sign in 25; async wait 25; find an existing record 24; search a list 24; create and clean records 23; choose a tenant 22 | confirmed |
| Of these ten, the kit covers sign-in for a plain form only; 5 are partly covered and 4 not at all | confirmed |
| 691 fixed sleeps in 34 tickets; 33 discovery specs in 17 tickets | confirmed |
| Test-step medians: bug-resolution reproduction 14.9 min and final verification 6.2; ticket-tester checks 15.1 and e2e rows 25.7; feature-development Build 41.5 and Tests 27.9. Dev servers were started 70 times in 22 bug runs and 56 times in 10 feature runs | confirmed |
| 110 unit-test runs were blocked by the resource gate because jest ran with no worker cap; 52 failed on harness, compile or module errors | confirmed |
| Project `a`'s Vault has 59 knowledge entries, almost all technical traps. Missing: 54 rule items, 19 testing items and 18 screen items. 38 tickets wrote their own code map | confirmed (audit 2026-11-26) |
| In a published study, developer-written context files gave no significant gain (+2.4 points) and raised cost by up to 19 % | probable (secondary source) |

The last row sets the style. The kit's context is **pointers, facts and generated data**: interfaces read from code, screen snapshots, data recipes and an index. It is never overview prose. Each doc answers one need and is reached in at most two reads.

## Goal and measures

The goal is a ticket's spec written from the kit's context, with no discovery. The eval (slice 8) and the field runs (slice 10) measure it against the baselines above, and slice 10 compares each result with its target.

| Measure | Today | Target |
|---|---|---|
| Calls before the first runner call | median 23 to 28 | at most 10 |
| Reads of the application's source before the first runner call | over half the calls | 0 for an area the catalog maps |
| Lookup share of e2e calls | 51.8 % | at most 30 % |
| Discovery specs | 33 in 17 tickets | 0 for an area the catalog maps |
| Failed runs with a context-preventable cause | 103 to 133 | half or fewer, per run |
| e2e overhead per browser-proof run | about 80 min | at most 40 min |
| Unit runs blocked by the resource gate | 110 | 0 |

## Decisions

- **D1. A small capability layer, generic in Core, adapted per project.**
  - **Code split.** The template gains `capabilities/` (Core-owned; each file reads only the adapter) and `adapter/` (project-owned). A `user` fixture exposes them.
  - **Tier 1 (slice 1).** The six a ticket spec cannot start without. Each sits in the top 10 by reuse and is covered only in part or not at all:
    - sign in (form, identity-provider redirect, token);
    - tenant (pick, header, switch);
    - navigate;
    - records (create, update and delete, with cleanup per kind);
    - lookup (find an existing record in a given state);
    - api (as an identity, GraphQL).
  - **Later capabilities** (network, eventually, list, overlay, form, feedback, clock, persona and the rest) enter one at a time, and only when a real kit hits the gap (slice 3, then the harvests). The scan's ranking orders that queue; it does not admit anything on its own. So the layer grows from use, not from a list.
  - **`pages/` stays** as the low-level widgets and per-area screen classes the capabilities compose.
  - **Unadapted capability.** It throws `CAPABILITY_NOT_ADAPTED: <capability>.<field>` at first use, so a spec fails at the harness and names the field to fill. `npm run check` prints which capabilities are adapted, and nothing else keeps that list.
  - **Upgrade.** `capabilities/` is copied from the template and never edited in a kit. `build --upgrade` copies it again and leaves `adapter/` untouched.
  - **Tracked suite** (plan 067 D1, the `e2e` binding). The repository's suite is not restructured. The catalog's capability table names the suite's own helper for each capability, and the kit's commands apply only where the suite can run them.
- **D2. One small doc per capability, found through one index.**
  - The kit's [docs/capabilities/README.md](../../playbooks/e2e-kit/assets/kit-template/docs/capabilities/README.md) holds one row per capability: its name, one line and when to read it.
  - Each `docs/capabilities/<name>.md` (at most about 40 lines) has four parts:
    1. Read when.
    2. Interface: a pointer to the signature, `capabilities/<name>.ts:<line>`, never a copy.
    3. The adapter fields.
    4. Traps.
  - **One home per trap.** A generic widget or data trap lives in its capability doc; environment and harness traps stay in `references/ui-traps.md`. The catalog's Locator traps keep only what is specific to the project, and build step 6 copies generic traps nowhere.
- **D3. Screen context as data, kept by the kit.**
  - **Capture.** `npm run screen -- <route> --as <identity>` captures the route's ARIA snapshot headless, scoped to the main region and limited in depth, into one file per area of at most about 3 KB.
  - **Catalog.** Its Screens table maps the route, identity, screen file, page object and the date it was proved.
  - **Locators** come from the snapshot or from the live page's generated locator, never guessed. A browser MCP session saves its snapshots to files, never into context.
  - **Who writes what** (plan 067 D2a holds):
    - a run that meets an unmapped screen writes its capture under `specs/tickets/<KEY>/screens/`, as the kit's exploring-a-screen guide (planned, slice 4) says;
    - only `build` and `harvest` write the kit's `screens/` and seeds, each as a kit commit;
    - `harvest` re-captures every screen its specs touched;
    - `doctor` names screens and seeds older than the newest deploy it can read, as items for the next harvest.
- **D4. A seed spec per area**, adapted from Playwright's test agents. `specs/seeds/<area>.seed.spec.ts`:
  - signs in with the area's identity and tenant;
  - navigates;
  - waits until the screen is ready.

  A ticket spec starts as a copy of it, so a wrong role or tenant shows at once and no setup code is read.
- **D5. Identity by tenant.**
  - A saved login is `<identity>@<tenant>`.
  - The setup's probe checks the identity's role and tenant through the API, not only that the session is alive.
  - Tenants may be Playwright projects (`--project=<tenant>`).
  - New: `E2E_FORCE_LOGIN=1`, and a screenshot beside the state when a login fails.
- **D6. One proof command, which also reads the red.**
  - **`npm run proof -- <KEY> [--base]`:**
    - runs the ticket's specs with the same test list at the base and the head;
    - writes the output to a file;
    - prints per test its status, the first error line and the ARIA excerpt of Playwright's error context.
  - This replaces hand-typed shell commands. The kit's [red-triage guide](../../playbooks/e2e-kit/assets/kit-template/docs/red-triage.md) starts from its summary, and maps each cause to a catalog trap.
  - **Config:** `actionTimeout` and `navigationTimeout` are set, so a disabled control fails at the action. Locale and time zone are pinned from the adapter.
  - **Pin.** Slice 2 starts by choosing the Playwright pin, at least 1.60 for the error context and 1.64 for generated locators by ref, with the headless shell installed to match. Until then, those two features are not promised.
- **D7. A repaired spec keeps its proof.** A repair that changes only locators keeps the spec's red-at-base proof. A change to any assertion makes it a new spec, which proves its red at base again. Playwright's stock healer is not used: it edits assertions and marks tests `fixme`, which would hide a red.
- **D8. Knowledge outside the kit: Core defines the shape, the project owns the content, and each fact has one home.**
  - **Vault area maps** (`knowledge/areas/<area>.md`, kind `context`, at most about 3 KB, short bullet facts each with its source, no prose), in four sections:
    - **Rules.**
    - **Code:** entry component, data hook, operation, back-end module, gate, permission key, i18n namespace. Routes, identities and proved dates stay in the kit's catalog and are linked from here.
    - **Pitfalls:** links to entries.
    - **Open questions.**
  - **Finding a map.** One search covers the kit's catalog and the Vault INDEX together. The catalog's area row holds the routes and links the area's map, and the INDEX line holds the area's name, so a route or an area name finds the map in one read. The index tool is not changed.
  - **`environment.md`** gets three sections with a set shape:
    - Identities: env var, tenant, role, scope, what it cannot reach;
    - Serving: ports, serving a tree, readiness;
    - Deployed-build check.
  - **e2e-kit's new `context` step** drafts area maps from the project's run records for the owner to review. This is how what old tickets learned reaches the docs.
- **D9. No new handoff file. The readiness probe's file carries what a run resolved.**
  - The probe already writes its result to one file (`_shared/ac-verify.md` §2). That file also names the identity and tenant the probe proved, and the catalog area the ticket uses, by its name, never by copying its rows. It is written once, by the probe.
  - Data ids a later phase makes go to the ledger's evidence, as today.
  - `state.yaml`'s existing `handoff.read_first` names the probe file and the catalog. Every later brief points to them instead of re-deriving them ([R-SSOT-01], [R-ART-01]).
- **D10. Flows use the bound kit fully, by removing steps.** Savings are per run (probable).

  | Change | Saving | Files |
  |---|---|---|
  | The main thread's server is kept across phases and not restarted for a change the dev server reloads | bug 4 min, feature 8 to 10 | `feature-development/references/tests.md` §4, `bug-resolution/references/phases/p6-verify.md` |
  | A kit spec stays in the kit; the fix phase reuses the reproduction's red | bug 4 to 6 | `_shared/workspace.md` §2a and §2b, `p4-fix.md` |
  | The Map step drops its port and install checks, which the probe already does | feature 2 | `feature-development/assets/map-brief.md` |
  | The brief carries the probe file and the catalog lines of the ticket's area | 2 to 5 | the briefs' kit field |
  | A check already run on the same commit is cited, not rerun | bug 1.5, tester 3 | `p6-verify.md`, `ticket-tester/references/checks-and-proofs.md` §1 |
  | "No discovery spec for a mapped area" lives in `_shared/ac-verify.md` §2 (Bound kit) only. The reproduction, checks-and-proofs and qa files drop their "explore first" text and point there | | |
- **D11. Unit tests.**
  - A Core guide (planned, slice 6), `docs/standards/testing/unit-runs.md` (about 1.5 KB), covers how to find the project's runner command, cap the workers, run only the touched files, write the output to a file and read only the failures.
  - Each project's map gets a unit section: the bound command with its environment and worker cap, the jest project per library, codegen before tests, and the known load-failure messages.
- **D12. Not adopted:**
  - the test agents' planner plans, which repeat the acceptance items;
  - HAR mocking of the back end under test;
  - sharding for proof runs;
  - llms.txt;
  - overview files.
- **D13. A Kit retro at the end of every run that proves through the kit** (the owner, 2026-11-27: the kit and its docs improve continuously from every run, not only through `/e2e-kit`).
  - Trigger: the shared Finish (`playbooks/_shared/dod.md` §1), before the processes stop, plus a line in feature-development's own Finish. ac-verify is not its home: it proves one item mid-run, and feature-development's e2e phase does not read it.
  - Procedure: `playbooks/e2e-kit/references/retro.md`. The agent that wrote the specs, continued by its ID, adds what the run lacked, at most 10 minutes. Additions apply on their own behind the kit's gates (check, then smoke and the touched areas by tag), in a clone fast-forwarded into the kit, with a `harvest-log.md` line. A change to existing code goes to the owner. A gap in Core's kit becomes the run note's `--candidate` (R-LEARN-01, G-LEARN).

## Slices

| # | Size | Where | What | Done when |
|---|---|---|---|---|
| 1 | M | Core | D1 tier 1 and the D2 index and docs for those six capabilities. The desk fixture gets its adapter (about 25 files) | template tests first; `npm run check` prints the adaptation state; an unadapted capability throws the named field; the fixture's three cases, rewritten on `user.*`, pass 3 of 3 at head and fail red at base |
| 2 | M | Core | Pin chosen (D6); `proof` with its summary (D6, D7); identity by tenant (D5) | on the fixture, `proof` runs base and head in one command and prints the failing line with its ARIA excerpt; a login for the wrong tenant fails at the setup's probe, naming the tenant |
| 3 | M | project `a`, its own session | A first real kit: the adapter for tier 1, seeds for the three areas the tickets hit most, the catalog, smoke. Gaps go to the plan's log | smoke and the three seeds green on the target; each missing capability listed with the ticket that needs it |
| 4 | M | Core | Screens and seeds (D3, D4), `exploring-a-screen.md`, the `doctor` staleness line | on the fixture, a screen file captured headless is under its size target, and a spec built from a seed proves a case with 0 reads of the app's source (counted by `evals/e2e-kit/metrics.mjs`) |
| 5 | M | Core | Up to six of the capabilities slice 3 found missing, in the scan's order, one doc each (D1, D2); any more go to a later slice | each one used by a fixture case, green at head and red at base |
| 6 | M | Core | D8 shapes, D11 guide, and e2e-kit's `build --upgrade` and `context` step | a `context` dry run on fixture records writes an area map within its size target; the skill's tests pass |
| 7 | M | Core | D9 and D10 across the playbooks | the playbook tests pin each change; the suite passes except the known failures |
| 8 | S | Core eval | The e2e-kit eval rerun at the new Core, plus two cases that need a tenant and a record lookup | RESULTS compares calls, reads of the app source and wall time against plan 067's |
| 9a | M | project `a` | Screens and seeds for every area the kit's catalog lists; the slice 5 capabilities adapted | `doctor` green per area |
| 9b | M | project `a` | Area maps for the 17 areas of the 2026-11-26 knowledge inventory, from the `context` drafts; the `environment.md` sections; the inbox processed; the 15 stale lines fixed | each of the 17 areas has an INDEX line; the owner reviewed the drafts |
| 10 | S | project `a` | The next three to five browser-proof runs, plus resource-gate blocks in unit runs, measured against Goal and measures | each measure recorded beside its target, met or not |
| 11 | M | Core | Field gaps of the first real kit (added 2026-12-02, [Slice 11 log](#slice-11-log)): no password in traces, `DEFAULT_TARGET`, one runner, `brief`, recipes, spec and doc lint, the home-tenant check, named GraphQL servers, the select's offscreen copy, free slots, harvest coverage, retro reads reported traps | `e2e-kit-field-gaps.test.mjs` red first, then green; the playbook tests pass but for failures known on `main`; one review round with no Critical or High open |

Estimate: Core slices 1, 2 and 4 to 8 take about 10 to 12 hours over seven sessions. Project `a`'s slices 3, 9a and 9b take about 5 to 7 hours over three sessions. Slice 10 happens inside normal runs.

Order: 1, 2, 4, then 3. Slice 3 runs after the pin (slice 2) and the seeds and screens (slice 4), and only once the owner answers Q3. The remaining Core slices run in the meantime.

## Out of scope

- Restructuring a tracked suite in a project's repository.
- Plan 067's open D8 question (the PR host's token scope), carried as Q5.
- Unit-test helpers beyond the guide and the map's unit section.
- The second client project's kit.

## Risks

- **The adapter grows into a framework.** Kept small by D1's entry rule: a real gap or 10 tickets of evidence. Every adapter field is optional, and a capability nobody adapts stays a thrown, named field.
- **Generated context goes stale** (screens, seeds, area maps). `harvest` refreshes what its specs touched, `doctor` names what is older than the last deploy, and catalog rows carry their proved date.
- **The Playwright pin.** An upgrade can change behaviour the fixture proofs rely on, so slice 2 reruns plan 067's fixture proof at the new pin before anything uses it.
- **Context costs more than it saves**, as the study in Why found. Slices 8 and 10 measure tokens and calls per run. A doc that does not cut lookups is removed, not grown.

## Questions for the owner

1. **Personas made by rewriting a response.** Recommended: they never prove an acceptance item; they stay labelled "forced" and probable.
2. **Trap home.** Recommended as in D2: the capability doc is canonical for generic widget and data traps.
3. **Blocker for slices 3 and 9.** Which logins (by env-var name) and which environments a test may write to, in project `a`.
4. **Moving research into project `a`'s Vault.** Recommended: copy only project `a`'s facts, with no other client's data:
   - the research seed of 2026-11-26;
   - the speed and knowledge audits;
   - section (b) of the capabilities scan, the project's worked adapter.

   This writes into another project's store, so the owner decides.
5. **Carried from plan 067:** whether the PR host's token can get pipeline read scope.

## Design review

Round 1 (2026-11-27, eos-reviewer, read-only) found 12 issues: 5 High, 6 Medium, 1 Low. This draft answers them:
- slices resized and reordered, with an early real kit (slice 3);
- the handoff folded into the probe file (D9);
- run, build and harvest writers and refresh for screens and seeds (D3);
- tracked suites and upgrades (D1);
- no cross-client copy (Q4);
- the pin decided first (D6);
- the Interface section points to code and the adaptation list is printed by the check (D2);
- the area map keeps no route or proved date (D8);
- baselines corrected (Why);
- checkable Done-when items;
- Out of scope and Risks sections;
- D7 as a rule, not a check.

Round 2 resolved all five High findings and found no new Critical or High. Its three Medium findings and one Low are fixed in this draft:
- D9: the probe file names the catalog area instead of copying it, and data ids go to the ledger;
- D1: tier 1 is the six a spec cannot start without, and later capabilities enter only on a real kit's gap;
- slice order: slice 3 comes after slices 2 and 4, and slice 5 takes at most six capabilities;
- D8: an area map is found through the catalog row, not the summary line.

## Slice 1 log

2026-11-27, Core only.

**Built.**
- The kit template gains `capabilities/` (Core-owned): sign-in, tenant, navigate, records with the generic sweep, lookup, API, plus `adapt.ts` (`notAdapted`, which throws `CAPABILITY_NOT_ADAPTED: <capability>.<field>`), `types.ts` and `presets.ts` (`formSignIn`, `singleTenant`).
- `adapter/index.ts` is the project's one file per capability.
- A `user` fixture binds the capabilities; `asIdentity` returns its own `user`.
- `scripts/check-catalog.mjs` became `scripts/check-kit.mjs`, which prints the adaptation state.
- The kit's [capability docs](../../playbooks/e2e-kit/assets/kit-template/docs/capabilities/README.md) are an index and one doc per capability (Read when, an interface pointer into the code, the adapter fields, its traps). The generic login and tenant traps moved there from `references/ui-traps.md`.
- The kit's old login helper and API guide were folded into the capabilities and their docs.
- The skill's build step fills the adapter first, and its harvest turns helpers into adapter sections. `_shared/ac-verify.md` has a bound-kit run read the capability docs it uses and write specs through `user`.

**Proof** (confirmed, the desk fixture, a scratch kit):
- `npm run check` exits 0. The pristine template prints `adapted sign-in, api; not adapted tenant, navigate, records, lookup`.
- Smoke signs in once, then reuses that login.
- DESK-101, 102 and 103, rewritten on `user.*`, pass 14 of 14 at head with `--repeat-each 3`.
- At base, they fail on their assertions (DESK-102 AC-2 passes there, as expected).
- No tagged record and no made file are left. The servers were stopped by PID.
- The e2e-kit tests pass 40 of 40, among them a behaviour test of the sweep with fakes.

**Review.**
- Round 1/5 found 1 High: record cleanups could run after their API context was disposed, because `asIdentity` was torn down before `data`. It also found 6 Medium:
  - the tenant headers were never applied, and had two homes;
  - a `home` with an unadapted tenant;
  - the navigate step matched loosely;
  - `build --upgrade` was described before it exists;
  - the sweep had no behaviour test;
  - `ui-traps.md` could not be reached from a run.
- All are fixed. `data` depends on `api`, each identity has its own registry flushed before its API is disposed, the tenant header has one home in `apiHeadersOf`, and steps use exact names. The proof was rerun after the fixes.
- Round 2/5: no Critical or High, so it is not worse than round 1. Of its 4 Medium findings:
  - fixed: navigate ignores hidden menu copies (`filter({ visible: true })`), and SKILL step 6 sets a `home` only once the tenant section is filled;
  - documented as traps, with the fix moved to slice 2 (D5): `user.records`, `lookup` and `api` act in the home tenant even after `choose`, and the sweep's identity cannot remove another tenant's leftovers.
  
  Its 2 Lows are fixed: the `identities.ts` comment, and an `asIdentity` close that fails no longer skips the other cleanups. Head ×3 was rerun after these fixes: 14 of 14 passed, check exit 0.
- The full suite: 2329 of 2334 pass. The 4 failures are outside this slice: product-ticket's `eos-kind` and the route table, `windowsHide` in `evals/pr-feedback/tools/setup.mjs`, and a cockpit timing test under load.

**Deviation.** About 40 files, over the slice estimate of about 25, because each capability has a doc and the moved traps and renamed script touched existing guides and tests.

**Left.**
- Slices 2 to 10. Slice 3 waits on Q3.
- Slice 2's D5 also takes:
  - capabilities acting in a tenant other than the home;
  - the sweep reaching each tenant a made entry came from.

## Eval iteration 2 log

2026-11-27, on the owner's request, after slice 1. It covers slice 8's cases early: a tenant (DESK-104), a record lookup (DESK-105) and two identities (DESK-106), across three arms (cold, kit v1, kit v2), with one trial each. The results, evidence and ranked improvements are in [evals/e2e-kit/RESULTS.md](../../evals/e2e-kit/RESULTS.md), Iteration 2.

What it changes for this plan:
- A kit brief command (improvement 1) is proposed as a new item before slice 4. It needs the owner's yes.
- Improvements 3 to 6 and 9 join slice 2.
- Improvement 7 joins slice 6, and improvement 8 joins slice 4.
- Slice 8 is rerun after slices 2 and 4, against these numbers.

## D13 log

2026-11-27, on the owner's request ("Revise o plano e se tiver confortável siga em frente"), with the recommended answers: additions apply on their own, and Core gaps go through the candidate queue.
- Tests first: `tools/playbooks/e2e-kit-retro.test.mjs` (8 tests) and the `learning-at-audit` wording; 10 red before the change, green after.
- Proof on the fixture ([evidence](../../evals/e2e-kit/results/retro-proof.txt)): the retro over the kit v1 run of DESK-101 added `TicketsPage.tab(name)` and `reload()`, promoted the run's spec as `tickets/close-lists.spec.ts` (it proves the two lists, which `close.spec.ts` does not) and appended the catalog row. Gates: typecheck, then smoke and `@tickets`, 8 of 8 green; the kit was fast-forwarded with its `harvest-log.md` line.
- Found by the proof and fixed in `retro.md`: `--grep @smoke` with an area path ran only the smoke, so the gate selects by tags.
- Left: a v2-kit run's retro (where the gap is a capability, such as `lookup.find` without `name`) goes to the candidate queue, untested here; slice 2's improvement 5 (the template's missing `harvest-log.md`) matters now, because the retro appends to it.

## Review of slice 1, eval iteration 2 and D13 (2026-11-27)

The owner asked for a review of every fix so far, then an end-to-end eval. Two independent reviewers read `b8a1e96..a9ea8a6`. They found:
- in the kit code: 1 High and 5 Medium;
- in the docs, the eval and D13: 1 High, 8 Medium and 1 Low.

All of them are fixed, tests first, except the Low (per-criterion grading), which moves to the next eval's grader.

On the owner's answer, the Kit retro's commits to a Vault kit are an explicit exception in R-SCOPE-01, R-AGT-01 and the Never lists of ticket-tester and bug-resolution.

Code fixes:
- the default signed-in check no longer matches "account";
- a tenant asked of an unadapted section throws, through `capabilities/headers.ts`;
- the sweep removes each record as the identity that made it, and searches by the tag plus `-`;
- `asIdentity` adds each closer right after its resource, through `support/closers.ts`.

Each is exercised with fakes.

Proof: kit v3 is eval kit v2 with these files copied in, which is the harvest's manual upgrade. It passed `npm run check` and its full suite 15 of 15, twice, on the fixture, with 2 logins in all and no sweep entry left.

`metrics.mjs` gained `context_chars` and `app_source_reads`, which give iteration 2's context numbers their evidence (`evals/e2e-kit/results/iteration-2/context.tsv`).

## Eval iteration 3: the Kit retro's evolution (2026-11-27)

The owner asked for the eval to be carried to the end ("siga em frente, implemente tudo e faça o eval ao fim").

Prerequisites done first, each with a test:
- the template now ships `harvest-log.md` and `.gitignore` (improvement 5, partly);
- `metrics.mjs` takes `--since` and `--until`, so a retro is measured apart from its run;
- `grade.mjs` grades per criterion (the review's Low);
- the fixture serves a base per ticket (`--base <key>`);
- two new cases, DESK-107 and DESK-108, with reference specs green 3 of 3 at head and red at each base.

Result ([RESULTS.md](../../evals/e2e-kit/RESULTS.md#iteration-3-2026-11-27-does-the-kit-retro-make-later-runs-better)):
- 14 of 14 runs are right;
- the three retros cost about 1.3 minutes and 20k tokens each;
- they added 2 promoted specs, a page-object method and catalog lines, all gated, with the evolved kit's full suite 17 of 17;
- they did not make DESK-107 and 108 faster or more right than the static kit, within the noise of two trials.

The traps that cost the later runs were never met by a learning run, and all four were in the later runs' own reports. So the next lever is in `retro.md` §2: also read the traps a run reports without a red. It is listed with four other findings in RESULTS.md and is not applied here ([R-SCOPE-03]).

The review was 1 of 5 rounds and found no Critical or High issues; it found 5 Medium and 6 Low.
- The fixes cover the grader (an unlabelled or commented-out `expect`, a repeat count that always held, the base read from its first failure only), `metrics.mjs` (a fixed base port, lines with no timestamp counted in both windows) and the fixture (an unknown `--base` key now fails).
- Each fix has a test, except the fixture's, which was checked by hand (exit 2).
- The evidence the review found missing was added: `reds.tsv`, `kit-evolved.txt` and the last three runs in `runs.tsv`. All 14 runs were regraded and re-measured with the fixed tools; all 14 are still right.

## Slice 11 log

2026-12-02, Core session, worktree `engineering-os-068b`, branch `plan-068-field-gaps`. The owner asked for the gaps to be addressed, more kit tests and instructing docs, and the skill improved where needed, then chose to run both in parallel on the decision sheet: E1 is project `a`'s `/e2e-kit harvest` in that project's session; E2 is this slice.

**Why.** Project `a` got the first real kit (slice 3, moved ahead by the owner). Three sources measured it:
- **An independent audit** scored it 3/5 for helpers, 2/5 for specs, 3/5 for docs and 2/5 for product coverage. It found 41% coverage overall and 24% of the product maps' flows (confirmed, the audit's tables).
- **A real-ticket eval** of 6 tickets × 2 arms put the kit ahead of cold in median wall time (4.1 against 11.7 minutes), reds before green (1 against 3), fresh logins (1 against 4) and reads of the app's source (2.5 against 6). Both arms were right. It also listed 12 gaps (probable, one trial each; the results are in project `a`'s Vault, `metrics/e2e-kit-eval-r1/`).
- **Generic gaps.** Of those findings, the ones that are generic belong here.

**What changed.**
- **Template.**
  - The setup records no trace, and the scrub reporter removes the trace of a test that signed in and redacts passwords from the text output.
  - `DEFAULT_TARGET` is the build's target.
  - `scripts/run.mjs` runs Playwright hidden, writes a UTF-8 log and scrubs it.
  - `scripts/brief.mjs` prints an area's own data rows and whole trap lines, within 3k characters.
  - `docs/recipes/README.md` gives the shape of a recipe.
  - The catalog columns carry identities, recipes and the product map.
  - `check-kit` refuses index locators, an identity registered in a spec or missing from `identities.ts`, and template placeholders.
  - `verifyHome` fails the setup with `TENANT_MISMATCH`.
  - `adapter.api.servers` names more than one GraphQL server.
  - `Select.options` takes the visible options.
  - The docs cover free slots and restored settings, and lose the template's example leftovers.
- **Skill.**
  - `harvest.md` §3 rewrites candidates instead of counting them, and turns flows into helpers with recipes.
  - `harvest.md` §5 measures coverage.
  - The G-KIT sheet shows coverage and asks for a behaviour spec per area.
  - The Fold step covers recipes, the `Kit:` line on product maps and `DEFAULT_TARGET`.
  - `retro.md` reads the reported trap lines and inline flows. This is the lever iteration 3 named.
  - `ui-traps.md` gains the offscreen select copy, the password in output, and the UTF-16 log.
  - `ac-verify.md` sets the bound-kit read order: brief, recipe, catalog, capability docs, product map.

**Proof.**
- `e2e-kit-field-gaps.test.mjs`: 13 tests, all red before the change (the red output is kept in the session scratchpad), all green after.
- Review round 1 (`review: 1/5`, eos-reviewer over the combined diff) found 1 High, 5 Medium and 3 Low.
  - **High:** a sign-in that throws inside a test left its trace, because the login annotation came after the sign-in. The annotation now comes first.
  - **Medium, all fixed:**
    - the scrub matched too few password variable names (it now matches `PASS`, `PASSWORD` or `PWD` as a whole word, and the rule is documented);
    - `verifyHome` read the tenant before a single-page app showed it (it now reads again for up to 15 s);
    - `brief` missed an area tag written with `@`;
    - four docs still taught `npx playwright test` instead of the runner;
    - the runner had only string tests.
  - **Low, fixed:**
    - the JSON-escaped form of a password is redacted too;
    - red-triage says a test that signed in keeps no trace;
    - the test file uses neutral tenant names, and this log no longer quotes the owner in Portuguese.
  - Six tests cover these, five of them red first (`e2e-kit-field-gaps.test.mjs`, now 19 green). The sixth, the runner's behaviour test, passed at once: it guards code that was already right.
- **Recheck of the fix diff:** no Critical or High. It found one new Low: a flag such as `E2E_PASS_THROUGH=true` would have redacted every `true`. Fixed red first: `secretsOf` skips boolean words and plain numbers.
- `tools/playbooks/*.test.mjs`: 330 of 331 pass after the fixes. The one failure is the same on `main`. The one failure, `start-work-skill.test.mjs` "its route table names every playbook that exists", fails the same way on `main` and is unrelated.
- The template, copied and type-checked against project `a`'s installed Playwright 1.59.1 and TypeScript 5.7.2, passes `tsc --noEmit`. `check-kit` on the unscaffolded copy lists only the `{project}` placeholders and the catalog's placeholder trap, as intended.

**Not in this slice:**
- `build --upgrade` (slice 6), so project `a`'s kit takes these through its own harvest (E1);
- `proof` (D6);
- the identity-by-tenant probe through the API (D5 beyond the setup's home check);
- an environment-check script, which stays project-specific until a second project needs one.

## Plan 071 overlap (2026-12-03)

Plan 071 ([explore then codify](../071-explore-then-codify/plan.md)) changed this plan's open slices:
- **Slice 2 (D6).** 071 delivered the kit's bounded timeouts (`actionTimeout`, `navigationTimeout` in `playwright.config.ts`) and `support/evidence-reporter.mjs`, whose `evidence.json` `run.mjs` reads to print each failure. What remains is the single proof command itself and its red reading.
- **Slice 4.** Its screen capture (D3, `npm run screen`) and `exploring-a-screen.md` are replaced by live exploration through the Playwright MCP (`playbooks/_shared/browser-testing.md`); a recipe written by the Kit retro keeps what a screen file would. Seeds (D4) and the doctor's staleness check stay here.
- **Slice 7.** Checked against 071 before it runs.

## Reported, not acted on

The second client project's tracked suite holds default credentials in a tracked file. That is a finding for that repository's owner ([R-SCOPE-03]).
