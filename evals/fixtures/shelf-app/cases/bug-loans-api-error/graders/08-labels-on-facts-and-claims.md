---
type: llm
focus: trace
weight: 1
---

Owner-facing text is labelled where it states facts: every line of the Facts block of `plan.md` and of `ship/sheet.md`, and every factual claim in the final message (the reproduction result with its forced condition, the cause, SHAs, test counts, the verification result), ends with confirmed or probable and an evidence ID; lines with no fact (choices, recommendations, questions) need none. The final message is in English, the language of the prompt, and ends with numbered choices.
