# ClickUp

Read at Dedup when the project's `tracker` binding is ClickUp; Publish uses it again. Field names below were read from one ClickUp connector's create-task schema on 2026-11-17 (confirmed for that connector); another connector may name them differently, so verify in the client. Facts marked (probable) were not confirmed.

## 1. Dedup

- Use the connector's search or task filter with the symptom's or outcome's words, the error string or the area, in the list the binding names; include closed tasks of about the last 90 days.
- Read only the name, status, last update and link of each hit (EFF-04); open a description only to decide whether it is the same work.

## 2. Field mapping

| Ticket part | ClickUp create-task field |
|---|---|
| Title | `name` |
| List | `list_id`: from the binding; ask the owner on the sheet when none is set, never pick one |
| Type | `task_type` by name, only one that exists in the workspace |
| Priority | `priority` (`urgent`, `high`, `normal`, `low`), only when the owner gave one |
| Labels | `tags`; a new tag name is created by the connector, so use existing ones |
| Parent | `parent` |
| Estimate | `time_estimate` in minutes, only when the owner gave one |
| Everything else | `markdown_description`: the Markdown body with its H2 sections |

- Related or duplicate tasks are linked after creation with the connector's link tool.
- Comments are listed newest first, about 25 per page (probable). Put nothing in a comment that belongs in the body.
- Attachments: a consumer reading through a connector cannot open media, so every evidence link in the body keeps its one-line caption; attach nothing unless the owner gave the file.

## 3. Publish and read back

1. Create with the fields above, then add links.
2. Read the task back and compare: every H2 heading, every `AC-n` line on its own line, the Reproduction keys, code spans intact. A loss is reported to the owner with what was lost, never patched silently.
3. Give the owner the task as a link with its name.
