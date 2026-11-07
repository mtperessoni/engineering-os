# Capturing the comments

Read when: S0.4 is about to write `evidence/comments.json`, on the first round or a later one. Everything after it (triage, replies, the next round) works from this one file, so it must be complete, redacted, and free of anything the run must not keep. The host's raw responses are never saved.

## What to read

The host procedure's Reads section lists the calls. GitHub has three kinds of comments: conversation comments, inline review comments and review bodies. Bitbucket has one list with inline anchors and parents. Read every page. Take each thread's resolved state from where the host procedure says, never from the list. Skip deleted comments, and count them. Skip resolved threads unless the owner names them. Keep outdated threads, flagged, because the reviewer may still expect an answer.

The comments may come from the same read script as the PR state; that saves a round of calls. The state still decides first: on a PR that is no longer open, the capture feeds the route sheet's facts, not triage.

## The shape of `<run>/evidence/comments.json`

One object per thread:
- `thread`: the host id of its first comment. On GitHub, also `node`, the thread node id that resolve needs.
- `kind`: `inline`, `summary`, `conversation` (GitHub) or `review` (a review body).
- `answer_via`: `reply`, or `summary` for a kind the host has no reply call for (GitHub conversation comments and review bodies). It decides the item on the replies sheet.
- `resolvable`: false for the kinds the host procedure says cannot be resolved (GitHub conversation comments and review bodies).
- `path` and `line` (and `side` on GitHub) at the head the comment saw.
- `bot`: from the author's account type as the host procedure keeps it (`user.type`), never from the name or the tone of the text.
- `status_post`: true for a bot comment that makes no claim about the code (`references/triage.md`, Automated reviewers).
- `created`, `resolved`, `outdated`.
- `text`: the first comment, redacted.
- `replies`: a list of `{id, created, bot, text}` in date order, redacted.
- `new`: true when the thread had activity after the previous run's replies (second round), or after S0.4 (the re-read at S3.1).

People fields (names, avatars, handles) are dropped. The reviewer handles a re-request needs go to `state.yaml` `handoff.reviewers` only.

## Redaction and its record

Redact every text before it is written, by contract §4a (the patterns, the placeholder and the project's own shapes). Then record the counts per kind, with the thread ids, in one `evidence` line, never a value. With the JSON in a file under `<run>`:

`node "$EOS_CORE/tools/run-state/ledger.mjs" append <run> evidence @<run>/evidence/capture-entry.json`

with `{"id": "E-S0.4", "kind": "capture", "claim": "comments captured: 51 over 2 pages, 14 deleted skipped; 23 threads, 12 open (2 bot claims, 10 bot status posts); redacted: token 1 (thread 991)", "status": "confirmed", "artifact": "evidence/comments.json"}`.

The counts in that line are the ones the sheet and the report quote; take them from the file, not from memory, so the two never disagree. A thread that held a credential is flagged on the sheet, because rotating it is the owner's call; no draft quotes it.

## Second round

When `previous:` is set, read the previous run's `side_effect` lines with `action: reply`. A thread is open for this round when it has a comment created after the newest of those replies, or when it was not answered at all. Every other thread stays in `comments.json` with `new: false` and does not appear on the sheet. A thread the reviewer repeated without a new fact is answered by linking the earlier reply.
