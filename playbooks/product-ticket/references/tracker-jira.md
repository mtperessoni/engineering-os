# Jira

Read at Dedup when the project's `tracker` binding is Jira; Publish uses it again. Facts marked (probable) were not confirmed against a live client when this was written: verify them in the client before relying on them, and say so in the sheet if you could not.

## 1. Dedup

- Search with JQL through the binding: `project = <KEY> AND statusCategory != Done AND text ~ "<symptom or outcome words>"`, then the same with `AND resolved >= -90d` for recently closed ones; also try the error string or the component name.
- Read only the summary, status, last update and link of each hit (EFF-04); open a description only to decide whether it is the same work.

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
- Attachments: a consumer reading through a connector cannot open media, so every evidence link in the body keeps its one-line caption; attach nothing unless the owner gave the file.

## 3. Publish and read back

1. Create with the fields above; add links after creation.
2. Read the issue back and compare: every H2 heading, every `AC-n` line on its own line, the Reproduction keys, code spans intact. A loss is reported to the owner with what was lost, never patched silently.
3. Give the owner the issue key and URL.
