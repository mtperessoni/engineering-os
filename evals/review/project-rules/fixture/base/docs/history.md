# Project history

Background only. Nothing here is needed to change code.

## 2022

Ledgerline began as a weekend script that read order CSV files from a shared
drive and printed invoices. The first version had no database. Orders were
files, customers were folder names, and totals were added up in a spreadsheet
macro that nobody dared to touch.

In the autumn the script was moved into a small Express service so that the
sales team could post orders from a form. PostgreSQL arrived in the same month,
after the second time two people overwrote each other's order file.

## 2023

The payments integration was the first big piece of work. We tried two
providers. The first one rejected our retry behaviour and charged one customer
twice during a network outage, which is why the team is careful about retries
today. The second provider is the one we still use.

The modules layout (`src/<module>/` with an `index.ts` in each) was introduced
in the spring after a refactor that took three weeks, because the orders code
reached into everything. The rule that modules do not import each other's
internals comes from that refactor.

Notifications started as a single function that sent a plain text email. It
grew templates, a queue and a retry policy over the summer. The queue is
deliberately simple: a table and a worker that polls it.

## 2024

Marketing campaigns were added at the request of the sales team, who had been
using a separate tool and exporting lists by hand. The first campaign went to
four hundred customers and one of them replied to say the greeting used the
wrong name. That is why placeholders are now checked before a send.

The API got versions this year. Before that, a rename of one field broke a
customer's integration on a Friday evening. Since then every breaking change
has a date.

## 2025

The team moved from Jest to Vitest because test start-up time had reached
forty seconds. The move took two days and removed most of the mocking helpers
we had written ourselves.

An audit of the payment tables found refunds recorded without a matching log
entry. The audit module was added in response, together with the rule that
every change to money is logged in the same transaction.

## Open questions people often ask

- Why PostgreSQL and not a document store? Because the invoices are relational
  and the finance team writes SQL.
- Why Express and not a newer framework? Because the team knows it and nothing
  we need is missing.
- Why a single repository? Because the modules still change together most of
  the time.
