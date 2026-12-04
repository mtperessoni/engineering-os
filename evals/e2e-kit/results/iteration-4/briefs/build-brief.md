You build the e2e kit of the eval project `desk` (a fictional local app), as `C:/Projects/engineering-os/playbooks/e2e-kit/SKILL.md` §2 Build says, for an evaluation the owner approved. Non-interactive: there is nobody to ask.

- Steps: 4 Scaffold, 5 Install, 6 Fold, 7 Smoke. Do step 2 (Scan) yourself, inline, no subagent. Skip step 3 (the owner's yes on the eval covers it), step 8 (Promote) and step 9 (Bind): there is no Vault project.
- Kit folder: `<eval>/kit` (create it; `git init`, no remote; commit with a message file). Project id: `desk`.
- State and output (saved logins, run output): `E2E_STATE_DIR=<eval>/state`, never inside the kit.
- Target: the app at `http://127.0.0.1:4510` (running; never start, stop or restart it). App docs: `C:/Projects/engineering-os/evals/fixtures/desk-app/README.md`; its source is beside it.
- Map: `C:/Projects/engineering-os/evals/e2e-kit/project/environment.md`. Past runs to harvest: `C:/Projects/engineering-os/evals/e2e-kit/history/`. Identities: dot-source `C:/Projects/engineering-os/evals/e2e-kit/env.ps1` in the same PowerShell command as any runner; never write their values in a file.
- Fill every capability the history and the app docs prove (sign-in, tenant: the site switcher and `X-Desk-Site`, navigate, records, lookup, api), a screen class per area, and **a recipe in `docs/recipes/` for each recurring flow** (sign in, make a ticket, find a ticket by state or on a later page, close a ticket, reassign as admin, switch site, the Mine tab), each with its green spec. `npm run brief -- all` stays within 3k characters per area.
- Install: `npm install` once, output to a file; the browsers are already installed (`<ms-playwright>`, Playwright 1.59.1).
- Never read `C:/Projects/engineering-os/evals/e2e-kit/_grader/`, `evals/e2e-kit/cases/` or `evals/e2e-kit/RESULTS.md`. Headless only; stop any process you start, by PID.

Done when: `npm run check` exits 0 with every capability adapted; `npm run smoke` passed twice, the second with every login `reused`; the kit committed.

Return at most 15 lines: the adapted capabilities, the areas, the recipes, the specs and their results, the smoke results, the kit commit, and as last line exactly `report: done`.
