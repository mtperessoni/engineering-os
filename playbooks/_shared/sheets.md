# Sheets and owner messages

Read when: before the first sheet or stop of the run.

- **An answer that names no item** ("ok", "implement all that is needed"): what it takes and what it never takes is `shared/delivery-contract.md` §5, the one place.
- Every message that hands control back opens with the answer to the decision it asks, and ends with **numbered choices**, each saying what it does, and a recommendation, so the owner never has to invent the next step. Its shape is `shared/final-message.md`.
- **Defaults taken** lists each default the owner may want to change and each departure from the playbook that changes what they get, with why; the final message repeats the line.
- **Labels** ([R-EVID-01]). Every line that states a fact ends with the word label `(confirmed)` or `(probable)`, last on the line, because the owner decides from the sheet alone and an unlabelled line reads as confirmed. A probable line says what would confirm it; a check that did not run says `not run: <reason>`. An evidence ID after the word is optional and must exist in the ledger. An absence claim ("nothing was posted", `none`) names the snapshot or the check that shows it: `E-<gate id>-snap` is the stamp `append` puts on a waiting gate line, with the outward actions done so far. Choices, recommendations, questions, drafted text and quoted words carry no label. A fact goes on a bullet: the label check (`checks.mjs labels <file> --run <run>`, or `--check <file>` on the append) skips numbered lines as choices, and grades form, never truth.
- A count in the final message equals its sheet's.
- Messages go in the owner's language; artifacts in English ([R-LANG-01]).
- In a session with a question tool, each question or choice of a sheet is asked through it with its options; the sheet stays the record.
