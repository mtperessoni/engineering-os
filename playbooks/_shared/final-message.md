# Final message

Read when: writing a message that hands control back to the owner: the summary of a sheet, a stop, an escalation or the final message at Finish (run-contract §7, in `shared/sheets.md`: read that file first when this session has not). Every playbook writes its message from this template.

Write it to `<run>/final-message.md` (a summary printed at a gate: `<run>/sheets/message-<gate id>.md`), in the owner's language, then run the label check of run-contract §7 on it and print it only at exit 0. Record the check as `E-<gate or step id>-labels`.

## Template

```markdown
{Headline: subject, outcome or gate reached, and what left the machine, in one sentence} ({confirmed | probable}, {E-id}, E-{gate id}-outward)

- {Each summary claim on its own line: the reproduction or proof, the cause, the change, the review, the verification} ({confirmed | probable}, {E-id})
- {A parent line that states a SHA, count or state} ({confirmed | probable}, {E-id}):
  - {each sub-line} ({confirmed | probable}, {E-id})
- {Pointer to the sheet or a drafted body, with its state and size: "drafted in ship/ticket-comment.md, 11 lines, not posted"} ({confirmed}, {E-id})
- Defaults taken and deviations{ since the go-ahead}:
  - {each default with the fact it rests on} ({confirmed | probable}, {E-id})
  - {each deviation} ({confirmed}, E-{step}-dev-{n})
  - {or: none} ({confirmed}, E-{id of the deviation check})
- Not done:
  - {item, estimate, where it goes} ({confirmed | probable}, {E-id})
  - {or: none} ({confirmed}, {E-id})
- Time: {minutes since the go-ahead answer} of the go-ahead estimate {min}; {total elapsed_min} in all against the scope estimate {min} ({confirmed}, E-{id}-time, {E-id of each estimate})

Choices (answer by number; the sheet's numbers; the recommended answer is marked):
{n}. {What the choice does}. A) {…} B) {…} C) {…}. Recommended: {letter}, because {one clause}.
{n}. {…}
```

## Rules

- **Headline**: the first line states the outcome (`done`, `partial`, `abandoned`, or the gate the run waits at) and what left the machine, from the newest `E-<gate id>-outward` line (run-contract §5a). It ends with its label like any fact line.
- **Item numbers**: a message that relays a sheet keeps the sheet's numbers (`2A`, `3C`, `6.1`); a message at Finish uses the numbers of `report.md` Next.
- **Choices end it**: nothing follows the last choice. A dry-run or stop note, the recommended answer string and any pointer go above the choices, each with its label when it states something.
- **Numbered lines are choices**: a fact is written as a bullet, never on a numbered line, because the label check reads a numbered line as a choice.
- **Counts** equal the sheet's, and each time cites its own budget record (run-contract §6, §7).
- **No progress line**: the Time bullet is this message's progress (run-contract §6, one per message).
