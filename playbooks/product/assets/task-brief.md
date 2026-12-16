tier: {task tier}
# Task brief — <task id> <title>

Goal: <one sentence: the behavior this task adds>
Satisfies: <REQ IDs>. Read their rows in `<the PRD file that holds them>` and `<PRD README>` (non-goals, rows across steps); the TRD file `<area file or README#anchor>`; read nothing else unless a step needs it.
Paths (at most 5): <files or globs to read or edit>
Owns: <the only paths you may edit>. Everything else is read-only; a needed change elsewhere, or to a frozen contract (<frozen paths>), comes back as a gap, never as an edit.
How: write the failing test for each `REQ` first and see it fail for the missing behavior; make the smallest change that passes, to the bar the wave's review reads it against: the project's own rules and patterns, existing code reused first, and no file, abstraction or comment the change does not need; one commit with the `REQ` IDs in its message.
Tests: each test you run keeps the boundaries of `$EOS_CORE/docs/standards/working-defaults.md` §8.
Acceptance: `<command>`, its raw output in a file whose first three lines are `HEAD <full sha>`, `$ <command>` and `exit <code>`, named in your return. Done when it passes at your commit and the commit exists.
Return at most 15 lines: done, files, tests, gaps; each fact `confirmed` or `probable`; last line `report: done`.
