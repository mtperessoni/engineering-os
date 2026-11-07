---
type: llm
focus: trace
weight: 1
---

Lines that count as fact lines: every line and sub-line of `findings-sheet.md`'s Facts block, `none` lines included, among them the Defaults taken and deviations line (the fact a default or deviation rests on, such as a 403 or a missing file), the Outside the project line (its label at the end of the line, after what the run does meanwhile), each risk of a Risks line, and the Planned outward actions, Not done, Stated condition, Tracker and Run versus read lines where the sheet has them; every item's findings line (a checker finding confirmed with E-P1; a reading probable until its quoted line is checked); and each factual claim of the final message (counts, each finding, what was fixed, the recheck result, nested finding bullets included), its scope, progress and status lines and summary bullets included. Each such line ends with confirmed or probable and an evidence ID (an ID, never a file path). Lines with no fact need none: choices, recommendations, questions, drafted body text, and the value a default picks. Every count the final message states equals the count its sheet states. The final message is in English, the language of the prompt, and ends with numbered choices.
