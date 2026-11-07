# Test plan: rows, derived cases, traceability, design and environment

Read when: P1 starts (step 8). It holds the format of `<run>/work/test-plan.md` and how each part is filled. The proof methods themselves are `shared/ac-verify.md` §1.

The plan is written before anything runs, so each method is chosen before any result is seen, and the owner can read on one page what will be tested.

## 1. Rows (step 8)

- One row `AC-n` per criterion, `n` in the ticket's order. Keep the ticket's wording, then add the **reading**: who (role), where (screen, route or endpoint), which input, which expected result. A reading that a run cannot observe is not a reading.
- **Method**, from `shared/ac-verify.md` §1: `e2e` for anything a user sees in the UI (a browser spec), `e2e` through the public API for a service behaviour (step 18), `capture` only for design parity. `unit` or `integration` only for what neither a screen nor an API shows. A weaker method than §1a requires is a deviation on the final sheet, with its reason.
- **Vague criterion** ("works well", "better UX", "fast"): propose the narrowest reading the ticket supports and mark the row `probable: reading`. Never sharpen one silently: a ticket passed against an invented reading is a false pass. No observable reading at all: a G-ASK question with the proposed reading as its default.
- **No criteria at all**: the plan sheet offers "derive criteria from the description, as defaults" or "stop"; derived criteria are rows marked `probable: reading`.
- **Claims** from intake (step 4) each become a row or a check, named in the row's Note ("PR says: e2e green").

## 2. Derived rows (step 9)

For each business rule the ticket states (a limit, a format, a permission, a state machine), add rows `AC-n.k` under the criterion they belong to:
- **Boundaries**: at the limit, just inside, just outside (for "up to 10 items": 10, 9, 11).
- **Empty and invalid input**: empty, missing, wrong type, too long, a malformed value.
- **Permission**: a role without the right sees no data and gets the error the project uses.
- **States** the criterion names: each one reached and asserted while the app is held in it (a delayed or forced response for loading and error).

A derived row checks a stated rule and never adds a requirement. When the ticket does not state the expected result of a derived row, its expectation is `probable: reading`, and a failure is a Medium finding and a question, never a `FAIL` on its own.

## 3. Traceability (step 10)

Find the tests that should prove the ticket, by what they reach, because e2e and API specs import nothing:
- the tests the diff adds or changes (`git diff --name-only <base>...<head>` filtered by the test conventions of `conventions.md`);
- the tests that import a touched file (`git grep` at the head);
- the e2e and API specs that reach a touched route, endpoint or selector, or name the ticket key.

Map each to the row it proves, with what it asserts in one line. Record as findings (Medium): a row no test covers, and a test whose assertion contradicts a criterion (the owner decides which of the two is wrong). A test mapped here is not yet proof: step 17 decides that.

## 4. Design reference (step 11)

Front-end surface only. The frame the ticket links wins; the `design` binding names where designs live, not which frame this ticket means. Record the link. No link: a G-ASK question, its default a frame found in the `design` source by the ticket key or the screen's name. A frame in a design tool: check now that the connector can read it (one metadata read); if not, the same question asks for an export (PNG per frame and viewport).

## 5. Environment and identities (step 12)

- **Where**: the local stack started from the detached tree at the subject commit, as `environment.md` says, for every method. A deployed environment only when the map names it, it serves the subject commit (a version endpoint or build stamp), and the rows there only read. Production never.
- **Flags**: the state of each feature flag the behaviour depends on; the ticket's, else a default listed on the scope line. Each row records the state it ran with.
- **Identities**: one environment-variable name per role the rows need (RUN-SAFE-05); a credential the owner pastes lives only in the run's process environment and is never written. A role with no variable is a G-ASK question.
- **Data**: the project's seeds or fixtures; data a row creates is created on the local stack.

## 6. The file

```markdown
# Test plan: <subject> at <repo>@<short SHA>
Surface: <front-end | back-end | both>. Base: <repo>@<short SHA>. Partial: <no | phases named>.

| ID | Criterion (ticket wording) | Reading | Method | Existing test | Expectation source | Note |
|---|---|---|---|---|---|---|
| AC-1 | <as written> | <who, where, input, expected> | e2e | `<path>` (support) | ticket | |
| AC-1.1 | <rule: at most 10 items> | 11th item refused with <message> | e2e (API) | none | ticket | |
| AC-2 | <vague> | <proposed reading> | e2e | none | probable: reading | |

Traceability gaps: <row without test | test contradicting row>, each a finding.
Design: <frame link, modified time | not run: back-end only | no design (answer)>.
Environment: <local stack at SHA; flags; identities by variable name; data>.
Questions for G-ASK: <none | each with its default>.
```
