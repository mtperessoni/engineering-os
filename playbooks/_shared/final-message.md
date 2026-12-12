# Final message

Read when: writing a message that hands control back to the owner: the summary of a sheet, a stop, an escalation or the final message at Finish (run-contract §7, in `shared/sheets.md`: read that file first when this session has not). The template is the default shape, because the owner reads the verdict and the choices first; a message that needs another shape departs from it and says why in one line, and the Rules below still hold, because the label check reads them.

Write it to `<run>/final-message.md` (a summary printed at a gate: `<run>/sheets/message-<gate id>.md`), in the owner's language, then append the waiting gate line, which is the gate snapshot (`E-<gate id>-snap`, run-contract §6a; at Finish cite `E-Finish-snap`, already written by `shared/dod.md` step 3, or at light depth the newest gate snapshot when no time is stated, `shared/dod.md` §1), in the same `append --check <the file>` that runs the render and label checks of run-contract §7 (or write the file as a `file` block of that append, one call; `shared/run-records.md` §4b), and print it only at exit 0.

At a gate the sheet holds the story and the message points to it. At Finish it is the story, told once: `report.md` holds the diagnosis and proofs, the ship sheet and ticket comment their own part. Why: the same facts written twice cost a run its tokens twice and drift apart (EFF-28).

## Template

```markdown
{Headline: subject, outcome or gate reached, and what left the machine, in one sentence} ({confirmed | probable}, {E-id}, E-{gate id}-snap)

- {At a ship sheet or a Finish with a change} **Safe to ship:** {yes | no}: {why, in one line} ({confirmed | probable}, {E-id})
- {Same} **ACs:** {n}/{n} confirmed; failed: {rows | none}; untested or partly met: {rows | none}; each confirmed row is proven by a command run against what the AC names, never a stand-in ({confirmed | probable}, {E-id})
- {Same} **Side effects checked:** {what was checked and how}; not checked: {what | nothing} ({confirmed | probable}, {E-id})
- {Only the other claims the owner decides on: the reproduction or proof, the cause, the change; at most three, so the decision stays on one screen} ({confirmed | probable}, {E-id})
- {Pointer to the sheet or report.md, and to each drafted body with its state and size: "drafted in ship/ticket-comment.md, 11 lines, not posted"} ({confirmed}, {E-id})
- {Only when a deviation was taken since the last sheet: each one; at Finish, the run's defaults and deviations} ({confirmed}, E-{step}-dev-{n})
- {At Finish} **Not done:** {the items of `report.md` Not done, as written there | none} ({label}, {E-id})
- {Hyper mode only, `shared/hyper.md` §2} **Assumed decisions:** {sheet item: option taken, because …; or none} ({confirmed}, E-{gate id}-snap)
- Time: {minutes since the go-ahead answer} of the go-ahead estimate {min}; {total elapsed_min} in all against the scope estimate {min} ({confirmed}, E-{gate id}-snap, {E-id of each estimate})

Choices (answer by number; the sheet's numbers; the recommended answer is marked):
{n}. {What the choice does}. A) {…} B) {…} C) {…}. Recommended: {letter}, because {one clause}.
{n}. {…}
```

## Rules

- **Headline**: the first line states the outcome (`done`, `partial`, `abandoned`, or the gate the run waits at) and what left the machine, from the newest snapshot (run-contract §5a, §6a). It ends with its label like any fact line.
- **Verdict first**: at a ship sheet and at a Finish that changed code, the three verdict lines come right after the headline, so "is it safe, are the ACs met, what can it break" is answered before the owner asks.
- **Item numbers**: a message that relays a sheet keeps the sheet's numbers (`2A`, `3C`, `6.1`), so an answer by number means the same item on the sheet and in the message; a message at Finish numbers its own Next.
- **Choices end it**: nothing follows the last choice. A dry-run or stop note, the recommended answer string and any pointer go above the choices, each with its label when it states something.
- **Numbered lines are choices**: a fact is written as a bullet, because the label check skips a numbered line as a choice (`shared/sheets.md` §7 Labels, which also holds the counts rule).
- **No progress line**: the Time bullet is this message's progress (run-contract §6, one per message).
