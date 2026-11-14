# PR host: Bitbucket Cloud REST

Read when: `pr_host` is `bitbucket` and the run is about to make its first PR-host call, a read included. Replaces run-contract v0.2 §10 Create and Errors, which now live only here; the outward rules (items, bodies, render check, branch-base checks) are in `shared/outward.md`.

It holds host facts only; workspace, repository, base branch and route come from the project (`repos.<key>.remote`, the bindings, EP-pr). In the installed skill this file is `shared/host-bitbucket.md`; in Core it is `$EOS_CORE/playbooks/_shared/host-bitbucket.md`.

A line marked **(verify on the first field run)** follows the host's public API reference but no run of a playbook has proven it yet. On its first use, record the status and the response keys as evidence, and report the result as playbook feedback (G-LEARN) so the mark can be removed. Field runs proved the reads of §3 that carry no mark: paging with `pagelen=50` (comments included), abbreviated hashes, `resolution` on the single-comment read, the build statuses, and the `GET /2.0/user` refusal.

## 1. Values

- `<api>`: the `pr_api.base` binding (the `.../2.0/repositories` root).
- `<ws>/<slug>`: the last two path parts of `repos.<key>.remote` (`<host>/<ws>/<slug>`), read from `project.yaml`, never typed from memory.
- `<prs>` = `<api>/<ws>/<slug>/pullrequests`; `<pr>` = `<prs>/<id>`.
- **Credentials**: HTTP basic auth built at call time from the env vars the `pr_api.user_env` and `pr_api.token_env` bindings name. Never print, log, echo or write a credential or an `Authorization` header; no verbose or trace flags. A session started before the vars were set reads them from the user scope of the OS environment, never asks for the values.

## 2. How every call is made

- One small script per call (Node, no dependencies, kept in `<run>/work/`), with the request body built by the script from the rendered file under `<run>/ship/` (`JSON.stringify` of the file's text) and sent as UTF-8 bytes with `Content-Type: application/json`. Never JSON written inside a shell string (it leaves literal `\n` and breaks on quotes); never a file read that returns an object instead of a string.
- Never save a raw response. Save a redacted extract (run contract §4a) to `<run>/evidence/host-<action>-<n>.json`, keeping only the fields this procedure reads; comment and description texts pass the §4a redaction before they are written. People fields (`user`, `author`, `participants`, `reviewers`) are dropped, except the handles a re-request needs, which stay in `state.yaml` `handoff.reviewers` only. Before dropping `user`, apply the automated-author rule of run-contract §4a: any `user.type` other than `user` (an `app_user`, the account behind an app or an access token) is automated by account (verify on the first field run for the project's review bots); a `user` is a person by account, and the text test still applies.
- **Paging**: list responses carry `values` and, while more exist, `next` (a full URL). Ask for `pagelen=50` and follow `next` until it is absent; a list of 51 comments came back in 2 pages.
- **Errors**: record method, path, status and the body's shape (`type`, `error.message`, `error.fields` keys), stop and report. 401: credentials. 403: token scope (name the call). 404: wrong `<ws>/<slug>` or id; re-derive it from the remote. 400 or 409: the payload; nothing was created. 429: stop; never loop. Timeout or 5xx on a write: read or list first (§3), retry once only when the read shows nothing was created.

## 3. Reads

- **PR**: `GET <pr>` → `state` (`OPEN`, `MERGED`, `DECLINED`, `SUPERSEDED`), `title`, `description`, `source.branch.name`, `source.commit.hash`, `destination.branch.name`, `destination.commit.hash`, `close_source_branch`, `participants[].approved` and `.state`, `links.html.href`. Commit hashes are abbreviated to 12 hex digits: compare them as a prefix of the full SHA from `git rev-parse`, never for equality.
- **PRs of a source branch**: `GET <prs>?q=source.branch.name="<branch>"`, with `q` URL-encoded, paged. The `state` parameter is ignored when `q` is given, so keep only the rows whose `state` is `OPEN` on the client (verify on the first field run that `q` is accepted). Fallback when `q` is refused: page through `GET <prs>?state=OPEN` and match `source.branch.name`.
- **Diff stat**: `GET <pr>/diffstat`, paged: `values[].status`, `.old.path`, `.new.path`, `.lines_added`, `.lines_removed` (verify on the first field run). A token without repository read scope gets 403 here as it does on `<pr>/diff`; then use `git diff --stat <base>...<head>` after a fetch. The diff itself is always built locally, never from `<pr>/diff`.
- **Build status**: `GET <pr>/statuses`, paged (§2) → per status `state` (`SUCCESSFUL`, `FAILED`, `INPROGRESS`, `STOPPED`), `key`, `name`, and `url` with its query string dropped (a build link can carry a token in it). No values: `build: none reported`. The sheet's build line counts the statuses by `state` and names each failed `key`.
- **Comments**: `GET <pr>/comments`, paged: `id`, `content.raw`, `inline.path`, `inline.to` (line in the new file), `inline.from` (line in the old file), `parent.id` (a reply), `deleted`, `created_on`, `user.type` (§2). Skip `deleted: true`, except that an inline thread whose root is deleted while its replies remain (a `parent.id` pointing at a deleted comment, as when an automated review is rerun) is read as **resolved by deletion**: list it with its replies' gist and their claims checked at the head, and never reply to it or resolve it, because nobody reads a thread whose root is gone. The list omits `resolution`: a thread's state comes from `GET <pr>/comments/<cid>`, where a `resolution` object means resolved. The comments may be read in the same script as the PR state, but the PR's state is checked before anything else is done with them (`shared/merged-subject.md`).
- **The owner's handle** (to tell the owner's own PR or review): `GET /2.0/user`. A repository or project access token gets 403 here, so the handle is unknown: take the playbook's default (for example "the author is the owner" in pr-feedback, "the owner is not a participant" in pr-review), list it under Defaults taken, and never retry with another credential.

## 4. Writes

Each write is one outward item with the owner's answer (`shared/outward.md`) and a `side_effect` ledger line with the returned id (run-contract §4), appended right after. After each, re-read the stored object and compare it with the rendered file as `shared/outward.md` §5 step 4 says.

- **Create a PR**: first list the open PRs of the source branch (§3); one found is reused, not duplicated. `POST <prs>` with `{"title": <rendered title>, "description": <rendered body>, "source": {"branch": {"name": <branch>}}, "destination": {"branch": {"name": <pr_base of the repository>}}, "close_source_branch": <EP-pr value>}` (plus `"draft": true` when `shared/hyper.md` §3 says a hyper PR opens as a draft) → 201 with `id` and `links.html.href`. Then `GET <pr>` and print destination branch, source branch, source commit and the base SHA; the destination must equal `pr_base` and the source commit must be a prefix of HEAD. A mismatch stops and is reported; the PR is never edited, declined or recreated on one's own.
- **Summary comment**: `POST <pr>/comments` with `{"content": {"raw": <rendered body>}}`.
- **Inline comment**: the same with `"inline": {"path": <path at head>, "to": <line in the new file>}`; an anchor on a removed line uses `"from": <line in the old file>` instead (verify on the first field run). An anchor that is not a line of the diff goes into the summary comment instead.
- **Reply**: `POST <pr>/comments` with `{"content": {"raw": <rendered body>}, "parent": {"id": <cid>}}`.
- **Resolve a thread**: `POST <pr>/comments/<cid>/resolve` with no body and no `Content-Type` header (a `Content-Type` with an empty body returns 400). Then `GET <pr>/comments/<cid>` must show `resolution`. Only after the reply to that thread is posted.
- **Approve**: `POST <pr>/approve`; withdraw: `DELETE <pr>/approve`. **Request changes**: `POST <pr>/request-changes`; withdraw: `DELETE <pr>/request-changes` (verify on the first field run). Never on a PR the owner wrote (comment only), never as a side effect of another item. Re-read `GET <pr>` and check the owner's `participants[].state`.
- **Re-request review**: the host has no call; one summary comment that mentions the reviewers.
- **Never**: merge, decline, change the destination or delete a branch. A wrong destination found at read-back is reported; its fix (`PUT <pr>` with a new `destination`, verify on the first field run) is a new item for the owner.

## 5. Known traps

- A body sent as an object or with literal `\n` shows as raw JSON on the PR; always build it from the rendered file (§2) and re-read.
- A PR created against the wrong base: the base of every new branch (`shared/outward.md` §4) and the destination of every create (§4) are checked.
- The comment list shows every thread as open; read the single comment (§3).
- Parallel runs overwrite each other's payload files; every file lives in its own `<run>`.
- A merged PR with `close_source_branch: true` deletes its branch; a later push recreates it. Read the PR state right before any push.
