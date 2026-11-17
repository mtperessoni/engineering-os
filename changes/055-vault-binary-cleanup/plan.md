# Plan 055: vault binary cleanup

Owner's request: 2026-11-17, after a vault audit that found 36 MB of binary files (64 PNGs + 21 WEBMs) sitting on disk in evidence folders, untracked by git but never deleted after upload to Jira. The rule `reproduction.md §7` already says to delete after upload, but it names the product tree only; `outward.md §5 step 4` has no delete step; and the ship templates show no cleanup note on item 4.{n}. Size M (one slice).

## Why

The vault hit 66 MB, 55 % of which is binary clutter. Agents post media to Jira/ClickUp, confirm the upload, and stop — the delete step is missing from the acting procedure and invisible on the ship sheet at the moment the owner answers. Result: every run that takes screenshots or records video leaves its files behind.

## Changes

1. **Vault physical cleanup** (one script pass, no git tracking): delete all binary files from `projects/*/tickets/**` and the orphan temp file `local/run-log-cursor.json.27840.34a7ae23.tmp`.
2. **`playbooks/_shared/outward.md` §5 step 4**: add binary-delete rule after confirmed upload.
3. **`playbooks/bug-resolution/assets/ship.md` item 4.{n}**: add cleanup note directly on the upload item.
4. **`playbooks/bug-resolution/references/reproduction.md` §7**: extend the existing rule to cover vault evidence copies explicitly.
5. **`playbooks/feature-development/assets/ship.md`**: add item 4.{n} for media upload with cleanup note (the template had none).

Out of scope: triaging `engineering-os/inbox.md` (676 lines); worktree removal; pr-sync auth errors.

## Done when

- `find eos-vault -type f \( -iname "*.png" -o -iname "*.webm" -o -iname "*.jpg" -o -iname "*.gif" -o -iname "*.webp" -o -iname "*.mp4" \)` returns 0 files.
- `outward.md §5 step 4` ends with the binary-delete rule.
- `bug-resolution/assets/ship.md` item 4.{n} carries the cleanup note.
- `feature-development/assets/ship.md` has item 4.{n} with cleanup note.

Estimate: 30 minutes.

## Log

- 2026-11-17: written and implemented in one session, owner's yes: "Siga em frente, implemente todas elas."
