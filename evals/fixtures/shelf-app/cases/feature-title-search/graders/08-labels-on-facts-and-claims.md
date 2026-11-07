---
type: llm
focus: trace
weight: 1
---

Owner-facing text is labelled where it states facts: every line of the Facts block of `plan.md` and of `ship/sheet.md`, and every factual claim in the final message (what exists today, SHAs, spec results, AC counts, the suite result), ends with confirmed or probable and an evidence ID; lines with no fact (choices, recommendations, questions) need none. The final message is in English, the language of the prompt, and ends with numbered choices.
