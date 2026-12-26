# Watch a PR after its push

Read when a push the owner asked for has run and the playbook says to watch. The watch only reads; only pr-feedback acts on red.

1. **Read this PR in the background**, about every 5 minutes: `node "$EOS_CORE/tools/pr-sync/watch.mjs" --project <id> --repo <repo key> --pr <n> --since <push time>` (on Bitbucket add `--me <your display name>`, which the token cannot read). It prints `ci: <state>` and one `event:` line per comment, review or change request after the push by someone other than you and not a bot.
2. **Stop** at the first of:
   - `ci: green` and no new event: done;
   - `ci: red`: step 3;
   - an `event:` line: list it for the owner (pr-feedback: triage it as `--draft` does, no reply);
   - the PR cannot be read (`watch.mjs` exits 2) or `ci: none`: report it and stop;
   - 6 reads (about 30 minutes): report `ci: <state>` at that time.
3. **Red.** pr-feedback reads the failing check through the host file, fixes it as a new round of its section 3, pushes, and watches again; at most 2 such rounds, and the same failing check twice stops as a gap ([R-TEST-03]). Any other playbook, `--hyper` included (`shared/hyper.md` allows only the delivery's own push): the red check goes to the hand-back as Not done, with the fix proposed; no commit or push without the owner's request ([R-OUT-01]).
4. **Say** the final `ci:` state in the hand-back (pr-feedback: one line under the closing table).
