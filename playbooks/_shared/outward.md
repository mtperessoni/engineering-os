# Outward items

Read when: you are about to render the first ship, replies or verdict item of a run, or to make the first PR-host or tracker write. Replaces run-contract v0.2 §9 (outward items) and §10 Route and Branch base; the PR-host calls themselves are in `shared/host-<pr_host>.md`.

Nothing leaves the machine before the owner's answer in this session ([R-OUT-01]). Reads (PR, diff stat, comments, thread state, the ticket) are not outward items; every write is one.

## 1. Items and answers

- **One item per repository and per action**: a push, a PR, a ticket comment, each reply, each resolve, a re-request, a verdict, a description update. Answers: A yes, B yes with edits, C no. An unanswered item blocks only itself and the items that depend on it.
- **Ship gate** (the one rule; each playbook's ship, verdict or replies gate cites it): it passes when every outward item has an answer (A, B or C) and every A, and every B after its re-shown body was confirmed, ran with its `side_effect` line and a matching read-back (§5). A C is an answer: the item goes to Next in the report and never fails the gate. What fails it is an unanswered item, an A or B that did not run, or a read-back mismatch.
- **Group line**: a sheet may offer one explicit line ("2.* A as drafted") naming the items it covers; its answer is an answer to each. No other grouping.
- **Several PRs on one sheet**: prefix every item with its PR (`412/3.1A`), so an answer is never ambiguous.
- **Recommended**: mark the recommended answer of each item, with one line of why.

## 2. Bodies

- Every body but a ticket comment's offer (next bullet) is rendered to a file under `<run>/ship/` and shown in full on the playbook's sheet (`sheets/<kind>.md`); `ship/` holds only what leaves the machine, as sent, and the `side_effect` line of an action that sent a file names it in `body` (run-contract §4). File names: `pr-<repo>.md` (a PR body; a run that ships one PR per slice adds `-S<n>`), `ticket-comment.md` (`-S<n>` likewise), `verdict.md` (a request-changes body), `withdraw.md` (a dismissal message), `summary.md` (a summary comment), `reply-<thread>.md`, `description-<repo>.md`, `commit-<change>.txt` (a commit or merge message, always through a file, [R-GIT-01]).
- **A ticket comment** (the one place; each playbook's sheet cites it) is offered in one line. Its body is rendered and shown in full when the owner asks for it or the project's conventions say the team comments, and always before it posts: an A on the offer renders it for the owner's confirmation. An unanswered offer holds no run or ship gate open: it goes to Next, as a C does.
- Actions with no body render nothing: a push, a resolve, an approval without a note, an upload, and a re-request of a reviewer. A note to the reviewers is its own summary-comment item.
- **Render check**: every body passes the render check before the sheet is shown: the sheet's `ledger.mjs append --check <sheet> <bodies>` runs it (a body under `ship/` gets the render check only, no label check), and `node "$EOS_CORE/tools/run-state/checks.mjs" render <files>` runs it alone when nothing is appended. Exit 1 names each unfilled placeholder, `undefined`, `null`, literal `\n`, empty label or credential-shaped value with its line; it blocks the sheet until the body is rendered again and the check passes. It records nothing: it can be rerun at any time (EFF-27).
- A B answer re-renders the edited body, runs the render check, shows it, and waits for a new yes. An unseen body is never posted.

## 3. What every outward sheet shows

The owner decides from the sheet alone, so each sheet with outward items carries these facts, each labelled (run-contract §7):
- **Base** of each PR: `{pr_base} ({binding | default | corrected at go-ahead})`, and the base-check result (§4).
- **Render check**: pass, with its evidence ID.
- **Blocked items** (`X-DEP`: no route, no EP-pr, no host procedure, no login): each listed with what is missing and its body file, so a blocked item is never mistaken for a missing one.
- **Tracker**: a ticket-comment item only when a `tracker` is bound; under `kind: none` the sheet says "no tracker bound".
- **Time**: the go-ahead's estimate vs the minutes spent since the go-ahead answer (run-contract §6a, like with like), citing the estimate's record and this gate's snapshot `E-<gate id>-snap` (run-contract §6a).
- **Outward count**: what has left the machine so far, from the same snapshot.
- **Not done**: what the run leaves, and where it goes, labelled like every fact line; a template never marks it "no fact".
- **Answer lines**: when the sheet records the owner's answers and what followed them, each line that states a fact is labelled (run-contract §7).
- **Outside the project** (run-contract §7).

## 4. Branch-base checks

- **New branch**: cut after a fetch from `origin/<pr_base>` of its repository, never from another branch (run-contract §2a). Before its first push: `git merge-base HEAD origin/<pr_base>` equals the recorded base SHA, and `git log origin/<pr_base>..HEAD` lists only this run's commits.
- **Existing PR branch** (pr-feedback): after a fetch, `origin/<branch>` still equals the PR head recorded at the start (`repos.<key>.anchor`), and `git log origin/<branch>..HEAD` lists only this run's commits.
- **Right before any push**, read the PR state: a merged PR whose host deleted the branch would be recreated by the push.
- **A branch that moved on the host** (a host sync such as "Merged dev into <branch>", or another push), when its push item is answered A: no new question. Fetch, merge `origin/<branch>` (never rebase, reset or force; the message through a file, [R-GIT-01]), rerun the playbook's proof at the merged HEAD (`verify.mjs checks`, `suite` only when the owner asked for one, then `checks.mjs proof`), then push. The new merge base with `origin/<pr_base>` becomes the recorded base, the host's merge commit counts as the run's, and the ship sheet's lines name the merged HEAD.
- Any other mismatch, a merge conflict, or a merged commit that touches an approved file stops before the push and is reported, with numbered choices (run-contract §7).

## 5. Acting

1. **Route.** `route: skill`: invoke that skill as EP-pr says. `route: rest`: the host procedure. No EP-pr, no host procedure for the `pr_host`, or a write the host procedure does not define: `X-DEP` (`shared/exceptions.md`); the item stops at the sheet and goes to Not done.
2. **Before** each action, the side-effects check of run-contract §4. Exit 0 means it is already done: skip it. Then `node "$EOS_CORE/tools/run-state/checks.mjs" outward <run> --action <action> --answer <sheet>/<item>`, naming the owner's answer the action rests on. Exit 1 means no owner answer covers it: the item waits at its sheet. Hyper's mode line covers the push and the PR only (`shared/hyper.md` §3), and only while the proof bars hold at HEAD: with no owner answer named, the same command exits 1 on an AC row not confirmed or a design row open or missing (`shared/hyper.md` §4), and the items wait at the ship sheet.
3. **Act**, through the route or the tracker binding. Credentials are only what the host procedure names (env-var names, or the CLI's own login), never a value. A named credential that is unset or rejected is a blocker to ask at once ([R-ASK-01], [R-ACCT-01]): never another skill's or another context's credential in its place. A PR create first lists the open PRs of its source branch; one found is reused, not duplicated. After it, the host's read shows the PR's base equal to `pr_base` and its head equal to HEAD (the host procedure names the fields); a mismatch stops and is reported, and the PR is not edited, closed or recreated without an item for it. Payload files live in the run's own `<run>`, because parallel runs overwrite each other's.
4. **After**: append its `side_effect` line at once, with `answer: "<sheet>/<item>"` (the same item; none for a push or PR under hyper, a PR marked ready being action `pr-ready`), then re-read what the host or tracker stored and compare it with the rendered file (same text after line-ending normalisation, no literal `\n`, no `undefined`, no unfilled placeholder; for an inline comment the same path and line). A difference is reported, never fixed by an unapproved edit. For a binary upload (a media file attached to the ticket or PR, item 4.{n}): delete the local file — from vault evidence and from any copy in the product tree — once the read-back confirms the host holds it. No binary stays in the vault after the run closes.
5. **Ticket comment**: through the `tracker` binding (its skill or adapter), converted to the tracker's markup when the adapter says so; read it back. Never transition, assign or edit fields: the [R-OUT-01] `ask` rules on the tracker write tools prompt for each (`rules/index.md`); through an adapter run as a script, prose only.
6. **Never**: merge, decline, close, change a PR's base, delete a branch or deploy, unless that exact action is an item the owner answered A.
