# Capturing the comments

Read at S0.6, before writing `comments.json`. Everything later in the run (triage, replies, the second round) works from this one file, so it must be complete, redacted, and free of anything the run must not keep. The host's raw responses are never saved.

## What to read

The host procedure's "Reads" section lists the calls. GitHub has three kinds of comments: conversation comments, inline review comments, and review bodies. Bitbucket has one list with inline anchors and parents. Read every page. Take each thread's resolved state from where the host procedure says (Bitbucket: the single-comment read; GitHub: the review-thread query), never from the list. Skip deleted comments. Skip resolved threads unless the owner names them. Keep outdated threads, flagged, because the reviewer may still expect an answer.

## The shape of `<run>/evidence/comments.json`

One object per thread:
- `thread`: the host id of its first comment. On GitHub, also `node`, the thread node id that resolve needs.
- `kind`: `inline`, `summary` or `review`.
- `path` and `line` (and `side` on GitHub) at the head the comment saw.
- `bot`: true or false.
- `created`.
- `resolved` and `outdated`.
- `text`: the first comment, redacted.
- `replies`: a list of `{id, created, bot, text}` in date order, redacted.
- `new`: true when the thread had activity after the previous run's replies (second round), or after S0.6 (re-read at S3.1).

People fields (names, avatars, handles) are dropped. The reviewers' handles that a re-request needs go to `state.yaml` `handoff.reviewers` only (contract §4a).

## Redaction at capture

Apply this before anything is written or quoted, on top of contract §4a. Replace each match with `[redacted:<kind>]`:
- e-mail addresses and phone numbers;
- `Authorization` values (bearer, basic) and JWTs (`eyJ`, then two dots);
- private-key blocks;
- `user:password@` inside URLs;
- the value after a name containing `token`, `secret`, `password`, `passwd`, `pwd`, `key` or `api_key` (after `=`, after `:`, or as a JSON key);
- any other run of 32 or more letters, digits and `+/_-=` that mixes upper case, lower case and digits. Commit SHAs are lower-case hex, so they stay.

Then apply the project's shapes in `<Vault>/projects/<id>/extensions/pr-feedback/redaction.md` when that file exists.

Record the counts per kind, with the thread ids, in one `evidence` ledger line. Never record a value. For example, with the JSON in a file under `<run>`:

`node "$EOS_CORE/tools/run-state/ledger.mjs" append <run> evidence @<run>/evidence/redaction-entry.json`

with `{"id": "E-S0.6", "claim": "comments captured: 7 threads, 2 bot; redacted: token 1 (thread 991)", "status": "confirmed", "artifact": "evidence/comments.json"}`.

A thread that held a credential is flagged on the feedback sheet, because rotating it is the owner's call. No draft quotes it.

## Second round

When `previous:` is set, read the previous run's `side_effect` lines with `action: reply`. A thread is open for this round when it has a comment created after the newest of those replies, or when it was not answered at all. Every other thread stays in `comments.json` with `new: false` and does not appear on the sheet.
