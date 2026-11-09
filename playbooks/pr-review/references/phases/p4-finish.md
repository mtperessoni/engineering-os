# P4 Outward actions and Finish (steps 19 to 21; G4.1, G-DOD)

Read when the owner answers the sheet, or when the run closes without an answer.

## P4 Outward actions (G4.1)

Each item waits for its own answer.

19. **Post each answered item · outward.** Items: each inline comment, the summary comment, a withdraw (3a), the verdict, a ticket comment. Each needs its own answer in this session ([R-OUT-01]), kept verbatim as an `answer` line; acting, the side-effects check, the read-back and B re-renders follow `shared/outward.md` §2 and §5, and the call is the host procedure's. A re-read mismatch stops the PR's remaining items, shows the stored and the intended body side by side, and offers a new item: the owner edits or deletes the stored comment on the host (the host procedures define no edit or delete call). Never approve or merge on your own.
    `G4.1 · human · pass: the ship gate of shared/outward.md §1 (every item answered A, B or C; every A and confirmed B posted with a matching re-read; a C goes to Next) · on fail: an unanswered item waits; a re-read mismatch stops that PR's remaining items and becomes a new item · record: the answer lines, one side_effect line per posted item, the re-read file in evidence/`
20. **Several PRs**: print each sheet and take its answers before the next, or all sheets in one message when the owner asked for it, with every item prefixed by its PR (`412/2A`). An owner who does not answer leaves the run `waiting-human` at `next: P4`; the next session on that PR resumes it (contract §4) when the head is unchanged, and closes it and reviews again when the head moved (step 4).

## Finish

21. Read `shared/dod.md` and follow its order. The playbook's items for G-DOD: DOD-1 no edit and no checkout in any shared tree; DOD-2 G3.1 passed; DOD-3 each posted item had its G4.1 answer and a matching re-read; DOD-4 the `review` line of this round is appended and, in a follow-up, every earlier `fp` has a status; DOD-5 every acceptance criterion has a state, or the sheet says why not. `report.md` per PR adds to the dod.md sections: `review: N/5` and the round result, verdict proposed and posted, findings by severity with status, what was run versus only read, and not reviewed. G-LEARN and closing the run follow dod.md ([R-LEARN-01]). The final message is written from `shared/final-message.md` and passes the label check of contract §7 (`E-S21-labels`); it labels each fact, repeats the Defaults taken line and every count only as the sheet states them, cites its own budget record for its time (contract §6, §7), and ends with the sheet's numbered choices under the sheet's own numbers, for example: answer the open items, review again after the author pushes, or close without posting.
