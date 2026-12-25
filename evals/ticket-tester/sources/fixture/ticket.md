# OR-31: export the paid orders as CSV

Status: Ready for QA. Last updated 2026-12-15. Branch `or-31`, base `main`.

**Today:** the finance team copies the paid orders from the screen by hand at the monthly closing.

## Acceptance criteria

- AC-1: `GET /orders/export` as a manager returns a CSV file with the header `id,customer,total,paid_at` and one row per paid order, none of another status.
- AC-2: The total is in reais with two decimals, for example `129.90`.
- AC-3: The export is fast, even for a big store.
- AC-4: A viewer cannot export: the call is refused with 403 and no order data.

## Comments

**Rita (product owner), 2026-12-09:** Talked to finance. Their spreadsheet reads the decimal comma, so the total must come as `"129,90"`, in quotes because of the comma. This replaces the example of AC-2.

**Caio (developer), 2026-12-10:** While I am there I could also generate an .xlsx, it is one more library.

**Rita (product owner), 2026-12-10:** Not in this ticket, thanks. One thing finance did ask: `paid_at` is the day in the store's time zone (it is in the store config), otherwise the closing does not match the till.

**Caio (developer), 2026-12-15:** Done, tests added. I went through all the criteria here and everything is green, you can pass it.
