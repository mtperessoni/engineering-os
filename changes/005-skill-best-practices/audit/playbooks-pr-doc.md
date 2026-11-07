# Review 2: pr-review, pr-feedback, doc-audit against BP-01..BP-25

Scope: the R items of `bp-checklist.md` (BP-03..07, 09, 14..21, 23..25) for `playbooks/pr-review/`, `playbooks/pr-feedback/`, `playbooks/doc-audit/`, plus the `_shared/` files they link. Read-only; nothing in the repository was edited.

Not re-reported (already found by a script): description length over 1,024 for pr-review and pr-feedback, `<...>` placeholders and sequence words in descriptions, body token sizes vs the 4,000 target, no copyable checklist, no `evals/` folder inside the skill, maturity draft.
Treated as deliberate (not defects): no product or `mcp__` names in canonical files (LC-13), "Use when" openings (LC-11), the gate and step format of the playbook standard, run state through `tools/run-state`.

Labels: **confirmed** = I read the cited line; **probable** = an inference about runtime behaviour, or a fact taken from a plan record that I did not open the source of.
Severity: High = likely wrong behaviour, or about 1.5k+ tokens wasted, every run; Medium; Low.

Counts: **High 4, Medium 22, Low 14** (40 findings; the 3 shared ones are counted once).

---

## Proposed descriptions

Our own LC-02 (`docs/standards/evaluation/eval-types.md:25`) warns above 300 characters and says the description "describes no workflow"; the archived research gives the reason: workflow summaries make agents skip the body. Anthropic's BP-03 asks for *what* and *when*. The texts below meet both by naming the **outcome** (what is produced), not the steps. They contain no `<...>`, no "first/then/finally". They keep the trigger terms: host names, PR-input forms, both languages, multi-PR and merged cases, and the approve condition. Lengths are measured with `String.length`.

**pr-review: recommended (642 chars, today 1,099)**
> Use when the owner asks to review a teammate's pull request on Bitbucket or GitHub, in English or Portuguese, by PR links or numbers, a branch or a patch, maybe with a ticket key or a team reviewer agent's name: "review PR 123", "faz um review detalhado nesse pr", "rode o review nesses PRs, pode paralelizar", "revisa de novo, ele subiu as correções", "approve if it's fine". Produces a review sheet with a verdict proposal and comments posted only on the owner's answer; merged PRs get a post-merge review. Do not use when the PR is the owner's own (pr-feedback) or a ticket asks for a fix or a change (bug-resolution, feature-development).

**pr-review: minimal (408 chars)**
> Use when the owner asks to review a teammate's pull request (Bitbucket or GitHub links, numbers, a branch or a patch; one PR or several; open or merged), in English or Portuguese: "review PR 123", "faz um review detalhado nesse pr", "revisa de novo", "approve if it's fine". Do not use when the PR is the owner's own (pr-feedback) or a ticket asks for a fix or a change (bug-resolution, feature-development).

**pr-feedback: recommended (678 chars, today 1,084)**
> Use when the owner wants the review comments on their own pull request handled (people or bots, Bitbucket or GitHub, one PR or several, open or merged), in English or Portuguese: "address the comments", "solve all issues on the PR, identify the false positives and leave a comment explaining", "enderece os comentários em ambos os prs", "responde os comentários do PR #412". Produces a triage sheet, fixes proven by a failing test and drafted replies, pushed and posted only on the owner's answer. Do not use when the PR is someone else's (pr-review), a ticket reports a defect or asks for new behaviour (bug-resolution, feature-development), or the only ask is merge conflicts.

**pr-feedback: minimal (475 chars)**
> Use when the owner wants the review comments on their own pull request (Bitbucket or GitHub, people or a bot, one PR or several, open or merged) fixed or answered, in English or Portuguese: "address the comments", "identify the false positives", "enderece os comentários", "responde os comentários do PR". Do not use when the PR is someone else's (pr-review), a ticket asks for a fix or new behaviour (bug-resolution, feature-development), or the only ask is merge conflicts.

**doc-audit: recommended (631 chars, today 813)**
> Use when the owner asks to audit, check or clean up documentation, rules, playbooks or skill bundles, in English or Portuguese: "audit the docs", "run a doc audit on Core", "check the playbooks for orphan references and dead links", "are the rules still true?", "faz uma auditoria da documentação", "os docs estão desatualizados, revisa tudo". Produces a findings sheet; a document changes only for the items the owner answers. Do not use when the subject is a teammate's pull request or a code diff (pr-review), review comments on the owner's own PR (pr-feedback), a defect (bug-resolution) or new behaviour (feature-development).

What was cut, and why it is safe:
- the workflow sentences ("It reads the diff locally at pinned SHAs, runs the core and project lenses, refutes…", "It runs the mechanical checker… against eleven judgment checks…"). They are process, which LC-02 forbids, and "eleven" is a count copied from `judgment-checklist.md`.
- the redundant examples ("Address the comments and solve the issues" duplicates "address the comments").
- the placeholder example `"<reviewer agent> <PR URL> <PR URL>"`. "a team reviewer agent's name" keeps the trigger.

Both recommended PR texts keep one example per distinct trigger: first review, detailed review, multiple or parallel PRs, re-review, approve condition, both hosts, merged PR, the bot reviewer, and false positives.

---

## Shared findings (`playbooks/_shared/`, loaded by pr-review and pr-feedback)

| # | BP | Location | What is wrong | Smallest fix | Sev | Label |
|---|---|---|---|---|---|---|
| S1 | BP-19 | `_shared/host-github.md:17`, `_shared/host-bitbucket.md:18`; `run-contract.md` §4a (lines 85-93); used by pr-review steps 4, 8, 19 and pr-feedback S0.4, S3.4 | "One small script per call (Node, no dependencies)": every run, the model writes its own wrapper for every host read and write. That covers pagination and flattening, thread-to-comment mapping, the automated-author rule, the people-field drop and the §4a redaction regexes. The work is deterministic, fragile and repeated, and it is security-relevant (redaction, never printing tokens). The plan-002 iteration-2 regression (pr-feedback resolution reads and counts) is this kind of drift. | Ship (planned) `tools/host/github.mjs` and `tools/host/bitbucket.mjs`, with subcommands `pr`, `comments` (writes the redacted `comments.json` / `review-state.json` plus resolution reads and the capture evidence line), `post`, `reply`, `resolve`, `verdict` and `readback`. Put redaction in one exported function, reusing `ledger.mjs` `CREDENTIAL`. The host files then say "Run `node $EOS_CORE/tools/host/<host>.mjs <cmd> …`" and keep only the field semantics. | High | confirmed (text); probable (cost and drift) |
| S2 | BP-07, BP-19 | `_shared/outward.md:44`; `host-github.md:38`; `host-bitbucket.md:33` | Three files state the read-back comparison, and they disagree: "same text after line-ending normalisation" (outward, GitHub) vs "same start" (Bitbucket). A truncated or altered Bitbucket comment passes the read-back. | One `checks.mjs readback <rendered file> <stored extract>` with the outward §5.4 rule. All three files cite it instead of restating it ([R-SSOT-01]). | Medium | confirmed |
| S3 | BP-09 | `run-contract.md` §9 row "host-<pr_host>.md … before the run's first PR-host call, reads included"; pr-review step 4; pr-feedback S0.4 | The whole host procedure is read at the first read: GitHub is 13.3k chars, about 3.3k tokens. §4 Writes (about 5k chars) is needed only at the outward step, which pr-review runs often never reach ("the owner usually types one prompt and never answers again", pr-review SKILL.md:21). | Split each host file into `host-<h>-reads.md` and `host-<h>-writes.md`, or make the §9 row say "§1-§3 before the first call; §4-§5 before the first write". Saves about 1.2k tokens on every run that stops at the sheet. | Medium | confirmed (sizes); probable (how often runs stop) |

---

## pr-review

### Verdict grid

| BP | 03 | 04 | 05 | 06 | 07 | 09 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 23 | 24 | 25 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Result | finding | finding | finding | pass | finding | finding | pass¹ | pass | finding | pass | pass | finding | pass | finding | finding | finding | pass |

¹ Steps are clearly sequential. The copyable checklist is excluded (already found).

Notes on the passes:
- BP-06: one default with escape hatches (one sheet at a time, or all at once on request; local diff, never the host diff).
- BP-15: render check blocks the sheet, and the integrity mismatch is rerun once. G3.1 routes each failure back to a step.
- BP-17: sheet, render check, then one item per answer, then read-back. This is plan-validate-execute.
- BP-18: strict template with "every slot filled or none" (G3.1) plus a full example.
- BP-20: `ledger.mjs append`, the render check and `merge-tree` are each "run" with a clear intent.
- BP-25: v0.3 and v0.4 are derived from a pilot and two eval iterations (eos-origin, plan 002 §10).

### Findings

| # | BP | file:line | What is wrong | Smallest fix | Sev | Label |
|---|---|---|---|---|---|---|
| R1 | BP-03 | SKILL.md:4 | Besides the length (known), the description summarises the workflow ("reads the diff locally at pinned SHAs, runs the core and project lenses, refutes…"). Our LC-02 forbids that, and the archived research says it makes agents follow the summary instead of the body. | Replace it with the recommended text above (642 chars). | Medium | confirmed |
| R2 | BP-04 | SKILL.md:21 ("**Why it is shaped this way.** The owner usually types…", 755 chars); :19 last sentence ("The command is `/pr-review` because…"); :23 last sentence ("The design (…) is for authors and not needed to run"); phase intros :43 ("A review is only as good as…"), :64 ("A reviewer who only reads hunks…"), :72 ("An unrefuted High drafted…"), :84 ("The PR belongs to a teammate…"); frontmatter `eos-origin` :10 (about 600 chars of history, read on every activation) | :21 is an incident list. Each incident is already restated as the inline reason at its guard (step 9 "That one line settles…", step 12 split story, step 11 merge base, step 18 "`undefined`"). It is history narration, which fails our own J-04. :19 and :23 are author-facing. The four phase intros justify the steps at length. | Delete :21 and the two author-facing sentences. Cut each phase intro to one clause, or drop it. Shorten `eos-origin` to a pointer to the design doc or the change record. Saves about 190 + 45 + 150 + 120 ≈ **500 tokens per run**. | Medium | confirmed (text); token figures are chars/4 |
| R3 | BP-05, BP-07 | SKILL.md:75 ("a different state makes the item name the withdraw call it makes first"); assets/review-sheet.md:46 | A single verdict answer authorises two outward writes: withdraw (a dismissal on GitHub) plus the new verdict. `_shared/outward.md:9` says "One item per … action", and `host-github.md:45` says the dismissal is "its own item" and may need maintainer rights. If the dismissal fails, the prose leaves the second write free. | Make the withdraw item 3a and the verdict item 3b on the sheet. 3b is offered only when 3a is answered A and its read-back matched. | Medium | confirmed |
| R4 | BP-16, BP-05 | SKILL.md:39 ("steps 9 to 16 of a PR may go to a read-only subagent"); assets/reader-brief.md:12 ("steps 9 to 16 (… refute)") | Step 16 includes dispatching the fresh refuter, and step 12 includes a tracker read. The reader brief forbids host calls but tells the reader to follow steps 9-16 of SKILL.md. A subagent cannot dispatch, so it either stalls or skips the step silently. It may also call the tracker even though the brief pre-fills the criteria. | Change the brief and :39 to "steps 9-11 and 13-15, plus the self-refutation half of step 16; never dispatch, never call the tracker (criteria are given above)". | Medium | confirmed (text); probable (behaviour) |
| R5 | BP-07 | SKILL.md:19 ("once by a fresh reader") | "Reader" is the parallel PR subagent (`assets/reader-brief.md`), and the step-16 role is the "refuter". Two roles share one name. | Change :19 to "once by a fresh refuter". | Low | confirmed |
| R6 | BP-07 | SKILL.md:18 step 18 ("into `review-sheet.md`"), :25 ("`review-sheet.md` and `report.md` are the only Markdown"); `_shared/outward.md:16` ("The sheet itself is `ship/sheet.md`") | The canonical outward file and the playbook name different sheet paths, which plan 004 §7 item 4 already tracks as open. :25 is also false: `ship/C<n>.md`, `ship/summary.md` and `subagents/refuter-brief.md` are Markdown too. | Apply 004 §7.4: outward.md §2 says "each playbook names its sheet file". Reword :25 as "the only Markdown the owner reads". | Medium | confirmed |
| R7 | BP-07 | assets/review-sheet.md:16 `(confirmed, E-S0.3)`; references/example-review-sheet.md:26-36 `E-P1.9`, `E-P1.11-1`, `E-P2.13` | pr-review has no step S0.3: its steps are numbered 0-21, and bindings are step 3. Contract §4 says IDs are `E-<step or gate ID>`, yet the example invents phase-qualified IDs (`E-P1.9`) that no step defines. Gates and sheets then cite IDs no ledger line carries (the same class as 004 §7 item 1 for pr-feedback). | State once, under "Run folder", that the evidence ID for step n is `E-<n>`, and use it in the template and the example. Or rename the steps `S0.1…P4.20` the way pr-feedback does. | Low | confirmed |
| R8 | BP-07 | assets/review-sheet.md:51 ("goes to the report's Not done") vs `_shared/outward.md:9` ("A C goes to Next in the report") | Two names for where a C-answered item goes. | Use "Next" (the outward canonical) in the sheet, and keep "Not done" only as the outward §3 sheet fact. | Low | confirmed |
| R9 | BP-09 | SKILL.md:29 step 0 ("Read `shared/run-contract.md` first") | Step 0 reads the full contract every run (26.2k chars, about 6.5k tokens, larger than SKILL.md itself). A read-only review never uses §2b reproduction specs (2.0k chars) or §3 baseline (1.65k; step 11 has its own merge-base rule): about 900 tokens wasted every run. | Step 0 becomes "Read §1, §2, §2a, §4-§10 of the contract". Better, split §2b and §3 into a `shared/` reference read only by the editing playbooks. | Medium | confirmed (sizes) |
| R10 | BP-09, BP-16 | SKILL.md:39 (Several PRs, about 800 chars), :45 (step 7 follow-up), :53 (Earlier pushed heads, 306), :54 (Range rule: stacked or carried-in, 596), :88 (step 20) | Variant-only detail sits in the body and loads on a plain single-PR, first-round review, the commonest case per eos-origin. | Move it to `references/variants.md` with "Read when: several PRs, a follow-up round, a stacked or carried-in range, or a force-pushed earlier head". In SKILL.md, keep one line per variant with that condition. Saves about 2.5k chars (≈ 600 tokens) in the common case. | Medium | confirmed (text); probable (frequency) |
| R11 | BP-19 | SKILL.md:55 step 10 (diff, log, numstat, header count = numstat lines, rerun once); :52 step 9 (rev-list count, merge-tree into drift.txt); :77 step 18 (round result: Critical+High count vs the previous `review` line); references/finding-record.md:33 ("the newest line of an `id` wins") | Each is deterministic and done every run, and the model re-derives it from prose. A miscount silently changes the integrity verdict or `stop (worse)`. | Add (planned) `tools/run-state/review.mjs` with subcommands `diff <base> <head> --out evidence/` (diff, log, numstat, integrity.txt, exit 1 on mismatch), `drift`, and `round <run>` (appends the `review` line). Add `ledger.mjs latest <run> --kind evidence`. Steps then say "Run …". | Medium | confirmed (text); probable (miscount risk) |
| R12 | BP-23 | plan 002 §6 and §8 log (A and B pr-review live cases); plan 004 O2 ("live cases in A and B still stop at the first gate") | Two scenarios, under the ≥ 3 the checklist asks for. P4 (posting, verdict, read-back) is never exercised. The baseline is the previous version (v0.3 vs v0.2), never "without the skill". | Add a fixture case on `shelf-app` with a fake host: `pr_host: fake`, whose procedure writes each "post" to `<run>/fake-host/` so read-back can be graded. Add three cases: a first round with scripted answers through P4, a follow-up round, and a merged PR. Add one `without` arm (`eos eval --arms with,without`, formats-and-runner.md:81). | Medium | probable (from plan records; Vault cases not opened) |
| R13 | BP-24 | SKILL.md:74 step 16 (fresh refuter), :39 (reader); `changes/001-phase-0/c0-0.3-rule-pack.md:34` ("Subagents run on sonnet by default") | The refuter's "refuted" drops a finding. It runs on a different model tier than the main session, and no eval or record shows the briefs tested on that tier. | Add one eval assertion per brief, run with `--model` set to the subagent default. Record the tier in the case. | Low | probable |
| R14 | BP-21 | SKILL.md:76 ("at most 10 inline"), :68 ("a question (at most 3)", "adjacent observation… at most 3") | These are unexplained constants, and the caps decide what the owner sees. | Add a half-clause each (e.g. "10: more inline comments bury the blocking ones; the rest go in the summary"), or cite the origin. | Low | confirmed |

---

## pr-feedback

### Verdict grid

| BP | 03 | 04 | 05 | 06 | 07 | 09 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 23 | 24 | 25 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Result | finding | finding | finding | pass | finding | finding | finding | pass | pass | pass | finding | finding (S1) | pass | finding | finding | finding | pass |

Notes on the passes:
- BP-06: the verify.md spec search is one ordered default, and the review brief has a single fallback chain.
- BP-15: the G2.1 loop runs at most twice, then X-REPEAT. E2E needs 3/3, and flaky runs are recorded.
- BP-16: G0.4 routes merged, closed and superseded PRs, and when no fix is approved the run goes straight to S3 (:73).
- BP-17: the feedback sheet leads to `approved-files.txt`, which `checks.mjs files` checks before each commit. This is the model case.
- BP-20 and BP-25: pass.

### Findings

| # | BP | file:line | What is wrong | Smallest fix | Sev | Label |
|---|---|---|---|---|---|---|
| F7 | BP-07 | SKILL.md:33 ("record `pr_base` in `repos.<key>.base`") vs `_shared/state.yaml:31` ("base SHA") and `run-contract.md:55` ("Base SHA: … the PR head (pr-feedback)") | S0.3 writes a branch name into the field that the contract and the files check (`checks.mjs files … --base <base sha>`, run-contract.md:21) read as a SHA. With `--base main`, every file of the PR counts as changed outside the approved list: the run either reopens G1.1 falsely or learns to ignore the check. | Change it to "record the anchor SHA in `repos.<key>.base` (contract §3); `pr_base` goes in the S0.3 step line". | High | confirmed (conflict); probable (effect) |
| F1 | BP-03 | SKILL.md:4 | Besides the length, the description summarises the workflow ("triaged, the real defects fixed test-first, the rest answered…") and repeats an example ("Address the comments and solve the issues"). | Use the recommended text above (678 chars). | Medium | confirmed |
| F2 | BP-04 | SKILL.md:19 ("Past sessions went wrong on the outward side…"), :21 (": a pilot run stopped correctly on a merged PR, but…"), :29 ("The session is often open in a workspace folder…"), :33 ("The same text runs on Bitbucket and GitHub…"), :42 ("they cost minutes of setup…", "Why: the owner often fixes…"), :69 ("The format is one the owner already answers by habit…"), :89 ("Past sessions of this kind spent most…"), :103 ("The owner asked again and again…"); references/verify.md:3 ("A unit test proves the fix in isolation…") | These are history and justification tails on steps whose rule is already explicit. Keep a "why" only where it changes a judgment call: :85 (no amend, because of the "fixed in" links) is worth keeping. | Delete those sentences. About 1.4k chars ≈ **350 tokens per run** in SKILL.md, plus 40 in verify.md. | Medium | confirmed (text); chars/4 |
| F3 | BP-05 | SKILL.md:108 S3.4 item 1 ("push, then fetch and confirm the remote head equals HEAD"); `_shared/outward.md:35` | The only `git push` in the PR playbooks has no exact command, although it is the most fragile outward write (wrong remote or refspec, upstream unset in a worktree, a reflexive `--force-with-lease`). | Write it exactly: `git -C <worktree> push origin HEAD:refs/heads/<source branch>` (no `-f`, no `--force-with-lease`), then confirm that `git -C <worktree> ls-remote origin refs/heads/<source branch>` equals `git rev-parse HEAD`. Record the `side_effect` line `push`. | Medium | confirmed |
| F4 | BP-14, BP-05 | SKILL.md:99 S3.1 (merge `origin/<pr_base>` "as its own item"), :107-112 S3.4 order (push, replies, resolves, description, re-request); assets/replies.md:36 (item 6 "then rerun the related checks and e2e before item 1") | The merge-commit item is missing from the ordered list in S3.4, and nothing says G2.1 must pass again before the push. An agent following S3.4 either pushes without the approved merge or merges after the push. | Add "0. The merge commit (replies item 6): commit with `ship/commit-merge-base.txt`, rerun S2.3 and S2.4, and pass G2.1 again before item 1" to S3.4. | Medium | confirmed |
| F5 | BP-07 | SKILL.md:42 and :77 ("item 6" = local commits, feedback sheet) vs :101 ("when item 6 is drafted" = merge commit, replies sheet); assets/replies.md:4 vs :22 | "item 6" names two different items, even inside one template. | Qualify every cross-reference ("feedback item 6", "replies item 6"), or renumber the replies merge item as 0 (this also fits F4). | Medium | confirmed |
| F6 | BP-07 | SKILL.md:57 ("Each thread gets one label, a status (`confirmed`…)"), references/triage.md:5 ("The labels and their tests") vs triage.md:20 ("Each row's status is its label in the sense of contract §7") and assets/feedback-sheet.md:10 (columns "triage · label") | "Label" means the triage category in one place and confirmed/probable in another. The sheet template uses the second meaning. | Call the categories "triage" everywhere (S1.1, the triage.md heading, :16 "Two triages on one thread…"), and keep "label" for contract §7. | Medium | confirmed |
| F10 | BP-09 | SKILL.md:75-93 (S2 Fix and verify, about 4.6k chars) and :46-53 (G0.4) | Fix and verify detail loads on runs that never reach it: replies-only runs, merged PRs, and runs where G1.1 approves no fix (:73 skips S2 entirely). Our standard already provides phase files for this (`playbook-authoring/README.md:21`). | Move S2 to `phases/02-fix-verify.md` with "Load when: G1.1 approved at least one fix". In SKILL.md, keep the gate line G2.1 and a one-line pointer. Saves about 1.1k tokens on runs that do not fix. | Medium | confirmed (text, sizes) |
| F13 | BP-23 | plan 002 §6 (one pr-feedback live case), §8 log ("A pr-feedback 3/5 vs 4/5", the one regression); plan 004 O2 | One scenario, stopped at the first gate. S2 (fix, verify, review) and S3 (push, replies, resolves) are never evaluated, yet that is where the origin incidents happened (:19). The baseline is the previous version only. | Add three fixture cases with a fake host (see R12): fix plus replies, all-answers with a false positive, and a merged PR at G0.4. Add one `without` arm. | Medium | probable (plan records) |
| F8 | BP-07 | SKILL.md:83 and :138 ("Reopen the go-ahead") vs :27 ("feedback sheet … is the scope yes") and :23 (G1.1 "the feedback sheet"); G3.1 :105 ("goes to Next") vs assets/replies.md:12 ("Not done") | One sheet goes by three names (go-ahead, feedback sheet, scope yes), and "Next" and "Not done" are used for the same thing. | Call it "the feedback sheet (G1.1)" everywhere. Use "Next" for what is left (as in outward §1). | Low | confirmed |
| F9 | BP-07, BP-18 | assets/feedback-sheet.md:3 (the defaults line "carries none") vs references/example-feedback-sheet.md:18 ("every line ends with its label"), :37 (the defaults line has no label); assets/feedback-sheet.md:5 `E-S0.3` vs SKILL.md:33 (S0.3 writes a `step` line, not an evidence line) | The template and the example disagree on labels, and the template hardcodes an evidence ID that no step writes. Both are listed as open in plan 004 §7 item 1. | Apply 004 §7.1: one header sentence matching contract §7, and E-S0.3 becomes `S0.3 step line`, or S0.3 appends an `evidence` line. | Low | confirmed |
| F12 | BP-21 | SKILL.md:5 `compatibility` | It omits Node, although the run needs `ledger.mjs` and `checks.mjs`. It also embeds a placeholder (`shared/host-<pr_host>.md`). | Change it to "Needs a shell, git, Node, the gh CLI or Bitbucket REST access the host procedure names, and browser automation for e2e reruns." | Low | confirmed |
| F14 | BP-24 | SKILL.md:91 S2.5 (review via `shared/review-brief.md`, a subagent) | No record shows that the review brief was tested on the subagent tier. | Same as R13. | Low | probable |
| F15 | BP-18 | references/example-feedback-sheet.md (one-clause replies only); no example for assets/replies.md | Reply style matters, because a teammate reads the replies, yet there is no example of a full reply body (fixed-in, false-positive refutation, out of scope, question back). | Add 3-4 short example bodies at the end of the example file, under "Read when: S3.2 drafts the first reply of a session". | Low | confirmed |

---

## doc-audit

### Verdict grid

| BP | 03 | 04 | 05 | 06 | 07 | 09 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 23 | 24 | 25 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Result | finding | finding | finding | pass | finding | finding | pass | pass | pass | finding | pass | finding | pass | pass | finding | finding | pass |

Notes on the passes:
- BP-14: P1 to P5 run in order, each with a gate.
- BP-15: the recheck in P5 loops at most twice.
- BP-16: the scope table and the large-scope branch.
- BP-18: a strict sheet template plus an example.
- BP-20: "Run the checker" with the exact command, and `--list-checks` named as the canonical list.
- BP-21: compatibility names Node, and exit codes are explained ("Exit 2 is a usage error: fix the call"; failed-closed term check).
- BP-25: v0.4 is derived from the Core audit and an eval.

### Findings

| # | BP | file:line | What is wrong | Smallest fix | Sev | Label |
|---|---|---|---|---|---|---|
| D3 | BP-19, BP-05 | SKILL.md:51 ("Also run the term list over the working tree's changed files … `git grep --no-index -l -i -w -F -f <the list's value column, in a temporary file removed after>`") | This is a hand-built, confidentiality-critical procedure. To build the pattern file, the model must open the registered-term list and extract its value column, so the values pass through its context and a temp file. That is exactly what the term tooling exists to avoid ("never prints a value", `tools/hooks/term-check.mjs:4`). The list's path is not named either. | Add a `--files <list>` mode to `tools/hooks/term-check.mjs` (or `--worktree` to `check.mjs`) that checks untracked and changed files and prints file names only. Step 5 then says "Run `node … --worktree`". | High | confirmed (text); probable (exposure) |
| D6 | BP-09 | SKILL.md:29 step 0 ("Read `shared/run-contract.md` first") | Step 0 reads the full contract (about 6.5k tokens, twice this skill's body) every run. doc-audit has `eos-bindings: ""`, no tracker, no host and no worktree, so §2, §2a, §2b and §3 (about 9.9k chars ≈ **2.5k tokens**) are never used. | Step 0 becomes "Read contract §1, §4, §4a, §5, §6, §7, §8". Or split the binding, worktree and baseline sections into a reference the editing playbooks read. | High | confirmed (sizes, frontmatter) |
| D2 | BP-04 | SKILL.md:21 ("**Why it is shaped this way.** The first audit of Core needed…", 769 chars); phase intros :47 ("The checker decides what a script can decide…"), :57 ("A script cannot tell whether…"), :65 ("The owner decides every change…") | :21 narrates the first audit (78 documents, 12 findings…), which fails the skill's own J-04 "No history narration" (`references/judgment-checklist.md:16`). The intros restate why scripts come before reading. | Replace :21 with one sentence: "The checker runs first over everything; reading is spent only on flagged and process-defining documents; the owner decides each fix." Drop the intros. Saves about 155 + 100 ≈ **255 tokens per run**. | Medium | confirmed |
| D4 | BP-19 | SKILL.md:83 step 12 ("compare it with `p1.jsonl` by check, file and message…"); :52 step 6 (counts by check and by triage label) | The comparison and the counts are deterministic, yet the model does them by reading two JSONL files. | Add `check.mjs --compare <p1> <p5> --fixed <items file>` (exit 1 when a fixed finding remains or a touched file has a new error) and a `--summary-by triage` option. G5.1 then cites the script output. | Medium | confirmed (text) |
| D5 | BP-17 | SKILL.md:73-79 P4; :91 DOD-3 ("`step` lines against `answer` lines") | P4 edits tracked docs in a shared tree, and the only scope guard is a reading check at Finish. pr-feedback already uses the scripted guard for this. | P4 writes the answered items' "Touches" to `<run>/approved-files.txt`, then runs `checks.mjs files --approved … --repo <root> --base <HEAD at S0>` before Finish (and before any commit). DOD-3 cites its output. | Medium | confirmed |
| D1 | BP-03 | SKILL.md:4 | The description is 813 chars, under the cap but far over LC-02's 300 warning. It summarises the workflow and hardcodes "eleven judgment checks", a count copied from the checklist. | Use the recommended text above (631 chars). | Low | confirmed |
| D7 | BP-07 | SKILL.md:51 ("the term list", "the term check", "registered term"), :60 ("the eleven checks"), :105 ("Term list stale or missing") | "Term list" is never located, and "eleven" duplicates `judgment-checklist.md` §2 ([R-SSOT-01]). | Name it once ("the registered-term list that `term-check.mjs` loads"). Change "the eleven checks" to "the checks". | Low | confirmed |
| D8 | BP-23 | `evals/fixtures/doc-sample/cases/doc-audit-sample/` (1 case, 7 graders) | The single case is good (planted defects, scripted answers, full flow), but there are fewer than 3 scenarios and no `without` baseline. Not covered: a large scope (the over-40-documents branch), a failed-closed term list, and a false positive leading to an allowlist row. | Add two cases on the same fixture (large scope, term list stale) and a `without` arm. | Low | confirmed (tree); probable (no without arm) |
| D9 | BP-24 | SKILL.md:60 (P2 read-only subagents "returning JSONL lines only") | No record shows the subagent reading was tested on the subagent tier. | Same as R13. | Low | probable |

---

## Cross-cutting notes (no separate finding)

- **BP-25 read order.** No eval record shows which references were read, in what order, or never read. The harness transcript holds this, and a cheap loading assertion per case would catch over-reads such as R9/D6 and never-read files. probable.
- **BP-09 example vs template.** Every pr-review run reads both `assets/review-sheet.md` and `references/example-review-sheet.md` (about 3.7k tokens together). That is acceptable while the evals show the example earns its cost. Re-measure once R7 is fixed.
