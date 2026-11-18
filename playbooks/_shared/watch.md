# Watch a PR after its push

Read when a push the owner asked for has run and the playbook says to watch. The watch only reads; what may happen on red is the calling playbook's.

1. **Poll in the background.** One shell loop, watched with Monitor (never a foreground sleep): every 5 minutes it runs `node "$EOS_CORE/tools/pr-sync/sync.mjs" --project <id>` and reads the PR's line in its subject's `remote.yaml` (`ci`, `events`).
2. **Stop** at the first of:
   - `ci: green` and no `comment`, `reviewed` or `changes_requested` event after the push's time: done;
   - `ci: red`: the playbook's red case;
   - a `comment`, `reviewed` or `changes_requested` event after the push: list it for the owner (pr-feedback: triage it as `--draft` does, no reply);
   - 6 reads, or 60 minutes: report `ci: <state>` at that time.
3. **Red.** pr-feedback, and a run under `--hyper`: read the failing check through the host file, fix it as a new round of the playbook's fix step (pr-feedback section 3, bug-resolution step 17 through its fix subagent, feature-development Build), push, and watch again. At most 2 such rounds; the same failing check twice stops as a gap ([R-TEST-03]). Any other run: the red check goes to the hand-back as Not done, with the fix proposed; no commit or push without the owner's request ([R-OUT-01]).
4. **Record** the final state once: in a run with a ledger, one `evidence` line (`ci`, the last event, the reads); in pr-feedback, one line under the closing table. Each poll's output stays in the transcript, never a file.

Stop the loop by its PID when it ends ([R-OPS-01]).
