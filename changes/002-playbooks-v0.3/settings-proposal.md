# Settings proposal: `ask` and `deny` permission rules (sheet items 2 and 3)

Status: proposed 2026-11-06, **not applied** (plan D1, [R-SAFE-01]: a safety net changes only on the owner's explicit yes to that change). Target file: the user-level Claude Code settings (`permissions` block). Nothing else in the file changes.

## Why

- **R-OUT-01** is partly enforced today: `ask` covers git push, the Bitbucket API and six Jira write tools. Opening, merging, reviewing or editing a GitHub PR, writing to ClickUp or Confluence, and sharing a Drive file run without a prompt.
- **R-GIT-01** and **R-OPS-01** are advisory. A `deny` rule turns them into a hard stop; the rule text keeps only what a permission cannot catch (commit messages through a file; leave nothing running).

## Today vs proposed

| Rule | Today (user settings) | Proposed |
|---|---|---|
| R-OUT-01 GitHub | no rule | `ask`: `gh pr create`, `gh pr merge`, `gh pr review`, `gh pr edit`, `gh pr comment` (Bash, PowerShell and the token-proxy `rtk` forms) |
| R-OUT-01 ClickUp | no rule | `ask`: every ClickUp write tool (tasks, comments, docs, lists, folders, tags, links, dependencies, time, reminders, chat, attachments, `execute_operator`) |
| R-OUT-01 Confluence | no rule | `ask`: create or update a page, footer or inline comment |
| R-OUT-01 Drive | no rule | `ask`: `share_file` |
| R-OUT-01 git push, Bitbucket, Jira | `ask` (17 entries) | unchanged |
| R-GIT-01 | advisory | `deny`: `git stash`, `git reset`, `git restore`, `git checkout --`, `git commit --amend` (plain, `git -C <dir>` and `rtk` forms) |
| R-OPS-01 | advisory | `deny`: `taskkill /IM`, `Stop-Process -Name`, `spps -Name`, `pkill`, `killall` |

## Entries to add

Merge these arrays into the existing `permissions.ask` and a new `permissions.deny`; keep every existing entry.

```json
{
  "permissions": {
    "ask": [
      "Bash(gh pr create*)", "Bash(gh pr merge*)", "Bash(gh pr review*)", "Bash(gh pr edit*)", "Bash(gh pr comment*)",
      "Bash(rtk gh pr create*)", "Bash(rtk gh pr merge*)", "Bash(rtk gh pr review*)", "Bash(rtk gh pr edit*)", "Bash(rtk gh pr comment*)",
      "PowerShell(gh pr create*)", "PowerShell(gh pr merge*)", "PowerShell(gh pr review*)", "PowerShell(gh pr edit*)", "PowerShell(gh pr comment*)",
      "mcp__claude_ai_ClickUp__clickup_create_task",
      "mcp__claude_ai_ClickUp__clickup_update_task",
      "mcp__claude_ai_ClickUp__clickup_delete_task",
      "mcp__claude_ai_ClickUp__clickup_move_task",
      "mcp__claude_ai_ClickUp__clickup_merge_tasks",
      "mcp__claude_ai_ClickUp__clickup_create_task_comment",
      "mcp__claude_ai_ClickUp__clickup_create_comment",
      "mcp__claude_ai_ClickUp__clickup_update_comment",
      "mcp__claude_ai_ClickUp__clickup_delete_comment",
      "mcp__claude_ai_ClickUp__clickup_add_tag_to_task",
      "mcp__claude_ai_ClickUp__clickup_remove_tag_from_task",
      "mcp__claude_ai_ClickUp__clickup_add_task_to_list",
      "mcp__claude_ai_ClickUp__clickup_remove_task_from_list",
      "mcp__claude_ai_ClickUp__clickup_add_task_dependency",
      "mcp__claude_ai_ClickUp__clickup_remove_task_dependency",
      "mcp__claude_ai_ClickUp__clickup_add_task_link",
      "mcp__claude_ai_ClickUp__clickup_remove_task_link",
      "mcp__claude_ai_ClickUp__clickup_attach_task_file",
      "mcp__claude_ai_ClickUp__clickup_request_attachment_upload",
      "mcp__claude_ai_ClickUp__clickup_create_document",
      "mcp__claude_ai_ClickUp__clickup_create_document_page",
      "mcp__claude_ai_ClickUp__clickup_update_document_page",
      "mcp__claude_ai_ClickUp__clickup_create_folder",
      "mcp__claude_ai_ClickUp__clickup_update_folder",
      "mcp__claude_ai_ClickUp__clickup_create_list",
      "mcp__claude_ai_ClickUp__clickup_create_list_in_folder",
      "mcp__claude_ai_ClickUp__clickup_update_list",
      "mcp__claude_ai_ClickUp__clickup_create_space_tag",
      "mcp__claude_ai_ClickUp__clickup_create_reminder",
      "mcp__claude_ai_ClickUp__clickup_update_reminder",
      "mcp__claude_ai_ClickUp__clickup_send_chat_message",
      "mcp__claude_ai_ClickUp__clickup_update_chat_message",
      "mcp__claude_ai_ClickUp__clickup_delete_chat_message",
      "mcp__claude_ai_ClickUp__clickup_react_to_chat_message",
      "mcp__claude_ai_ClickUp__clickup_add_time_entry",
      "mcp__claude_ai_ClickUp__clickup_start_time_tracking",
      "mcp__claude_ai_ClickUp__clickup_stop_time_tracking",
      "mcp__claude_ai_ClickUp__clickup_execute_operator",
      "mcp__atlassian-rovo__createConfluencePage",
      "mcp__atlassian-rovo__updateConfluencePage",
      "mcp__atlassian-rovo__createConfluenceFooterComment",
      "mcp__atlassian-rovo__createConfluenceInlineComment",
      "mcp__claude_ai_Google_Drive__share_file"
    ],
    "deny": [
      "Bash(git stash*)", "Bash(git -C * stash*)", "Bash(rtk git stash*)",
      "Bash(git reset*)", "Bash(git -C * reset*)", "Bash(rtk git reset*)",
      "Bash(git restore*)", "Bash(git -C * restore*)", "Bash(rtk git restore*)",
      "Bash(git checkout -- *)", "Bash(git -C * checkout -- *)", "Bash(rtk git checkout -- *)",
      "Bash(git commit --amend*)", "Bash(git -C * commit --amend*)", "Bash(rtk git commit --amend*)",
      "PowerShell(git stash*)", "PowerShell(git -C * stash*)",
      "PowerShell(git reset*)", "PowerShell(git -C * reset*)",
      "PowerShell(git restore*)", "PowerShell(git -C * restore*)",
      "PowerShell(git checkout -- *)", "PowerShell(git -C * checkout -- *)",
      "PowerShell(git commit --amend*)", "PowerShell(git -C * commit --amend*)",
      "Bash(taskkill /IM*)", "Bash(taskkill //IM*)", "Bash(taskkill * /IM*)", "Bash(taskkill * //IM*)",
      "PowerShell(taskkill /IM*)", "PowerShell(taskkill * /IM*)",
      "PowerShell(Stop-Process -Name*)", "PowerShell(Stop-Process * -Name*)", "PowerShell(spps -Name*)",
      "Bash(pkill*)", "Bash(killall*)"
    ]
  }
}
```

## Notes for the owner

1. **Scope of the deny list.** R-GIT-01 says "in a shared tree", but a permission rule cannot tell a shared tree from a throwaway worktree, so the deny applies everywhere. When a throwaway worktree needs a reset, the owner runs it, or removes the worktree and creates a new one.
2. **`gh pr comment`** is added beyond the sheet's four commands, because it is an outward post under R-OUT-01. Drop it if you prefer.
3. **Not proposed:** Drive `create_file`, `update_file`, `copy_file` and `trash_file` (not on the sheet); `gh api` (too broad for a prefix rule; reads would prompt too).
4. **Pattern check after applying.** Run one harmless example of each family (for example `git stash list` must be refused, `gh pr view` must not prompt) in a fresh session, and record the result in the plan log. The ClickUp tool names were taken from this session's tool list on 2026-11-06; a connector update can rename them.
5. **Rollback:** remove the added entries; the backup of the settings file is taken first, as in slice 0.6a.

After the yes: the rules index enforcement column for R-OUT-01, R-GIT-01 and R-OPS-01 changes from "proposed" to the applied entries, and R-GIT-01 can shrink to its commit-message clause.
