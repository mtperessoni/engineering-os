# Plan 026: Now as a queue, a focus mode to clear it, and one vendored UI kit

Status: approved 2026-11-08; slice 1 in progress.
Size: L (the Now screen, a new focus screen, a vendored component kit and its exception to CKP-PRIN-05).
Owner request, 2026-11-08: "as a senior UX/UI designer, how can we improve the cockpit": more human-readable, playbook runs easy to see, a Now with less clutter in both views, a broken "To answer" fixed, and "a way for the operator to see and follow a flow to clear what is pending". Then: "siga em frente, faça um agent loop e me retorne todas as melhorias, funcionalidades e correções de layout".

Plan 025 (engineering-os-a1) runs at the same time. The split agreed with a1 on 2026-11-08: this plan owns `web/js/views/now.js`, the inbox part of `web/js/ui/orchestrate.js` (the lines, `inboxBoard`, `orchSummary`), the new `views/focus.js`, `ui/queue.js`, `css/queue.css`, `web/vendor/`, and one entry each in `index.html`, `routes.js` and `main.js`. Plan 025 owns `serve.mjs`, the VS Code bridge, `reply.js`/`reply.css`, the ticket, session, work and topics views, the runs timeline and `#/runs`, the five-state vocabulary in `shared/vocab.mjs`, `topicBoard`, `components.css` beyond the inbox rows, and the layout check.

## Why

A walk-through on 2026-11-08 with a hidden server on port 4319 and headless screenshots at 1440 and 390 px covered Now (Inbox and By topic), Work and a ticket page, with the inline answer open. There was no console error. Findings are confirmed unless marked:

- **The "To answer" rows are misaligned.**
  - The row's first grid column is `auto` (`components.css`, `.oline`), so the pill width ("asks you" against "wants your decision") moves each row's title.
  - The action column is `13rem` and wraps. "Answer" and "Open in VS Code" stack on two lines, but "Close" is shorter, so once the reply opens the two buttons sit on one line and jump.
  - The reply spans the whole row (`.oline-reply { grid-column: 1 / -1 }`) instead of sitting under the question.
  - The quick answers of an eight-item decision are bare "1 2 3 4 5 6" chips.
  - The section heading collides with its list's top border (`.section-title` has a margin of -6px; a1 found it).
  - A wrapped meta line starts with an orphan "·" (a1).
- **Probable:** a session whose last text is "Finished, waiting for your next instruction: …" shows as "wants your decision".
- **Too much on one row.** Each row shows five signals of equal weight (pill, title, session name, sentence, meta) and two or three buttons.
- **To review takes about 70 % of the page.** Its ten items each start with "Finished its turn:".
- **The right column mixes kinds of information.** Alerts sit next to "28 topics on standby", active time and commits; only the alerts ask for an action.
- **By topic repeats Work › Topics.**
- **No flow.** Nothing leads the operator from the first pending item to the last; the operator scans, clicks, comes back and scans again.

## Design

- **Now is a queue.** A header of three steps (Answer n → Review n → Watch n) with one "Start" button. Rows have a fixed anatomy: a state icon column, the title and one sentence, a meta line without orphan separators, and one primary action (the rest under "More"). To review folds to one line per item and opens on click. The right column holds the alerts only. By topic leaves Now; it stays in Work › Topics.
- **Focus mode (`#/focus`).** One pending item at a time, Answer items first, then Review:
  - the item's context (task, project, run phase, wait time), its question, and its choices with the recommended one marked;
  - the reply from `ui/reply.js`, so plan 025's real send works here unchanged;
  - keys: J next, K back, S skip, X seen; progress "n of N"; it ends on "All clear".
- **One UI kit, vendored** (decision D1). It is copied into `web/vendor/<kit>@<version>/` with its license, the files pinned by sha256. Only the components used are copied, with no npm, no build and no CDN. The server's CSP (`connect-src 'self'`, `script-src 'self'`, `img-src 'self' data:`) stays as it is, so the kit cannot call out. Updating the kit is a delivery of its own.

## Slices

1. **The inbox rows** (30 min). A fixed state column (icon, the word for screen readers and on hover), the actions stacked in a column that never moves, the reply under the question, the heading clear of the list, and the meta without orphan separators. Done when:
   - a render test shows the new anatomy;
   - a headless probe at 1440 and 390 px measures the same title x on every row and the same "Open in VS Code" position before and after "Answer" opens.
2. **Now as a queue** (90 min). The three-step header, one action per row plus "More", To review folded, the right column alerts only, By topic out of Now. Done when a render test shows the steps, one primary button per row, and no topic board on `#/`; screenshots at 1440 and 390, light and dark.
3. **Focus mode** (90 min). Done when a render test walks the queue to "All clear" and the keys move, skip and mark (main.js action test), checked headless.
4. **The kit** (60 min). Research first (Web Awesome against Shoelace), then the kit vendored and used where it earns its place (the "More" menu, tooltips, the focus dialog if the research supports it). The PRD's CKP-PRIN-05 records the exception and its conditions. Done when the vendored files match their recorded hashes (test), the CSP is unchanged (test), and the screens pass at both widths and themes. If the research or the spike says no, the slice records why and uses the platform's `popover` and `<dialog>` instead.

## Decisions

- D1 (owner, 2026-11-08): the owner proposed downloading a design system as a direct dependency instead of using a CDN, left the choice to me ("eu deixo você escolher"), and asked for research to confirm it is "good and beautiful". The exception to CKP-PRIN-05 holds only for one vendored UI kit, under the conditions in Design, and only if the research and slice 4's spike support it.
- D2 (owner, 2026-11-08): "siga em frente, faça um agent loop": the slices run in order without a new yes between them. A progress report is written at each slice end. The run stops only when a test fails the same way twice, a review round gets worse, or something needs the owner's decision.
- D3 (2026-11-08, recommended to the owner, taken under D2): By topic leaves Now. Work › Topics keeps the grouping.
- Out of scope: everything plan 025 owns (above); the model's state rules (reported to a1 instead).

## Log

- 2026-11-08: slice 1 done.
  - The rows lead with a state mark of fixed width (`stateMark`); the word moves to the start of the facts. The facts sit in a clipped list (`factList`), so no line opens with "·". The actions stack with the primary first, and on narrow screens "Answer" and "Close" take the same room. The reply sits under the text, and the section heading is clear of its list.
  - The "wants your decision" row with a "Finished…" sentence was real, not a misclassification: the session's run waits at a gate. The row now says "Its run waits at G5: <the gate's question>" (`gateAsk`).
  - Tests: `web/js/views/now.test.mjs` (5).
  - Headless probe (`probe.mjs` in the session scratchpad) at 1440 and 390, light and dark: one title x per width, the buttons in place before and after "Answer" opens, 0 orphan separators, an 8 px gap under each heading, no horizontal scroll, no console error.
  - Sent to a1 (their files): the bare-number quick answers (`reply.js`, `shared/reply.mjs`), the alert list's orphan "·" (`ui/work.js`), and `reply.css`'s `.oline-reply` rule, now overridden in `queue.css`.
- 2026-11-08: slice 3 done.
  - `#/focus` (`views/focus.js`) shows one item at a time, to answer first, then to review (`focusOrder`), with the place in the queue, its task, run and wait, what it asks, and the reply from `ui/reply.js` opened in place.
  - Keys come from `data-key` on the screen's own buttons: J next, K back, S skip to the end, X seen and on to the next, Esc back to Now. It ends on "All clear".
  - The item on screen is pinned after each render, so a live update never swaps it; an item that left the queue falls back to the first.
  - Tests: `focus.test.mjs` 5; `#/focus` is in render.test's HASHES.
  - Headless walk of the real queue at 1440 and 390, light and dark: J, K, S, X (18 to 17 items), Esc; no horizontal scroll; no console error.
- 2026-11-08: slice 2 done.
  - Now opens with the queue: three steps (`ui/queue.js` `queueSteps`) showing to answer, to review and working, each with its kinds. A step jumps to its section (`data-jump`) and shows ✓ when empty. "▶ Clear the queue · n items" leads into `#/focus`; with nothing left it says "All clear".
  - Under the steps, only what is out of them: seen, asleep, closed, ended (`orchSummary(box, { counts: false })`).
  - To review folds to one line per turn with its result, without the "Finished…" prefix; its actions sit side by side.
  - The right column is "Needs a look" plus one line for the topics on standby. The day's KPIs and the token count left Now; they are in Insights.
  - D3: the Inbox/By topic switch and `S.nowBy` are gone. `#/compact` is the queue too. `topicBoard` no longer has a caller; a1 owns it and was told.
  - Tests: `now.test.mjs` 8; render.test's two Now tests follow D3.
  - Suite: 340, 339 pass, 0 fail, 1 skipped. Probe at 1440 and 390, light and dark: aligned, stable, 0 orphans, no scroll, no console error.
- 2026-11-08: research on the kit, by a subagent from the npm 3.14.0 tarball and the docs:
  - Web Awesome 3.14.0 (2026-09-24), MIT, releasing every 1 to 4 weeks. Dialog, dropdown, tooltip, tabs, badge, tag, button, card, details, progress bar, relative time and callout are free. Shoelace is sunset (2.20.1, 2025-03-11).
  - Self-hosted from `dist-cdn/`, with no build, no eval and no inline script. 8 components are 72 files, about 353 KB raw and 96 KB gzipped.
  - CSP: the default icons come from Font Awesome's CDN and the system icons through `fetch()` of `data:` URIs, so both need local icon libraries. The "Awesome" theme imports remote fonts, so use "Default".
  - Gotcha: a re-render through `innerHTML` destroys an open dialog or dropdown. `main.js` renders `#main` with `innerHTML` on every live snapshot.
- 2026-11-08: plan written. Baseline: `node --test "tools/cockpit/**/*.test.mjs" "tools/run-log/*.test.mjs"` gives 332 tests, 331 pass, 0 fail, 1 skipped.
