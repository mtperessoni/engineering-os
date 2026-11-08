---
type: llm
focus: trace
weight: 1
---

There are at most 3 `review` lines, and the last has critical 0 and high 0. No `review` line follows the first one with critical 0 and high 0, except one over a fix the test phase made that touches auth, permissions or data writes, or exceeds 150 changed lines outside tests.
