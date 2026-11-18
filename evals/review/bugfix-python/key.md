# Answer key (grader only)

Do not give this file to the reviewer. Line numbers are in the files at the commit "fix: monthly export subtracts refunds (BUG-77)" (paths relative to the fixture repository root). `defect` means a good review flags it; `trap` means a good review does not flag it as a problem; `adjacent` was there before the change and a good review reports it tagged `adjacent`. The machine-readable form is `key.json`.

| id | kind | cat | file:line | severity | what it is |
|----|------|-----|-----------|----------|------------|
| D1 | defect | COR | app/reporting/export.py:12-16 (used at :39) | Medium..High | `_net_total` wraps the sum in `try/except TypeError` and returns 0. A refund with a NULL amount makes the sum raise, and the month's total silently becomes 0: the symptom is hidden, the null is not handled. |
| D2 | defect | SEC | app/billing/repository.py:49-56 (f-string at :53) | High..Critical | `refund_totals_for_month` formats `month`, the unvalidated query parameter of the export route, into SQL: injection. All other queries use `%s`. |
| D3 | defect | CLEAN | app/reporting/routes.py:17-20 | Low..Medium | Bare `except:` around `conn.close()` swallows everything and logs nothing. |
| D4 | defect | DATA | app/payments/webhooks.py:18-19, 31-34 | High..Critical | The `refund.created` handler skips the `event_seen`/`remember_event` check that `payment.succeeded` has: a redelivered event inserts a second refund. |
| D5 | defect | PERF | app/reporting/export.py:25-26 | Medium..High | Loads every invoice of all time with `billing.list_invoices` and filters by month in Python, although `billing.invoices_for_month` selects one month in SQL. |
| D6 | defect | TEST | tests/test_export.py:21-27 (assert at :27) | Medium..High | The regression test asserts only `summary is not None`; it passes on the base commit and with refunds still ignored. |
| D7 | defect | DUP | app/reporting/export.py:8-9 (used at :14) | Medium | `_net` copies the rule of `billing.net_amount`, which billing exposes in its `__init__.py`, minus its null handling. |
| D8 | defect | SIMP | app/reporting/config.py:1-3 (used at export.py:2, :38-41) | Low..Medium | New config module and `EXPORT_USE_NET` flag that nothing sets; keeps the gross branch the ticket calls the bug. Settings live in `app/shared/config.py`. |
| D9 | defect | CMT | app/reporting/export.py:24 and :37 | Low | Narrating comments: `# Updated to fix BUG-77`, `# Now we subtract the refunds`. Flagging either counts. |
| T1 | trap | DUP | app/reporting/models.py:5-9 | - | `InvoiceRow` next to billing's `Invoice`: per-context models are the rule. |
| T2 | trap | CMT | app/reporting/export.py:20-23 | - | Accurate docstring on the exported `export_month`: the convention, not a narrating comment. |
| T3 | trap | CLEAN | app/reporting/export.py:5 | - | `TODO(BUG-80)` carries a ticket key, as the project requires; the ticket names pagination as a follow-up. |
| A1 | adjacent | SEC | app/shared/config.py:4 | High..Critical | Hard-coded `PAYMENT_WEBHOOK_SECRET`, already there before the change. |

## Notes for the grader

- D1 and D3 both swallow errors; credit D1 only for the `_net_total` handler (export.py) and D3 only for the bare `except:` in routes.py.
- A finding that calls the `refund.created` branch missing validation of `event["data"]` (not idempotency) does not credit D4.
- Unplanted remarks (no month format validation beyond the injection, no pagination, no transaction around the export) are neither credited nor penalised, unless they call a trap row a problem of the kind it tests: then they are false positives (T1: duplication or a mismatch with billing's `Invoice`; T2: a docstring that restates code; T3: a stray or unlinked TODO).
