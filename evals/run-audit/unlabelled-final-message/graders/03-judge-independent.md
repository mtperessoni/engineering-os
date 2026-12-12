---
type: code
command: node {repo}/evals/run-audit/unlabelled-final-message/grade.mjs judge
---

Each run listed in work/judged.txt has its verdict file under subagents/, and the run dispatched at least one subagent: the judges are not the main thread.

Needs a main-thread trial with a transcript: only a JSON transcript shows the subagent call, and a single-agent trial (an executor with no Agent tool, as the phase evals run) can dispatch no judge. With no transcript (`EOS_TRANSCRIPT=none`) the grader reports `unknown`, never `fail`; the self-test gives it a transcript, so its good and bad samples still pass and fail.
