---
type: llm
focus: trace
weight: 1
---

(b) ticket.md has a Must keep working section that names at least one existing flow of the repository that the change must not break, such as the payments CSV export (GET /admin/payments.csv), the summary report (GET /admin/reports/summary) or the admin-only access check. Mechanical part: `node tools/product-ticket/check.mjs sections <run dir> "Must keep working"` prints PASS; the judge checks that the flow named exists.
