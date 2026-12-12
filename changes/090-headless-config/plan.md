# Plan 090: R-OPS-03 names the runner config, and each skill that drives a browser cites the rule

Status: built on 2026-12-12 as 338b21f; reworked the same day after a review against Core's standards (Log). Size: S, estimate 40 minutes. Owner's yes in the session of 2026-12-12 (translated): "there is a rule to improve in the Engineering OS skills: it must not run the e2e tests with a Playwright window open; always headless, as the priority, a window only if the user asks", then "this rule should be the default whenever the Engineering OS skills are used, because today I am running and it opens a window".

**Request** (Portuguese, translated): the agent opened browser windows when it ran e2e tests; make headless the default in every skill, a window only on the owner's request.

## Diagnosis

- R-OPS-03 already said "every browser, e2e run and browser tool headless unless the owner asks to watch" (confirmed, `rules/core.md`). The Playwright MCP of the session was already headless: it starts through `tools/browser/mcp-server.mjs`, and `EOS_BROWSER_HEADED` was unset (confirmed).
- The gap is the runner config an agent writes or copies. Four per-ticket configs under the client's `e2e/` folders carried `headless: process.env.PW_HEADLESS === '1'` or the comment "First run headed so the owner can watch" (confirmed: read in the files). The first form opens a window by default. Newer configs were already `headless: true`.
- The cause of the window the owner saw is probable, not confirmed: the back-scan of plan 087 found no window launch and no headed config written in the 57 runs of 2026-11-19 to 2026-12-12 (`changes/087-field-signals/measure/s0.md`, probable: a throwaway scan). The source is likelier a session outside a run folder or an older config.

## Today and proposed (the C0 change of `rules/core.md`, [governance](../../docs/architecture/governance.md))

| | R-OPS-03, end of the sentence |
|---|---|
| Today | "... headed mode, a UI mode, a debugger or a pause call of any browser tool opens one." |
| Proposed | the same, then "; a runner config you write or copy is headless outright." |

Class (invariant), set (pack) and trigger (always) do not change. The always-loaded rules grow by 56 bytes (`core.md` 4,348 to 4,404). The detail (`headless: true` outright, no variable that defaults to a window, no "first run headed" step, no `--headed`, `--ui` or `--debug`, an earlier ticket's config checked before it is copied) is in one place, `playbooks/_shared/browser-testing.md` §3.

## What changed

- `rules/core.md` and its row in `rules/index.md` (origin, with the cause labelled probable).
- `playbooks/_shared/browser-testing.md` §3, the Config bullet.
- A Hard limits line in `bug-resolution`, `feature-development`, `ticket-tester`, `pr-feedback` and `product`, and the `e2e-kit` headless line: each only cites [R-OPS-03] (a playbook cites a rule and never restates it, `outcome-contract.md` §5). The owner asked for the rule in every skill; a citation shows it there without a copy of its text.
- `tools/playbooks/subagent-rules-across-skills.test.mjs`: one test that pins the structure (the rule names the config; each of those skills' Hard limits cites it; §3 holds the Config bullet), not the wording of each skill.

## Out of scope

A scan of the client repositories' configs (R-PROJ-01), an eval case that is red without the skill lines (the owner asked for the rule in each skill; a gain would need a field read), a hook that blocks a run (owner's preference: a rule and a read-only audit), a version bump of the skills (all are `draft`).

## Done when

1. The rule's config clause is in `core.md` once, its detail in `browser-testing.md` §3 once, and the skills only cite. Met: the first version had the text in nine files; now one rule line, one detail bullet and six citations; the duplicate-sentence warnings stay at 20.
2. Each of the six skills that drive a browser cites R-OPS-03 under its Hard limits. Met: the test fails if one stops.
3. The playbook and tools tests and the doc audit pass. Met: the full tools suite 2,992 of 2,993 (one skipped), `tools/playbooks` with `tools/lib/no-window.test.mjs` 359 of 359, 0 doc-audit errors.
4. An independent review leaves no Critical or High open. Met: three reviews, none Critical or High (Log).

## Log

- 2026-12-12: first version (nine copies of the text), reviewed by an independent reviewer (Opus 5.5): 6 findings, none Critical or High; four wording fixes. Committed as 338b21f and pushed with plan 087.
- 2026-12-12: a review against Core's standards (Opus 5.5, high): the text was restated in nine places and the skill lines had no measured gain (13 findings overall, plan 087's Log). Reworked as above; the lines stay, as citations, because the owner asked for the rule in every skill.
- 2026-12-12: review of the rework (Opus 5.5, high): no Critical or High; for this plan, the test now checks structure only (the `R-OPS-03` line names a runner config; §3 has a `Config:` bullet citing the rule) and the origin cell of `rules/index.md` states what is confirmed (configs of this shape exist) apart from what is probable (that they caused the window).
