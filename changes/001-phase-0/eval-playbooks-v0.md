# Evaluation of the four v0 playbooks

Date 2026-11-06. Scope: `playbooks/bug-resolution`, `feature-development`, `pr-review`, `pr-feedback` (SKILL.md plus assets, as installed). Method: per playbook, three lenses: workflow fidelity and rules, cold-read executability, and a walkthrough over one real project A session. A skeptic then confirmed, downgraded, refuted or merged every finding above Low. Low findings were not checked and stand as Low. Client detail sits only in the Vault walkthrough files under `eos-vault/metrics/evals/a/`. Line numbers refer to the Core SKILL.md unless a file is named, and installed copies are offset by about 2 lines.

Severity: Critical means an outward action without the owner, a leak, data loss or a broken safety rule. High means a step that cannot run as written, or a defined step, gate or output that is missing or contradicted. Medium means two agents would do it differently. Low means wording.

## 1. Scorecard

| Playbook | Purpose clarity | Workflow fidelity | Cold-read executability | Fit to real work | Rules compliance | Verdict |
|---|---|---|---|---|---|---|
| bug-resolution | 4: trigger, scope and the two human gates are clear | 3: main loop matches; S1.1 baseline, S1.2 probe, S5.3 render check and base checks dropped | 2: about half the steps need an unwritten decision on where to write, which tool or when to stop | 3: would prevent the wrong-base PR, but stalls on authorization repro, the route-rest PR, free-text approval and secrets | 3: outward gated; G4.4 ignores the baseline, route L skips R-DEL-05, EV-02 not applied | usable with fixes |
| feature-development | 3: it routes defects away in prose but never checks the issue type; the design page still says "no v0" | 3: the main sequence is there; plan B, parity coverage, G-DOD and the R-CTX-01 handoff are missing | 2: step 6 needs the step 8 output; the AC-verify adapter, the baseline and the gate blocks are missing | 2: the walked session was a misrouted defect; worktree fetch hang, no AC waiver, blind 5xx retry | 3: R-TEST-02 broken twice (no baseline, suite rerun every round); R-DEL-04 and R-CTX-01 not enforced | usable with fixes |
| pr-review | 3: first-round purpose is clear; routes local, pr and follow-up are named but never defined | 2: three core lenses missing; refuter optional; no boundary pass across repositories; no round stop | 2: gates undefined, output files unnamed, no host procedure, follow-up cannot find the earlier round | 2: safety shape fits, but the session walked was a follow-up round, which the playbook cannot run | 3: R-OUT-01 held; R-DEL-02 1.5x stop and R-REV-01 stop missing; R-TOOL-01 only on suspicion | usable with fixes (first round, read-only, usable now) |
| pr-feedback | 4: the triage, fix or answer, re-request loop matches CR-GAP-11 | 3: the loop and both sheets are there; worktree route, G-DOD, G-SLICE and the second round missing | 2: no baseline, no next field or side-effects record, fallback review prompt does not fit | 3: skeleton fits the real run; host recipe, fix-decision items, PR description edit and group answer missing | 3: redaction misses credentials (EV-02); R-TEST-01 has no route for non-behavioural fixes | usable with fixes |

No playbook is "usable now": none has a Critical, but each has open High findings (12, 7, 3 and 6). None is "not usable": every outward action waits for an answer from the owner, item by item.

**Totals** (269 raw findings over 12 lenses; 66 merged as duplicates):

| | Critical | High | Medium | Low | Total |
|---|---|---|---|---|---|
| Confirmed | 0 | 28 | 57 | 0 | 85 |
| Downgraded (final severity) | 0 | 0 | 30 | 45 | 75 |
| Refuted | 0 | 0 | 0 | 3 | 3 |
| Low, not checked (stands) | | | | 40 | 40 |

Per playbook, confirmed/downgraded/refuted: bug-resolution 27/21/1 (12 H), feature-development 23/19/0 (7 H), pr-review 14/19/1 (3 H), pr-feedback 21/16/1 (6 H).

## 2. Per playbook

Status: C confirmed, D downgraded. "+" lists merged duplicates.

### 2.1 bug-resolution
Purpose as implemented: from a tracker ticket, reproduce the defect headed then headless, diagnose with at least two causes, stop at a go-ahead sheet, fix test-first in a worktree, verify the ACs, review, then push, PR and ticket comment item by item.

| ID | Sev | Step | Issue | Evidence | Fix |
|---|---|---|---|---|---|
| BR-WF-01 C +CR-04 W4 | High | s6, s16-18 | No step records the base-suite baseline that "failures must be in the baseline" needs | SKILL.md:47-48; design README.md:167 (S1.1 in v0) | In s6, start the full suite at the base SHA in the background, write `<run>/evidence/baseline-<sha>.txt`, record it in state.md, reuse it for the same SHA |
| BR-WF-02 C | High | P1 s8-9 | S1.2 (environment facts and health probe) is missing; the Environment-down exit records a probe that no step runs | README.md:168; SKILL.md:69; A environment.md has no probe | Add s8a: map hints to environment.md entries; run the named probe (add one to A's map); a failed probe takes the exit |
| BR-WF-04 C | High | s18 G4.4 | The pass predicate drops "suite failures ⊆ baseline", so the full suite gates nothing | SKILL.md:49 vs README.md:224, DOD-5 | Pass at 100 % met, records confirmed at HEAD, and every suite failure in the baseline |
| BR-WF-05 C +W6 | High | s13, go-ahead.md:12 | The sheet offers route L, which v0 excludes and which has no design review or plan file | README.md:30, :156; delivery.md R-DEL-05 | Remove L; add exit "contract or data-model fix: stop, report as size L"; add sheet field "safety net touched: yes/no" |
| BR-WF-08 C +CR-13 | High | s3, s14-15, s21 | A second repository with recipe or cmd bindings cannot run "workspace skill" or "test skill"; s3 lists 5 of 10 keys | SKILL.md:11,23,45-46; project.yaml:21-26 | s3 reads every binding per repository; skill → invoke, recipe → run the named map section, cmd → run it |
| BR-WF-09 C | High | s20 S5.3 | No render check against empty fields, placeholders or "undefined" in bodies | SKILL.md:54; README.md:232; trace.md:13 | Scan each body for `{ } undefined null NaN` and empty labels; a hit blocks the sheet; record it as an inspection record |
| BR-WF-17 C +W3 | High | s14, s21 | Base checks against the recorded wrong-base incident are missing | SKILL.md:45,55; README.md:198,234 | s14: fix base equals origin/<pr_base>; s21: read the PR back and print destination, source, parent SHA; on a mismatch, stop |
| BR-CR-03 C +WF-16 W10 | High | s6, s14 | Worktree lifecycle contradicts itself: s6 uses a worktree that no step creates | SKILL.md:26,45; project.yaml:22-23 | Investigate read-only in the main checkout; create a detached worktree only for a repro; the fix branch at s14 in the repository the attribution names; check the tree is clean |
| BR-CR-05 C | High | s15 | The bound test skill is built for after development: own approval, 3 retries of red tests, a runner that hangs | A test skill SKILL.md:4,119,146,164; environment.md:43 | Use the skill only for style and placement; skip its approval and retries; run with `test_cmd.<repo>` |
| BR-CR-07 C | High | s10-11 | The static-diagnosis exit can never pass s11, which requires a confirmed cause | SKILL.md:35,39; gates-and-evidence.md:98; dry-run state.md:16,21 | A survivor is the one cause not refuted; it is confirmed only with a repro or test, else probable; define a round |
| W2 C +CR-06 | High | s21 route rest | EP-pr does not exist and pr_api has no endpoint or payload; in reality the agent improvised and hit the wrong base | SKILL.md:55; README.md:309 (X-DEP) | Write A's `extensions/bug-resolution/EP-pr.md` (endpoint, payload, destination from pr_base); until it exists, route rest stops at the ship sheet |
| W5 C | High | s4, s10, s20 | Secrets can reach evidence (only e-mail and phone are redacted; a 5-line network excerpt is allowed) and exploit detail reaches PR and ticket | SKILL.md:24,35; ship.md:14,19; EV-02 | Redact secrets at capture, store counts and shapes only; security route: no exploit detail in bodies, and the owner names who sees it |
| BR-WF-10 C | Medium | s13 S2.7 | No self-critique of the fix options | README.md:196; P21 | Answer the three S2.7 questions per option in plan.md |
| BR-WF-11 C +CR-20 | Medium | s13, s18 | Answers are not recorded per item; an open item 4 leaves s18 with no AC set | go-ahead.md:15,18; GT-04 | Record answers verbatim; make item 4 required or default it to "A as listed"; define the B continuation |
| BR-WF-12 C | Medium | s16-17 | Related-check and rerun failures have no on-fail target | SKILL.md:47-48; README.md:215,221 | On a fail, return to s15; after 2 returns, stop and report |
| BR-WF-13 C | Medium | s9-10 | "Not reproduced" can be declared on a guessed identity or flag | SKILL.md:35; README.md:184 | Before "not reproduced", confirm every input that was a default and rerun once |
| BR-WF-14 C +W14 | Medium | s12 | Attribution says only "from evidence" | SKILL.md:40; README.md:193 | Introducing commit from the history of the affected lines, labelled probable; layer from the captured response |
| BR-WF-15 C +CR-19 | Medium | s11 | The log-source rule contradicts A's map | SKILL.md:39 vs environment.md:56 | Pick one rule and align environment.md |
| BR-WF-19 C | Medium | s22 | Report lacks Affected components, Risks and Learnings; G-LEARN content absent | SKILL.md:59; README.md:275,277 | Add the sections and assets/report.md; list gate failures and exits as feedback candidates |
| BR-WF-20 C +CR-27 | Medium | progress line | Format differs from the standard; no spend fallback | progress-line.md:6 vs gates-and-evidence.md:54-56 | Use the standard line with a ticket prefix; elapsed minutes, labelled |
| BR-WF-21 C | Medium | s9, s20-21 | Screenshots and video go to the Vault | SKILL.md:34; README.md:235,310 | Media in the git-ignored repro folder; one upload item each; delete after the upload is confirmed |
| BR-WF-22 C | Medium | s18 | No parity rule for a visual bug; ac_verify is never read | SKILL.md:24,49; README.md:223 | A parity row labelled probable when a frame is linked |
| BR-CR-12 C | Medium | s4 | The closed keep-list drops the custom field where A keeps contracts | SKILL.md:24; conventions.md:8 | Read the conventions "Ticket anatomy" first and keep every field it names |
| BR-CR-18 C +W8 | Medium | s9, s17 | No target environment and no N for the repro and the rerun | SKILL.md:34,48; README.md:221; environment.md:68-75 | Repro on TEST or local at base; rerun on a local build at HEAD (the A-BFF recipe for a service); N = max(3, k); stop by PID |
| BR-CR-22 C | Medium | s16 | "Lint, type check when bound": A binds neither, and the likely default is forbidden | project.yaml:31; conventions.md:41-42 | Name the conventions "Local toolchain" lines as the commands |
| W7 C | Medium | s13 | No rule for a free-text go-ahead answer | SKILL.md:41; GT-04 | Map it to numbers, echo it back with "not included"; unmapped items stay open |
| W9 C | Medium | s9-10 | No rule for a credential the owner pastes in chat | environment.md:14; SKILL.md:34 | Say once; process env for the run only; never in a file or in state.md |
| BR-WF-03 D +CR-16 | Medium | s5, assets/ | The state template promised in assets/ is absent, with no anchor for "confirmed at HEAD" | README.md:17; SKILL.md:25 | Add assets/state.md from run-state.md.tmpl, with Answers and an anchor commit per evidence path |
| BR-WF-06 D +CR-09 W11 | Medium | s1 | "Today's text" is an untestable condition | SKILL.md:21 | Remove it (OD-10 answered yes) or quote the sentence to test for |
| BR-WF-07 D +CR-21 | Medium | s15, P1-P2 | Stop point and slice-end stop undefined; no estimate check during investigation | SKILL.md:46 | stop_at_min = 1.5 × the approved estimate, checked at each progress print and at each slice end |
| BR-CR-01 D | Medium | s7-22 | Most artifact paths are bare names | SKILL.md:32-59 | One line: every path is relative to `<run>` |
| BR-CR-08 D | Medium | s1 | Scope line printed before the ticket is read | SKILL.md:21 vs :24 | Print it after intake (S0.2 then S0.3) |
| BR-CR-10 D | Medium | s9 | No allowed location for a backend repro | project.yaml:30; bindings.md:13 | Per-repository repro dir, or `<run>/evidence/` until s15 |
| W1 D | Medium | s9 | No rule for when an authorization bug needs a live probe with two identities | SKILL.md:34; environment.md:87,95 | Offline resolver test without the permission by default; live probe only where the overlay enables it |

Low (downgraded): BR-WF-18 s19 review mode and 40-vs-15 line limit open (EP-review.md:3,23), pick a read-only subagent. BR-WF-23 R-TOOL-01, R-OPS-02 uncited (SKILL.md:47-48), cite them. BR-WF-24 one ship item for all repositories (ship.md:10), one item per repository. BR-CR-11 intake written before the run folder exists (SKILL.md:24-25), swap the steps. BR-CR-14 Vault paths not marked (SKILL.md:23,55), write `<Vault>/projects/...`. BR-CR-15 printed scope omits repositories (which-lite.mjs:82), scope = Vault paths + repos.*.paths. BR-CR-17 G1.7 record file unnamed, `<run>/evidence/G1.7.md`. BR-CR-23 commit format map not named (conventions.md:13-14), name it. BR-CR-24 G5.4 has no pass line (SKILL.md:53-55), add one. BR-CR-25 "steps 2 to 8" and "2 repositories" ambiguous (SKILL.md:23,30), "2 to 12" and "2 or more". BR-CR-26 learnings store and handoff file unnamed (SKILL.md:32,40), name the paths. W12 attachments unreadable (SKILL.md:24), default "ask for the numbers in text". W13 a PR requested earlier is asked again (core.md R-OUT-01), pre-fill A. W15 no sheet row for a second defect (go-ahead.md), add "Other findings". Refuted: 1. Low, not checked: BR-WF-25 to 28, BR-CR-28 to 30, W16 to 18.

### 2.2 feature-development
Purpose as implemented: from a feature ticket and an optional frame, map impact and reuse, number ACs and state rows, get one go-ahead, build test-first per slice, verify the ACs in the browser, review, ship item by item.

| ID | Sev | Step | Issue | Evidence | Fix |
|---|---|---|---|---|---|
| FD-01 C +CR-05 F2 | High | s6 vs s8 | Worktrees per repository "the impact map touches" are made two steps before the map exists | SKILL.md:28 vs :35 | s6 makes only the repository the session opened in; s8 adds the others after the map |
| FD-02 C | High | P2-P4 plan B | "One PR per slice" (sheet 3B) has no Verify, Review and Ship per slice | go-ahead.md:17; README.md:20; gaps.md:23 | P2 header: 3A repeats P2, 3B repeats P2-P4 with a `-S<n>` suffix on evidence and ship files |
| FD-04 C | High | s15 G3.4 | No design-parity coverage, yet the ship sheet prints parity n/n | ship.md:5; README.md:38 | Every inventory row maps to a matrix row or to a deviation decided at item 5; 100 % to pass |
| FD-05 C +CR-03 F4 | High | s13, s16 | Baseline never recorded; no full-suite command for the front end | SKILL.md:43,49; project.yaml:31; R-TEST-02 | Baseline step before s12; a `full_suite` binding per repository |
| FD-07 C +CR-19 | High | s20 | No DoD items and no G-DOD, yet a "DoD status" is reported | SKILL.md:59; ship.md:6; README standard :29 | DOD-1 to DOD-5 plus a G-DOD check of H-1 to H-5 before report.md |
| FD-09 C | High | route L, whole run | R-CTX-01 cited but not enforced: no phase boundary, no Handoff block | SKILL.md:37; definition-of-done.md:41 | Exit: near 150k tokens or at a phase end on L, write a Handoff block to state.md and stop |
| FD-CR-02 C | High | s15 | A's AC-verify skill needs inputs no step writes and returns other verdicts | SKILL.md:48; project.yaml:27; that skill's SKILL.md:30-37 | Adapter: write its two input files, map "met" to probable code evidence; or drop the binding from AC-V |
| FD-14 C +CR-09 | Medium | s1 | Route, estimate and defaults printed before intake; S and M undefined | SKILL.md:23; README.md:9 | Print "scoping" at s1, full line after s4; copy the S/M/L criteria |
| FD-16 C | Medium | s6, s11 | The branch is cut twice through the same binding; no name default, no stale-base rule | SKILL.md:28,41; conventions.md:61 | s6 makes the branch; s11 checks it is based on the latest pr_base; behind means ask |
| FD-17 C | Medium | s15 | No environment, served-SHA check or headless default for AC-V | SKILL.md:48; environment.md:49-50 | Local stack at HEAD, record the served SHA, headless unless the owner watches |
| FD-18 C +F5 | Medium | s15 loop | No outcome after the second return | SKILL.md:48; branching-and-exceptions.md:75 | X-REPEAT with options (waive as probable, defer, re-plan); `acv_returns:` counter |
| FD-19 C +CR-15 | Medium | s17 | Review mode, combined diff, worse-round and 5/5 exit unstated | SKILL.md:53; delivery.md:8 | Read-only reviewer subagent, combined diff, stop and ask on a worse round or at 5/5 |
| FD-20 C +CR-16 | Medium | s19 | One ship item covers every repository | ship.md:12; deploy order conventions.md:83 | One item per repository, producer first; the ticket comment separate |
| FD-21 C +CR-04 | Medium | all gates | No gate blocks, no Gates rows, no verbatim answers | SKILL.md:27,37,44; GT-04, GT-07 | Name G1.9, G-SLICE, G3.4, G4.4; one row per evaluation |
| FD-22 C +CR-10 | Medium | s7, Exits | "Continue on the default" conflicts with X-INFO; extra frame question before the sheet | SKILL.md:34,68 | Before the go-ahead, defaults go on the sheet; after it, X-INFO |
| FD-23 C +CR-18 F11 | Medium | progress line | Own format; spend source undefined, so 1.5x is not reproducible | SKILL.md:64; gates-and-evidence.md:54 | Standard line; elapsed minutes fallback |
| FD-CR-07 C | Medium | s4-20 | Artifacts have no folder; "Intake to run intake.md" garbled; the AC list has no file | SKILL.md:26-59 | Everything under `<run>`; ACs in `acceptance.md` |
| FD-CR-08 C | Medium | s5 | No `next:`, no template, no folder naming for re-entry | SKILL.md:27; run-state.md.tmpl:2 | Use the template; `<date>-feature-development-<key>`; glob on re-entry |
| FD-CR-12 C | Medium | s12, s14 | "Stop point" and "1.5 times the estimate" undefined | SKILL.md:42,44 | stop_at_min recorded at the go-ahead |
| FD-CR-13 C | Medium | s13 | Lint and type check not pointed to A's traps | conventions.md:41-42,99 | Name the conventions lines; never a lint with --fix |
| FD-CR-14 C | Medium | s10 route L | Design review has no output or pass; changes/NNN undefined | SKILL.md:37 | `design-review.md` with producer and consumer rows; NNN = highest + 1 in the producer repository |
| FD-CR-17 C | Medium | s20 | "Remove none" vs "remove throwaway"; no PIDs recorded | SKILL.md:28,59 | Define throwaway; ticket worktrees stay; record PIDs in state.md |
| F7 C | Medium | s9 | No rule for a ticket with no ACs | SKILL.md:36 | Derive from Expected Result, mark "derived", item 4 required |
| FD-03 D +CR-11 | Medium | s9, s15 | "manual" proof undefined | SKILL.md:36,48; gates-and-evidence.md:97-99 | manual = a browser run the agent drives; an owner check stays probable |
| FD-06 D | Medium | s17 | The full suite reruns every review round | SKILL.md:49,53; delivery.md:13 | Full suite once after the last round; s17 reruns s13 and s15 only |
| FD-10 D | Medium | s15 | How flag-off and no-permission states are set is unsaid | SKILL.md:36,48; environment.md:36 | Test doubles or listed identities; any flag, role or tenant change is a sheet item [R-SAFE-01] |
| FD-11 D | Medium | s12 | R-DEL-04 not cited where a flag is added | definition-of-done.md:37 | Cite it; the rollback reason goes in plan.md |
| FD-12 D | Medium | last slice | EP-docs and R-DEL-06 absent | README.md:29,43 | Item for today vs proposed; docs step in the last slice |
| FD-13 D | Medium | s10 | No self-critique of the plan (P21) | README.md:44 | One critique pass before printing |
| FD-CR-01 D | Medium | s2 | Printed scope excludes the repository | which-lite.mjs:82 | Scope = Vault paths + repos.*.paths + ticket worktrees |
| F1 D | Medium | s4 | No route check for a defect | SKILL.md:4 | Bug type or wrong existing behaviour: hand over to bug-resolution unless the owner says otherwise |
| F3 D | Medium | s6, s11 | No timeout, offline fallback or staleness limit on the worktree fetch | SKILL.md:69 | Fetch 60 s, fallback to the local ref with its age, ask over 24 h |
| F6 D | Medium | s19 | No rule after a non-2xx on PR creation | SKILL.md:69 | List PRs by source branch before any retry of a create |

Low (downgraded): FD-08 OD-10 sentence asymmetric with bug-resolution, align both. FD-15 "read-only" wording (SKILL.md:23), "no tracked-file change". FD-24 slice stop on one-slice routes (SKILL.md:44), keep it but define S. FD-CR-06 relative rule and design paths (SKILL.md:21), `$EOS_CORE/rules/`. F8 screenshot of current behaviour (SKILL.md:34), list it in intake. F9 no light S sheet (go-ahead.md:22), optional. F10 environment red vs behaviour red (SKILL.md:42), preflight one existing test. F12 tracker connector down (SKILL.md:26), ask to paste within 60 s. F13 unrequested additions (SKILL.md:42), diff vs approved files at slice end. Refuted: 0. Low, not checked: FD-25 to 27, FD-CR-20 to 22, F14, F15.

### 2.3 pr-review
Purpose as implemented: review a teammate's PR read-only from a local diff at two SHAs, try to refute each finding, draft English comments into a review sheet, post only items the owner answers, re-read what the host stored.

| ID | Sev | Step | Issue | Evidence | Fix |
|---|---|---|---|---|---|
| F4 C +CR-04 | High | s15 | No host procedure for posting (inline anchor, summary, approve, request changes, re-read); the Core host reference is absent | SKILL.md:51; README.md:38 | Write `references/host-<name>.md` with endpoints, payloads and the traps; Load it at s4 and s15 |
| F7 C +F16 CR-03 CR-12 W1 W4 | High | s4, s5, s14 | Follow-up cannot find the earlier round (folder by date), and findings have no fingerprint, N rule or round stop | SKILL.md:31,32,47; gaps.md:19 | Key by PR: `runs/<id>/pr-<repo>-<n>/round-<N>/`; fingerprint field; N = chain length; stop at 5/5 or a worse round |
| F10 C +CR-02 | High | P3, P4, s17 | G3.1 and G4.1 are labels; no Gates table, answer record or G-DOD | SKILL.md:43,49; GT-04, GT-07; PB-DOD-27 | Gate blocks (G3.1 evidence: sheet, render check, refutation lines; G4.1 human per item); state.md from the template; G-DOD |
| F12 C | Medium | s1, Roles | G-SCOPE omitted without the Roles statement; no out-of-scope in the scope line | SKILL.md:23,45; gates-and-evidence.md:47 | Roles line: no edits; only the read-only refuter is dispatched |
| F13 C +CR-14 | Medium | s7, s12 | When to run tests is circular | SKILL.md:34,45 | Worktree plus related tests when a Critical or High depends on runtime, or the diff changes a test |
| F15 C +CR-17 | Medium | s13 | "Blocking question" undefined; one case has no verdict | SKILL.md:46 | Blocking = an answer that could raise severity to High; any open one → comment only |
| F18 C +CR-20 | Medium | s17 | The removal recipe needs e2e archive and the owner's yes, not mentioned | conventions.md:69 | Exempt detached review worktrees, or make removal a sheet item |
| F19 C +CR-09 | Medium | s4 | "route" recorded but never defined | SKILL.md:31; README.md:9 | Routes pr and follow-up; local served by the EP-review steps |
| F20 C +CR-23 W5 | Medium | Exits | 30-file exit vague, misapplies R-DEL-01, and ignores a full-pass request | SKILL.md:67 | Over 30 non-generated own files, layer order, "Not reviewed" line; the owner's full-pass request overrides |
| PRR-CR-08 C | Medium | s4-14 | Findings, bodies, change map and evidence files unnamed | SKILL.md:41,47; review-sheet.md:11 | Fixed layout: change-map.md, findings.md, sheet.md, bodies/, evidence/ |
| PRR-CR-10 C | Medium | s4 | Branch input has no PR lookup; a patch file has no path | SKILL.md:4,31,66 | List PRs by source branch; a patch-file mode where every finding is probable and has no anchors |
| PRR-CR-15 C +W7 | Medium | s8 | No branch for an absent or failing tracker | SKILL.md:5,35 | Retry once, then paste or "AC not verified" under Not reviewed |
| PRR-CR-16 C | Medium | s10 | "Safety net raised to the owner" in no defined form | SKILL.md:40 | Facts line plus a finding of High or above when the net is weakened |
| W9 C | Medium | s7 | test_cmd has no apps/ form; CI flags and tsc baseline unmentioned | project.yaml:31; environment.md:44; conventions.md:42 | apps/ form, typecheck binding, CI env flags from the map |
| F1 D | Medium | s10 | Architecture, code-quality and performance lenses missing, but listed in findings.md | SKILL.md:40; findings.md:6; README.md:32 | Add the passes, or record the deferral and fix the enum |
| F2 D +CR-18 | Medium | s12 | Independent refuter is optional; no "unclear", no "by:" | SKILL.md:45; README.md:17,23 | Dispatch it for every Critical and probable High; record by: and the outcome |
| F3 D +W8 | Medium | s15 | Forbids the condition stated in the session that the design and GT-03 allow | SKILL.md:51; README.md:40 | A stated condition pre-fills the answers; the sheet still decides; align the design line |
| F5 D | Medium | s15 | Re-read mismatch has no on-fail | SKILL.md:51; GT-06 | Stop, show stored vs intended, offer edit or delete as a new item |
| F6 D +CR-05 | Medium | several PRs | No boundary pass for paired PRs across repositories | SKILL.md:27; lenses.md:39 | Group by ticket key; one boundary note per folder |
| F8 D +F17 CR-13 | Medium | s6 | Integrity check has no pass value; the proxy is used only on suspicion | SKILL.md:33; conventions.md:40 | Always the passthrough; `diff --git` count = numstat lines |
| F9 D | Medium | s9 | Caller search reads the shared tree at the wrong commit | SKILL.md:34,39 | `git grep <head>` or the detached worktree; SHA on each evidence line |
| F11 D | Medium | Exits | No 1.5x estimate stop | delivery.md R-DEL-02 | X-BUDGET exit |
| W3 D +W2 | Medium | s4, s13 | Existing comments, approvals, build status and dependency PR are not read | SKILL.md:31,50 | P1 step "existing review state"; verdict "already approved, no change"; merge-order line |

Low (downgraded): F14 +CR-21 progress-line format (SKILL.md:61), the standard line. F21 owner as author detection (SKILL.md:46), compare account ids. PRR-CR-06 which-lite output description (SKILL.md:24), mention `repo:`. PRR-CR-07 relative registry path (SKILL.md:27), derive from scope. PRR-CR-11 which checkout to fetch into (project.yaml:6-7), first glob-free path. PRR-CR-19 B-answer handling (SKILL.md:51), re-render and show. PRR-CR-22 missing-value wording (SKILL.md:25,65), one rule. W6 sequential review only (SKILL.md:27), allow parallel read-only reviewers. W10 relation to the team reviewer agent, one sentence. W11 origin count overstated (SKILL.md:10), reclassify. Refuted: 1 (PRR-CR-01, rules do load through ~/.claude/CLAUDE.md). Low, not checked: F22 to 24, PRR-CR-24 to 29, W12.

### 2.4 pr-feedback
Purpose as implemented: on the owner's own PR, triage each review thread as fix, answer or out of scope, fix test-first in the PR's worktree, verify, review, then push, reply, resolve and re-request item by item.

| ID | Sev | Step | Issue | Evidence | Fix |
|---|---|---|---|---|---|
| PF-WF-01 C +PF-04 | High | s7 | Both workspace routes create a new branch, so the PR's existing branch cannot be checked out; no fetch | SKILL.md:29; conventions.md:61; A worktree script :60-68 | Existing-branch recipe: fetch, `git worktree add <path> <source>`, junction; fetch before comparing HEAD |
| PF-WF-09 C +PF-02 PF-20 W7 | High | s12 G2.1 | Gate passes on a baseline that is never recorded; lint and type check unbound for A | SKILL.md:46,48; project.yaml:13-31; conventions.md:41-42 | Baseline at the PR head SHA before s10; lint and type check from conventions, run before G2.1 |
| PF-05 C +PF-16 | High | s6, s16 | No `next:` and no side-effects record, so a resume can push or post twice | SKILL.md:28; run-state.md.tmpl; writing-steps.md:27 | Template state.md; one Side effects row per push, reply or resolve with the host id; skip rows on re-entry |
| PF-06 C | High | s5 | Redaction misses credentials in third-party comments | SKILL.md:27; EV-02 | Redact token, key and password patterns plus e-mail and phone; capture to `<run>/evidence/comments.json` |
| W2 C | High | s9 G1.1 | The sheet cannot carry how-to-fix decisions with options, cost and recommendation | feedback-sheet.md:14-22; GT-04 | Block "Decisions inside a fix": numbered items, 2-3 options each, answered by number and letter |
| W3 C | High | s16 | Editing the PR description is missing from the outward list; no group answer | SKILL.md:53; replies.md:15-17 | Gated item "update PR description" with a draft; a group line "2.* A as drafted" |
| PF-WF-05 C +PF-01 | Medium | gates | G1.1-G3.1 have no blocks; G3.1 has no pass | SKILL.md:40,48,50; GT-06/07 | One-line block each; Gates row per evaluation |
| PF-WF-06 C +PF-11 | Medium | progress line, s1 | Own format; "route" undefined | SKILL.md:23,62 | Standard line with PR prefix; drop "route" |
| PF-WF-07 C +PF-08 | Medium | s14 | Fallback review prompt reviews the whole PR and wants ACs | EP-review.md:3,10-12,27 | Diff = intake head..HEAD; inputs = comment table and fix list; or A's own EP-review |
| PF-WF-10 C +PF-21 W6 | Medium | s13 | e2e rerun: no environment, no N, wrong archive path, not in G2.1 | SKILL.md:47; conventions.md:69,74; environment.md:23 | Local at HEAD before push; N = 3; search PR tree, repro dir, Vault runs, archive; G2.1 records the result |
| PF-WF-11 C +PF-03 | Medium | s8, s10 | Test-first impossible for style or rename fixes | SKILL.md:36,44 | fix-defect (test first) vs fix-change (checks plus diff), labelled on the sheet |
| PF-WF-12 C | Medium | s16 | The re-request body and B-edited replies are posted unseen | replies.md:19; SKILL.md:53 | Draft the re-request; on B, show the final body and wait for yes |
| PF-18 C +WF-13 | Medium | s9 | No proposed-reply column; C and B continuations undefined | SKILL.md:40; feedback-sheet.md:6-7,15-16 | Add the column; C → report and Finish; B → reprint changed items |
| PF-WF-14 C | Medium | s6 | The second review round has no rule | SKILL.md:28; gaps.md:19 | New run with `previous:`; triage only comments since the last replies |
| PF-WF-15 C | Medium | s7, s15 | No default for a moved or conflicting destination | SKILL.md:29,45,52 | Ask, proposing a merge commit (no rebase or force), rerun s12-s13, its own item |
| PF-22 C | Medium | s15 | "Reopens triage" mechanics undefined | SKILL.md:52 | New comment → item marked new; a new fix needs its own go-ahead item |
| PF-13 C | Medium | s3-4 | Repository key not chosen from the PR; URL and auth not built | project.yaml:17-31; which-lite.mjs:58-61 | Key = repo whose remote matches the PR; URL from pr_api.base; env vars expanded, never printed |
| W4 C +PF-15 | Medium | s5 | No pagination, deleted-comment, bot-account or summary-comment rules | SKILL.md:27; conventions.md:17 | Follow next; skip deleted; list bot accounts in A's registry; skip ledger comments |
| PF-17 C | Medium | s8 | "Out of scope" has no test; no slot for a safety-net question | SKILL.md:38,69 | Out of scope = files outside the PR diff, restructuring, or over N min; a fourth value "owner question" |
| W5 C | Medium | s8 | Ticket ACs are not an evidence source | SKILL.md:37; conventions.md:9 | Read the ACs read-only through the tracker binding |
| W8 C | Medium | s10 | A's test skill demands its own approval | project.yaml:25; that skill's SKILL.md:119 | The sheet answer listing the test per fix counts as that approval |
| PF-WF-02 D | Medium | s16 | "Fixed in SHA" reply can go out when the push is answered no | SKILL.md:53; replies.md:9,14 | Fix replies only after the push is confirmed on the remote; else to Next |
| PF-WF-03 D | Medium | s10-14 | Sheet offers slices, no slice-end stop | feedback-sheet.md:16; SKILL.md:62 | Single slice by rule, or G-SLICE after each fix group |
| PF-WF-04 D +PF-07 | Medium | s17 | No DoD or G-DOD; claims carry no evidence IDs | SKILL.md:57; gates-and-evidence.md:43-49 | Short DoD list plus a G-DOD check |
| W1 D | Medium | s5, s16 | Host traps for list, reply and resolve live only in private memory | SKILL.md:26-27,53; gaps.md:18 | Host reference in Core, cited at s4, s5 and s16 |

Low (downgraded): PF-10 estimate before reading (SKILL.md:23), "estimate after triage". PF-WF-08 CR-GAP-11 status stale (gaps.md:25), resolved-by. PF-WF-16 counterpart PR redirect, one line. PF-WF-17 no evals/failure-modes.md, add 3 origin rows. PF-09 run-folder prefix (SKILL.md:40,52,57), `<run>/`. PF-12 PowerShell `$EOS_CORE` (SKILL.md:24), both forms. PF-14 branch to PR (SKILL.md:26), list by source. PF-23 "the probe" undefined (SKILL.md:70), define. PF-24 PIDs and report template (SKILL.md:57), record PIDs. W9 author vs owner check (SKILL.md:26), compare ids. W10 "flag" widens the safety-net exit (SKILL.md:69), cite R-SAFE-01 only. W11 never-pushed backup branch (SKILL.md:29), allow it. Refuted: 1 (PF-19). Low, not checked: PF-WF-18 to 22, PF-25 to 29, W12, W13.

## 3. Cross-cutting problems (one fix each)

| # | Problem | Playbooks | One fix |
|---|---|---|---|
| X1 | Baseline used, never recorded; lint, type check and full suite unbound | all 4 | One "Baseline" step text, the same in each: base SHA, related checks plus full suite in the background, `<run>/evidence/baseline-<repo>-<sha>.txt`, recorded in state.md; add `lint_cmd`, `typecheck_cmd`, `full_suite` per repository to A's project.yaml |
| X2 | Run state hand-rolled: no `next:`, Gates, Answers, Side effects; folder by date, no re-entry lookup | all 4 | Every playbook builds state.md from `templates/run-state.md.tmpl`; folder `<date>-<playbook>-<subject>` (pr-review: by PR); re-entry globs the subject |
| X3 | Gates are labels: no type, pass, on-fail, record; no G-DOD or G-LEARN content | all 4 | One-line gate block per gate plus a Finish G-DOD (H-1..H-5) and G-LEARN list, in a shared format |
| X4 | Artifact paths bare or relative to Core or the Vault, unresolved from the client checkout | all 4 | One S0 sentence: `<Vault>` = parent of the first scope line, `<run>` = the run folder, every artifact under `<run>`; `$EOS_CORE/...` for Core |
| X5 | Progress line differs from the standard; spend source undefined, so 1.5x is not reproducible | all 4 | Cite gates-and-evidence.md §3 verbatim with a subject prefix; elapsed minutes labelled; stop_at_min recorded at the go-ahead |
| X6 | PR-host procedures missing (create, post, reply, resolve, read-back, non-2xx) | bug, review, feedback, feature | One Core `references/host-<name>.md` plus A's `EP-pr.md`; every create is read back and never retried before a list by branch |
| X7 | Bindings named as "skill" while A binds per repository with recipe or cmd; repository key not chosen | bug, feature, feedback | One binding-resolution rule in each S0: repository key from the PR remote or the impact map; skill → invoke, recipe → named map section, cmd → run |
| X8 | Team-skill contracts do not fit (test skill, AC-verify skill, worktree skill) | bug, feature, feedback | Adapters in A's extensions (not in the playbooks): what to pass, which of the skill's own gates to skip, how to map its verdicts |
| X9 | Review mode, combined diff, worse-round and 5/5 stop unstated | all 4 | One sentence: read-only reviewer subagent briefed by EP-review over the combined diff; stop and ask on a worse round or open Critical/High at 5/5 |
| X10 | Missing-information rule inconsistent (ask and wait vs continue on default vs X-INFO) | all 4 | Before the go-ahead: defaults only on the sheet; after it: X-INFO |
| X11 | Redaction covers e-mail and phone only | bug, feedback | EV-02 at capture: tokens, keys, passwords, e-mail, phone; counts and shapes for network excerpts |
| X12 | Outward items bundled (all repositories in one item, no group answer, unseen bodies) | all 4 | One item per repository, an explicit group line, and every final body shown before its yes |
| X13 | Vague criteria: "smallest", "cheapest", "only when real", "about 30", "stop point", "throwaway", "when bound" | all 4 | A short glossary in the playbook standard, cited by ID from each playbook |

## 4. Fix plan (Critical none; Highs first)

"Usable now" = no open High, and no Medium left on a gate or an outward step. Each delivery ends with the playbook contract tests and a resync of the installed copies. No delivery touches a safety net. Each fix lands as the smallest edit in the current structure.

| Delivery | Content | Closes | Files | Est. min |
|---|---|---|---|---|
| D1 Shared run contract | X1 baseline step, X2 state template and re-entry, X3 gate blocks + G-DOD, X4 path sentence, X5 progress line, in all four SKILL.md + assets/state.md | High: BR-WF-01, BR-WF-04, FD-05, FD-07, F10, PF-05, PF-WF-09 (baseline half); about 20 Medium | ~12 | 120 |
| D2 PR host and A bindings | X6 host reference + A EP-pr.md; X7 binding rule; X8 adapters; A project.yaml (lint, typecheck, full_suite, repro per repository); A conventions (existing-branch recipe, PR-host section); environment.md probe | High: W2 (bug), BR-WF-08, BR-WF-17, BR-CR-05, FD-CR-02, F4, PF-WF-01, PF-WF-09 (lint half); Medium W1 (feedback) | ~10 | 120 |
| D3 bug-resolution Highs | S1.2 env step, route L exit, render check, worktree lifecycle, probable path for static diagnosis, security route and redaction (X11) | BR-WF-02, BR-WF-05, BR-WF-09, BR-CR-03, BR-CR-07, W5 | 4 | 90 |
| D4 feature-development Highs | step-6 order, plan B loop, parity coverage, R-CTX-01 handoff exit | FD-01, FD-02, FD-04, FD-09 | 4 | 75 |
| D5 pr-review High + outward Mediums | PR-keyed rounds, fingerprint, N, round stop; existing review state; refuter trigger; stated condition; re-read on-fail | F7; Medium W3, F2, F3, F5 | 4 | 90 |
| D6 pr-feedback Highs + outward Mediums | credential redaction, fix-decision block, PR description item and group answer, push-before-fix-reply, re-request draft | PF-06, W2, W3; Medium PF-WF-02, PF-WF-12, PF-18 | 4 | 60 |
| D7 Medium sweep: bug + feature | remaining Mediums on gates and outward steps (X9, X10, X12 for both) | ~30 Medium | ~8 | 120 |
| D8 Medium sweep: review + feedback | same for the other two | ~25 Medium | ~8 | 120 |
| D9 Lows and records | Low sweep, X13 glossary, CR-GAP-11 status, design "no v0" line, evals/failure-modes.md per playbook | 45 + 40 Low | ~14 | 90 |

D1 to D6 (555 min) close all 28 Highs. D1 to D8 (795 min) reach "usable now". D9 brings the total to 885 min. Order: D1 and D2 first, because D3 to D6 rely on their shared texts. D3 to D6 are independent of each other.

## 5. What this evaluation could not judge (needs a live field run)

- Real cost and duration of a run with these artifacts, against the scan medians, and whether the estimate and the 1.5x stop hold.
- Whether the owner accepts the go-ahead and ship sheets as the only interruptions, or answers in free text as the walkthroughs suggest.
- Behaviour of the PR host's API: inline anchors, encoding, resolve, read-back. Only one real call trace (a 500 that still created the PR) was seen.
- Headed then headless reproduction against the real test environment, and the health probe that does not exist yet.
- Value of the independent refuter (false-refute rate) and of the AC-verify adapter, both untested.
- Plan B (one PR per slice), route L across sessions, resume after compaction, and a second review round of pr-review or pr-feedback: none was walked.
- Learning-gate quality and whether its feedback candidates improve v1.
- Which global instructions a session really loads. On disk, ~/.claude/CLAUDE.md is the 135-byte import of rules/. This evaluator subagent, however, was given the pre-0.6a text in its context. Subagents may therefore still apply the old R-SCOPE-01 wording, which keeps BR-WF-06 and FD-08 relevant until a fresh session checks it.
- Each walkthrough used one session, and two sessions the scan had labelled "review" were misclassified. Fit to real work rests on small samples.
