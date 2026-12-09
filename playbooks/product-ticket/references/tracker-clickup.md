# ClickUp

Read at Dedup when the project's `tracker` binding is ClickUp; Publish uses it again. Field names below were read from one ClickUp connector's create-task schema on 2026-11-17 (confirmed for that connector); another connector may name them differently, so verify in the client. Facts marked (probable) were not confirmed.

## 1. Dedup

Use the connector's search or task filter with the symptom's or outcome's words, the error string or the area, in the list the binding names; include closed tasks of about the last 90 days.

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

## 3. Publish

Create with the fields above, then add links. Read the task back (SKILL.md Done when 2) and give the owner the task as a link with its name.
