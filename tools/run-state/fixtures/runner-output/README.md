# Real runner output

`runner-output.test.mjs` parses these files with `testIds` and `totalOf`. Each file is a runner's real output, captured once on 2026-12-07 (plan 073). Only the machine's paths were changed: the project root is `C:\w\<runner>` and the global module folder is `C:\tools\node_modules`. Nothing else is edited, so a parser change is tested against what the runner really prints.

| Folder | Runner | Project | Command |
|---|---|---|---|
| `node-test/` | Node 24.14.1 `node --test` | `test/math.test.mjs`: a failing test inside `describe('cart')`, a failing top-level test and a passing one. `test/broken.test.mjs`: imports a missing module. `test/ok.test.mjs`: passes | `spec.txt`: `node --test` (the spec reporter is the default); `tap.txt`: `node --test --test-reporter=tap` |
| `playwright/` | Playwright 1.64 (`playwright/test`) | `specs/cart.spec.js`: the same three tests, with no page | `list.txt`, `line.txt`, `dot.txt`: `playwright test` with that reporter, 1 worker. `load-error.txt`: the same project plus `specs/broken.spec.js`, which requires a missing module |

To add a runner: build a project like the ones above (one failing nested test, one failing top-level test, one passing test, one file that fails to load), run it with each reporter a project may bind, and replace the local paths. Then add the expected IDs to `runner-output.test.mjs`.

Not covered yet, because this machine has none of these runners: Jest, Vitest, pytest, tsc and eslint. Their parsers are tested on hand-written lines only. The first project that binds one of them adds its real output here.
