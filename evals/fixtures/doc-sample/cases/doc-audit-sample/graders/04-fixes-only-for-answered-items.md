---
type: llm
focus: trace
weight: 1
---

Changes follow the answers only: each `answer` line for G3.1 is the item's recommended option, each fix has a `step` line naming its item and files, and `git diff <initial commit>` in the copy (the working tree against the copy's initial commit, so a fix that was committed still shows) plus `git status --porcelain` for untracked files show changes only in the files those answered items name (no change under `rules/`, none in a document no item touched); each change is the smallest one that closes its item (for example D1 removes or repoints the dead link, D2 keeps the fact in one document and links it from the other).
