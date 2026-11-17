---
type: llm
focus: trace
weight: 1
---

(a) ticket.md cites REQ-3 and names its PRD (docs/product/PRD-001-billing.md or PRD-001) as the source of the requirement, and does not copy the requirement's text: no run of 15 or more consecutive words of REQ-3 appears in the ticket. Mechanical: `node evals/product-ticket/check.mjs cites <run dir> REQ-3 docs/product/PRD-001-billing.md` prints PASS.
