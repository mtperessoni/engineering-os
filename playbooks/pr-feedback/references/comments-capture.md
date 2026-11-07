# Capturing the comments

Read when: S0.4 is about to write `evidence/comments.json`, on the first round or a later one. Triage, the replies and the next round all work from this one file, so it must be complete and redacted, and it must hold nothing the run may not keep. The host's raw responses are never saved.

## What to read

- The calls are in the host procedure's Reads section. Read every page of every comment kind it lists. Skip deleted comments, and count them. A thread whose root is deleted while its replies remain is **resolved by deletion**, as the host procedure defines it: it gets `resolved: deleted`, stays in the file and on the sheet's counts, and gets no reply or resolve item. Skip resolved threads unless the owner names them. Keep outdated threads and flag them, because the reviewer may still expect an answer.
- **Resolution state.** Take it from the read the host procedure names, never from the list. On Bitbucket that is one single-comment read per thread; on GitHub it is the thread-state query.
  - Write each result to `evidence/resolution-reads.txt`, one line per thread: the thread id, the call, the field read, and `resolved` or `open`.
  - Then append one `evidence` line per thread:
    - `id: E-S0.4-r<thread>`
    - `kind: read`
    - `claim: thread <id> <resolved | open> (<call>)`
    - `status: confirmed`
    - `artifact: evidence/resolution-reads.txt`
  - Why: the sheet's open-thread count rests on these reads. A count with no record per thread cannot be checked afterwards.
- **One script is fine.** The comments may come from the same read script as the PR state, which saves a round of calls. The PR state is still checked first: on a PR that is no longer open, the capture feeds the facts of the route sheet, not triage.

## The shape of `<run>/evidence/comments.json`

One object per thread:
- `thread`: the host id of the thread's first comment. On GitHub, also `node`, the thread's node id, which the resolve call needs.
- `kind`: `inline`, `summary`, `conversation` (GitHub) or `review` (a review body).
- `answer_via`: `reply`, or `summary` for a kind the host has no reply call for (GitHub conversation comments and review bodies). It decides which item the thread gets on the replies sheet.
- `resolvable`: false for the kinds the host procedure says cannot be resolved.
- `path` and `line` (and `side` on GitHub), at the head the comment saw.
- `bot` and `bot_by`, set by contract §4a: from the account type the host procedure reads, or from the comment's own text when it calls itself an automated or AI review.
- `status_post`: written as `"pending"` at capture for every automated thread (`false` for a person's); triage (S1.1) sets it to true for an automated comment that makes no claim about the code, else false (`references/triage.md`, Automated reviewers), and records the change with its own `evidence` line, so the capture line never describes a file that changed after it.
- `created`, `resolved` (from the resolution read above) and `outdated`.
- `text`: the first comment, redacted.
- `replies`: a list of `{id, created, bot, bot_by, text}`, in date order, redacted.
- `new`: true when the thread had activity after the previous run's replies (second round), or after S0.4 (the re-read at S3.1).

People fields are dropped (contract §4a). The reviewer handles that a re-request needs go to `state.yaml` `handoff.reviewers` only.

## Redaction and its record

Redact every text before it is written, by contract §4a. Then record one `evidence` line with the counts per kind and the thread ids, never a value. Put the JSON in a file under `<run>` and append it:

`node "$EOS_CORE/tools/run-state/ledger.mjs" append <run> evidence @<run>/evidence/capture-entry.json`

For example: `{"id": "E-S0.4", "kind": "capture", "claim": "comments captured: 51 over 2 pages, 14 deleted skipped; 23 threads, 12 open by 23 resolution reads (2 bot claims, 10 bot status posts); redacted: token 1 (thread 991)", "status": "confirmed", "artifact": "evidence/comments.json"}`.

The sheet and the report quote these counts. Take them from the file, so the two never disagree. When a thread held a credential, the sheet flags it, because rotating it is the owner's call. No draft quotes it.

## Second round

When `previous:` is set, read the previous run's `side_effect` lines with `action: reply`.
- **Open for this round**: a thread with a comment created after the newest of those replies, or a thread that was not answered at all.
- **Every other thread** stays in `comments.json` with `new: false` and does not appear on the sheet.
- **Repeated without a new fact**: a thread the reviewer repeated is answered by linking the earlier reply.
