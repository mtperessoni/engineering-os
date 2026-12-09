# Worktrees

Read when the Worktrees phase starts.

Every removal needs the owner's yes, one reply per batch: a removal cannot be undone for ignored files. The summary already groups them by repository and risk, so the list repeats those groups and never one line per worktree.

| Group | Means | On the list |
|---|---|---|
| `removable` | clean, on the remote, unused, untouched for a day | under "Needs an answer", one batch per repository: "remove N, nothing is lost" |
| `leftovers` | clean and pushed, but ignored files would go (run outputs, reports) | under "Needs an answer", one batch per repository, naming what is lost from the summary's "leftovers lost on removal" line |
| `code` | changes in the tree, or a branch not on the remote | under "For you", one line per repository with the count: the owner settles them in that project's own session. The tool refuses to remove them, whatever the answer |
| `keep` | in use by a session, process or scheduled task, named by an open run, locked, or touched in the last day | a count only |

Runs never remove their worktrees (`shared/workspace.md` §2a step 5): this is the only place one goes, once its work is done and merged. The tool's groups do not check merges, so before a batch, check each `removable` and `leftovers` item yourself: its branch is listed by `git branch -r --merged origin/<pr_base>`, or its PR is merged on the host (a squash merge leaves the branch unlisted), or, for a detached tree with no branch, the subject its name carries has its PR merged or its run closed `done` with nothing to ship. One that is not moves to `keep`, counted as "waiting for merge". Read an item from the map when a batch needs it. Look at any ignored folder you do not recognize before calling it a leftover (the item's `ignored`): a folder of work with no other copy goes on the list by name, as its own number, and out of the batch.

Apply a yes with `node "$EOS_CORE/tools/alerts/scan.mjs" act --map <map> --items <ids> --yes`. The tool checks the proof again and refuses an item that changed since the owner saw it. It drops the worktree's untracked links first (`node_modules` is often a junction into the main checkout, shared with every other worktree) and removes without `--force`, so git refuses a tree with changes.

The branch stays: removal deletes the folder, never the branch or its commits. Ignored files do not stay, which is why the list names them.

One limit the list must say: a process whose only tie to the folder is its current directory cannot be seen, so "unused" means no session, command or scheduled task names it. A folder with no ticket in its name may be permanent (a job's checkout, a shared tool's): name those apart, one per line, so the yes is about them. Before a batch, tell the owner to close anything they left running by hand in those folders.

When the act names a file of the owner's workspace tool, refresh it after the batch with the skill whose description names that file; if no skill does, name the file on the list.

A removal that fails, or a folder that stays behind because something holds a file, goes to the report with the tool's message. Never retry with force and never stop the holder to free the file.
