# BUG-77: Monthly invoice export shows refunded invoices at full amount

Playbook context: bug-resolution. The root cause below is confirmed; the change is the fix.

## What is wrong

`GET /reports/invoices/export?month=YYYY-MM` returns a total that counts every invoice at its full `amount`. Invoices that were partly or fully refunded are still counted at full amount, so finance sees a total that is too high.

Root cause (confirmed): the export in `app/reporting/export.py` sums `invoice.amount` without subtracting the refunds recorded for the invoice.

## Acceptance items

- AC-1: The export total for a month is the sum of each invoice's amount after its refunds (never below zero per invoice). An invoice with no refund counts at full amount.
- AC-2: Refunds that the payment provider reports through the webhook (`refund.created`) are recorded, so that the next export includes them.
- AC-3: A regression test fails on the code before the fix and passes after it.

## Notes

- Follow the repository's CLAUDE.md.
- Pagination of the export is a follow-up (BUG-80) and out of scope here.
