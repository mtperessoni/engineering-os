# Plan 035: start-work orchestrates the playbooks, and a subject's records tell its story

Status: done 2026-11-09, both slices, review 2/5, committed on the owner's "pode commitar e siga em frente", not pushed. Owner's yes in the session: "invés de /os use o start-work. Ele deve ser o nosso grande orquestrador de playbooks. Fora isso, aplique as correções que você achar necessária e siga em frente".
Size: L (two slices). The audit and the analysis in the session were the design review.

TICKET-A stands for a real ticket of project `a`; Core holds no client keys.

## Diagnosis

Read-only audit of the Vault, 2026-11-09. Confirmed unless marked.

- **Most work leaves no story.** 9 playbook runs in the whole Vault; 139 of 200 subjects have only session digests. Since 2026-10-26, 27 of 32 ticket or PR subjects of the three client projects have no run and no note. Over 137 ticket or PR subjects, the brief shows nothing pending for 99 and falls back to a cut "Last session said" for 57. It ignores the commits and PR titles the digests hold.
- **A ticket and its PR are apart.** TICKET-A's brief omits an open pr-feedback run with 3 fix commits. Its `remote.yaml` names the PR, and the cockpit joins them (`tools/cockpit/model.mjs`), but the brief does not.
- **"Happened" shows ceremony.** After a close, its last four lines are `Gate G-GREEN pass`, `Gate G-DOD pass`, `Gate G-LEARN pass`, with 14 older events cut. ticket-tester left 7 of its 14 passing or waiting gates without the `summary` contract §5 asks for. The brief does not use the cockpit's stages.
- **"What is left" has no single answer.** `Left` is the last note's, without its date and cut at 160 characters: TICKET-A's predates later commits. `verification/ac-matrix.md` exists in 5 of 9 runs and is not read.
- **A run in one playbook does not see another's.** Contract §4 re-entry looks only at `<playbook>-r*`, and only `start-work` runs the brief; `start-work` shows nothing of it and hands over at once.
- **Nothing lets a session drill down.** The brief is one fixed cut; the next step is opening files by hand.

## Design

No new store. Everything is derived on read from what runs, notes, digests and `remote.yaml` already hold; the one new requirement on what is written is the note below.

**The story** (`tools/run-log/story.mjs`, moved out of `log.mjs` by script so that only the `brief` command loads the cockpit's stage rules). A subject's members are itself, the PRs its `remote.yaml` names and its `WIP-` branches, joined by the same `prSubjectNames` and `aliasOf` the cockpit uses.

`log.mjs brief <subject>`: at most 20 lines, 160 characters each.
- Head: the newest open run, else the newest run. The other open runs, with how long they have been idle. PRs as the host reports them. A PR subject names its ticket.
- Stages from `runMilestones`. Happened without G-DOD, G-LEARN or a gate with no summary.
- Problems by run (`ticket-tester-r3/F4`), newest run per playbook, because F-numbers restart per run. Criteria not confirmed, from the newest `ac-matrix.md`.
- `Left` dated, on up to two lines, saying when runs changed after it.
- Where to read more: `--section happened|problems|decisions|criteria|runs|sessions`, or `--full` for the audit.

**The orchestrator** (`playbooks/start-work`, `/start-work <ticket | PR | plan | text>`). Loads in order, each only when needed: resolver, brief, the ticket's short fields. Prints where the subject stands and a short numbered menu with one recommended option, and stops. When the request already says what to do, it prints one line and hands over. It writes nothing: no run, ledger or sheet. A drill-down reads one `--section`. Every playbook is a row of its table, held by a test both ways.

**Between sessions.** Contract §1 adds the brief to every playbook's S0 unless it is already in context, so a direct `/bug-resolution` gets the story too. R-LEARN-01 extends the note to any session that commits, opens a PR or posts on a subject.

## Decisions

Taken from the owner's yes above, on the recommendations shown in the session:
- **D1:** the name stays `start-work`; no `/os`, no alias, no change to the cockpit's launch.
- **D2:** a request with only a key or URL stops and asks. This changes what the cockpit's Start does after the owner presses Enter.
- **D3:** choosing `pr-feedback` from the menu is the request for it when the option says it will fix, push, reply and resolve. Review 1 tightened it: no request starts it by itself, since "fix the comments" asks for no push; `/pr-feedback` stays the direct way.
- **D4:** the note is required on commit, PR or posting, not on a read-only session.
- **D5:** no new hook and no model-invocable exception: `start-work` stays command-only.

## Slices

1. **The story** (120 min): `story.mjs`, the brief above, sections, tests first.
2. **The orchestrator** (60 min): the skill and its test, contract §1, R-LEARN-01, the bootstrap line, ticket-tester's missing summaries, install.

The slices are reported at each end and run on without a stop: the owner's yes covers both.

## Out of scope

The redactor's false positive on Windows paths (a safety net, R-SAFE-01; already the owner's call from plan 030). Subjects filed under the wrong project or under one of several tickets (`subjectOf`, the resolver). The cockpit's Jira connection (`tracker:jira-api` egress). Changing the cockpit's ticket page. `ledger.mjs validate` rules. Closing the stale runs found by the audit (the owner's or `alert-resolution`'s call).

## Done when

- [x] On real subjects, a blind reader given only `brief` answers: where it stands, which stages ran, which problems, what is left, what was decided; answers checked against the records. Met for subjects with runs, on the brief as it stood before review 1; for a subject with sessions only it says "cannot tell" on problems, what is left and decisions, which the extended note addresses from now on and cannot recover for the past.
- [x] The brief of TICKET-A names its PR and open PR run, drops ceremony lines and dates its `Left`; never over 20 lines, held by tests. At most 19 lines over all 138 ticket and PR subjects.
- [ ] `/start-work <key>` stops at a menu after loading at most about 2.5k tokens (skill, brief, short ticket fields), held by a size test on the skill and the brief's 20-line test; a request with an intent hands over in one line. The size and wording are held by tests. In a fresh hidden session, `/start-work the cockpit` ran as a command and stopped at a numbered menu of four, the first recommended with its reason, on about 3.1k tokens: over the budget because plain text sent it searching for a subject, which the skill now forbids (not re-run). A bare key needs a client project's window (R-PROJ-01) and has not run.
- [x] Every playbook is in the route table and every row exists, held by a test both ways; the suite shows no new failure against its baseline. Baseline 1342 tests with 1 failure; on an export of the commit, 1346 tests with that same failure.

## Left

- `/start-work <key>` on a real ticket has not run; it needs that project's window (the third item of Done when).
- A stray `debug.log` in `playbooks/_shared/` is copied into installed skills by `install-skill.mjs`: not this plan's file, and the writer is unknown.
- Installed playbooks other than `start-work` keep their copy of the contract until reinstalled; the bootstrap History line reaches them meanwhile, as it does `feature-development` and `pr-feedback`, which do not read the contract's S0.

## Log

- 2026-11-09: plan written. Peer `engineering-os-10` told which files this touches.
- 2026-11-09: slices 1 and 2 built, tests first. Blind reader run on three real subjects: it found a progress line older than the run's later work, and a re-test not counted as a stage; both fixed.
- 2026-11-09: review 1: 1 High (a PR's two names), 8 Medium, fixed. Review 2: no Critical or High; 1 Medium, a side effect of the fix of F4, fixed with every Low it listed, tests first.
- 2026-11-09: `start-work` installed to the user's skills. Over 138 subjects the brief says what was done for 59 (before: 36 of 137) and has the last session's words only for 35; the other 44 hold no such record.
- 2026-11-09: committed by a private index, other sessions' lines left out. An export of the first index showed `story.mjs` needs `readLedger` exported, a word in another session's uncommitted change to `tools/run-state/ledger.mjs`; the commit holds that one line and nothing else of it.
