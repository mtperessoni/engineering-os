# Fix patterns

Read when: you propose the first fix on a findings sheet (step 9). The smallest fix that closes each kind of finding ([R-DEL-03]). Propose something else only when the item's evidence shows this one would not close it, and say why on the item.

| Check | Smallest fix | Not this |
|---|---|---|
| `link`, `anchor` | Point the link at the file or heading that exists now; when the target is gone for good, drop the link and keep the text | Recreating a deleted file only to satisfy the link |
| `path`, `tool` | Correct the path; for something not built yet, add "planned" and the slice that builds it on the same line | Creating an empty file |
| `rule-id` | Use the ID the rule has in `rules/`; when the rule does not exist, cite the document that holds the decision instead | Adding a rule to make a citation valid (that is a rule change, [R-DEL-06]) |
| `machine-path` | Write `$EOS_CORE/...` or `<Vault>/...`; a machine-specific location goes to a git-ignored `local/` file the tools read | Replacing one machine's path with another's |
| `language` | Translate into English; a verbatim owner prompt stays as a quote in double quotes | Deleting the owner's quoted trigger examples from a description |
| `term`, J-09 | Move the text to the project's Vault folder and leave a project letter in Core | Allowlisting a client term without the owner's yes on that row |
| `frontmatter`, `skill-size` | Fix the key; move a long step's detail into a reference with a "read when" pointer from the step | Splitting SKILL.md into two skills |
| `pointer` orphan | Add a pointer from the one step that needs the file, with "read when"; when no step needs it, delete the file | Pointing to it from a general "see also" list |
| `pointer` missing | Create the file the step needs, or point the step at the file that holds the content now | Removing the step |
| `read-when` | Add one line under the title: "Read when <the trigger>." | A line that says only what the file contains |
| `dup-sentence`, J-06 | Keep the sentence in its canonical file; replace each other copy with the rule ID or a link | Rewording the copies so the checker stops seeing them |
| `adr-status`, J-07 | Change the status line to what the evidence shows (`accepted <date>`, `superseded by <ID>`), or reword the index row | Rewriting the decision itself |
| `stale-enforced` | Mark the item *candidate* and name the slice that builds the check, or name the check that runs today | Building the tool inside the audit |
| `load-line`, `doc-size` | Add the load line; move a large section into its own file linked from an index row | Cutting content a step reads |
| `index-orphan` | Add the index row; when nothing needs the file, archive it | Linking it from an unrelated page |
| J-01, J-10 | Add the missing element as one line at the step that lacks it (often the "owner says no" branch), worded only from what a document of the scope already names (cite its `file:line`); when no document names it, a No-fix row for the owner | Rewriting the procedure; inventing a failure path, owner or policy |
| J-03, J-04 | Delete the block; keep a one-line status note when a reader needs the date | Moving the narration to another document |
| J-05, J-11 | Propose the move or merge as its own item with the target file; the move itself is a separate delivery when it touches more than a few files | Moving content and editing it in one step |
