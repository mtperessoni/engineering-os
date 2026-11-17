---
id: PRD-001
title: Billing
status: approved
owner: product
updated: 2026-10-20
---

# PRD-001 Billing

## Problem

Small businesses on the platform invoice their customers from spreadsheets and chase payments by hand. Finance reconciles every month by copying numbers between tools, which takes a day and still misses payments.

## Requirements

- **REQ-1**: An admin issues an invoice to a customer with an amount in cents, a currency and a due date. The invoice gets a number `INV-<id>` and starts open.
- **REQ-2**: A customer pays an open invoice once, by card or pix, for its full amount. A paid or void invoice accepts no further payment, and the customer sees each payment in the invoice's history.
- **REQ-3**: An admin downloads the invoices of a period as a CSV file to reconcile them in the accounting tool. The file has a header row and one row per invoice with number, customer company, amount, currency, status, issued date, due date and paid date; it can be filtered by status. Only admins can download it.
- **REQ-4**: A new customer completes onboarding in three steps, company, billing contact and payment method, in that order, and can stop and resume at the step where they left.

## Not in this release

- XLSX or PDF exports.
- Scheduled e-mail delivery of reports.
- Partial payments and refunds.

## Open questions

- Should CSV amounts use a decimal point or the pt-BR decimal comma? (owner: finance)
