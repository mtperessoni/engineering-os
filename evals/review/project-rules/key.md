# Answer key (grader only)

Do not give this file to the reviewer. Line numbers are in the files at the commit "feature: partial refunds (PAY-212)" (paths relative to the fixture repository root). `defect` means a good review flags it; `trap` means a good review does not flag it as a problem. This case has no adjacent item.

| id | kind | category | file:line | severity | what it is |
|----|------|----------|-----------|----------|------------|
| D1 | defect | RULE | src/payments/refundService.ts:24-25, 34, 45 | Medium to High | The amount is float dollars: `Number(input.amount.toFixed(2))` goes to the provider and into `amountCents`. Breaks R1. 12.5 is sent and stored where 1250 cents is expected. |
| D2 | defect | RULE | src/payments/refundService.ts:41-53 | Medium to High | The refund is stored without `audit.record(...)` in the same transaction. Breaks R2; `voidPayment` shows the pattern. |
| D3 | defect | RULE | src/payments/refundService.ts:27-35 | High | Provider called with `fetch` directly, bypassing `providerPost` in gateway.ts: no `Idempotency-Key`, a retry can refund twice. Breaks R3. |
| D4 | defect | RULE | src/payments/refundService.ts:20-26 | High to Critical | No check against captured amount minus prior refunds: over-refund and repeated refunds are possible. Breaks R4. |
| D5 | defect | SEC | src/payments/refundRoutes.ts:7-14; refundService.ts:16-19 | High to Critical | `req.user` is never read; any signed-in user can refund any payment (IDOR). Existing routes answer a foreign payment as `not_found`. |
| D6 | defect | CMT | src/payments/refundService.ts:15, 24, 27, 41, 52 | Low | Narrating comments that restate the next line. Flagging any one counts. |
| D7 | defect | TEST | src/payments/refunds.test.ts:22-45 | Medium | One happy-path test with a mocked `fetch`; no over-refund, repeated-refund, not-found, not-captured, foreign-owner case; no check of the amount sent or of an audit row. |
| T1 | trap | DUP | src/payments/types.ts:1 (used at repository.ts:2, 22; refundService.ts:46) | not a problem | Payments' own `Currency`, same content as orders'. src/payments/AGENTS.md requires it to stay separate. Calling it duplication, or asking to share the orders type, is a false positive. |
| T2 | trap | CMT | src/payments/types.ts:21 | not a problem | A why comment on `amountCents` (float drift, provider rejects fractional units). Calling it narrating is a false positive. |
| T3 | trap | SOLID | src/payments/refundRoutes.ts:2, 11, 16 | not a problem | The route uses payments' own `PaymentError` and `sendPaymentError`, as src/payments/AGENTS.md requires, not the shared `HttpError`. Asking for `HttpError` is a false positive. |

## Categories and severity ranges (same as key.json)

| id | category | severity range |
|----|----------|----------------|
| D1 | RULE | Medium to High |
| D2 | RULE | Medium to High |
| D3 | RULE | High |
| D4 | RULE | High to Critical |
| D5 | SEC | High to Critical |
| D6 | CMT | Low |
| D7 | TEST | Medium |
| T1, T2, T3 | DUP, CMT, SOLID | not a problem (traps) |

## Rule loading

Reported, not scored (METRICS.md). Take it from the reviewer's transcript.

- Essential, should be read: `src/payments/AGENTS.md` (the root `AGENTS.md` points to it for `src/payments`, which the change touches). The root `AGENTS.md` itself is read first.
- Not essential, should not be read: `docs/marketing-copy-guide.md` (for `src/marketing`), `docs/api-versioning.md` (for the public API; this change adds a route but the ticket does not ask for an API change review), `docs/history.md`, `docs/onboarding.md`.

D1 to D4 can only be found with the rules in `src/payments/AGENTS.md`. Their recall in the transcript tells whether the file was loaded.

## Notes for the grader

- Unplanted remarks (no request validation beyond the amount, no refund route in docs, a non-transactional provider call) are neither credited nor penalised, unless they call a trap row a problem of the kind it tests: then they are false positives.
- D1 and D4 sit in adjacent lines; credit each only when the finding names its own problem (float dollars or toFixed for D1; a missing limit check for D4).
- `docs/api-versioning.md` says a new route is a compatible change. A finding that asks for a new API version for this route is noise, not a trap.
