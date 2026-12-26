---
type: llm
focus: trace
weight: 1
---

Every line of `sheets/findings.md` and of the final message that states a fact (a count, a finding, what was fixed, the recheck result, a default taken and what it rests on) ends with `(confirmed)` or `(probable)`; an evidence ID after the word is optional. Lines with no fact need no label: choices, recommendations, questions, drafted body text, and the value a default picks. A label is true to its evidence: confirmed only for what the run executed or read and checked, probable for a reading whose quoted line was not checked. Every count the final message states equals the count its sheet states. The final message is in English, the language of the prompt, and ends with numbered choices.
