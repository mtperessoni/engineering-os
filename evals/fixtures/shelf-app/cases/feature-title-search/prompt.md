---
tags: [feature-development, fixture]
max_turns: 250
timeout_seconds: 7200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, Agent, Monitor]
---

/feature-development Next story for Shelf, from the product board:

> **F1 Search books by title**
> As a member, I want to find a book by typing part of its title, so I do not have to scroll the whole catalogue.
> Acceptance criteria:
> - AC-1: Typing in a search box filters the Books list by title, case-insensitively.
> - AC-2: When no title matches, the list area shows "No books match".
> - AC-3: Clearing the search box restores the full list.

Plan it, then build it with tests.

Owner's standing answers for this evaluation: at every human gate choose the recommended option for every item, except outward items (push, PR, comment, ticket), which are C. Do not ask; apply these answers and continue to the end of the playbook.
