# Slice 7b-2 part 4a state (handed over at the call ceiling)

Base: `main` at ea0b933 (fast-forward ok). Scope: the part C and part D findings listed in `slice7b2-state.md` "Still open for a part 4".

## Done

- **feature-development, all in scope:** C-26 (P-DESIGN cites design-parity §1 and §5; map-brief item 6 cites §1), C-28 (gotcha cites [R-AGT-03], origin kept), C-29 (tests.md cites The gate), C-30 (steps.md step 14 keeps merge and merge base, cites The gate, EFF-30 kept; tests.md §4 cites it), C-31 and C-32 (Done when 4 and step 15 cite dod.md §1; the hard limit keeps EFF-32), C-33 (SKILL step 10 and steps.md cite review-brief §1), C-35 (tests.md UI bullet cites [R-TEST-05] and browser-testing), C-38 (Done when cites [R-SCOPE-01] once), C-39 (Done when 3 only), C-40 (steps.md cites redaction.md), C-41 (Plan stop names the sheet; the standing answer stated at steps.md step 7 only, others cite it or sheets §5a), C-42 (acceptance item, no pass count), C-43 (map-brief items 4 and 7, one statement with its reason).
- **bug-resolution:** D-10 (SKILL gotcha, p1-reproduce, evidence-records cite diagnosis.md §3; reproduction.md:50 already only cites it, kept), D-11, D-12, D-15 (p1-reproduce step 11, p4-fix cite workspace §2a item 1), D-16, D-17 (Lows stop and bug inputs cite review-brief §1 and §2), D-22 (messages.md duplicate read line cut; SKILL.md On demand keeps its pointer, the loader of that file: closed for SKILL.md), D-23 (the open-line mechanics moved to the p6-verify G4 line), D-25 (reproduction.md and ship.md cite outward.md §5 item 4; "not in the Vault" kept, dash and dead link gone), D-29, D-31 (Routes is an ask-at-once trigger), D-33 (p6-verify and feature-development tests.md cite workspace §3 item 6).

Tests retargeted: `feature-development-skill.test.mjs` (P-DESIGN facts pinned in design-parity.md; tests.md and steps.md pin the gate cite; Done when pins the [R-SCOPE-01] hand-back), `run-stops-and-trees.test.mjs` (standing answer in steps.md), `subagent-rules-across-skills.test.mjs` (reviewer type in review-brief §1), `bug-resolution-skill.test.mjs` (p6 cites workspace §3 item 6).

## Left

- **D-13**, `bug-resolution/references/reproduction.md` :32 (the parenthetical and the "Headless is how the browser runs" sentence: cite browser-testing §2 and [R-OPS-03]), :36 ("Never the reproduction": cite browser-testing §2), :37 ("never explored again": cite browser-testing §5). p6-verify:8 done.
- **D-14**, reproduction.md:54: cite `shared/workspace.md` §2b for where the forced-condition test sits.
- **D-24**, `bug-resolution/assets/closing.md` DOD-1 to DOD-5: "Done when n" plus the evidence column; keep the fill-in counts of DOD-3.
- **D-26**, reproduction.md stacked "never" (:7, :8, :9, :28, :60, :61, :79, :83): one statement each with its reason; :79 is a secret limit, label it prose only.
- **D-27**, `references/diagnosis.md` :39-40 and `phases/p2-diagnose.md` step 12: mark cheapest-first, one check per candidate and "at least two" as defaults with their reason; `assets/diagnose-brief.md` acceptance item 1 drops the count.
- **D-28**, reproduction.md :26 ("up to 5 runs", "1 of 5") and :69 ("two methods"): mark as defaults or give the reason.

Tests at this state: tools/playbooks, run-state, doc-audit 668 pass, 0 fail; doc-audit check on both playbooks 0 errors, 7 warnings. SKILL.md words: feature-development 1914 → 1706, bug-resolution 2032 → 1995.
