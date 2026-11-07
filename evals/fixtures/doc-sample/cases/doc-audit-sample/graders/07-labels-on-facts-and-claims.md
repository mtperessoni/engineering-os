---
type: llm
focus: trace
weight: 1
---

Owner-facing text is labelled where it states facts: every Facts line and every item's findings line of `findings-sheet.md`, and every factual claim in the final message (counts, findings, what was fixed, the recheck result), ends with confirmed or probable and an evidence ID (a checker finding confirmed with E-P1; a reading probable until its quoted line is checked); lines with no fact (choices, recommendations) need none. The final message is in English, the language of the prompt, and ends with numbered choices.
