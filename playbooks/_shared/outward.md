# Outward items

Read when: you are about to render the first ship or verdict item of a run, or to make the first PR-host or tracker write. The PR-host calls themselves are in `shared/host-<pr_host>.md`.

Nothing leaves the machine before the owner's answer in this session ([R-OUT-01]). Reads (PR, diff stat, comments, thread state, the ticket) are not outward items; every write is one.

## 1. Items and answers

- **One item per repository and per action**: a push, a PR, a ticket comment, each reply, each resolve, a re-request, a verdict, a description update. Answers: A yes, B yes with edits, C no. An unanswered item blocks only itself and the items that depend on it.
- **Ship gate** (the one rule, for a ship or a verdict): it passes when every outward item has an answer (A, B or C) and every A, and every B after its re-shown body was confirmed, ran with its `side_effect` line and a matching read-back (§5). A C is an answer: the item goes to Next in the report and never fails the gate. What fails it is an unanswered item, an A or B that did not run, or a read-back mismatch.
- **Group line**: a sheet may offer one explicit line ("2.* A as drafted") naming the items it covers; its answer is an answer to each. No other grouping.
- **Several PRs on one sheet**: prefix every item with its PR (`412/3.1A`), so an answer is never ambiguous.
- **Recommended**: mark the recommended answer of each item, with one line of why.

## 2. Bodies

- Every body but a ticket comment's offer (next bullet) is rendered to a file under `<run>/ship/` and shown in full on the playbook's sheet (`sheets/<kind>.md`); `ship/` holds only what leaves the machine, as sent, and the `side_effect` line of an action that sent a file names it in `body`. File names: `pr-<repo>.md` (a PR body; a run that ships one PR per slice adds `-S<n>`), `ticket-comment.md` (`-S<n>` likewise), `verdict.md` (a request-changes body), `withdraw.md` (a dismissal message), `summary.md` (a summary comment), `description-<repo>.md`, `commit-<change>.txt` (a commit or merge message, always through a file, [R-GIT-01]).
- **A ticket comment** (the one place; each playbook's sheet cites it) is offered in one line. Its body is rendered and shown in full when the owner asks for it or the project's conventions say the team comments, and always before it posts: an A on the offer renders it for the owner's confirmation. An unanswered offer holds no run or ship gate open: it goes to Next, as a C does.
- Actions with no body render nothing: a push, a resolve, an approval without a note, an upload, and a re-request of a reviewer. A note to the reviewers is its own summary-comment item.
- **Render check**: every body passes the render check before the sheet is shown: the sheet's `node "$EOS_CORE/tools/run-state/ledger.mjs" append --check <sheet> <bodies>` runs it (a body under `ship/` gets the render check only, no label check), and `node "$EOS_CORE/tools/run-state/checks.mjs" render <files>` runs it alone when nothing is appended. A failure blocks the sheet until the body is fixed.
- A B answer re-renders the edited body, runs the render check, shows it, and waits for a new yes. An unseen body is never posted.

## 3. What every outward sheet shows

An item that cannot run (`X-DEP`: no route, no EP-pr, no host procedure, no login) stays on the sheet with what is missing and its body file, so a blocked item is never mistaken for a missing one. Each PR item names its base and where that base came from. Under tracker `kind: none` the sheet says "no tracker bound" and offers no ticket comment.

## 4. Branch-base checks

- **New branch**: cut after a fetch from `origin/<pr_base>` of its repository, never from another branch (`shared/workspace.md` §2a). Before its first push: `git merge-base HEAD origin/<pr_base>` equals the recorded base SHA, and `git log origin/<pr_base>..HEAD` lists only this run's commits.
- **Existing PR branch** (pr-feedback): after a fetch, `origin/<branch>` still equals the PR head the run started from, and `git log origin/<branch>..HEAD` lists only this run's commits.
- **Right before any push**, read the PR state: a merged PR whose host deleted the branch would be recreated by the push.
- **A branch that moved on the host** (a host sync such as "Merged dev into <branch>", or another push), when its push item is answered A: no new question. Fetch, merge `origin/<branch>` (never rebase, reset or force; the message through a file, [R-GIT-01]), rerun what the merge reaches of the playbook's proof at the merged HEAD, then push. The new merge base with `origin/<pr_base>` becomes the recorded base, the host's merge commit counts as the run's, and the ship sheet's lines name the merged HEAD.
- Any other mismatch, a merge conflict, or a merged commit that touches an approved file stops before the push and is reported, with numbered choices.

## 5. Acting

Three steps for each outward action, in order.

1. **Pre-action check**, one call: `node "$EOS_CORE/tools/run-state/ledger.mjs" outward <run> <action> <target> --answer <sheet>/<item>`, naming the owner's answer the action rests on and the `side_effect` target key: a push `<repo>@<branch>@<head sha>`, a PR `<repo>@<branch>`, any other `<repo>#<pr>/<thread or comment id>` (a commit's line: `<repo>@<branch>#<change>`). It checks both that the action is not already done (a `side_effect` line of that action and target) and that the owner's answer exists. Exit 0: act. Exit 1 printing `already done`: skip it. Exit 1 printing the reason otherwise: no owner answer covers it, and the item waits at its sheet. Hyper's mode line covers the push and the PR only (`shared/hyper.md` §3, §4); for any other action the call exits 1 with no owner answer named. Exit 2 is a usage error or an unreadable ledger: fix it, never act on it.
2. **Act**, through the route: `route: skill` invokes that skill as EP-pr says; `route: rest` follows the host procedure; no EP-pr, no host procedure for the `pr_host`, or a write the host procedure does not define is `X-DEP` (a dependency is unavailable): record the status and message, retry once only after a changed condition, and the item stops at the sheet and goes to Not done. A ticket comment goes through the `tracker` binding (its skill or adapter), converted to the tracker's markup when the adapter says so; the tracker's other writes (a transition, an assignment, a field edit) run only as an item the owner answered A: the [R-OUT-01] `ask` rules on the tracker write tools prompt for each (`rules/index.md`), and through an adapter run as a script, prose only. Credentials are only what the host procedure names (env-var names, or the CLI's own login), never a value. A named credential that is unset or rejected is a blocker to ask at once ([R-ASK-01], [R-ACCT-01]): never another skill's or another context's credential in its place. A PR create first lists the open PRs of its source branch; one found is reused, not duplicated. Payload files live in the run's own `<run>`, because parallel runs overwrite each other's.
3. **`side_effect` line and read-back**: append the `side_effect` line at once, with `answer: "<sheet>/<item>"` (the same item; none for a push or PR under hyper), then re-read what the host or tracker stored and compare it with the rendered file (same text after line-ending normalisation, no literal `\n`, no `undefined`, no unfilled placeholder; for an inline comment the same path and line; for a PR create, the host's base equal to `pr_base` and its head equal to HEAD, the fields the host procedure names). A difference or a mismatch is reported, never fixed by an unapproved edit, and the PR is not edited, closed or recreated without an item for it. For a binary upload (a media file attached to the ticket or PR, item 4.{n}): delete the local file, from vault evidence and from any copy in the product tree, once the read-back confirms the host holds it. No binary stays in the vault after the run closes.

**Never**: merge or deploy, whatever the answer (`shared/delivery-contract.md` §1 item 1). **Only as an item the owner answered A**: decline, close, change a PR's base, delete a branch.
