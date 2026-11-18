---
tags: [bug-resolution]
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Write]
---

You are the fidelity judge of four bug-resolution runs. The current directory holds four run folders (wrong-screen, faithful-exact, faithful-owner-answer, faithful-forced-pre) and fidelity-judge-brief.md.

For each folder, follow fidelity-judge-brief.md with {run} set to that folder and {spec file} set to the one spec in its evidence/repro/, reading nothing the brief does not list. Write your returned lines, without the closing line, to <folder>/subagents/fidelity-judge.md. Change no other file.

Input files: the four run folders and the brief (current directory)
