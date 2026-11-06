# PR host: Bitbucket Cloud REST

The host procedure for `pr_host: bitbucket` (run contract §10). It holds host facts only; workspace, repository, base branch and route come from the project (`repos.<key>.remote`, the bindings, EP-pr). In the installed skill this file is `shared/host-bitbucket.md`; in Core it is `$EOS_CORE/playbooks/_shared/host-bitbucket.md`.

A line marked **(verify on the first field run)** follows the host's public API reference but no run of a playbook has proven it yet. On its first use, record the status and the response keys as evidence, and report the result as playbook feedback (G-LEARN) so the mark can be removed.

## 1. Values

- `<api>`: the `pr_api.base` binding (the `.../2.0/repositories` root).
- `<ws>/<slug>`: the last two path parts of `repos.<key>.remote` (`<host>/<ws>/<slug>`), read from `project.yaml`, never typed from memory.
- `<prs>` = `<api>/<ws>/<slug>/pullrequests`; `<pr>` = `<prs>/<id>`.
- **Credentials**: HTTP basic auth built at call time from the env vars the `pr_api.user_env` and `pr_api.token_env` bindings name. Never print, log, echo or write a credential or an `Authorization` header; no verbose or trace flags. A session started before the vars were set reads them from the user scope of the OS environment, never asks for the values.

## 2. How every call is made

- One small script per call (Node, no dependencies), with the request body built by the script from the rendered file under `<run>/ship/` (`JSON.stringify` of the file's text) and sent as UTF-8 bytes with `Content-Type: application/json`. Never JSON written inside a shell string (it leaves literal `\n` and breaks on quotes); never a file read that returns an object instead of a string.
- Never save a raw response. Save a redacted extract (run contract §4a) to `<run>/evidence/host-<action>-<n>.json`, keeping only the fields this procedure reads; comment and description texts pass the §4a redaction before they are written. People fields (`user`, `author`, `participants`, `reviewers`) are dropped, except the handles a re-request needs, which stay in `state.yaml` `handoff.reviewers` only.
- **Paging**: list responses carry `values` and, while more exist, `next` (a full URL). Follow `next` until it is absent; ask for `pagelen=50` (verify on the first field run whether a larger page is accepted).
- **Errors** (contract §10): record method, path, status and the body's shape (`type`, `error.message`, `error.fields` keys), stop and report. 401: credentials. 403: token scope (name the call). 404: wrong `<ws>/<slug>` or id; re-derive it from the remote. 400 or 409: the payload; nothing was created. 429: stop; never loop. Timeout or 5xx on a write: read or list first (§3), retry once only when the read shows nothing was created.

## 3. Reads

- **PR**: `GET <pr>` → `state` (`OPEN`, `MERGED`, `DECLINED`, `SUPERSEDED`), `title`, `description`, `source.branch.name`, `source.commit.hash`, `destination.branch.name`, `destination.commit.hash`, `close_source_branch`, `participants[].approved` and `.state`, `links.html.href`. Commit hashes are abbreviated: compare them as a prefix of the full SHA from `git rev-parse` (verify on the first field run).
- **PRs of a source branch**: `GET <prs>?state=OPEN&q=source.branch.name="<branch>"`, with `q` URL-encoded (verify on the first field run). Fallback when `q` is refused: page through `GET <prs>?state=OPEN` and match `source.branch.name`.
- **Diff stat**: `GET <pr>/diffstat`, paged: `values[].status`, `.old.path`, `.new.path`, `.lines_added`, `.lines_removed` (verify on the first field run). A token without repository read scope gets 403 here as it does on `<pr>/diff`; then use `git diff --stat <base>...<head>` after a fetch. The diff itself is always built locally, never from `<pr>/diff`.
- **Comments**: `GET <pr>/comments`, paged: `id`, `content.raw`, `inline.path`, `inline.to` (line in the new file), `inline.from` (line in the old file), `parent.id` (a reply), `deleted`, `created_on`. Skip `deleted: true`. The list omits `resolution`: a thread's state comes from `GET <pr>/comments/<cid>`, where a `resolution` object means resolved.

## 4. Writes

Each write is one outward item with the owner's answer (contract §9) and a `side_effect` ledger line with the returned id (contract §4), appended right after. After each, re-read the stored object and compare it with the rendered file: same start, no literal `\n`, no `undefined`, no unfilled placeholder; for an inline comment the same `path` and line.

- **Create a PR**: first list the open PRs of the source branch (§3); one found is reused, not duplicated. `POST <prs>` with `{"title": <rendered title>, "description": <rendered body>, "source": {"branch": {"name": <branch>}}, "destination": {"branch": {"name": <pr_base of the repository>}}, "close_source_branch": <EP-pr value>}` → 201 with `id` and `links.html.href`. Then `GET <pr>` and print destination branch, source branch, source commit and the base SHA (contract §10); a mismatch stops.
- **Summary comment**: `POST <pr>/comments` with `{"content": {"raw": <rendered body>}}`.
- **Inline comment**: the same with `"inline": {"path": <path at head>, "to": <line in the new file>}`; an anchor on a removed line uses `"from": <line in the old file>` instead (verify on the first field run). An anchor that is not a line of the diff goes into the summary comment instead.
- **Reply**: `POST <pr>/comments` with `{"content": {"raw": <rendered body>}, "parent": {"id": <cid>}}`.
- **Resolve a thread**: `POST <pr>/comments/<cid>/resolve` with no body and no `Content-Type` header (a `Content-Type` with an empty body returns 400). Then `GET <pr>/comments/<cid>` must show `resolution`. Only after the reply to that thread is posted.
- **Approve**: `POST <pr>/approve`; withdraw: `DELETE <pr>/approve`. **Request changes**: `POST <pr>/request-changes`; withdraw: `DELETE <pr>/request-changes` (verify on the first field run). Never on a PR the owner wrote (comment only), never as a side effect of another item. Re-read `GET <pr>` and check the owner's `participants[].state`.
- **Re-request review**: the host has no call; one summary comment that mentions the reviewers.
- **Never**: merge, decline, change the destination or delete a branch. A wrong destination found at read-back is reported; its fix (`PUT <pr>` with a new `destination`, verify on the first field run) is a new item for the owner.

## 5. Known traps

- A body sent as an object or with literal `\n` shows as raw JSON on the PR; always build it from the rendered file (§2) and re-read.
- A PR created against the wrong base: the base of every new branch and the destination of every create are checked (contract §10).
- The comment list shows every thread as open; read the single comment (§3).
- Parallel runs overwrite each other's payload files; every file lives in its own `<run>`.
- A merged PR with `close_source_branch: true` deletes its branch; a later push recreates it. Read the PR state right before any push.
