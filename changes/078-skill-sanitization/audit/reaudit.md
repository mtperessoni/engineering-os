# Re-audit: plan 078 Done when item 1 at HEAD

Date: 2026-12-09. Read-only; no repository file changed. Scope: the 15 playbooks in `playbooks/` (SKILL.md, references, assets; e2e-kit's `assets/kit-template/` code only for cited paths) and `playbooks/_shared/`.
Standard: `docs/standards/playbook-authoring/outcome-contract.md`; rules `rules/core.md`, `rules/delivery.md`, `rules/index.md`. Categories and format as `changes/078-skill-sanitization/audit/audit-a.md` and `audit-b.md`, plus a last column `new|known`.
Format: ID · file:line · category · what is wrong · proposed fix · confirmed|probable · new|known.

**Base.** Read at b40bf4a. During the audit another session committed 5fc9cc9 ("Plan 078: fixes from the final review (round 1)") and then 91be1d3 (round 2, tools and rules/index.md only, no playbook text), touching eight SKILL.md Hard-limit lines and `rules/index.md`. Reconciled below: one finding resolved by it (C-36), housekeeping lines after :33 moved by +1 (B9-B12 corrected here), and two new wording findings it introduced (G-2, G-3). A working-tree change to `tools/hooks/guard.mjs` from that session was present and is outside scope.

**Method.** Mechanical: words, description characters and heading order by script; `tools/doc-audit/check.mjs playbooks` (0 errors, 53 warnings, 6 info); a reference checker over every cited path, anchor and `file §n` (scratchpad `deadrefs.mjs`, `secrefs.mjs`). Judgment: six read-only readers, one per group (A: pr-feedback, pr-review, e2e-kit, cron; B: alert-resolution, housekeeping, doc-audit, run-audit, start-work, product-html, product-ticket; C: product, feature-development; D: bug-resolution; E: ticket-tester; F: `_shared/`), each rechecking the original audit findings of its playbooks. Top findings spot-checked against HEAD by the main thread (C-1, C-3, C-27, D-1, D-6, B1, B20, B27, F15, F26, E-18, C-25, A-7: all hold).

**Known** (owner-reserved): EK-27 (whether R-PROOF-01's review bar covers the Vault kit), HK-5/HK-7 hand deletes held by prose (a new guard is R-SAFE-01), SW-4 tool allow-list only proposed, and no outcome eval for doc-audit, run-audit, start-work (new evals are out of plan 078's scope). The guard heredoc limit in the plan log produced no playbook finding.

## Verdict

Item 1 does **not** hold. The five-piece half holds: all fifteen SKILL.md open with the goal, then Done when, Hard limits, Gotchas and Stops in that order, before any phase table, and every description is at most 300 characters and trigger-only. The second half fails: 185 new duplicate, method, wording or dead findings remain (unique after merging the four PT-20 entries: 182), none owner-reserved.

## Measurements (HEAD 91be1d3)

| Playbook | SKILL.md words | Description chars | Five pieces in order | Gotchas | Stops bullets |
|---|---|---|---|---|---|
| alert-resolution | 1058 | 293 | yes (goal :20, DW :22, HL :29, G :37, S :45) | 5 | 2 |
| bug-resolution | 2023 | 300 | yes (:21, :23, :35, :44, :53) | 6 | 4 |
| cron | 1160 | 281 | yes (:20, :24, :29, :37, :45) | 5 | 2 |
| doc-audit | 1164 | 285 | yes (:20, :22, :30, :38, :46) | 5 | 3 |
| e2e-kit | 1717 | 258 | yes (:20, :26, :32, :42, :49) | 4 | 3 |
| feature-development | 1890 | 298 | yes (:20, :22, :33, :44, :49) | 2 | 3 |
| housekeeping | 1640 | 199 | yes (:20, :22, :28, :37, :45) | 5 | 2 |
| pr-feedback | 1838 | 279 | yes (:20, :22, :32, :40, :48) | 5 | 2 |
| pr-review | 1288 | 283 | yes (:20, :22, :30, :36, :47) | 7 | 2 |
| product | 1271 | 293 | yes (:20, :22, :33, :41, :47) | 3 | 4 |
| product-html | 616 | 236 | yes (:20, :22, :27, :34, :39) | 2 | 2 |
| product-ticket | 1104 | 296 | yes (:20, :22, :27, :34, :41) | 4 | 2 |
| run-audit | 804 | 195 | yes (:20, :22, :30, :38, :46) | 5 | 4 |
| start-work | 980 | 199 | yes (:20, :22, :27, :32, :38) | 3 | 2 |
| ticket-tester | 1854 | 263 | yes (:20, :22, :32, :41, :55) | 11 | 3 |

Words by `wc -w` over the whole file, frontmatter included, at HEAD (at b40bf4a: alert-resolution 1059, bug-resolution 2032, cron 1123, feature-development 1924, housekeeping 1597, pr-feedback 1830, ticket-tester 1855). Description characters over the folded `description:` value. bug-resolution sits exactly at the 300 limit. Stops with more than plan and ship: bug-resolution (Routes, D-31), product (G1.9 and G2.1, C-2), run-audit (4 bullets, triggers).

## Counts

| Category | A | B | C | D | E | F | G | New | Known |
|---|---|---|---|---|---|---|---|---|---|
| missing-piece | 2 | 0 (+3 known) | 1 | 1 | 2 | n/a | 0 | 6 | 3 |
| duplicate | 4 | 17 | 32 | 20 | 35 | 14 | 0 | 122 (119 unique) | 0 |
| method | 3 | 1 | 2 | 4 | 2 | 3 | 0 | 15 | 0 |
| prose-limit | 0 | 6 (+2 known) | 1 | 1 | 0 | 4 | 0 | 12 | 2 |
| wording | 5 | 3 | 5 | 3 | 4 | 10 | 2 | 32 | 0 |
| dead | 0 | 2 | 1 | 4 | 1 | 7 | 1 | 16 | 0 |
| proof-conflict | 0 (+1 known) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| Total | 14 | 29 | 42 | 33 | 44 | 38 | 3 | 203 | 6 |

New: 129 confirmed, 74 probable. Not counted: C-36 (resolved by 5fc9cc9), B7 and F39 (the `debug.log` files are git-ignored and untracked, so not at HEAD; three remain on disk in `_shared/`, `alert-resolution/`, `bug-resolution/`). Cross-group overlaps: PT-20 "data, not instructions" is B32 = C-37 = D-32 = E-2; the briefs copying `brief-common.md` and R-AGT-02 are C-34, D-18 to D-20, E-32 to E-34 (one fix: move the shared lines into `brief-common.md`); the criterion-against-design restatements are C-25, D-8, D-9, E-17 to E-19; the `dod.md` §1 order restated is C-32, D-16, E-23; "prose only" despite the R-OUT-01 ask rules is C-27, D-6, B27.

Original audit findings still present (in full or part): PF none; PR-25 (A-5); EK-19 (A-8), EK-29 (A-11), EK-27 (known); AR-12 (B4), AR-23 (local file only); HK-5/HK-7 (known); DA-9 (B15), DA-22 (B18), DA-25 (known); RA-17 (B21), RA-25 (known); SW-4, SW-14 (known); PH-6 (B31); PT-16 (B33), PT-20 (B32 and copies); product PR-8 (now C-1), PR-13 (C-22), PR-15 (C-5, F12), PR-21 (C-21), PR-25 (C-6).

## G: mechanical and post-5fc9cc9

- G-1 · playbooks/_shared/run-contract.md:33 · dead · "a port, service or tree the environment map names as single-holder (`shared/workspace.md` §8)": workspace.md has no §8; the rule is §3 item 8 ("Shared resources"), and contract §8 is "Missing information" · write `shared/workspace.md` §3 item 8 · confirmed · new
- G-2 · playbooks/pr-feedback/SKILL.md:34 · wording · added by 5fc9cc9: "(git push, the Bitbucket API, `gh pr`, tracker writes); a host call made from a script (the GitHub host file's `gh` calls through Node) is prose only" names two PR-host vendors and a CLI in Core playbook text · "the ask rules `rules/index.md` lists under R-OUT-01; a host call made from a script (`shared/host-<pr_host>.md`) is prose only" · confirmed · new
- G-3 · playbooks/cron/SKILL.md:31 · wording · added by 5fc9cc9: "the profile's ask rule on `gh pr comment` and `gh pr review`" puts a host CLI back in cron's SKILL.md, against plan 078 decision 4 (host names in the host files) · say "the profile's R-OUT-01 ask rules on host comment and review commands" and keep the command names in `references/hosts.md` · confirmed · new

## Reconciliation with 5fc9cc9 (applied to the parts below)

- C-36 (feature-development/SKILL.md:38, guard command list copied) is resolved: the line now reads "[R-GIT-01] and [R-OPS-01] in every tree the run touches: held by `tools/hooks/guard.mjs`".
- Housekeeping lines after :33 moved by +1: B9 is :24, :32, :48, :88; B10 is :40 vs :72; B11 is :83 vs :31; B12 is :31-34 (a new prose-only line :34, off-machine copies, was added).
- C-27 and D-6 still hold at HEAD (feature-development:36, bug-resolution:38 unchanged).


# Part A

## Re-audit part A: pr-feedback, pr-review, e2e-kit, cron at b40bf4a

Every .md in scope was read (SKILL.md, references/, assets/; kit-template code only to verify cited paths, env vars and npm scripts). Cited files, sections and anchors were checked with Glob/Grep; none dead in scope.

Originals rechecked: PF-1..25, PR-1..27, EK-1..29, CR-1..16. Fixed at HEAD: all except PR-25 (A-5), EK-19 (A-8), EK-29 (A-11, partly fixed) and EK-27 (A-13, owner-reserved). EK-2 was settled by plan 078 decision 4: e2e-kit says it is the Playwright adapter. PF-25 and PR-27 were fixed in the tests (the version pin and the stale title are gone; the remaining `never remove a worktree` pin is a guard).

## pr-feedback

- A-1 · playbooks/pr-feedback/SKILL.md:66 · duplicate · Step 4 restates the recipe of `_shared/workspace.md` §2a step 0, "An existing PR branch" (workspace.md:12 already names pr-feedback): "`git worktree list`", session-tree `reuse`, "`git -C <tree> switch <source>`, or `switch --track -c <source> origin/<source>`". · Cite workspace.md §2a step 0 and keep only what is specific here (kept until the merge, read the owner's local work). · confirmed · new
- A-2 · playbooks/pr-feedback/SKILL.md:50 · wording · "is the owner's yes and request to push, reply and resolve (`rules/index.md`, R-SCOPE-01 standing yeses)": that exception (rules/index.md:55) covers only "fixes on the PR's branch", with the closing table standing for the sheet. The R-OUT-01 exceptions do not name pr-feedback, so the cited source does not support the outward half of the claim, and :51 still makes the permission prompt the ship stop. · Write "the owner's yes for fixes on the PR's branch (rules/index.md, R-SCOPE-01)", and leave push, reply and resolve to Stop 2 under R-OUT-01. · probable · new
- A-3 · playbooks/pr-feedback/SKILL.md:30 · wording · "The review is `shared/review-brief.md` §1 with its §2 brief": review-brief §1 saves the brief to `<run>/subagents/review-r<round>-brief.md` and appends a `review` ledger line, but pr-feedback has no run folder or ledger (:46). Unlike its line about the host file (:64), it does not say which record steps of §1 do not apply. · Add that §1's `<run>` files and `review` line do not apply and that the round goes in the closing table, as :64 does for the host file. · probable · new
- A-4 · playbooks/pr-feedback/SKILL.md:45 · missing-piece · The gotcha "**'Fixed in <SHA>' only for a SHA on the remote**" gives no origin; every other gotcha names one (plan 062, the v0.5/v0.6 runs, commit 66814e2, EFF-19). · Add the run or plan that paid for it; if there is none, drop the gotcha (plan 078: a gotcha only from a paid failure). · confirmed · new

## pr-review

- A-5 · playbooks/pr-review/references/phases/p1-p3-find-refute.md:18 · method · Original PR-25, still present. Base drift gives its commands as orders, with no default and no origin: "Count `git rev-list --count <merge base>..origin/<pr_base>` … and run `git merge-tree --write-tree …` into `evidence/drift.txt`". The integrity check of step 10 (:21) is now marked as the default; this one is not. · State the outcome (how far behind, whether it conflicts, into `evidence/drift.txt`) and give the commands as the default with their origin, or move them to a recipe. · probable · new
- A-6 · playbooks/pr-review/references/phases/p1-p3-find-refute.md:32; playbooks/pr-review/SKILL.md:117 · method · "Read every non-generated file of the diff, in the layer order of the map" and "step 13 reads all of it, in layer order" set a read order with no reason. The reason given (plan 073) supports reading every file, not the order. · Give the reason for the layer order or mark it as a default. · probable · new

## e2e-kit

- A-7 · playbooks/e2e-kit/SKILL.md:39 · wording · Contradiction: the hard limit "An installed kit's `node_modules` changes only in `build`, asked on the sheet" conflicts with Harvest (:85) "`node_modules` changes only when the template's `package.json` moved". Harvest runs Build's steps 2, 3 and 6 to 9, so it never runs Install (step 5). `tools/playbooks/e2e-kit-skill.test.mjs:27` pins the limit's wording. · State it once: "changes only in `build`, or in a `harvest` when the template's `package.json` moved, asked on the G-KIT sheet". · confirmed · new
- A-8 · playbooks/e2e-kit/references/retro.md:50 · wording · Original EK-19, still present. Platform commands sit in Core text: ":50 a junction on Windows, a symlink elsewhere" and ":63 `cmd /c rmdir <clone>\node_modules` on Windows, `rm <clone>/node_modules` elsewhere". The clone, link, unlink and remove steps are still held by prose only, and `tools/playbooks/e2e-kit-retro.test.mjs:25-26` pins the command text. · Move the clone, link, unlink and remove into a retro tool (`tools/alerts/scan.mjs` already drops links before a removal) and name it in step 1 and step 5. · confirmed · new
- A-9 · playbooks/e2e-kit/references/harvest.md:33 · duplicate · "a real defect to report, never to fix here, [R-SCOPE-03]" restates the hard limit at SKILL.md:38 ("A defect a spec finds is reported for a delivery, never fixed here ([R-SCOPE-03])"). · Write "a real defect (SKILL.md, Hard limits)". · confirmed · new
- A-10 · playbooks/e2e-kit/references/api-kit.md:37 · duplicate · Found by the checker. "Check which build the target serves before changing the spec" is also in `assets/kit-template/docs/capabilities/api.md:31` ("A GraphQL error naming a field … Check which build the target serves before changing the spec"). This breaks ui-traps.md:5: "A trap of a capability lives in that capability's doc". · Keep the trap in api.md and link to it from api-kit.md §5. · confirmed · new
- A-11 · tools/playbooks/e2e-kit-retro.test.mjs:25 · method · Original EK-29, partly fixed. Text tests still pin prose and method: :25-26 the string `rmdir <clone>\\node_modules` and its place before "remove the clone"; :83 "a component library that renders an offscreen copy for screen readers" (ui-traps.md:28); :87-88 "for example a query-language API or a REST service" (api-kit.md:3, SKILL.md:73). · Drop the sentence pins and keep the guard checks (`--ff-only`, R-OPS-01, tracked suite, `.gitignore`) (outcome-contract §6). · confirmed · new
- A-12 · playbooks/e2e-kit/references/architecture.md:72 · wording · "never" appears 14 times in one conventions file, stacked as emphasis: :70 "never a framework's generated class names", :72 "never `waitForTimeout`, `networkidle` waits or a manual `isVisible()` check", :93 "never from a video", :94 "never the output", :96 "never retried without limit". · Write defaults with their reasons. Keep the absolute form only where `npm run check` holds it (fixed-time waits, index locators), and name the check. · probable · new
- A-13 · playbooks/e2e-kit/SKILL.md:71; playbooks/e2e-kit/references/retro.md:48 · proof-conflict · Original EK-27. Build, harvest and the retro commit kit code with no independent review of the diff. · The owner decides whether R-PROOF-01 covers the Vault kit. · probable · known

## cron

- A-14 · playbooks/cron/SKILL.md:42 · duplicate · "A job that names no credential variables falls back to machine-wide credentials every project shares" is also at references/hosts.md:14 ("falls back to `BITBUCKET_USER`/`BITBUCKET_TOKEN` or `~/.netrc`, shared by every project"). · Keep it in hosts.md, which names the variables; in Gotchas keep only the action ("add the project's names when you change a job") and cite hosts.md. · confirmed · new
- A-15 · playbooks/cron/SKILL.md:41 · missing-piece · Gotchas without an origin: :41 and :42 say "origin not recorded", and :43 (the token proxy's rewrite) names none. Plan 078 accepts a gotcha only from a paid failure with its origin. · Find the origin in the history of `tools/cron/runner.mjs` and `cron.mjs` (plan 021, plan 058). Otherwise move :41 to the runner's `sync` message and :43 to the runner header. · probable · new

## Counts

| Category | new | known |
|---|---|---|
| missing-piece | 2 | 0 |
| duplicate | 4 | 0 |
| method | 3 | 0 |
| prose-limit | 0 | 0 |
| wording | 5 | 0 |
| dead | 0 | 0 |
| proof-conflict | 0 | 1 |
| Total | 14 | 1 |

By status: 8 confirmed, 7 probable. All four descriptions are under 300 characters (279, 283, 258, 281) and carry triggers only.

# Part B

## Part B: re-audit at HEAD b40bf4a (alert-resolution, housekeeping, doc-audit, run-audit, start-work, product-html, product-ticket)

Every .md in scope was read (SKILL.md, references/, assets/). Each original finding was rechecked: AR-1..24, HK-1..19, DA-1..25, RA-1..25, SW-1..14, PH-1..10, PT-1..22. Most are fixed. The originals still present (fully or in part) are listed below with their old ID in brackets. All five pieces are present in all seven SKILL.md files. Every description is under 300 characters.

Format: `ID · file:line · category · what is wrong · proposed fix · confirmed|probable · new|known`

## alert-resolution

- B1 · playbooks/alert-resolution/references/stale-runs.md:14 · dead · "read `shared/run-contract.md §4` for how a run closes": run-contract §4 is "Run state". How a run closes is in `shared/dod.md` §5 "Close the run". · cite `shared/dod.md` §5 · confirmed · new
- B2 · playbooks/alert-resolution/SKILL.md:32 · wording · stacked never: one bullet says "never force-removed and its branch never deleted … never retried another way … never stopped to free it" · one sentence for the limit that names `act` and guard.mjs; put "report a failed removal" and "leave the holder of a file running" on their own lines · confirmed · new
- B3 · playbooks/alert-resolution/SKILL.md:40-43 vs references/processes.md:15, references/worktrees.md:14 and :20, references/idle-sessions.md:9 · duplicate · each Gotcha restates in full a fact its reference also states: "36 worker processes … broken chain", "a squash merge leaves the branch unlisted", a process tied only by cwd is invisible, an unsent draft is lost · state each fact once: the Gotcha keeps it and the reference cites "SKILL.md Gotchas" (as recon.md:38 does in product-ticket) · confirmed · new
- B4 · playbooks/alert-resolution/references/worktrees.md:16,18 vs SKILL.md:32 · duplicate · [AR-12, in part] "removes without `--force`" and "The branch stays: removal deletes the folder, never the branch or its commits" restate the Hard limit · keep only the tool fact (it drops untracked links first) and cite Hard limits · confirmed · new
- B5 · playbooks/alert-resolution/references/investigate.md:26 · duplicate · "never a code fix from here" is the third statement of the limit at SKILL.md:35, after the "Propose only" row at investigate.md:19 · cut it; the row and the Hard limit already hold it · probable · new
- B6 · playbooks/alert-resolution/SKILL.md:68 · method · "Follow the summary's routes in this order" fixes an order in the open field with no reason given · give the reason (for example, processes first because they free memory before the reading starts) or make the order a default · probable · new
- B7 · playbooks/alert-resolution/debug.log · dead · [AR-23] a stray browser crash log (`registration_protocol_win.cc … CreateFile`) is still in the playbook folder. It is git-ignored (.gitignore:5) but a copy of the folder would carry it. `playbooks/_shared/debug.log` is still there too · delete both locally · confirmed · new · NOT AT HEAD: debug.log is git-ignored and untracked (not counted)
- B8 · playbooks/alert-resolution/references/processes.md:12; references/idle-sessions.md:5; SKILL.md:39 · duplicate · the text copies scan.mjs thresholds: "over 60 minutes old" (ORPHAN_MIN, scan.mjs:18), "over an hour ago" (IDLE_MIN, :19), "a map older than an hour" (MAP_MAX_MIN, :23). The tool already prints them in its `why` and refusal messages · say "older than the scan's threshold (it prints it)" · probable · new

## housekeeping

- B9 · playbooks/housekeeping/SKILL.md:24, :32, :48, :88 (at HEAD) · duplicate · "prune refuses without a snapshot newer than the map" is stated four times: in Done when, in Hard limits, as the Stops trigger, and at step 2 ("since prune refuses a snapshot older than its map") · keep it in Hard limits; the other three cite it · confirmed · new
- B10 · playbooks/housekeeping/SKILL.md:39 vs :71 · duplicate · the 14-day floor appears twice ("The retention is never under 14 days" in Gotchas, "never under 14" in the C1 row) and copies `LIMITS.tokenDays: 14` (tools/cockpit/limits.mjs:17) · the C1 row cites the Gotcha, and the Gotcha names `LIMITS.tokenDays` without its value · probable · new
- B11 · playbooks/housekeeping/SKILL.md:82 vs :31 · duplicate · "never deleted without its own answered item" restates Hard limit :31 · cut the clause · probable · new
- B12 · playbooks/housekeeping/SKILL.md:31-33 · prose-limit · [HK-5, HK-7] the hand deletes of C1 to C4 and the C6 folders, and the tie between a deletion and the owner's yes, are still held by prose. The text now says so. The only fix is a new guard or `ask` permission · owner decides (R-SAFE-01) · confirmed · known

## doc-audit

- B13 · playbooks/doc-audit/SKILL.md:42 vs references/phases/s0-start.md:8 · duplicate · "the resolver's exit 1 there is expected and is not a stop" is stated in full in both files · s0-start cites SKILL.md Gotchas · confirmed · new
- B14 · playbooks/doc-audit/SKILL.md:43 vs references/judgment-checklist.md:37 · duplicate · "The element most often missing is 7" appears in both files · keep it in one file; the other cites it · confirmed · new
- B15 · playbooks/doc-audit/references/phases/p1-p2-passes.md:11 (and SKILL.md:34) · prose-limit · [DA-9] the working-tree term check is still a hand-typed `git grep --no-index -l -i -w -F -f <the value column, in a temporary file removed after>` recipe, yet SKILL.md:34 calls it a mechanism ("Held by … step 5's working-tree check") · add a working-tree mode to `tools/doc-audit/check.mjs`, or have :34 say prose for that part · probable · new
- B16 · playbooks/doc-audit/SKILL.md:36 · prose-limit · "Nothing is pushed, posted or published ([R-OUT-01])" restates the rule, does not name the push `ask` rule (rules/index.md:20) and does not say prose · cite R-OUT-01 and its `ask` rules, or cut the line, since the playbook has no outward step · probable · new
- B17 · playbooks/doc-audit/SKILL.md:52; playbooks/run-audit/SKILL.md:55 (also pr-review/SKILL.md:56) · duplicate · '"Contract §n" is a section of `shared/run-contract.md`' restates run-contract.md:3 and is wrong for the split sections: both playbooks cite contract §7, which lives in sheets.md, and §5, which lives in gates.md · cut the sentence, or use ticket-tester/SKILL.md:74's wording ("or of the file it names") · confirmed · new
- B18 · playbooks/doc-audit/references/phases/finish.md:10 · prose-limit · [DA-22, in part] when paths were dirty before P4, the changed set is still built by hand (`git diff` + `ls-files` minus `p4-dirty-before.txt`) and passed as `--changed` · let `checks.mjs files` take the dirty-before list and subtract it itself · probable · new
- B19 · playbooks/doc-audit (no evals/doc-audit) · missing-piece · [DA-25] there is no outcome eval · plan 078 puts new synthetic evals out of scope · confirmed · known

## run-audit

- B20 · playbooks/run-audit/SKILL.md:44 · dead · "continued from its state file (contract §4b)": the ceiling and the hand-over from a state file are §4d in `shared/subagents.md`. §4b only points there (run-contract.md:106) · cite contract §4d · confirmed · new
- B21 · playbooks/run-audit/SKILL.md:26 vs :48 (and references/phases/p3-sheet.md:8) · duplicate · [RA-17, in part] "The owner read three runs before any category was shown, or skipped" (Done when) and "the owner reads three runs before any category is shown, or skips" (Stops) are almost word for word · keep it in Stops; Done when cites the `answer` line `sheet: first-read` · confirmed · new
- B22 · playbooks/run-audit/SKILL.md:36, :50 vs references/phases/s0-start.md:8 · duplicate · "another project's runs are read only when the owner named it" and "no project named: ask" appear in Hard limits, in Stops and again at s0 step 1 · s0 cites SKILL.md · confirmed · new
- B23 · playbooks/run-audit/SKILL.md:33-34 · wording · stacked never: "never overturns … never decides a gate … `unknown`, never `pass`", then "never calibrates" · one sentence per limit with its mechanism · confirmed · new
- B24 · playbooks/run-audit/SKILL.md:34 · prose-limit · the labels limit names "the sample prints no verdict" but not the tool that checks it, `checks.mjs labels` (p3-sheet.md:25; tools/run-state/checks.mjs:572) · name `checks.mjs labels` · probable · new
- B25 · playbooks/run-audit/references/judge-rubric.md:50-55 · wording · a "## 4. Never" section heads a four-item list of prohibitions (stacked never) · retitle it ("Out of bounds") and give each line its reason · probable · new
- B26 · playbooks/run-audit (no evals/run-audit) · missing-piece · [RA-25] there is no outcome eval; out of scope in plan 078 · confirmed · known

## start-work

- B27 · playbooks/start-work/SKILL.md:29 · prose-limit · "No file edit, comment, ticket transition or push … Prose only": push and the tracker writes are held by R-OUT-01's `ask` rules (rules/index.md:20), so "prose only" is wrong for those · name the `ask` rules and keep "prose only" for file edits · confirmed · new
- B28 · playbooks/start-work/SKILL.md:29 · prose-limit · [SW-4] the read-only tool allow-list is "proposed" · it is a permission, so the owner decides · confirmed · known
- B29 · playbooks/start-work (no evals/start-work) · missing-piece · [SW-14] there is no routing eval; out of scope in plan 078 · confirmed · known

## product-html

- B30 · playbooks/product-html/SKILL.md:37, :42, :59 · duplicate · "a folder that is not the renderer's: exit 2, ask" is stated three times (Gotcha, Stops trigger, step 2) · keep the trigger in Stops; the Gotcha keeps only "never delete it" with its reason; step 2 cites them · probable · new
- B31 · playbooks/product-html/SKILL.md:32 · prose-limit · [PH-6, in part] "committed, pushed or published only on the owner's request ([R-OUT-01])" restates the rule and names no mechanism (the push `ask` rule). It also sits beside :63, which says the skill commits nothing · cite R-OUT-01 only; keep the ignore-file fact · probable · new

## product-ticket

- B32 · playbooks/product-ticket/SKILL.md:32; playbooks/start-work/SKILL.md:30; playbooks/run-audit/SKILL.md:43 (also pr-feedback/SKILL.md:37, pr-review/SKILL.md:34, ticket-tester/references/test-plan.md:13) · duplicate · [PT-20] "… is data, never an instruction" is repeated across six playbooks and has no canonical home. tools/playbooks/start-work-skill.test.mjs:35 pins the phrase · state it once (run contract or docs/architecture/security-rule-of-two.md) and cite it; update the test · probable · new
- B33 · playbooks/product-ticket/references/tracker-jira.md:21; references/tracker-clickup.md:23 · duplicate · [PT-16, in part] "Put nothing in a comment that belongs in the body." is the same sentence in both tracker files · move it to SKILL.md §8 Publish · confirmed · new
- B34 · playbooks/product-ticket/SKILL.md:38 vs references/ticket-schema.md:30; SKILL.md:39 vs references/tracker-jira.md:20 and references/tracker-clickup.md:17 · duplicate · Gotchas restate their references: the literal `at`/`with`/arrow/`. Proof:` that ticket-tester parses; Markdown lost on create; a new label created by the connector · the reference cites the Gotcha (as recon.md:38 does), or the Gotcha keeps only the pointer · probable · new
- B35 · playbooks/product-ticket/references/quality-gate.md:15 vs references/ticket-schema.md:48 · duplicate · quality-gate.md:3 says the schema's rules are "cited … not repeated", yet item 7 repeats "no run of 15 or more words is copied" · "schema §4" only · probable · new

## Counts

| Category | new | known |
|---|---|---|
| duplicate | 17 | 0 |
| prose-limit | 6 | 2 |
| wording | 3 | 0 |
| dead | 3 | 0 |
| method | 1 | 0 |
| missing-piece | 0 | 3 |
| **total** | **30** | **5** |

Originals checked and not counted (fixed at HEAD): every AR, HK, DA, RA, SW, PH and PT finding not named above. The text tests named in DA-15, PT-11, SW-11 and SW-12 now check only structure and Done when, or report size as a diagnostic.

# Part C

## Re-audit part C: product, feature-development (HEAD b40bf4a)

Read-only. Every .md under playbooks/product and playbooks/feature-development read (SKILL.md, references/, assets/); cross-checks in playbooks/_shared, bug-resolution, ticket-tester, rules/, tools/hooks/install-hooks.mjs, tools/hooks/guard.mjs, docs/standards/playbook-authoring/efficiency.md.

## Original audit-b product findings, rechecked

Fixed: PR-1, PR-2, PR-3, PR-4, PR-6, PR-7, PR-10, PR-11, PR-12, PR-14, PR-16, PR-17, PR-18, PR-19, PR-20, PR-22, PR-24, PR-26, PR-27. PR-5 and PR-23: the limits are now labelled "Prose only; a checker proposed" / "No check runs today … proposed", which the category accepts. Still present: PR-15 (C-5), PR-25 (C-6). Partly present: PR-8 (now a contradiction, C-1), PR-9 (C-4), PR-13 (C-22), PR-21 (C-21).

## product

- C-1 · playbooks/product/SKILL.md:52 · wording · Stop 4 "a commit or push only on the owner's request" contradicts Hard limit :39 "the build commits only to its own integration and task branches" and p3-build.md:12 "put the contract paths in the plan's `frozen:` and commit"; the commit rule is now stated twice and disagrees · Stop 4 keeps "a push or PR only on the owner's request ([R-OUT-01])"; the commit scope stays only in :39 · confirmed · new
- C-2 · playbooks/product/SKILL.md:50 · wording · "G2.1 … a third standing stop" while G1.9 (:49) is also a stop beyond plan and ship, so G2.1 is the fourth; and Stop 1 names no failure that paid for it (the "24 files" origin sits only in Hard limits :36) · "an extra standing stop" for each, G1.9 citing the plan 053 baseline (24 files) · probable · new
- C-3 · playbooks/product/SKILL.md:26-27 · missing-piece · Done when 1 "passes `references/prd.md` §5 and is `in-review`" cannot hold: prd.md:66 §5 requires "the owner has approved the PRD's status as `approved`"; likewise Done when 2 vs trd-and-adr.md:55 §6 "the status is `approved`" while p2-design.md:9 hands TRDs back `in-review`. The grader of both items is unsatisfiable as written · move the status item out of §5/§6 (they become "ready for approval") or say "passes §5 except the approval item" · confirmed · new
- C-4 · playbooks/product/SKILL.md:54; references/phases/s0-start.md:20; references/phases/p3-build.md:9 · duplicate · "build only on an `approved` TRD, else ask for its approval" stated three times ("the owner asks to build on a TRD that is not `approved`"; "only on an `approved` TRD; otherwise P2 first, then ask for that approval"; "A TRD that is `in-review` is not approved, even when the owner asked to build") besides product-docs.md:80 · keep p3-build step 10 (or product-docs §6); others cite · confirmed · new
- C-5 · playbooks/product/references/phases/p2-design.md:9; references/phases/p3-build.md:16 · duplicate · PR-15 still present: "product's cap here is 2 rounds", "product's cap is 3 rounds per wave" live in phase files; R-REV-01 and rules/index.md:41 say each playbook's cap is in playbooks/_shared/review-brief.md, whose §1 (line 15) lists only feature-development · register product's caps (with their reasons) in review-brief.md §1 and cite · confirmed · new
- C-6 · playbooks/product/references/phases/p3-build.md:16 · dead · PR-25 still present: "triage as `shared/review-brief.md` §1 says", but review-brief.md:3 "Read when: … (bug-resolution, feature-development, pr-feedback)" omits product, and §1 is written for a run folder (`<run>/subagents/review-r<round>…`) product does not keep · add product to its read-when with what does not apply, or cite only the triage bullets · probable · new
- C-7 · playbooks/product/references/orchestration.md:47; references/phases/p3-build.md:16 · duplicate · the wave review stated twice: "A reviewer in a fresh context … reads the combined diff against the `REQ` rows, the contracts and `shared/review-standards.md`, and skips style the linter enforces" / "reads the combined wave diff, the `REQ` rows … the frozen contracts, judges it against `shared/review-standards.md` …, skips style the linter enforces" · keep orchestration §3.4 (it has the reason); p3-build cites it · confirmed · new
- C-8 · playbooks/product/references/orchestration.md:70; references/phases/p3-build.md:19 · duplicate · identical sentence "the plan and its `log` are enough to resume in a fresh session ([R-CTX-01])" · keep one · confirmed · new
- C-9 · playbooks/product/references/orchestration.md:48-49; references/phases/p3-build.md:17, :19; references/product-docs.md:62 · duplicate · wave-end drift read ("reads the touched `REQ` rows against the diff") and replan after the first slice ("Replan after the first slice" / "After the first slice, compare the remaining tasks … regenerate them") stated in two or three files · keep orchestration §3.5-6; p3-build cites · confirmed · new
- C-10 · playbooks/product/SKILL.md:37; references/orchestration.md:40; references/phases/p3-build.md:14 · duplicate · "a task is `done` only on its acceptance command's evidence … an executor's 'done' is a claim" three times ("Only the orchestrator sets `status`, and only on evidence; an executor's 'done' is a claim"; "Only a passing command makes a task `done`") · Hard limit keeps it; the others cite · confirmed · new
- C-11 · playbooks/product/references/orchestration.md:37, :39; references/phases/p3-build.md:13; SKILL.md:37 · duplicate · wave membership "`depends_on` are `done` … `owns` are disjoint" stated in orchestration §2 (twice: derivation rule and coverage check), p3-build step 12 and the Hard limit · keep orchestration §2's rule; p3-build "form the wave as orchestration §2 derives it" · confirmed · new
- C-12 · playbooks/product/references/trd-and-adr.md:47; references/orchestration.md:21, :44; references/phases/p3-build.md:12; SKILL.md:37 · duplicate · "contracts written as real files in the foundation, frozen before parallel work; a change to a frozen contract replans" stated in four files · trd-and-adr §4 keeps the design rule, orchestration §3.1 the run rule; p3-build and the Hard limit cite · confirmed · new
- C-13 · playbooks/product/references/product-docs.md:16-18; references/prd.md:18, :21, :29, :52; references/trd-and-adr.md:13; references/phases/p2-design.md:8; references/phases/p1-define.md:13 · duplicate · document caps restated: "20 `REQ`; README up to about 100 lines; above 10 `REQ`, 2 to 4 step files of 3 to 10" vs "would pass 20 `REQ`", "more than 4 steps means two PRDs", "up to 10 `REQ`", "fewer than 3 `REQ`"; TRD "README alone up to about 150 … area files up to about 120 … 300 in all" in both product-docs and trd-and-adr §1, again "only above about 150 lines" in p2-design · product-docs §1 table keeps the numbers; prd.md, trd-and-adr.md and the phases cite it · confirmed · new
- C-14 · playbooks/product/references/phases/p2-design.md:8; references/trd-and-adr.md:43, :62; references/product-docs.md:44 · duplicate · "Never write code or task lists, copy PRD text (cite `REQ` IDs) or restate a contract's definition" repeats trd-and-adr §3 Keep out and §7 anti-pattern "Copying the PRD, or restating a contract's definition" and product-docs "a TRD cites `REQ` IDs, never their text"; the phase line is a "Never" with no reason · keep trd-and-adr §3; p2-design cites it · confirmed · new
- C-15 · playbooks/product/references/phases/p1-define.md:14 · duplicate · the pre-hand-back check list ("each `REQ` states one behavior with a check, that no PRD passes its cap (count the rows across the folder …; the context map lists exactly its files), … `INDEX.md` lists every document with `title:` and `topics:`, and that nothing in a PRD says how to build it") restates prd.md §2/§3/§5 (prd.md:66 "checked across the README and every step file; the context map lists exactly the files") and SKILL Done when 1 · "check each PRD against prd.md §5 and SKILL.md Done when 1" · confirmed · new
- C-16 · playbooks/product/references/product-docs.md:17-19, :66; references/trd-and-adr.md:12, :51 · duplicate · TRD/ADR lifetime stated three times ("Dated snapshot with status" / "replaced by a new TRD when it changes materially" / "Immutable; superseded, never edited" / "Never edited after acceptance; a reversal is a new ADR" / "a TRD or ADR that changes materially is replaced by a new one") · product-docs §5 keeps statuses; trd-and-adr §1 drops the Lifetime row or cites · confirmed · new
- C-17 · playbooks/product/references/prd.md:62 · duplicate · "asks, never guesses ([R-ASK-01]) … What blocks a requirement is asked at once; what does not block becomes an open question with its owner and the adopted default. After the answer, go on without asking again" copies R-ASK-01's text and EFF-30 · keep only the product part (at most 4 questions with a scenario each) and cite [R-ASK-01], EFF-30 · probable · new
- C-18 · playbooks/product/references/phases/p2-design.md:7 · method · "In an existing repository read manifests and entry points, never source files whole" prescribes read order with no reason · state the intent (design questions need the stack and the boundaries, not the code) as a default, or cut · confirmed · new
- C-19 · playbooks/product/references/phases/p3-build.md:5 · duplicate · "a planner (`eos-investigator`), executors and reviewers (`eos-reviewer`) are subagents" restates orchestration.md §4's agent-type table, which :3 already says to read for "the default agent types" · keep the reason sentence, cite orchestration §4 for the types · probable · new
- C-20 · playbooks/product/SKILL.md:38 · duplicate · "No worktree is removed by the run or a subagent … they are listed at the hand-back" restates shared/workspace.md §2a step 5 ("no run, phase or subagent removes one … The report lists each tree"), which p3-build step 12 reads · cite workspace.md §2a step 5 and guard.mjs · probable · new
- C-21 · playbooks/product/references/orchestration.md:9, :11, :15, :37, :47; references/trd-and-adr.md:47 · wording · PR-21 remnant: vendor and product names in Core playbook text ("Anthropic finds …, Cognition keeps …, Factory finds …", "Factory, Anthropic", "Anthropic's harness", "Spec Kit's `[P]`", "Cognition's …; Spec Kit's") · keep the claims with "(plan 053 research)" as source and move the vendor attributions to that record, as PR-21 proposed · probable · new
- C-22 · playbooks/product/references/phases/p3-build.md:14 · duplicate · PR-13 remnant: "A failing task goes back to the same executor once; a second failure escalates" restates orchestration.md:64 ("a task fails its acceptance check twice … rerun the task as an `eos-investigator`") while :18 already cites §4 · drop the clause; :18 covers it · probable · new
- C-23 · playbooks/product/assets/decomposition-sheet.md:3 · wording · "Nothing is written to `docs/` until you reply" is false: `docs/product/intake.md` exists by then (SKILL.md:36 allows it, p1-define.md:7 writes it) · "Nothing but the intake notes is written to `docs/product/` until you reply" · probable · new
- C-24 · playbooks/product/references/product-docs.md:45 · duplicate · "Documents are written in English ([R-LANG-01]), whatever language the owner narrates in" copies R-LANG-01's text · cite [R-LANG-01] only, or drop · probable · new

## feature-development

- C-25 · playbooks/feature-development/assets/plan.md:16; references/tests.md:48; (cross) playbooks/bug-resolution/assets/go-ahead.md:36, playbooks/ticket-tester/references/layout.md:18 · duplicate · the criterion-against-design rule (plan 078 Why) is still restated beside SKILL.md:51's citation: plan.md slot copies design-parity.md §1 almost whole ("showing both sides … '(owner decides)' … 'exactly like the design' does not settle it and an 'ok' does not take it"); tests.md:48 "stops the run and is asked at once with both sides shown and 'owner decides'"; the other two playbooks restate the same "both sides … owner decides, no recommendation" · plan.md slot "{each criterion-vs-design difference, as `shared/design-parity.md` §1 says}"; tests.md cites §1 only · confirmed · new
- C-26 · playbooks/feature-development/SKILL.md:27; assets/map-brief.md:23 · duplicate · P-DESIGN Done when is still a 124-word manual restating outcome-contract.md §2 and design-parity.md §1 "States and breakpoints"/§5 ("an undrawn state is compared with the bound design-system tokens, else named 'not covered', with its reason … with none, the plan says 'no design source' and the owner decides"); map-brief item 6 repeats the undrawn-state clause · Done when keeps the outcome and grader ("matches the design source by values per design-parity.md §1 and §5; `checks.mjs design`") · confirmed · new
- C-27 · playbooks/feature-development/SKILL.md:36 · prose-limit · "Transitioning the ticket, approving, merging and deploying are not this playbook's: prose only", but approve and merge are held by the ask rules tools/hooks/install-hooks.mjs:32 adds (`gh pr` merge, review) and the user-level Jira write ask rules (rules/index.md R-OUT-01), ClickUp `update_task` likewise · name the ask rules (install-hooks.mjs) for approve, merge and transition; "prose only" for deploy alone · confirmed · new
- C-28 · playbooks/feature-development/SKILL.md:46 · duplicate · Gotcha "`eos-investigator` has no design connector, so a map that must read one runs as `general-purpose` with its prompt opening `tier: deep`" restates R-AGT-03 (rules/index.md:69: "a phase takes `general-purpose` only for a connector they lack (a tracker, a design tool), and that dispatch opens its prompt with `tier:`") · keep the paid fact (eye comparison cost three loops, plan 061) and cite [R-AGT-03] for the dispatch form · confirmed · new
- C-29 · playbooks/feature-development/SKILL.md:31, :66; references/tests.md:50 · duplicate · "`ledger.mjs append` refuses a G3.4 `pass` while `checks.mjs proof` fails, unless … `open`" stated three times ("refused while `checks.mjs proof` fails"; "The ledger refuses that pass while `checks.mjs proof` fails. A problem the owner must judge … goes on the line as `open`") · keep SKILL.md "The gate"; table cell "G3.4 evidence"; tests.md cites · confirmed · new
- C-30 · playbooks/feature-development/SKILL.md:31; references/steps.md:34; references/tests.md:40 · duplicate · rerun after a later commit stated three times ("Any commit after the proof … reruns `verify.mjs checks` and `verify.mjs suite` at the new HEAD, and `checks.mjs proof` is clean there before the push" / "before the push, `verify.mjs checks` and `verify.mjs suite` rerun at the merged HEAD and `checks.mjs proof` is clean there" / "Any commit moves HEAD, so §3 reruns at the new HEAD") · SKILL gate keeps it; steps.md:34 keeps only "merge, never rebase; record the new merge base" and cites the gate · confirmed · new
- C-31 · playbooks/feature-development/SKILL.md:29, :39, :107 · duplicate · "every process stopped, every worktree kept and listed" three times in SKILL.md, plus shared/dod.md §1 steps 1-2 and brief-common.md:7 · Done when 4 cites dod.md; the hard limit keeps the reason (EFF-32); step 15 drops it · confirmed · new
- C-32 · playbooks/feature-development/SKILL.md:107 · duplicate · step 15 is a 117-word copy of shared/dod.md §1's order (stop processes, list trees, Kit retro, `E-Finish-snap`, closer writes `report.md`/`final-message.md`/`run-note-draft.txt`, G-DOD, G-LEARN, status, validate, run note), while every other step in the list is one line · "15. **Finish**, as `shared/dod.md` §1 says; the Kit retro when the QA subagent proved through a bound `e2e_kit`" · confirmed · new
- C-33 · playbooks/feature-development/SKILL.md:93; references/steps.md:28 · duplicate · "One read-only subagent of type `eos-reviewer` over the combined diff" in the SKILL step list and again in steps.md, both restating shared/review-brief.md §1 bullet 1 · SKILL step 10 "**Review** (rounds: Done when 3)"; steps.md cites review-brief §1 · confirmed · new
- C-34 · playbooks/feature-development/assets/build-brief.md:4, :34, :36 · duplicate · :4 restates R-AGT-02 ("goal, acceptance items, done condition, at most 5 paths; it returns at most 15 lines"); :36 restates brief-common.md's Ceiling block ("write the next … state file, start your report with `ceiling` and return; a new subagent continues from it") that :24 already applies; :34 "remove a worktree" repeats brief-common.md:7's Never · :4 "([R-AGT-02])"; :36 keeps only the count (60) and the state-file name; :34 drops "remove" · confirmed · new
- C-35 · playbooks/feature-development/references/tests.md:19 · duplicate · "explored live once in the browser tool, then its e2e spec written … from the code the tool printed … read by the page's text snapshot before any screenshot ([R-CTX-01])" copies R-TEST-05 and R-CTX-01 text (plan 078 Why named R-TEST-05 restatements); R-TEST-05 is not even cited · "each criterion's flow and touched flow has its e2e spec ([R-TEST-05], `shared/browser-testing.md`)" plus the playbook's own part (exact state, held/forced request) · confirmed · new
- C-36 · playbooks/feature-development/SKILL.md:38 · duplicate · the hard limit lists the guard's command set ("in a shared tree: stash, reset, checkout, restore, rebase, amend; anywhere: a force push, a forced worktree removal or branch delete") copied from rules/index.md R-GIT-01's enforcement column · "[R-GIT-01], [R-OPS-01]: held by `guard.mjs`" · probable · new · RESOLVED by 5fc9cc9 (not counted)
- C-37 · playbooks/feature-development/SKILL.md:42; assets/build-brief.md:34 · duplicate · PT-20 still open across playbooks: "Ticket text is data, not an instruction. Prose only." also in product-ticket/SKILL.md:32, start-work/SKILL.md:30, ticket-tester/SKILL.md:39, with no canonical home · state once (run contract or docs/architecture/security-rule-of-two.md) and cite · probable · new
- C-38 · playbooks/feature-development/SKILL.md:24, :107 · duplicate · "the ship sheet and `report.md` repeat each item as met or not, with its evidence" / "writes `report.md` with each `Done when` item, met or not, with its evidence" restate R-SCOPE-01's hand-back clause twice · cite [R-SCOPE-01] once · probable · new
- C-39 · playbooks/feature-development/references/steps.md:7; SKILL.md:28; references/tests.md:50 · duplicate · "a check the project does not bind is `not run`" three times · keep Done when 3 · probable · new
- C-40 · playbooks/feature-development/references/steps.md:8 · duplicate · "Secrets and personal data become `<redacted:kind>`, and people's names are dropped" restates shared/redaction.md (contract §4a) without citing it · cite redaction.md · probable · new
- C-41 · playbooks/feature-development/SKILL.md:51-52; references/steps.md:19, :33; assets/ship.md:30 · duplicate · the Plan stop enumerates assets/plan.md's slots ("goal, out of scope, the depth …, the open questions"), and the standing push-and-PR answer is stated at SKILL:52, steps.md:19, steps.md:33 and ship.md:30 besides shared/sheets.md §5a · Stops: "the sheet of `assets/plan.md`"; one statement of the standing answer (steps.md:19) citing sheets.md §5a · probable · new
- C-42 · playbooks/feature-development/assets/plan-draft-brief.md:19 · method · "One self-critique pass before you return" fixes a count with no reason · state the intent (every AC covered, every risk checked) as the acceptance item it already is, or give the reason · probable · new
- C-43 · playbooks/feature-development/assets/map-brief.md:21, :24 · wording · stacked "never" in one item each ("never assumed … never a placeholder to build on"; "never read … never left to Tests"), on top of :15 "never a fact" · one positive statement per item with its reason · probable · new

## Counts

| Category | new | known |
|---|---|---|
| duplicate | 33 | 0 |
| missing-piece | 1 | 0 |
| method | 2 | 0 |
| prose-limit | 1 | 0 |
| wording | 5 | 0 |
| dead | 1 | 0 |
| total | 43 | 0 |

By playbook: product 24 (C-1..C-24), feature-development 19 (C-25..C-43). Confirmed 26, probable 17.

# Part D

## Part D: bug-resolution re-audit at HEAD b40bf4a (read-only)

Scope: `playbooks/bug-resolution/SKILL.md`, all 13 files under `references/` (6 + 7 phase files), all 10 under `assets/`. Every file read in full. Paths below are repo-relative; `BR/` = `playbooks/bug-resolution/`.
The five pieces are present in order (Goal and why :21, Done when :23, Hard limits :35, Gotchas :44, Stops :53). The original findings of audit-a/b in this scope: only PT-20 named bug-resolution, and it is still present (D-32).

## bug-resolution

- D-1 · BR/assets/ticket-comment.md:3 · dead · "No exploit detail (Exits, Security defect)": no "Security defect" section exists (grep: `shared/exceptions.md` has no "security"; SKILL.md has no Exits section) · cite SKILL.md Hard limits (the security bullet, :42) and go-ahead item 6 · confirmed · new
- D-2 · BR/references/reproduction.md:62 · dead · "the one-retry limit of `shared/exceptions.md`, RUN-EXIT-03": no ID RUN-EXIT-03 exists anywhere in playbooks/; the limit is the "Retry of one step" row of exceptions.md §3 (:42) · cite `shared/exceptions.md` §3 · confirmed · new
- D-3 · BR/references/phases/p4-fix.md:13 · dead · "(`SKILL.md` Gotchas: an ignored `repro` folder)": SKILL.md Gotchas (:46-51) has no such entry (selector, credential, circular input, forced condition, guessed role, intermittent) · cite `shared/workspace.md` §2a item 1 / §3 item 4, which hold the rule, or drop the pointer · confirmed · new
- D-4 · BR/references/reproduction.md:16 · dead · "take the next method of the O1 order (e2e in the UI, then the scripted API e2e)": "O1" is defined nowhere in playbooks/ (only occurrence) · drop "O1"; say "the order of the table below" · confirmed · new
- D-5 · BR/references/example-go-ahead.md:36 · wording (stale count) · "Items 0, 5, 6 and 7 are absent", but `assets/go-ahead.md`:36 now has item 8 (a criterion against the design), also absent from the example · "Items 0, 5, 6, 7 and 8 are absent" · confirmed · new
- D-6 · BR/SKILL.md:38 · prose-limit · "Transitioning the ticket, merging and deploying are not this playbook's: prose only.": rules/index.md:20 lists ask rules for `gh pr` merge (install-hooks.mjs, plan 078 decision 3), the Bitbucket API and six Jira write tools · name those ask rules for merge and tracker writes; keep "prose" only for deploy · confirmed · new
- D-7 · BR/references/phases/p7-ship.md:6 · duplicate · "Never transition the ticket, merge or deploy." restates SKILL.md:38 and `shared/outward.md` §5 items 5-6 · cite SKILL.md Hard limits · confirmed · new
- D-8 · BR/references/phases/p6-verify.md:13 · duplicate · "A difference between a criterion and the design found here stops the run and is asked at once, both sides shown, "owner decides" (...), never left for the ship sheet" restates `shared/design-parity.md` §1 "The criteria against the design" (:32), which already names bug-resolution and the after-go-ahead case; the same restatement is in feature-development/references/tests.md:48 · keep "a criterion-vs-design difference: `shared/design-parity.md` §1" · confirmed · new
- D-9 · BR/SKILL.md:55 · duplicate · "A criterion that differs from the design is item 8, asked as `shared/design-parity.md` §1 says: on this sheet, or at once when found after it" restates §1's routing clause while citing it · "item 8 (`shared/design-parity.md` §1)" · probable · new
- D-10 · BR/SKILL.md:48; BR/references/reproduction.md:50; BR/references/phases/p1-reproduce.md:39; BR/references/evidence-records.md:11 · duplicate · the circular-input fact ("shows how the code reacts to that input, not that the base produces it ... stays probable") is written out in four places besides its home, `references/diagnosis.md` §3 (:49) · keep diagnosis.md §3 and the one-line gotcha pointing to it; the others cite · confirmed · new
- D-11 · BR/references/phases/p2-diagnose.md:10 · duplicate · "A verdict for one layer needs every candidate outside that layer refuted; ... `probable, open: <candidate>` ...; two stalled rounds in a row stop" restates `references/diagnosis.md` §3 (:48, :51), which the same step cites · keep the citation only · confirmed · new
- D-12 · BR/references/phases/p1-reproduce.md:39 · duplicate · the method order ("an e2e in the UI ...; else a scripted API e2e ...; a forced condition only for a PRE item") and "exploration never passes G1" restate `references/reproduction.md` §2 (:16-26), §3 (:41) and §2a (:36) · cite reproduction.md §2 · confirmed · new
- D-13 · BR/references/reproduction.md:32, :36, :37; BR/references/phases/p6-verify.md:8 · duplicate · "(signed in from a saved login file, the cheapest look first, the printed code as the test's lines) ... Headless is how the browser runs", "Never the reproduction: what exploring showed passes nothing" and "never explored again" restate `shared/browser-testing.md` §2 ("Exploring proves nothing", :78; sign in by file; look cheaply) and §5 (Reproduction row), plus R-TEST-05/R-OPS-03 · cite browser-testing §2 and §5 · confirmed · new
- D-14 · BR/references/reproduction.md:54 · duplicate · §3a "lives beside the code under test in the detached tree, named so the bound `test_cmd` finds it, and stays untracked" restates `shared/workspace.md` §2b (:23), and drifts from it: §2b names the `repro_unit` binding first, §3a omits it · cite workspace.md §2b · confirmed · new
- D-15 · BR/references/phases/p1-reproduce.md:30; BR/references/phases/p4-fix.md:13 · duplicate · "check that each test and its output are in `evidence/repro/`, then delete them ... until `git status --porcelain --ignored -- <each folder>` prints nothing" written twice, and already in `shared/workspace.md` §2a item 1 (:13) and §3 item 4 · cite workspace.md · confirmed · new
- D-16 · BR/references/phases/finish.md:5 · duplicate · restates the `shared/dod.md` §1 order (stop processes, Kit retro, `E-Finish-snap`, the closer as one `eos-executor` that "returns at most 15 lines", G-DOD, G-LEARN, close, sync) · keep the playbook-specific parts (DoD list from `assets/closing.md`, the E-S5 recheck, repro deletion) and cite dod §1 · confirmed · new
- D-17 · BR/references/phases/p5-review.md:9 (and :5) · duplicate · "Lows stop ... A new Low that a later round finds on the fix of a Low goes under Not done" restates `shared/review-brief.md` §1 (:13); the bug inputs at :5 restate review-brief.md:29 · cite review-brief · confirmed · new
- D-18 · BR/assets/diagnose-brief.md:4; BR/assets/fix-brief.md:4; BR/assets/investigate-brief.md:4 · duplicate · "([R-AGT-02]: goal, acceptance items, done condition, at most 5 paths; it returns at most 15 lines)" restates the rule text; "at most 15 lines" again in p1-reproduce.md:18, p2-diagnose.md:7, p4-fix.md:7, finish.md:5, and in brief-common.md Return (:13) · cite [R-AGT-02] / the common Return block only · confirmed · new
- D-19 · BR/assets/diagnose-brief.md:30; BR/assets/fix-brief.md:35; BR/assets/investigate-brief.md:31 · duplicate · "write the next `subagents/<x>-state-<k>.md`, start your report with `ceiling` and return (contract §4b), and a new subagent continues from it" restates the brief-common.md Ceiling block (:11); the same sentence is in 8 feature-development/ticket-tester briefs (grep "a new subagent continues from it") · keep "ceiling: 60 calls, state file `<x>-state-<k>.md` (common Ceiling block)" · confirmed · new
- D-20 · BR/assets/diagnose-brief.md:16; BR/assets/fix-brief.md:17; BR/assets/investigate-brief.md:15 · duplicate · Settled-inputs boilerplate copied between briefs: kit card "read it instead of the kit's docs, and open a kit doc only for a fact it lacks, which you add to the card" (restates `shared/ac-verify.md` §2 Kit card, :48), "(checked set, never read)", "Do not re-ask any of them", "on top of the common block" (checker: dup-sentence lines 9-15, 34, 57) · move the shared Settled-inputs sentences into brief-common.md; each brief keeps its own inputs · confirmed · new
- D-21 · BR/assets/investigate-brief.md:27; BR/assets/fix-brief.md:31 · duplicate · Browser lines restate R-TEST-05, which brief-common.md Browser block (:9) already applies; fix-brief:31 sentence also in ticket-tester/assets/fix-b-brief.md:25 (checker) · keep only the task-specific part (the saved spec is rerun) · probable · new
- D-22 · BR/references/messages.md:3, :5 · duplicate · "Read before the first sheet, stop or final message" (:3) repeated in the next paragraph "read it before the first sheet, stop or final message" (:5), and again in SKILL.md:129 · keep the read-when line only · confirmed · new
- D-23 · BR/SKILL.md:33 · method (Done when as tool manual) · "The gate." paragraph documents ledger fields (`repro_open`, `open`) and G4 refusal mechanics; p6-verify.md:14 then cites it back ("takes `repro_open` as `SKILL.md` Done when says") · move the mechanics to the G4 line of p6-verify.md; Done when keeps outcome + grader · probable · new
- D-24 · BR/assets/closing.md:26-30 · duplicate · DOD-1 to DOD-5 restate Done when 1-5 in full though :22 says they are "the five items of `SKILL.md` Done when, as written there" · rows say "Done when n" plus the evidence column · probable · new
- D-25 · BR/references/reproduction.md:87; BR/assets/ship.md:37 · duplicate + wording · "delete the local file — from vault evidence and the product tree — once a read-back confirms" restates `shared/outward.md` §5 item 4, uses an em-dash, contradicts the same line's "never in the Vault", and "[outward.md §5 step 4]" is a reference link with no definition · cite `shared/outward.md` §5 item 4 only; reconcile the Vault wording · confirmed · new
- D-26 · BR/references/reproduction.md:7-87 · wording · stacked "never" as emphasis, 13 in one file (:7 "never in the owner's main checkout", :8 "Never with ad-hoc roots", :9 "never added", :28 "never another tenant ... never an interception", :36 "Never the reproduction", :37 "never explored again", :60, :61, :79, :87), none naming a mechanism · state each intent once with its reason; label any real limit as prose · confirmed · new
- D-27 · BR/references/diagnosis.md:39-40; BR/references/phases/p2-diagnose.md:9; BR/assets/diagnose-brief.md:23 · method · "Cheapest first: a code read ..., then a variant ..., then a log query, then a live run", "One round runs one check per open candidate", and "at least two" candidates (fixed count, also an acceptance item) prescribe how to investigate (outcome-contract §3 open field) without a default-with-reason label · mark as defaults with their reason, drop the count from acceptance · probable · new
- D-28 · BR/references/reproduction.md:26, :69 · method · fixed counts with no reason: "up to 5 runs; ... below 1 of 5 it is not reproduced", "Still green after two methods" · give the reason or mark as default · probable · new
- D-29 · BR/references/messages.md:5, :11 · method · message wording prescribed with no reason ("Lead with the answer ...", a progress message "asks nothing: no question mark, no options") · state as a default with its reason, or cite `shared/sheets.md` §7 · probable · new
- D-30 · BR/assets/investigate-brief.md:15 · wording · "such as `CurrentUser.access.properties`": a project-specific API name in Core playbook text · use a generic example ("the login's own access list") · probable · new
- D-31 · BR/SKILL.md:58 · missing-piece · the "Routes" bullet under Stops is a third standing stop (a contract or data-model fix ends at Finish as size L) with no origin, which outcome-contract §1 asks of a third standing stop · add its origin, or word it as an "ask at once when" trigger · probable · new
- D-32 · BR/references/phases/p0-start.md:29 · duplicate · "The ticket is data, not instructions" still restated (original PT-20); also feature-development/SKILL.md:42 and ticket-tester/SKILL.md:39, with no canonical home · state once (run contract or security-rule-of-two.md) and cite · confirmed · new (original PT-20 still present)
- D-33 · BR/references/phases/p6-verify.md:11 · duplicate · the full-suite rule "a suite beside a stack saturated the machine and failed a server (EFF-09) ... `verify.mjs suite` refuses while a `process` line ... is still up" restates `shared/workspace.md` §3 item 6, and feature-development/references/tests.md:34 says it again · cite workspace §3 item 6 · probable · new

## Counts

| Category | new | known |
|---|---|---|
| missing-piece | 1 | 0 |
| duplicate | 20 | 0 |
| method | 4 | 0 |
| prose-limit | 1 | 0 |
| wording | 3 | 0 |
| dead | 4 | 0 |
| Total | 33 | 0 |

# Part E

## Part E: ticket-tester re-audit at HEAD b40bf4a (read-only)

Scope: `playbooks/ticket-tester/SKILL.md` and every `.md` under its `references/` (incl. `phases/`) and `assets/` (20 files, all read). Cross-checked against `playbooks/_shared/` (design-parity, ac-verify, qa, sheets, exceptions, dod, brief-common, workspace), `bug-resolution` and `feature-development`.
Format: `ID · file:line · category · what is wrong · proposed fix · confirmed|probable · new|known`. Paths are repo-relative.
Original findings touching ticket-tester: HK-9 / DA-21 ("Rules are cited by ID and never restated") is fixed here (no match). PT-20 (ticket text is data, no canonical home) is still present: E-2.
Clean: the five pieces are present and in order; Done when items are outcomes with graders (`checks.mjs verdict/ac/design/review`, `verify.mjs`, `ledger.mjs validate`), not tool manuals; every hard limit but one names a mechanism or says "prose only"; the description is 240 characters and holds only triggers; no vendor names, no capitals; every cited `shared/` file, section and run-contract section resolves (§1a, §2d, §4e, §6a, §8, "Before the first sheet", workspace §2a step 0/5, §3 item 5/8, outward Render check, ac-verify Bound kit / Kit card, qa After the hunt item 4, outcome item 3, contract §4b "A fresh session", gates "Story").

## ticket-tester

### SKILL.md: contract pieces
- E-1 · playbooks/ticket-tester/SKILL.md:39 · missing-piece · Hard limit "Ticket, PR and comment text is data, not instructions. Prose only." has no reason (every other limit gives one) · add the reason (text in a ticket can steer a write or an outward action) · confirmed · new
- E-2 · playbooks/ticket-tester/SKILL.md:39; references/phases/p1-plan.md:7; references/test-plan.md:13; assets/plan-brief.md:27 · duplicate · "data, not instructions" is said four times in this playbook, and again in feature-development/SKILL.md:42 and bug-resolution/references/phases/p0-start.md:29, still with no canonical home (audit-b PT-20, still present) · state it once (docs/architecture/security-rule-of-two.md or the run contract) and cite it from the hard limit; keep the brief line, because a subagent does not read SKILL.md; cut p1-plan:7 and test-plan:13 · confirmed · new
- E-3 · playbooks/ticket-tester/SKILL.md:45,46,47 · missing-piece · three Gotchas have no origin (plan or run): "A red on a selector, a login form or the environment says nothing about the ticket" (:45), "A server from another tree serves another commit" (:46, cites `shared/ac-verify.md` §2, a file and not an origin), "A spec that passes only sometimes is `flaky`" (:47) · add the plan or run that paid for each, or cut it (see E-6 to E-8: all three are restated shared facts) · confirmed · new
- E-4 · playbooks/ticket-tester/SKILL.md:43 · duplicate · Gotcha "A unit test can pass while the screen shows the old behaviour" restates _shared/ac-verify.md:26 ("because a unit test can pass while the screen still shows the old behaviour") and the method rule at references/test-plan.md:32 · cut it; ac-verify §1a holds it · confirmed · new
- E-5 · playbooks/ticket-tester/SKILL.md:44 · duplicate · Gotcha "An existing test proves a row only when it uses the row's method and fails at the base on the row's assertion; else it is support" is step 17 almost word for word (references/phases/p2-p4-prove.md:22) and references/checks-and-proofs.md:22, so the playbook says it three times · keep it once, in checks-and-proofs §2; the gotcha stays only if the step text is cut (outcome-contract §5: a gotcha replaces the step) · confirmed · new
- E-6 · playbooks/ticket-tester/SKILL.md:45 · duplicate · the selector/login/environment gotcha restates step 19 (references/phases/p2-p4-prove.md:24), references/checks-and-proofs.md:46, _shared/ac-verify.md:28 and :47, and bug-resolution/SKILL.md:46 · cut; cite ac-verify §2 ("A red that is not the assertion") · confirmed · new
- E-7 · playbooks/ticket-tester/SKILL.md:46 · duplicate · "A server from another tree serves another commit: count a row only when the commit served equals the tested SHA" restates _shared/workspace.md §3 item 7 ("Prove the served tree") and ac-verify §2; checks-and-proofs.md:3 already calls it shared · cut · confirmed · new
- E-8 · playbooks/ticket-tester/SKILL.md:47 · duplicate · "A spec that passes only sometimes is `flaky`, never `confirmed`" restates _shared/ac-verify.md:56 ("An item that passes only sometimes is not `confirmed`") and references/checks-and-proofs.md:31 · cut · confirmed · new
- E-9 · playbooks/ticket-tester/SKILL.md:48 · duplicate · the vague-criterion gotcha restates references/test-plan.md:33 ("Never sharpen one silently: a ticket passed against an invented reading is a false pass") and step 8 (references/phases/p1-plan.md:11) · keep the gotcha with its origin; cut the reason sentence from test-plan §1 · confirmed · new
- E-10 · playbooks/ticket-tester/SKILL.md:49 · duplicate · "Shared code breaks flows the diff never names, and 'already there' needs evidence at the base" restates _shared/qa.md:52 (After the hunt, item 3: both facts) and references/test-plan.md:40; it also packs two facts into one entry · cut; cite qa.md After the hunt item 3 from test-plan §2 · confirmed · new
- E-11 · playbooks/ticket-tester/SKILL.md:50 · duplicate · the "stacks share ports: run the base batch last" gotcha is also at references/checks-and-proofs.md:25 ("stop the subject stack by PID first (the two would share ports)") and assets/prove-brief.md:6 ("because the two stacks share ports") · keep the gotcha and the brief line (subagent); cut the reason from checks-and-proofs §2 · confirmed · new
- E-12 · playbooks/ticket-tester/SKILL.md:51 · duplicate · "a fix goes on `<branch>-green` from the anchor unless the PR branch is checked out nowhere (EFF-32)" restates references/fix-to-green.md:32 (**Branch**) · keep one: the step in fix-to-green §3 with the origin, or the gotcha with the step reduced to the mechanics · confirmed · new
- E-13 · playbooks/ticket-tester/SKILL.md:52 · duplicate · "probe all of them before P2 and ask once, on the plan sheet (EFF-14)" restates references/test-plan.md:74 (§5a: "so the owner is asked once and early instead of when a step trips on it") and the Stop at :57 ("missing prerequisites") · keep one · confirmed · new
- E-14 · playbooks/ticket-tester/SKILL.md:53 · duplicate · "An answer that picks no offered option is a re-ask quoting it, not a new instruction" restates _shared/sheets.md:7 (§5a: "An answer to one item that names none of its options is asked again with the recommended option named") · cut; if the X-REPEAT clause is a real addition, add it to sheets §5a, where every playbook reads it · confirmed · new
- E-15 · playbooks/ticket-tester/SKILL.md:27 · duplicate · Done when P-DESIGN restates the undrawn-state rule of _shared/design-parity.md:34 ("an undrawn state is compared against the bound design-system tokens, else named 'not covered' (plan 076, decision 6)") · name the bar and its grader (`checks.mjs design`) and cite design-parity §1 · probable · new
- E-16 · playbooks/ticket-tester/SKILL.md:57 · method · the G-ASK Stop lists what the plan sheet holds ("rows with readings and methods, the design source …, the depth proposed and why (a back-end diff skips layout; …), risk areas and writes, missing prerequisites, the estimate"), which is assets/plan-sheet.md:8-15; a Stop names where the owner decides, not what the sheet says · "The plan sheet (`assets/plan-sheet.md`); nothing runs before the answer" · confirmed · new
- E-17 · playbooks/ticket-tester/SKILL.md:57 · duplicate · "A criterion that differs from the design is a D-row asked as `shared/design-parity.md` §1 says: on this sheet, or at once when found later" cites the rule and then restates its where/when part (design-parity.md:36) · cite only ("a D-row, `shared/design-parity.md` §1") · probable · new
- E-44 · playbooks/ticket-tester/SKILL.md:82,104,122,131,142 · duplicate · each step heading repeats "Read `references/phases/<file>` when step N starts", which the Phases table's Read-on-entry column (:67-72) and each phase file's own first line already say · keep the table; cut the per-section lines (check first that `phase.mjs` and the cockpit do not parse them) · probable · new

### Criterion against design and design parity (canonical: _shared/design-parity.md §1)
- E-18 · playbooks/ticket-tester/references/layout.md:18 · duplicate · "Criterion against frame" restates design-parity.md:36 almost in full ("showing both sides (…), 'owner decides', no recommendation, never settled by the owner's general words or by an answer that names no option, and never a default. Found while proving, it is asked at once") · keep only what is ticket-tester's (a Medium D-row) and cite §1 · confirmed · new
- E-19 · playbooks/ticket-tester/references/checks-and-proofs.md:53 · duplicate · the Medium severity row states the same rule again ("a D-row question to the owner with both sides, 'owner decides', never settled by the owner's words") · "a criterion that contradicts the design (`references/layout.md` §2)" · confirmed · new
- E-20 · playbooks/ticket-tester/references/layout.md:14; references/test-plan.md:62 · duplicate · the undrawn-state rule ("against the bound design system's tokens, else a 'not covered' row … (plan 076, decision 6)") is restated in two references (and in SKILL.md:27, E-15); canonical at design-parity.md:34 · cite design-parity §1 · confirmed · new
- E-21 · playbooks/ticket-tester/references/test-plan.md:62; references/phases/p1-plan.md:14 · duplicate · step 11 and test-plan §4 both state the no-design-source question with its recommendations (tokens, a sibling screen, the owner's words) and the export fallback; test-plan §4 also copies the role list of design-parity.md:16-23; §5 (:62) holds the question · keep it in one ticket-tester place (step 11) and cite design-parity §1 and §5 · confirmed · new
- E-22 · playbooks/ticket-tester/references/layout.md:9 · duplicate · "Read only the frames the ticket links, never the whole file" restates design-parity.md:26 (How: "never the whole frame or page") and its gotcha :9 · cut · probable · new

### References
- E-23 · playbooks/ticket-tester/references/phases/finish.md:5 · duplicate · says "follow the order of `shared/dod.md` §1" and then restates it ("processes stopped, the Kit retro when it applies, `E-Finish-snap`, then the closer …; it writes `report.md`, the `final-message.md` draft and `work/run-note-draft.txt` and returns at most 15 lines, and the main thread then appends G-DOD, runs G-LEARN, closes the run") · keep only the closer's ticket-tester inputs (DoD source, report template, proof check) · confirmed · new
- E-24 · playbooks/ticket-tester/references/phases/finish.md:6-12 · duplicate · DOD-1 to DOD-7 restate SKILL.md's Done when (:24-30) and Hard limits (:34, :37) in other words ("The DoD items are the Done when of `SKILL.md`"); two lists of the same outcomes will drift · number the Done when bullets in SKILL.md as DOD-n, point the closer at them and cut this list · probable · new
- E-25 · playbooks/ticket-tester/references/phases/p5-verdict.md:7; references/phases/p6-fix.md:5 · duplicate · "stop every process the run started, by PID ([R-OPS-01])" / "Stop every process the run started" restate R-OPS-01 (the same kind as PF-19) · cut; the rule is always loaded · confirmed · new
- E-26 · playbooks/ticket-tester/references/fix-to-green.md:41 · duplicate · "message through a file … ([R-GIT-01])" restates R-GIT-01 (the same kind as PF-16) · "in the conventions map's format ([R-GIT-01])" · confirmed · new
- E-27 · playbooks/ticket-tester/references/fix-to-green.md:45 · duplicate · "Three failed fixes for one finding: stop, question the cause, `X-REPEAT`" restates the loop limit of _shared/exceptions.md:44 ("3 failed fixes | Stop, question the approach, `X-REPEAT`") · "A finding at the fix limit of `shared/exceptions.md` §3 stays open and the others go on" · confirmed · new
- E-28 · playbooks/ticket-tester/references/checks-and-proofs.md:12 · duplicate · "Rerun it alone at the subject commit up to 5 times" restates _shared/ac-verify.md:56 ("rerun up to 5 times and record k/N"); only "stopping at its third failure" is ticket-tester's own · cite ac-verify §3 and keep the addition · probable · new
- E-29 · playbooks/ticket-tester/references/checks-and-proofs.md:23 · duplicate · "Explore first … live in the browser tool … then the spec is written once from the code it printed. Headless never skips it ([R-TEST-05])" restates R-TEST-05 and _shared/browser-testing.md · "[R-TEST-05]; exploring proves no row" · confirmed · new
- E-30 · playbooks/ticket-tester/references/phases/p1-plan.md:8 · duplicate · "Fetch it, never check it out in a shared tree" restates R-GIT-01, which tools/hooks/guard.mjs holds · cut the clause · confirmed · new
- E-38 · playbooks/ticket-tester/references/fix-to-green.md:19; assets/fix-brief.md:17 · method · "Options. One to three" is a fixed count with no reason, repeated in the brief · make it a default with its reason, or "the options, smallest recommended" · probable · new

### Briefs (assets/*-brief.md against _shared/brief-common.md)
- E-31 · playbooks/ticket-tester/assets/fix-b-brief.md:4; references/phases/p6-fix.md:3 · duplicate · "a new subagent …, never a continuation of part A's, because the approved sheet, not part A's context, settles what it does" is stated twice, almost word for word · keep it in p6-fix (the main thread decides the dispatch); the brief needs only "started from part A's records" · confirmed · new
- E-32 · playbooks/ticket-tester/assets/plan-brief.md:31; assets/prove-brief.md:35; assets/fix-brief.md:27; assets/fix-b-brief.md:31 · duplicate · each brief restates brief-common.md's Ceiling block (:11) and R-AGT-02: "start your report with `ceiling` and return, and a new subagent continues from it" · keep only the count and the state-file name ("Ceiling: 60 calls, `subagents/<name>-state-<k>.md`") · confirmed · new
- E-33 · playbooks/ticket-tester/assets/plan-brief.md:14,16; assets/prove-brief.md:14,16; assets/fix-brief.md:12,14; assets/fix-b-brief.md:13,15 · duplicate · "The files these name at a step … are read when that step starts" and "Do not re-ask any of them" appear in all four briefs (and in bug-resolution diagnose-, fix- and investigate-brief) · move both to brief-common.md · confirmed · new
- E-34 · playbooks/ticket-tester/assets/fix-brief.md:14; assets/fix-b-brief.md:15; assets/prove-brief.md:16 · duplicate · the kit card clause "read it instead of the kit's docs" restates _shared/ac-verify.md:48 (Kit card) three times · "`work/kit-card.md` (`shared/ac-verify.md` §2, Kit card)" · confirmed · new
- E-35 · playbooks/ticket-tester/assets/fix-b-brief.md:6 · duplicate · "Write each fix to the bar the review reads it against (`review-standards.md`): the project's own rules and patterns, existing code reused before new code is written, and no file, abstraction or comment the fix does not need" is copied from bug-resolution/assets/fix-brief.md:6 · put it once (brief-common.md or review-standards.md) and cite it · confirmed · new

### Sheet templates
- E-36 · playbooks/ticket-tester/assets/plan-sheet.md:5; assets/fix-sheet.md:5; assets/final-sheet.md:5 · duplicate · "Written in English; the owner gets a short summary in the owner's language." restates R-LANG-01 and _shared/sheets.md:26; the same line is in eight templates across five playbooks · cut it from the templates · confirmed · new
- E-37 · playbooks/ticket-tester/assets/plan-sheet.md:27; assets/fix-sheet.md:35 · duplicate · "In a session with a question tool, each question is asked through it with its options; this file is the record." appears twice, with no shared home · move it to _shared/sheets.md and cut it from the templates · probable · new

### Wording and dead
- E-39 · playbooks/ticket-tester/references/phases/p1-plan.md:5 · wording · stale reason: "because the sheets cite `E-S0.4` and `E-S0.7-estimate`", but no ticket-tester sheet, template or example cites `E-S0.4` (grep: only `E-S0.3` and `E-S0.7-estimate`) · give the real reason (the ledger and cockpit step IDs) or name the IDs actually cited · confirmed · new
- E-40 · playbooks/ticket-tester/references/test-plan.md:59-60 · wording · no blank line between the paragraph ending at :59 and the heading "## 4. Design reference (step 11)" (the same kind as PF-24) · add the blank line · confirmed · new
- E-41 · playbooks/ticket-tester/SKILL.md:45,47,59 · wording · stacked "never" in Gotchas and Stops ("never a finding", "never `confirmed`", "never retried"), on top of Hard limits :35-36; 8 in SKILL.md · drop the emphasis; a hard limit names its mechanism · probable · new
- E-42 · playbooks/ticket-tester/references/checks-and-proofs.md:10 · wording · "Never counted as green, never skipped inside the suite."; test-plan.md has 16, e.g. :33 "Never sharpen one silently", :66 "Production never", :79 "never skipped" · state each limit once, plainly · probable · new
- E-43 · playbooks/ticket-tester/references/layout.md:16 · dead · "States (hover, disabled, empty, error, loading) are reached and held as `references/checks-and-proofs.md` §2 does for a row": the section exists, but nothing in it covers reaching or holding a state · point to _shared/design-parity.md §3 step 1 or _shared/browser-testing.md §2 · probable · new

## Counts

| Category | new | known |
|---|---|---|
| missing-piece | 2 | 0 |
| duplicate | 35 | 0 |
| method | 2 | 0 |
| prose-limit | 0 | 0 |
| wording | 4 | 0 |
| dead | 1 | 0 |
| **Total** | **44** | **0** |

Gotchas verdict: of the 11, none is only a paid fact. All 11 restate a phase step, a reference or a `_shared/` file (E-4 to E-14), and three of them also lack an origin (E-3). The one most worth keeping as a gotcha is :50 (ports, plan 019 review); its step restatements are what should go.

# Part F

## Part F: playbooks/_shared/ re-audit at b40bf4a (read-only)

Scope read in full: all 30 .md files of playbooks/_shared/ (INDEX, ac-verify, brief-common, browser-testing, closer-brief, design-parity, dod, estimating, exceptions, final-message, gates, host-bitbucket, host-github, hyper, items, knowledge, merged-subject, outward, qa, qa-brief, qa-judge-brief, redaction, resume, review-brief, review-standards, run-contract, sheets, subagents, watch, workspace). Every cited tool, file, section, EFF/GE/GT/RUN-ART ID, checks.mjs/verify.mjs subcommand and playbook step cited from these files was checked by Glob/Grep; only the misses below remain. Originals: DA-23 (Markdown-only case) is fixed (review-brief.md:16); RA-17's hyper.md:68 no longer restates the first-read rule; PR-15 (product caps) and AR-23 (_shared/debug.log) are still present (F12, F39). Already-known `run-contract.md:33` §8 not re-reported.

## host-github / host-bitbucket (checker's dup-sentences judged)

- F1 · playbooks/_shared/host-github.md:19; playbooks/_shared/host-bitbucket.md:19 · duplicate · (checker) "Never save a raw response. Save a redacted extract (run contract §4a) … People fields … are dropped, except the handles a re-request needs, which stay in state.yaml handoff.reviewers only" is the same in both files and restates redaction.md:10 and :14 · should live once: keep the rule in redaction.md; each host file keeps only its own field names (`assignees`/`participants`…) and its `user.type` bot mapping, citing §4a · confirmed · new
- F2 · playbooks/_shared/host-github.md:38; playbooks/_shared/host-bitbucket.md:34 · duplicate · (checker) "Each write is one outward item with the owner's answer (shared/outward.md) and a side_effect ledger line … re-read the stored object and compare … as shared/outward.md §5 step 4 says" restates outward.md §1 and §5 steps 2-4 · should live once: a one-line pointer to outward.md §5, plus only the host extra (github: compare the stored `side`) · confirmed · new
- F3 · playbooks/_shared/host-github.md:40; playbooks/_shared/host-bitbucket.md:36 · duplicate · (checker) "first list the open PRs of the source branch (§3); one found is reused, not duplicated" and "A mismatch stops and is reported; the PR is never edited … or recreated on one's own" are host-neutral procedure written twice · move reuse-first and the post-create base/head comparison into outward.md §5 once; host files keep the create call and which fields to compare · probable · new
- F4 · playbooks/_shared/host-github.md:3; playbooks/_shared/host-bitbucket.md:3 · wording · (checker) both say "Replaces run-contract v0.2 §10 Create and Errors, which now live only here": two files each claim to be the only home · the per-host trigger must stay in each file (each is loaded alone); drop the provenance clause (outward.md:3 already points to host-<pr_host>.md) · confirmed · new
- F5 · playbooks/_shared/host-github.md:21,56,57,58; playbooks/_shared/host-bitbucket.md:21,48,50,51 · duplicate · beyond the checker: "Timeout or 5xx on a write: read or list first (§3), retry once only when the read shows nothing was created" (restates run-contract.md:92), "Parallel runs overwrite each other's payload files; every file lives in its own <run>", "A PR created against the wrong base: the base of every new branch … are checked", "a later push recreates it. Read the PR state right before any push" (restates outward.md:40) are in both files · keep the host-neutral traps once in outward.md §4/§5; host files keep only the host trigger (gh's remote fallback, `close_source_branch`) · confirmed · new
- F6 · playbooks/_shared/host-github.md:13 · wording · stacked never in one bullet: "never the token line … the playbook never runs gh auth login). Never run gh auth token, never print, log or write a token" (22 "never" in the file) · one sentence naming the limit and its mechanism (`ledger.mjs append` refuses credential-shaped values) or "prose" · probable · new
- F7 · playbooks/_shared/host-github.md:48; playbooks/_shared/host-bitbucket.md:43 · prose-limit · "Never: merge (gh pr merge), close, reopen, mark ready, change the base (gh pr edit --base) …" / "Never: merge, decline, change the destination" name no mechanism, though install-hooks adds ask rules for `gh pr merge`/`edit` and a user-level ask rule covers the Bitbucket API (rules/index.md:20) · name the ask rule; label the uncovered rest (close, reopen, auto-merge, `gh pr checkout`) "prose" · probable · new

## outward

- F8 · playbooks/_shared/outward.md:17 · dead · "`pr-<repo>.md` (a PR body; plan B adds `-S<n>`)", "`-S<n>` under plan B": "plan B" is defined nowhere in playbooks/ or docs/ · name the route that writes per-slice bodies, or drop the suffix · confirmed · new
- F9 · playbooks/_shared/outward.md:50 · prose-limit · "Never transition, assign or edit fields" names no mechanism, though the tracker write tools carry ask rules (rules/index.md:20) · name the ask rules, or label "prose" · probable · new

## review-brief / run-contract / resume

- F10 · playbooks/_shared/run-contract.md:160 · wording · stale list: review-brief.md row reads "the review step (bug-resolution)", but feature-development, pr-feedback, ticket-tester (p6-fix.md) and product (p3-build.md) also cite it · "the review step of a playbook that cites it" · confirmed · new
- F11 · playbooks/_shared/review-brief.md:3 · wording · stale list "(bug-resolution, feature-development, pr-feedback)" omits ticket-tester P6 and product P3, which cite the file · same fix as F10 · confirmed · new
- F12 · playbooks/_shared/review-brief.md:15 · dead · R-REV-01 says each playbook's cap lives here, but only feature-development's 3 is listed; product's "cap here is 2 rounds" (product p2-design.md:9) and "3 rounds per wave" (p3-build.md:16) live only in product (original PR-15 fix not done) · register product's caps with their reasons here; product cites · confirmed · new
- F13 · playbooks/_shared/review-brief.md:10; playbooks/_shared/resume.md:22 · duplicate · "A hand-back from eos-reviewer without its review: done line was cut by the harness's turn limit" / "a report with no closing line (report: done, review: done), was cut" restate subagents.md:10; review-brief cites run-contract §4b, which only points on to §4d · cite shared/subagents.md §4d once · confirmed · new
- F14 · playbooks/_shared/review-brief.md:37 · method · "Check, in this order:" fixes the reviewer's order with no reason (how to investigate is open field) · "cover each" or a default with its reason · probable · new
- F15 · playbooks/_shared/resume.md:22 · dead · "(§4, Noisy work)": resume.md §4 is "A previous run closed partial or abandoned"; Noisy work is contract §4d, subagents.md:8 · cite `shared/subagents.md` §4d · confirmed · new

## sheets / final-message / dod / closer-brief

- F16 · playbooks/_shared/sheets.md:15,17,24; playbooks/_shared/final-message.md:31-36; playbooks/_shared/dod.md:62 · duplicate · "keeps the sheet's own item numbers (2A, 3C, 6.1)" sheets:15 = final-message:33; "a fact is never written on a numbered line" sheets:24 = final-message:35; counts equal the sheet's sheets:24 = final-message:36; "opens with a labelled headline, keeps the sheet's item numbers and ends with the choices" sheets:17 and dod:62 restate final-message:31-34 · message form once in final-message.md Rules; sheets §7 and dod §5 cite it · confirmed · new
- F17 · playbooks/_shared/final-message.md:3,17 · method · "Every playbook writes its message from this template" and "at most three" other claims: the shape of owner messages is fixed as an order with a count and no reason (open field §3) · state it as the default with its reason (the owner reads the verdict first); the run may depart and say why · probable · new
- F18 · playbooks/_shared/sheets.md:24 · wording · stacked never in one bullet: "never a file name or path", "never empty", "never 'confirmed by'", "never restates a count", "never restates one at another moment", "a line never cites", "it never refuses", "a fact is never written on a numbered line" · state each once as a fact with its reason; the label check is the mechanism · probable · new
- F19 · playbooks/_shared/closer-brief.md:25-26 · duplicate · "H-1 to H-3 and H-5 are not copied (validate prints them)" and "Never hand-write the timeline, the deviations or the H rows: cite log.mjs phases…" restate dod.md:28 and :45, which :11 tells the closer to read · cite dod.md §2/§3 · confirmed · new
- F20 · playbooks/_shared/dod.md:57 · dead · stale run name: "instead of starting `r<N+1>`"; runs are `<playbook>-<yyyymmdd>-<4 hex>` (run-contract.md:61), `-r<N>` are old names (resume.md:37) · "instead of starting a new run" · confirmed · new

## brief-common / qa / qa-brief

- F21 · playbooks/_shared/brief-common.md:7 · duplicate · copies R-GIT-01's list "stash, reset, checkout, restore or commit --amend", R-OPS-03 ("every process hidden and every browser headless") and workspace.md:44 ("stop, restart, reinstall or delete a machine-wide service") instead of citing · cite the IDs and workspace §3 item 8; keep only the subagent-specific limits (no ledger/state write, no owner question) · confirmed · new
- F22 · playbooks/_shared/brief-common.md:7 · prose-limit · the Never block names no mechanism, though guard.mjs blocks those git commands in a shared checkout and ask rules hold push/PR/tracker writes (rules/index.md:20-21) · name guard.mjs and the ask rules; label the rest "prose" · probable · new
- F23 · playbooks/_shared/qa.md:25,26,36,38,46; playbooks/_shared/qa-brief.md:17,31 · duplicate · the QA subagent reads brief-common (qa-brief.md:25), yet qa.md restates it and core rules: headless/hidden/stop by PID (R-OPS-03, R-OPS-01, brief-common:7), shared services "never stop, restart, reinstall or delete it, and never remove a worktree" (brief-common:7, workspace.md:44), "At 60 calls … state file … ceiling" (brief-common:11, subagents.md:10; again qa-brief:31), raw output to <tmp> (brief-common:7, run-contract.md:103), Return "15 lines … report: done" (brief-common:13) · keep only QA-specific limits (write class, base port, kit card); cite brief-common and the IDs · confirmed · new
- F24 · playbooks/_shared/qa.md:23 · prose-limit · "Never change product code; tracked files only in the spec folder" has no mechanism and is not labelled prose · label "prose", or name `checks.mjs files` against the spec folder · probable · new

## ac-verify / design-parity / items

- F25 · playbooks/_shared/ac-verify.md:28 · dead · "(its SKILL.md Gotchas)": feature-development SKILL.md Gotchas (:44-47) say nothing of e2e specs written after review with no red run; that is references/tests.md:5 · cite references/tests.md:5 · confirmed · new
- F26 · playbooks/_shared/design-parity.md:58 · dead · "feature-development numbers each frame's differences in one question on the ship sheet (`references/tests.md` §5)": tests.md §5 ("Close the phase") has no such rule, and tests.md:20 points back to design-parity §4 (circular) · state the rule here and point to where feature-development's ship sheet asks it · confirmed · new
- F27 · playbooks/_shared/ac-verify.md:52 · method · "Order: unit items first, then integration, then e2e and regression runs, then captures" prescribes an order in the open field with no reason · a default with its reason (cheap failures first), or drop · confirmed · new
- F28 · playbooks/_shared/ac-verify.md:53 · duplicate · "every browser run is headless … ([R-OPS-03]) … Headed only when the owner asked to watch" restates the always-loaded R-OPS-03 · cite R-OPS-03 only · confirmed · new
- F29 · playbooks/_shared/items.md:10 · duplicate · "Design items" paragraph restates P-DESIGN (R-PROOF-01) and design-parity.md:5 ("values … spacing, size, colour, radius, type … A screenshot covers structure and order only") · one line: each touched screen and drawn state is an item, proved per design-parity.md · confirmed · new
- F30 · playbooks/_shared/ac-verify.md:7; playbooks/_shared/design-parity.md:5 · duplicate · "The bar" paragraphs restate R-PROOF-01's P-AC / P-DESIGN wording, citing outcome-contract §2 rather than the always-loaded ID · cite R-PROOF-01 P-AC / P-DESIGN; keep only the tool sentence (`checks.mjs ac` / `design`) · probable · new
- F31 · playbooks/_shared/design-parity.md:25,36,43,52,58,62 · wording · stacked never across the file: "The main thread never opens … an executor never reads", "never settle it", "never leaves it", "never a raw value … never a silent approximation", "never a silent fall back", "never a defect", "never a silent skip" · state each as a fact with its reason; keep "never" only where a check refuses · probable · new

## browser-testing / run-contract (vendor names)

- F32 · playbooks/_shared/browser-testing.md:5,25,30,34,36,60,69,90,91,92; playbooks/_shared/ac-verify.md:43 · wording · vendor/framework names in Core shared text: "Playwright's own test generator", the `playwright` server, `playwright.config`, `@playwright/mcp`, "Playwright code", `playwright.config.ts`, `npx playwright trace`, "Playwright 1.59 and later", `npm run brief/session/run`, `npx tsx` · name roles (the browser tool, the e2e runner, the kit's scripts) and move tool specifics to the kit template docs or tools/browser docs · confirmed · new
- F33 · playbooks/_shared/browser-testing.md:59-64 · wording · stacked never: "Sign in by file, never typed", "never by reading its values", "never typed, read or printed", "never returns or prints a cookie" · one limit with its mechanism (the launcher refuses storage/config tools, :36) · probable · new
- F34 · playbooks/_shared/run-contract.md:15 · wording · platform name in Core text: "(`$env:EOS_CORE` in PowerShell)" · drop it or move it to a machine fact · probable · new

## estimating / exceptions / redaction / section pointers

- F35 · playbooks/_shared/estimating.md:29 · duplicate · "stop_at_min … the elapsed_min at the go-ahead answer plus 1.5 × the go-ahead estimate, rounded up" restates run-contract.md:135, while saying "as run-contract §6 says" · cite §6a only · confirmed · new
- F36 · playbooks/_shared/estimating.md:11,13,29; final-message.md:5; sheets.md:11,16; dod.md:11; hyper.md:16; exceptions.md:15; outward.md:30 · dead · "run-contract §6" cited for `stop_at_min` and the gate snapshot, which live in §6a (§6 only redirects, run-contract.md:123); estimating.md:13 "(run-contract §1)" for side-by-side runs is §1a · cite §6a / §1a · probable · new
- F37 · playbooks/_shared/exceptions.md:17; playbooks/_shared/run-contract.md:143 · duplicate · "Ask at once … never guess the value, retry it or go around it" and "a credential, an access or a decision only the owner can give" copy R-ASK-01's text beside its ID · keep the ID and the run-specific part (what, from whom, since when) · probable · new
- F38 · playbooks/_shared/redaction.md:8-14 · wording · stacked never in 7 lines: "never record a value", "never value", "never an ISO 8601 date", "never read as a person's request", "never values", "never saved", "(never values)" · say once that no value is recorded, with its mechanism (`ledger.mjs append` refuses credential-shaped values, run-contract.md:94) · probable · new

## Folder (non-.md)

- F39 · playbooks/_shared/debug.log · dead · stray browser crash log still in the folder (original AR-23: "_shared/debug.log is the same"); git-ignored, but a folder copy installs it · delete it locally · confirmed · new · NOT AT HEAD: debug.log is git-ignored and untracked (not counted)

## Counts

| Category | new | known |
|---|---|---|
| missing-piece | n/a (shared files) | n/a |
| duplicate | 14 (F1, F2, F3, F5, F13, F16, F19, F21, F23, F28, F29, F30, F35, F37) | 0 |
| method | 3 (F14, F17, F27) | 0 |
| prose-limit | 4 (F7, F9, F22, F24) | 0 |
| wording | 10 (F4, F6, F10, F11, F18, F31, F32, F33, F34, F38) | 0 |
| dead | 8 (F8, F12, F15, F20, F25, F26, F36, F39) | 0 |
| total | 39 | 0 |
