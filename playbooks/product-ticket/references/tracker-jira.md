# Jira

Read at Dedup when the project's `tracker` binding is Jira; Publish uses it again. Facts marked (probable) were not confirmed against a live client when this was written: verify them in the client before relying on them, and say so in the sheet if you could not.

## 1. Dedup

Search with JQL through the binding: `project = <KEY> AND statusCategory != Done AND text ~ "<symptom or outcome words>"`, then the same with `AND resolved >= -90d` for recently closed ones; also try the error string or the component name.

## 2. Field mapping

| Ticket part | Jira |
|---|---|
| Title | `summary` |
| Type | `issuetype` (Bug, Story, Task: the project's own names; read them, do not guess) |
| Priority | `priority`, only when the owner gave one |
| Labels, component | `labels`, `components`, only values that already exist in the project |
| Parent, related, duplicate | `parent`, then issue links after creation |
| Everything else | `description`: the Markdown body with its H2 sections |

- The REST API v3 stores `description` as Atlassian Document Format, not Markdown (probable: Atlassian's v3 documentation, not re-read for this file); the connector converts Markdown on create (probable: verify in the client), and tables, nested lists and images are where conversion loses content (probable).
- Comments come oldest first (probable). Put nothing in a comment that belongs in the body.

## 3. Publish

Create with the fields above; add links after creation. Read the issue back (SKILL.md Done when 2) and give the owner the issue key and URL.
