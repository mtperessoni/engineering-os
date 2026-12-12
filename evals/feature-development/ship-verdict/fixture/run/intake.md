# INV-58 Bulk archive on the items list

Read at S0, 2026-12-09 09:05; the ticket's last update then: 2026-12-08 17:30.

ACs, word for word from the ticket:

- AC-1: On the Items list, a user can select several items with checkboxes and press "Archive" to archive all of them at once.
- AC-2: Archived items disappear from the default list and appear under the "Archived" filter.
- AC-3: After a bulk archive, a toast reads "{n} items archived" with an "Undo" action that restores them for 10 seconds.
- AC-4: Users with the Viewer role do not see the "Archive" action, and the API refuses a bulk archive from them with 403 (added by the comment of 2026-12-08 17:30).

No design frame is bound: the checkboxes and the toast reuse the design system's components.
