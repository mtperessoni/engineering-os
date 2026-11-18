# Plan 058: loops that remove waits

> Load this when you work on plan 058 or need its status. The evidence is in [research.md](research.md). The design standard it adds is [`docs/standards/playbook-authoring/loops.md`](../../docs/standards/playbook-authoring/loops.md).

Size L. Status: slice 1 written and reviewed on 2026-11-18. The owner asked for the plan ("go ahead with the plan"); slices 2 to 5 wait for the owner's yes on this sheet.

## Why

The owner asked:
- how the playbooks compare with agent-loop best practice;
- which loops would make the work faster;
- whether the run artifacts suit a loop.

The research (§2 to §4) answers:

1. **Limits, progress guards and goals that a command decides are already strong.** The gaps are elsewhere:
   - one cap that misquotes its rule (G-2);
   - three loops with no cap (G-4);
   - three checks closed by their author (G-5).
2. **Time is lost in waits, not in iterations.**
   - A bug run's median active work is about 50 minutes against 81 of wall time.
   - The longest walls come after the code is done: no playbook watches CI or new comments after a push (G-1).
   - Nothing picks up tracker work before the owner does (G-6).
3. **The reproduction tail is environment and test data.** It is not the attempt loop, and a setup script would hold it (G-7).
4. **Most artifact flood is already owned by plan 056.** That includes the story written five times, which 056 took from this plan.

## Already owned elsewhere (this plan does not touch them)

| Finding | Owner |
|---|---|
| Staging line files, id files, per-check notes, foreground `process` lines, `step` lines, long `evidence` claims, ship transients, the story written five times | 056 slice 2 |
| Inbox of unpromoted lessons; R-LEARN-01 | 056 slice 3 (its D2, D3) |
| One login and one server per run; e2e budget | 057 slice 1 |
| Trimming the fix and investigation briefs | Declined by 057: below EFF-29's 10 % bar (research §4) |
| The 14 run folders with stale state | The owner: a maintenance pass in a project a session (alert-resolution or housekeeping), never on a schedule |

## Decisions

Each waits for the owner. The recommended option is what the slices assume.

- **D1. The intake job's filter.**
  - A) A saved filter in Jira (project a) and a view in ClickUp (the GitHub-hosted projects), named as the agent's queue. The job reads only their ids, which `tracker-sync` already records per task, so the owner tunes the queue in the tracker without a code change. Recommended.
  - B) Rules written in the job file: status, type, component, labels.
  - Either way the reach is the owner's own tasks: `tracker-sync` reads only the tasks assigned to the token's account. Unassigned sprint work would need a `tracker-sync` change, which is out of scope until the owner asks.
- **D2. How far an intake start goes.**
  - A) To the first human gate only: bug-resolution to its go-ahead sheet (G2), feature-development to its plan sheet (G1.9), read-only plus local worktree work, nothing outward. Recommended.
  - B) Through the fix in a worktree, still with no push.
  - Both need a rule change first. [R-SCOPE-01] says a scheduled job "writes no sheet, progress report, lesson or run note". So the owner either amends it to let an intake job leave a draft sheet the owner opens, or the job leaves only its job record (the investigation's result and evidence) and the owner turns that record into a sheet through `start-work`. The rule is the owner's to change.
- **D3. The watch after a push.**
  - A) Every playbook that pushes watches after the push the owner asked for. The watch only reads, so it needs no sheet item; what happens on red follows `shared/watch.md` §3. Recommended.
  - B) A watch only when the owner asks for it.
- **D4. Independent checkers.**
  - A) product-ticket's quality gate gets a fresh-context reviewer, and doc-audit's High judgment findings get one. pr-feedback keeps its risk threshold, a cost choice the owner already made. Recommended.
  - B) Leave the self-checks.
- **D5. Parallel hypotheses in diagnosis.**
  - A) Not now: revisit after 056 and 057 measure the reproduction tail again. Recommended.
  - B) A pilot of 2 worktrees with a judge, which needs [R-AGT-01] amended.

## Slices

Each slice:
- records its case red before the change ([R-TEST-01], `docs/standards/evaluation/eval-driven-development.md` §2);
- replaces text rather than adding it;
- ends with one review round ([R-REV-01]);
- stops and reports at its end ([R-DEL-02]).

**1. The loop standard.** Done 2026-11-18.
- Files:
  - `docs/standards/playbook-authoring/loops.md`;
  - one row in that folder's `README.md`;
  - one link in `docs/standards/INDEX.md`;
  - this plan and its research.

**2. Caps and checkers (G-2 to G-5).** Estimate 75 minutes.
- Files:
  - `product/references/phases/p2-design.md`, `p3-build.md`;
  - `ticket-tester/SKILL.md`;
  - `product-ticket/references/quality-gate.md` and its Approve step;
  - `pr-feedback/SKILL.md`;
  - `doc-audit/references/phases/p1-p2-passes.md`;
  - feature-development's Review section, after 057 lands, since 057 owns that file now.
  - The product-ticket lines wait for 057 slice 4, and the pr-feedback lines wait for 056 slice 4, since both plans edit those files.
- Changes:
  - Each cap cites the number its rule says, or says it is tighter and why. Product's design review states 2 as tighter than R-REV-01 because a TRD round is cheap to redo, or moves to 5; the owner picks at review.
  - Product's reviews and feature-development's review gain "a round worse than the last stops".
  - The ticket-tester G-ASK re-ask stops after 2 unanswered asks with the question set.
  - product-ticket's approve-to-draft cycle stops at 3 drafts.
  - pr-feedback counts its rounds per PR in the PR's own reply trail (no run folder), with R-REV-01's cap.
  - D4's checkers.
- Case: a static check over the 14 playbooks that every loop text names a cap. It is red today on the three uncapped loops.

**3. Watch after a push (G-1, D3).** Estimate 120 minutes.
- Files:
  - `pr-feedback/SKILL.md` Ship;
  - `bug-resolution/references/phases/p7-ship.md`;
  - feature-development's Ship section, after 057;
  - a short shared part in `playbooks/_shared/`, agreed with 056 first.
- Changes:
  - After the push the owner asked for, a capped time-based loop reads the PR's CI and its comment events through `tools/pr-sync` (already GitHub and Bitbucket) every 5 minutes.
  - It stops when CI is green and no comment event came after the push, at 6 reads, or after 60 minutes. pr-sync records events, not whether a thread is open; reading thread state would add `tools/pr-sync` to this slice's files.
  - Red CI goes back to the fix loop only in pr-feedback (its request is the yes for fixes on its branch). `--hyper` allows only the delivery's own push (`shared/hyper.md` §3, plan 056's file). So in every other playbook, `--hyper` included, the watch stops with the red CI as an item on the ship sheet, since a new commit and push need the owner's request ([R-SCOPE-01], [R-OUT-01]).
  - A new comment goes to a pr-feedback `--draft` triage.
  - Replies, resolves and ticket comments still wait for the owner ([R-OUT-01]).
- Case: a recorded run with a red CI after its push, replayed with a fake host. It reaches green, or stops at its cap, with no owner turn.

**4. The intake job (G-6, D1, D2).** Estimate 270 minutes, cut into three parts:
- **4a. Shadow intake (120 minutes).** A `tools/cron` check source `tracker` reads `_tracker.yaml` (from `tracker-sync`) and `_reviews.yaml` (from `pr-sync`).
  - It applies D1's filter, then the deterministic never-pull rules:
    - assigned to someone else;
    - blocked;
    - an epic;
    - an open PR already exists;
    - an open run exists;
    - failed twice on the same ticket version (T7's twin);
    - a sensitive label the owner names.
  - It records "would pull or skip, and why" per task and starts no model.
  - The owner labels one week of records.
  - Case: the filter's precision on those labels.
- **4b. Acting intake (90 minutes).** Only after 4a's precision reaches the owner's bar (proposed: 80 %).
  - Each start runs one task to D2's gate, hidden, with the job's budget and timeout and the machine lock, one task at a time (16 GB machine).
  - What it leaves (a draft sheet or a job record) follows the owner's answer to D2's rule question; the cockpit's `#/crons` shows it.
- **4c. A GitHub PR source (60 minutes)** for the GitHub-hosted projects' review job. Today the job reads Bitbucket only.

**5. Setup as a script (G-7).** Estimate 60 minutes. It runs after 057 slice 1 lands and only if the replay still shows the setup tail.
- Project a's environment map gives its "Health probe" and "Local run" sections a script in the Vault project folder.
- The reproduction steps run it first and read the prose only when it fails.
- This crosses the Core and Vault boundary, hence size L.

Total estimate: about 525 minutes after slice 1.

Order:
- slice 2 first, except its feature-development, product-ticket and pr-feedback lines, which follow 057 and 056;
- then slices 4a and 4c, which touch no playbook and so run alongside 056 and 057;
- slice 3 once 056 and 057 have landed;
- then slice 4b;
- then slice 5.

Out of scope:
- records and lessons (056);
- feature-development Map and Build, and the e2e harness (057);
- any maintenance on a schedule;
- `/goal` adoption, until the run contract's gates can serve as its evaluator;
- a cloud routine (`/schedule`), since the jobs run on this machine.

## Done when

Per slice:
1. Its case is red before and green after, and the touched tools' suites are green against their baseline. Not applicable to slice 1, which is documentation only.
2. One review round with no Critical or High finding left open.
3. Net bytes of `playbooks/` do not grow in slice 2.

For the plan:
4. Every loop in the 14 playbooks passes the checklist in `loops.md` §6, checked by slice 2's static check plus review.
5. On the next 5 pr-feedback runs that push, the wait from the push to green CI needs no owner turn, unless a reply is due. Other runs state the CI result in their hand-back.
6. The shadow intake's labelled week reaches the owner's precision bar before 4b starts.

## Coordination

- **Plan 056** (`engineering-os-59`) owns the records, the learning loop, `_shared/run-contract.md`, `hyper.md`, `ac-verify.md` and the bug-resolution intake and reproduction. It took the story-written-five-times finding.
- **Plan 057** (`engineering-os-1e`) owns:
  - feature-development `SKILL.md` Build, Map, Review and Validate;
  - `tests.md` §2 and §4;
  - `build-brief.md`;
  - `ac-verify.md` §2 and §3;
  - bug-resolution p1, p4 and p6;
  - product-ticket.

  This plan orders its feature-development and product-ticket lines after 057 lands, and its pr-feedback lines after 056 slice 4.
- A new file in `playbooks/_shared/` is agreed with 056 before it is written.

## Log

- 2026-11-18 (`engineering-os-8e`):
  - Research done.
  - Slice 1 written (`loops.md`, two index rows, this plan, `research.md`).
  - The plan number and files were announced to 056 and 057; both acknowledged with no conflict.
  - 056 took the story finding; 057 declined the brief trim with a measurement.
  - Review 1/1 (`eos-reviewer`): 4 High, 6 Medium and 3 Low. The fixes, rechecked:
    - D2 needs an R-SCOPE-01 decision;
    - the watch's automatic fix is limited to pr-feedback and `--hyper`;
    - the product-ticket and pr-feedback lines wait for 057 and 056;
    - the cron wording in `loops.md` matches R-OUT-01 and the cron playbook's draft mode;
    - LP-01 accepts the independent checker;
    - LP-03 cites `exceptions.md` instead of restating it;
    - pr-sync and tracker-sync reach is stated;
    - the EFF-33 citation is narrowed.
  - Next: the owner's answers to D1 to D5.
  - Plan 057 landed on main as `72b697f`. Its hold on the feature-development and product-ticket lines is lifted; the pr-feedback lines still wait for 056 slice 4.
  - Slice 1 committed as `c212105`.
  - The owner said "implement everything".
    - D1-A, D3-A, D4-A and D5-A are taken as recommended, recorded here as assumed.
    - D2 is not assumed: it needs the owner's R-SCOPE-01 decision, so 4b is not built. 4b also needs a labelled week of 4a's records.
    - Slice 5 is not built: it runs only if a replay after 057 still shows the setup tail.
  - 056 agreed to the pr-feedback Review and Ship edits now, and to `_shared/watch.md` with one final-state record and no file per poll.
  - Slices 2 and 3 were done on branch `plan-058-s2`:
    - caps and worse-round stops in product p2 and p3, feature-development and pr-feedback;
    - the ticket-tester re-ask cap, the product-ticket draft cap and its independent quality-gate check, and the doc-audit `error` confirmation;
    - `_shared/watch.md`, cited by pr-feedback, bug-resolution p7 and feature-development Ship.
  - Size limits held by trims of equal length:
    - pr-feedback: its description's what-it-does sentence and the "next round" clause the watch now covers;
    - feature-development: a rationale parenthesis, a host-sync example and two phrasings.
  - New test `tools/playbooks/loop-caps.test.mjs`: 7 tests, red before and green after.
  - Playbook and installer suites: 238 of 244 pass. The 2 failures are already on main: the start-work route table, and product-ticket's `eos-kind` in the installer test.
  - Slices 4a and 4c are built by one executor in its own worktree and merged into `plan-058-s2`.
  - Review 1/1 over slices 2 to 4 (`eos-reviewer`): 1 High, 7 Medium and 5 Low.
    - Fixed in the cron runner, by the executor:
      - a `gh` guard for `github-prs`, added beside GUARD and leaving GUARD itself unchanged;
      - a merge counts as a breach;
      - T4/T6 parity from `gh` reviews and comments;
      - I5 reads pr-sync's `remote.yaml`;
      - `acted` counts only new reviews.
    - Fixed in the text:
      - the watch counts only others' non-bot events;
      - it stops at once on no PR line or `ci: none`;
      - 6 reads, about 30 minutes, is its one cap;
      - under `--hyper` a red check goes to the hand-back, since `hyper.md` allows only the delivery's push;
      - pr-feedback keeps "a new comment to fix waits for the next round" and watches after its replies;
      - ticket-tester's push and its exits list cite the new stops;
      - `loop-caps.test.mjs` scans every playbook for round caps and push steps.
    - Not done: feature-development's "Merged dev into" marker stays cut. The file sits at its 4,000-token test limit, which is put to the owner.
  - Recheck: all 13 findings fixed. Two Mediums stay open, both owner decisions:
    - the GH_GUARD gaps: a GraphQL approve with `publishes` on, and `gh pr close` or `gh pr edit` in draft mode, all caught only by the breach check;
    - the pr-feedback watch ran after the replies, which `--hyper` skips. This one is now fixed: the watch starts at step 2.
  - Suites at the merged HEAD: 295 of 301 pass. The 2 failures are on main too.
  - Main is not fast-forwarded. The shared checkout holds an uncommitted model-ID line in `feature-development/SKILL.md` that belongs to no session, so git refuses the merge; the owner decides.
