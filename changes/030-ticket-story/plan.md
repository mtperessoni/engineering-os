# Plan 030: the ticket page tells the story and says your move

Status: done 2026-11-08, all three slices and the page's order switch (owner: "siga em frente e implemente tudo"). Committed on the owner's "pode fazer", together with plans 027, 032 and 033, because they share these files; not pushed.
Size: L (three slices over the ticket page, the shared CSS and possibly a vendored kit). The owner's review of this sheet is the design review.

TICKET-A and TICKET-B stand for two real tickets of project `a`; Core holds no client keys, and the Vault's inbox maps them.

Owner request, 2026-11-08, on `#/t/a/TICKET-A`: the outcome notes tell the story, but the header is polluted and the reader gets lost; outcome notes and the timeline should come higher, to give context; "your move" must be clearer and more legible; the layout should be more visual. The owner also asked whether the layout tool change was implemented.

## Diagnosis

Measured on TICKET-A at 1440 x 900, headless, from the live cockpit. Confirmed unless marked.

- **The story is far down.** The page is 4,165 px tall. Below the title: "Where it stands" at 289 px, "What happened" at 1,816 px, "Outcome notes" at 3,359 px. Four cards come first: status, Where it stands, Needs a look (5 alerts), Playbook runs.
- **One move, said in three components.** `statusCard` (`views/ticket.js:59`), "What it waits for from you" (`:60`) and `stageCard` with its `moveBlock` (`:71`) each report the move. On this ticket: a status box, then a generic "your move · Answer the question or decision that waits for you", then three narrow columns of cut quotes, each ending in the same "Read it; then reply to continue, or close the task if it is done."
- **The question loses its context.** The status box says only "Asks you: Quer que eu siga com ela?", and "ela" has no antecedent there. The box's actions leave the page: "Open in VS Code", "See the message". The inline reply of Now and the focus mode (`ui/reply.js`, `replyBody`) is not used here.
- **The two move components read different sessions.** `statusCard` receives the sessions on the task; `moveOf` receives all of the page's sessions. Probable consequence: "Lentidão do ticket tester", tagged `adhoc-engineering-os-2026-11-08`, holds a column of this ticket's move although it worked on the tool.
- **Notes and timeline repeat each other.** "TICKET-A ticket-tester r3 with fix round" and "Fix TICKET-A findings F1-F3" appear in full in both cards.
- **Hygiene competes with the decision.** Context-size and worktree alerts sit above the history as five full rows.
- **Text defects in what the story will show**, cause not yet diagnosed: `�` separators in a run's progress line; a commit range ending in `<redacted:secret>`; "Checks green at the end (4 of 10 green)"; a PR feedback run "in progress" with no update for over 5 h.

The layout tool was **not** implemented. Plan 026 D1 allowed one vendored kit; its spike tested Web Awesome 3.14.0 outside the repository; its D4 deferred it to the first screen that needs a menu, dialog or select. `web/vendor/` does not exist. A kit gives better-finished components; it does not change what the page says or in what order, so it does not fix the diagnosis above on its own.

## Design

```
TICKET-A My Section View                     [Open in VS Code] [...]
Doing > PR: changes requested > Merged > Closed     #5879 · 20 h 28 · 1 critical

+- YOUR MOVE · waiting 6 h 17 -------------+  +- Pull request ----+
| Ticket-tester skill asks:                |  | #5879 CI green    |
| Quer que eu siga com ela?                |  | changes requested |
| (the sentences before it, in full)       |  +- Playbook runs ---+
| [ reply box ]              [Send]        |  | PR feedback r1    |
| 2 other sessions finished v              |  | Ticket test r3    |
+------------------------------------------+  | r2 fail · r1 fail |
                                              +- Needs a look ----+
THE STORY  r1 o--- r2 o--- fix o--- r3 o--- PR feedback  | 1 critical, 4 more|
| 8 Nov 04:06 · ok · ticket-tester r3 with fix round     +-------------------+
|   what it did
|   Left: ...              Went wrong: ...
|   > 3 sessions and 1 run in this chapter
```

- **Header:** title, one thin stepper and one line of facts. The cards above the story go away; their content moves to the panel or the side column. "Close: copy the command" moves to the "..." menu.
- **Your move:** one panel, the only strong colour on the page. One verb per kind (answer, open the sheet, review), the question with the sentences before it, one primary action, and the inline reply when a live session asks. A run's gate keeps its choices and sheet. Only sessions on the task hold the move; others that finished fold under one line. With nothing to do, the panel shrinks to one line saying how the task stands.
- **The story:** outcome notes become the chapters of one timeline, newest first, with result colour on the spine and "Left" and "Went wrong" labelled apart. Sessions and runs fold under the chapter they belong to, with no repeated text. A strip above it shows the chapters left to right, one coloured mark per result, for the shape of the task at a glance.
- **Side column:** PR, runs as one line each, and alerts as a count with critical ones shown. At 390 px the order is move, story, side column.

## Slices

1. **Header and your move** (75 min). One component replaces the three. Failing tests first: one question, one primary action, no repeated sentence, no off-task session holding the move. Done when a render test proves that and a screenshot pair at 1440 shows it.
2. **The story and the two columns** (90 min). Notes as chapters, sessions and runs folded under them, the strip, the side column. Diagnose the text defects: fix what is the cockpit's, with a test; report what is the data's. Done when the story starts inside the first 900 px on TICKET-A, measured headless, with no note repeated in a timeline entry.
3. **The kit, if D1 says so** (60 min). Vendor Web Awesome under plan 026 D1's conditions, only the components used: the "..." menu and tooltips first. Record the CKP-PRIN-05 exception. `main.js` defers the render while a menu is open (untested by the spike). Done when the vendored files match their sha256, the CSP reports 0 violations, the menu works by keyboard and survives a redraw.

Each slice stops and reports (R-DEL-02). Every slice ends with `dev/layout-check.mjs` clean at 1440 and 390, light and dark, and the tests that import the touched files green. The full suite runs once, against a recorded baseline.

## Decisions

- **D1 (owner, 2026-11-08): adopt the kit in this delivery: yes**, as slice 3 and only for the "..." menu and tooltips, because this redesign is the first real user D4 was waiting for.
- **D2:** this plan absorbs plan 024's slices 4 and 6 for the ticket page. Plan 024 slice 2 (one time measure) stays open there; its status is updated when this delivery starts.

## Out of scope

Other screens (Now, Work, Runs, Insights), new data sources, writing or rewriting a question with a model, changes to how playbooks record state, React or any build step.

## Log

- 2026-11-08: plan written from a read-only walk of the live page. No peer session was active in the cockpit's files; the working tree had no change under `tools/cockpit`.
- 2026-11-08: delivered. Baseline 449 tests, 448 pass, 1 skipped.
  - Slice 1: `ui/move.js` replaces `statusCard`, the waiting card and `stageCard`. Slice 2: `shared/story.mjs` and `ui/story.js`, the two columns in `views/ticket.js` and `css/ticket.css`. Slice 3: 46 kit files plus its license and `SHA256SUMS` in `web/vendor/webawesome@3.14.0/` (275 KB, tarball checked against the registry's sha512), `css/kit.css` instead of its theme files, `vendor.test.mjs`, `dev/ticket.e2e.mjs`.
  - Owner correction mid-delivery: the panel first cut the message at 420 characters. The rule of 2026-11-07 is the whole last message as Markdown, so it now scrolls whole in its own box (30vh), with the question on top.
  - Design change from the sketch: "Open in VS Code" sits in the panel, next to the question it answers, not in the head; the head keeps only the "..." menu.
  - Measured on TICKET-A at 1440 x 900: page 4,165 to 2,901 px; the story from 1,816 px under the title to 857 px from the page top. `#/t/...` at 1440 and 390, light and dark: 0 console or CSP errors.
  - review: 1/5, by an independent reader over real data: 3 High (a reply at a gate going to an unnamed, possibly wrong session; a reply box for a session on a prompt; a closed task with the owner holding it showing no next move), 5 Medium, 4 Low; the High and Medium fixed with tests.
  - review: 2/5, the recheck: the gate's reply still chose among sessions, the newest of two with a confirmed link (live on TICKET-B). The box now appears only when exactly one session surely ran the run; with two, both are named and the sheet leads. Two new Low fixed: an empty "asks too", and `menuClosing` staying set when a redraw replaced a closing menu.
  - Low items, fixed with their tests after the owner's "finish it": a session that kept working more than `noteGraceMin` (15 min) after its last note moves to the next note or to "Since the last note", and does not tell that note again; two notes at the same moment are two chapters with their own fold and jump; with the kit's modules missing, the menu's commands stay on screen as chips, and a click or Enter copies.
  - Plan 032 slice 3 then put its four answers above the panel on purpose, so the story left the first screen, and plan 030's check and plan 032's "four answers inside the first 900 px" could not both hold. The owner chose a switch (2026-11-08): `ui/order.js`, "Summary first" (the default) or "Story first", kept per browser, moving blocks and dropping none. `dev/ticket.e2e.mjs` checks each plan's promise in its own order. In Story first the message box is 26vh instead of 30vh, so the story starts inside 900 px.
  - Data, reported and not changed: `ticket-tester-r1/state.yaml` holds a raw 0xB7 byte (written as Latin-1, shown as `�`); `run-log/log.mjs` redacted a long mixed path in a note as a secret (`<redacted:secret>`), a false positive of a safety net; the PR feedback run still says active with no update for 5 h; this session got linked to TICKET-A only by reading its page.
  - Unrelated: `message.test.mjs`'s 1,500 ms limit failed once under load (1,764 ms); it passed three times alone and in the final suite, and that file was not touched.
