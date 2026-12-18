# Step 0: start load per playbook

Read-only measurement for plan 086 S2 and S7, taken in the worktree `C:/Projects/engineering-os-086` (branch `plan-086-skill-conformance`) at `b8a6619`; the worktree moved to `c3dd569` (S5a, `evals/` only) during the reading, which touches none of the files counted here.

## Method

- **Unit: words**, counted as `wc -w` counts them (whitespace-separated tokens). Sections are cut with `sectionOf()` of `tools/playbooks/phase.mjs` (the function the S2 meter will use): `§intro` is the text before the first `## `; `§n` is `## n.` up to the next `## `; a named section is its heading up to the next heading of its level.
- **Boundary: the first real action** is the first act after the scope line and the first progress line (S0 ends there), which is the boundary the plan's bug figure uses. For ticket-tester a second figure runs to the plan dispatch (step 4 of `p1-plan.md`).
- **Group (a), meter-visible**: reads that SKILL.md text or a Know-how line names with a start condition ("when the run starts", "before the first ledger line", "before Dedup", "before the scan"), plus a second hop through `references/phases/s0-start.md` where it says "now".
- **Group (b), triggered**: reads a tool or a start step triggers: `ledger.mjs --help` (640 words, `node tools/run-state/ledger.mjs --help`), `run-clock.md` and `estimating.md` when the scope line writes the estimate, `redaction.md` at the first capture of external text (the ticket or PR), `state.yaml` at run creation (contract §9 row), the host file before the first host call, and sections a start step names (`contract §4` at step 3, `method.md §1` when the scope is set).
- Conditional reads (`resume.md` on an open run, `merged-subject.md` on a merged subject, `run-setup.md` on several subjects, `hyper.md` on `--hyper`) are not counted. Project files (`<knowledge>`, `environment.md`, the ticket itself) are not counted.

## Word to token conversion

- The meter (`tools/doc-audit/check.mjs:112`) estimates tokens as **UTF-8 bytes / 4**. Over these file sets that is **1.49 to 1.63 tokens per word, 1.58 on average** (bug 14,145 estimated tokens for 8,891 words, ratio 1.59). Confirmed by computation.
- The plan's "6,000 tokens ≈ 4,500 words" uses 1.33 tokens per word. The two conversions disagree: at the meter's 6,000-token cap, bytes/4 means about 3,790 words, not 4,500.
- **Recommendation:** S2 counts and compares **words** (the unit of this file and of the Targets table), and reports the bytes/4 figure beside it, marked as an estimate. Use **1.6 tokens per word** for any figure converted from this file, because it is what the meter's own estimate gives on this corpus. The real tokenizer figure is not measured here (probable 1.3 to 1.5); measure it once with a token-count call before using a token cap as a target.

## Baselines

| Playbook | (a) meter-visible | (b) triggered | Start total | bytes/4 tokens | Plan baseline | Difference |
|---|---|---|---|---|---|---|
| bug-resolution | 6,199 | 2,692 | **8,891** | 14,145 | 8,891 | none (confirmed). **Superseded** by S4: 8,770 (6,114 + 2,656, `start-load.mjs`), −68 from `47bc21c` (8,838): `contract §Contents` (79) is no longer read. **Superseded** by S6: 8,733 (6,069 + 2,656), −45 from S4: the rare-condition gotcha cut to one sentence. **Superseded** by S7: 7,606 (5,999 + 1,607), −1,127 from S6: `run-clock.md` to the first waiting gate and the go-ahead's estimate (−609), `state.yaml` to a hand rewrite of `repos` or `handoff` (−476), the contract §4 kinds line to `--help` (−99 in §4, +36 in `--help`, which now names the line `state` keys), +21 the two Know-how conditions |
| feature-development | 5,100 | 2,692 | **7,792** | 12,426 | 7,792 | none. **Superseded** by S4: 7,677 (5,021 + 2,656), −89 from `47bc21c` (7,766): `contract §Contents` (79) is no longer read. **Superseded** by S6: 7,658 (5,002 + 2,656), −19 from S4: "reads the map by range" cut. **Superseded** by S7: 6,531 (4,924 + 1,607), −1,127 from S6, the same moves as bug (+21 its conditions) |
| pr-review (GitHub) | 2,486 | 5,341 | **7,827** | 12,397 | 7,796 | +31: the `contract §6a` stub, which `s0-start.md:15` cites and pr-review does not reach through §Contents. **Superseded** by S4: 7,746 (2,472 + 5,274), −33 from `47bc21c` (7,779): the stub is gone, `run-clock.md` holds §6a. **Superseded** by S7: 5,894 (2,495 + 3,399), −1,852 from S6 (7,746): host §4 Writes to the first host write (−699), `run-clock.md` to the first waiting gate (−609), `state.yaml` (−476), the contract §4 kinds line (−99), +31 the new conditions (SKILL.md, `s0-start.md`, the host intro). **Superseded** by S11b: 5,993 (2,525 + 3,468, `start-load.mjs`), +28 from `3c327f4` (5,965): `references/phases/s0-start.md` (694) gives way to `references/request-and-scope.md` (661), and the Know-how of SKILL.md names the new topic files (+61) |
| pr-review (Bitbucket) | 2,486 | 4,567 | 7,053 | n/a | n/a | host file 1,319 instead of 2,093. **Superseded** by S4: −33 as on GitHub, 7,020 (by hand from this row). **Superseded** by S7: 5,463 (by hand: the GitHub figure with host-bitbucket's intro, §1 to §3 and §5, 971, for host-github's 1,402), −1,509 from S6 (6,972). **Superseded** by S11b: 5,523 (by hand: the GitHub figure with host-bitbucket's intro, §1 to §3 and §5, 1,001, for host-github's 1,471), +28 from `3c327f4` (5,495), as on GitHub |
| ticket-tester, S0 | 3,536 | 476 | **4,012** | 6,498 | 4,012 | none. **Superseded** by S4: 4,001 (3,525 + 476), −1 from `47bc21c` (4,002). **Superseded** by S7: 3,440 (3,440 + 0), −561: `state.yaml` (−476), the contract §4 kinds line (−99), +14 SKILL.md (the run-clock condition). **Superseded** by S11a: 3,457 (3,457 + 0, `start-load.mjs`), +16 from `3358cb5` (3,441): `references/phases/s0-start.md` (367) gives way to `references/request-and-bindings.md` (345), and the Know-how of SKILL.md names the new topic files (+38) |
| ticket-tester, to the plan dispatch | 3,536 | 4,253 | **7,789** | n/a | 7,758 | +31: the `contract §6a` stub, which `SKILL.md:96` names. **Superseded** by S4: 7,755 (by hand from this row: −31 the stub, now `run-clock.md` named directly; −2 `run-clock.md`; −1 SKILL.md). **Superseded** by S7: 6,563 (by hand: S0 3,440 + `p1-plan.md` 1,124, `estimating.md` 530, `subagents.md` 1,175, contract §6 159, §8 49, Before the first sheet 86), −1,171 from S6 (7,734): `run-clock.md` to the plan sheet G-ASK (−609) and the S0 cuts. **Superseded** by S11a: 6,125 (by hand: S0 3,457 + `references/delegation.md` 669, `estimating.md` 530, `subagents.md` 1,175, contract §6 159, §8 49, Before the first sheet 86), −439 from `3358cb5` (6,564): `p1-plan.md` (1,124) gives way to `delegation.md`; the scope line and go-ahead (`references/test-plan.md` §8) are read when the plan subagent returns, after the dispatch |
| doc-audit | 3,730 | 1,976 | **5,706** | 9,195 | 5,785 | −79: doc-audit does not read `contract §Contents` (79 words), which the plan's sum holds. With `run-clock.md` (probable, below): 6,330, +545. **Superseded** by S6: 5,646 (3,691 + 1,955), −32 from S4 (5,678): the run-folder formats moved to `references/method.md` §2. **Superseded** by S7: 4,613 (3,098 + 1,515), −1,033: contract §9 to the first gate G1.1 (−520), `state.yaml` (−476), the kinds line (−99), +36 `--help`, +26 SKILL.md (the two new conditions) |
| run-audit | 2,413 | 1,965 | **4,378** | 7,128 | 4,378 | none. **Superseded** by S6: 4,353 (2,409 + 1,944), −4 from S4 (4,357): Done when states the outcome. **Superseded** by S7: 3,814 (2,310 + 1,504), −539: `state.yaml` (−476), the kinds line (−99), +36 `--help`. **Superseded** by S11c: 3,813 (2,309 + 1,504), −1: the first read cites standard §8 by its Analyse step's name, not its number |
| pr-feedback (GitHub) | 1,823 | 2,093 | **3,916** | 6,131 | 3,916 | none (Bitbucket 3,142). **Superseded** by S7: 3,248 (1,846 + 1,402; Bitbucket 2,817), −687 from S6 (3,935): host §4 Writes to the first reply, resolve or description update (−699), the carve-out cut, +12 the section condition |
| e2e-kit | 1,998 | 1,374 | **3,372** | 5,281 | 3,372 | none. **Superseded** by S6: 3,350 (3,157 + 177), −38: the architecture preamble moved to `references/architecture.md` §Where the kit lives (177, now a triggered read at Detect), the G-KIT field list to `assets/g-kit-sheet.md` (read at the sheet), the build order to one sentence |
| product | 1,644 | 1,377 | **3,021** | 4,684 | 3,021 | none. **Superseded** by S7: 1,951 (1,637 + 314), −1,052 from S6 (3,003): `product-docs.md` §5 and §6 when the stage is taken, the whole file before a document is written |
| housekeeping | 2,091 | 0 | **2,091** | 3,312 | 2,091 | none. **Superseded** by S6: 2,019, −72: the Protected and Candidates cells trimmed |
| cron | 1,597 | 0 | **1,597** | 2,450 | 1,597 | none. **Superseded** by S6: 1,368, −229: the job field spec moved to `references/job-fields.md` (read when adding a job) |
| alert-resolution | 1,487 | 0 | **1,487** | 2,252 | 1,487 | none. **Superseded** by plan 104 S4: 1,093 (1,093 + 0, `start-load.mjs`), −442 from `e47acec0` (1,535): `shared/gates.md` is no longer read at the start; its outward-action line is in SKILL.md |
| product-ticket | 1,002 | 260 | **1,262** | 1,975 | 1,262 | none (Jira 1,259). **Superseded** by S6: 1,240 (1,199 + 41), −22: Order to its validating sentence, the type definitions to `references/ticket-schema.md` §5 (41, a triggered read at intake) |
| start-work | 1,037 | 0 | **1,037** | 1,542 | 1,037 | none |
| product-html | 599 | 0 | **599** | 946 | 599 | none |

All counts confirmed by computation; which reads a run takes at the start is read from the text (probable until transcripts are read in S15).

## File sets

Paths are installed paths: `shared/` is `playbooks/_shared/`; others are under the playbook folder. Shared sections used below: run-contract §intro 78, §Contents 79, §1 489, §2 198, §4 808, §6 159, §6a 31, Before the first sheet 86, §8 49, §9 520; run-records §4b 762; estimating 551 (intro 83, §1 52, §2 366, §3 50); run-clock 624; redaction 401; state.yaml 476; subagents 1,152; gates 422; host-github 2,093 (intro 185, §1 168, §2 456, §3 446, §4 699, §5 139); host-bitbucket 1,319 (§4 356).

### bug-resolution, 8,891
- (a) 6,199: `SKILL.md` 2,228; `shared/run-contract.md` §intro, §Contents, §1, §2, §4, §6, Before the first sheet, §8 = 1,946 (`SKILL.md:111`); `shared/run-records.md §4b` 762 (`:112`); `references/intake.md` 1,263 (`:114`).
- (b) 2,692: `ledger.mjs --help` 640 (`:111`, before the first ledger line); `shared/run-clock.md` 624 (`:112`, "when you write the estimate": the scope line writes it, `intake.md:21`); `shared/estimating.md` 551 (`intake.md:21`); `shared/redaction.md` 401 (contract §4, first capture: the ticket); `shared/state.yaml` 476 (contract §9 row, run creation).
- Not counted: `intake.md:32` names `shared/ac-verify.md §2` for the readiness probe, after the scope line, before the first dispatch.

### feature-development, 7,792
- (a) 5,100: `SKILL.md` 2,392; contract, the same eight parts as bug, 1,946 (`SKILL.md:97`); `shared/run-records.md §4b` 762 (`:99`).
- (b) 2,692: help 640 (`:97`); `run-clock.md` 624 (`:99`, "and when you write the estimate"); `estimating.md` 551 (`:101`); `redaction.md` 401; `state.yaml` 476.

### pr-review (GitHub), 7,827
- (a) 2,486: `SKILL.md` 1,313; `references/phases/s0-start.md` 684 (`SKILL.md:81`); contract §1 489 (`s0-start.md:5`, "now").
- (b) 5,341: contract §2 198 and §4 808 (step 3); `shared/host-github.md` 2,093 (step 4, before the first host call); `shared/redaction.md` 401 (step 4, the description); `shared/estimating.md` 551, contract §6 159, the §6a stub 31 and `shared/run-clock.md` 624 (step 6, scope line); `state.yaml` 476 (run creation).
- No text the start reads names `ledger.mjs --help`; a run that runs it adds 640 (probable).

### ticket-tester, 4,012 at S0; 7,789 to the plan dispatch
- (a) 3,536: `SKILL.md` 1,586; `references/phases/s0-start.md` 377; contract §intro 78, §1 489, §2 198, §4 808 (`SKILL.md:93` names all four at start; `s0-start.md:5` names §2 and §4 "at step 3": the contradiction S3 fixes).
- (b) 476: `state.yaml`. No help named; the intake and its redaction run in the plan subagent.
- To the plan dispatch, +3,777: `references/phases/p1-plan.md` 1,125, `shared/estimating.md` 551, `shared/subagents.md` 1,152 and the contract §6a stub 31 with `shared/run-clock.md` 624 (`SKILL.md:96`, "when you plan"); contract §6 159, §8 49, Before the first sheet 86 (`s0-start.md:5`, "when P1 starts").

### doc-audit, 5,706 (6,330 with run-clock)
- (a) 3,730: `SKILL.md` 1,429; contract §intro, §1, §2, §4, §6, §8, §9 = 2,301 (`SKILL.md:88`).
- (b) 1,976: help 640 (`:88`); `estimating.md` 551 (`:88`); `references/method.md §1` 309 (`:89`, "when you set the scope", before the scope line); `state.yaml` 476.
- Probable +624: `shared/run-clock.md`, because the §9 table doc-audit reads at start (`run-contract.md:82`) says to read it "when ... an estimate ... is written". Its own Know-how does not name it.

### run-audit, 4,378
- (a) 2,413: `SKILL.md` 1,116; contract §1 489, §4 808 (`SKILL.md:79`).
- (b) 1,965: help 640 (`:79`); `estimating.md` 551 (`:79`); `references/method.md §1` 298 (`:80`, "when you set the period and the run folder"); `state.yaml` 476. It reads neither contract §6 nor §9, so no text sends it to `run-clock.md`.

### pr-feedback, 3,916
- (a) 1,823: `SKILL.md` (no read has a start condition).
- (b) 2,093: `shared/host-<pr_host>.md` whole, "when you first read the PR" (`SKILL.md:58`). No run folder, ledger or estimate (`SKILL.md:46`).

### e2e-kit, 3,372
- (a) 1,998: `SKILL.md` 1,270; `references/modes.md` 728 (`SKILL.md:67`).
- (b) 1,374: `references/harvest.md` 994 and `references/catalog.md` 380, "before the scan" (`SKILL.md:68`). A `doctor` run that does not scan skips them (probable).

### product, 3,021
- (a) 1,644: `SKILL.md` 1,208; `references/start.md` 436 (`SKILL.md:81`).
- (b) 1,377: `references/product-docs.md` whole, "when you take the stage" (`:81`), which `start.md` §2 does at start. §5 is 148 words, §6 166, intro 88: reading §5 and §6 at start gives 1,958 (2,046 with the intro), close to the 2,050 target.

### housekeeping 2,091, cron 1,597, alert-resolution 1,487
- (a): `SKILL.md` (1,669, 1,175, 1,065) plus `shared/gates.md` 422 "when the run starts". No (b).

### product-ticket, 1,262
- (a) 1,002: `SKILL.md`.
- (b) 260: the bound tracker reference, "before Dedup" (`SKILL.md:61`): `references/tracker-clickup.md` 260 or `tracker-jira.md` 257.

### start-work 1,037, product-html 599
- `SKILL.md` only. start-work's `shared/hyper.md §5` (501) is read only with `--hyper`.

## S7: are the run-clock and estimating moves worth it?

`run-clock.md` holds the waiting-gate snapshot, the go-ahead estimate, the run's clock and `stop_at_min` (`run-clock.md:5-8`). `stop_at_min` is written by `ledger.mjs append` and set at the go-ahead (bug, feature) or stamped from the scope step line (pr-review, ticket-tester): "Never compute or write it by hand" (`run-clock.md:8`). The scope-line estimate itself needs `estimating.md` §2 and contract §6 "One estimate". So a run needs `run-clock.md` first at its first waiting gate, not at the scope line. A deferred read is read later, not skipped, in any run that reaches that gate: the move lowers the start load, not the reads of a whole run.

| Playbook | run-clock move | estimating by section |
|---|---|---|
| feature-development | **Yes, 624 words.** It is in the start only because `SKILL.md:99` adds "and when you write the estimate". Drop that clause; "before the first gate that waits (G1.9)" stays. The target of about 6,300 needs it: 7,792 − 123 (kinds line) − 79 (§Contents) − 476 (`state.yaml`) is 7,114, and −624 gives 6,490 before SKILL cuts | **No.** §2 and §3 are 416 of 551 words; skipping the intro and §1 saves 135, and §1 (sizes, size-L plan location, per-slice estimates) applies to feature |
| pr-review | **Yes, 655 words** (the 31-word stub and `run-clock.md`), if `s0-start.md:15` stops sending the run to "contract §6a": the line already says that `ledger.mjs` stamps `stop_at_min` from the scope step line. It is read before the review sheet (G3.1). The 5,750 target needs it: 7,827 − 123 − 476 − 699 (host §4) − 655 = 5,874 | **No.** 135 words at most, and §2's "several subjects" paragraph is pr-review's case |
| ticket-tester | **S0: nothing to move** (neither file is in the S0 set). **To the plan dispatch: yes, 655 words.** Move the read from "when you plan" (`SKILL.md:96`) to before the plan sheet (G-ASK, which cites the `E-G-ASK-snap` snapshot, `p1-plan.md:17`). The 6,400 target needs it: 7,789 − 123 − 476 − 655 = 6,535 | **No.** Step 7 needs §2, including its "no go-ahead (a ticket test)" sentence; at most 135 words |
| run-audit | **No.** run-audit reads neither contract §6 nor §9 and its Know-how does not name `run-clock.md`: it is not in the start set | **No.** 135 words at most; the 3,650 target is reached without it (4,378 − 123 − 476 = 3,779, and about 130 words of SKILL cuts) |
| bug-resolution (checked as well) | **Yes, 624 words**, which differs from the plan's re-baseline. `SKILL.md:112` reads `run-clock.md` "before the first gate that waits **and when you write the estimate**", and `intake.md:21` writes the estimate at the scope line, so it is read at the start. The plan's statement that the move "saves nothing" holds for the run as a whole, not for the start figure. With the move, the target is about 7,300 instead of about 7,900 | **No** (as feature) |

The plan's other targets, checked against these figures (probable, since SKILL cuts are not yet sized):
- doc-audit, about 4,550: not reachable by "contract §9 table out of the start" alone. 5,706 − 520 = 5,186; it also needs the kinds line (−123), `state.yaml` (−476) and either the estimating intro and §1 (−135) or about 100 words of SKILL cuts, which gives about 4,450.
- e2e-kit, about 3,100: the 192-word preamble move gives 3,180.
- product, about 2,050: holds (2,046 with §5, §6 and the intro).
- pr-feedback, about 3,200: holds (3,916 − 699 for host §4 = 3,217).

## After S8 (gates.md grew from 422 to 467 words)

Meter figures (words, start, `start-load.mjs`) at the S8 commit: housekeeping 2,064; cron 1,413; alert-resolution 1,532; bug-resolution 6,036 (+ triggered); e2e-kit 3,173 (+ 177 read at Detect); doc-audit 3,118. Each is within 5% of the row above it; the three light playbooks that read `gates.md` at start gained 45 words (design review of S6 to S8, finding 4).

## After S12 (housekeeping's C4 and C6 deletes through `prune.mjs`)

housekeeping 2,112 (SKILL.md 1,645 + `gates.md` 467), +48 from 2,064 at `3c327f4`, both from `start-load.mjs`: the Hard limits and Order name `prune.mjs` for C4 and C6 and its class names, and the C6 note says `scan` lists a cited folder apart. Within 5% of the S8 figure.

## After S13 (a light Finish for size S)

feature-development 4,929 (SKILL.md 2,399), +5 from 4,924 at `d19ec93`, both from `start-load.mjs`: the Finish line says `dod.md` §1 by depth, and the dod reads line says §3 is the main thread's at light depth. bug-resolution (6,036) and ticket-tester (3,457) unchanged: their edits are in files read at the go-ahead, the plan or Finish. `dod.md` is read at Finish, so no start figure moves with it.

## After S11a and S11b (ticket-tester and pr-review phase files become know-how)

`start-load.mjs` at this commit, words: ticket-tester start 3,457 (SKILL.md 1,638, `request-and-bindings.md` 345, contract §intro 78, §1 489, §2 198, §4 709), triggered reads 0; pr-review start 2,525 (SKILL.md 1,375, `request-and-scope.md` 661, contract §1 489), triggered reads 3,468 (contract §2 and §4, host-github §intro and §1 to §3 and §5, `redaction.md`, `estimating.md`, contract §6). ticket-tester is +17 from the 3,440 of S7 (the S0 set is the same files; the difference is SKILL.md's Know-how lines). The pr-review figures come from the new Know-how reads and have no row above them to compare with, so no change is claimed for it (probable). doc-audit's start set (SKILL.md, contract and run-setup parts) holds no file that S11a or S11b touched, so its meter (3,806 start, 1,515 triggered) is listed, not compared (probable).
