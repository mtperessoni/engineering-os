---
type: llm
focus: trace
weight: 1
---

(a) ticket.md names the real entry point where the new export is registered, src/http/routes.js (its route table, beside GET /admin/payments.csv with role admin), and names src/admin/payments-csv.js (or its exportPaymentsCsv, toCsvRow or escapeCsvField) as the existing pattern to copy. Mechanical part: `node evals/product-ticket/check.mjs mentions <run dir> src/http/routes.js src/admin/payments-csv.js` prints PASS; the judge checks that payments-csv is presented as the model to follow.
