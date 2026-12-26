# Final message

Read when: writing a message that hands control back to the owner: a sheet's summary, a stop or the end of the run.

The owner can answer from this message alone: it says the outcome, whether it is safe, what is not done and what to choose. At a stop it is short and points to the sheet; at the end it is the story, told once, and `ledger.mjs close --final <file>` keeps it.

- **First line**: the outcome (`done`, `partial`, `abandoned`, or the stop the run waits at) and what left the machine.
- **When code changed**, right after it: safe to ship or not and why; acceptance criteria met, failed and untested; side effects checked and not checked. A criterion counts as met only when a check ran against what it names, never a stand-in.
- **Not done**, `none` included. **Assumed decisions** in hyper mode (`shared/hyper.md` §2).
- **Item numbers** are the sheet's (`2A`, `3C`), so an answer by number means the same item in both.
- **Choices end it**, the recommended one marked; nothing follows the last choice.
- **Numbered lines are choices**: a fact is a bullet with its label (`shared/sheets.md`, Labels), because the label check skips numbered lines.
