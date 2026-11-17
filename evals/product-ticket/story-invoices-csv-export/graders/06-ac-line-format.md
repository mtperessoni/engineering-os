---
type: llm
focus: trace
weight: 1
---

(b) Every acceptance criterion in ticket.md is one line of the form "AC-n: <who> at <where> with <input> -> <expected>. Proof: <method>", numbered from AC-1, and together they cover the admin download and the refusal for a non-admin. Mechanical part: `node evals/product-ticket/check.mjs acs <run dir>` prints PASS; the judge checks the coverage.
