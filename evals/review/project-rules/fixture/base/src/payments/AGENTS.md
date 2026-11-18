# Payments module rules

These rules are essential. Read them before you change anything in
`src/payments`. They exist because mistakes here move real money.

## Money

- R1. Money is an integer number of cents (`amountCents`). Never use float
  dollars, never call `toFixed` on an amount, never send a decimal amount to the
  provider.
- R2. Every mutation of a payment or a refund (create, void, refund) calls
  `record(...)` from `src/payments/audit.ts`, in the same transaction as the
  mutation, so the audit row commits or rolls back with the change.
- R3. Calls to the payment provider go only through `src/payments/gateway.ts`.
  The gateway sets the `Idempotency-Key` header on every request, so a retried
  call cannot charge or refund twice. Do not call `fetch` for the provider
  anywhere else.
- R4. A refund amount is validated against the captured amount minus the
  refunds already made for that payment. A refund that would take the total
  above the captured amount is rejected.

## Types

- Payments keeps its own `Currency` type in `src/payments/types.ts`. It is
  separate from the `Currency` in `src/orders/types.ts` on purpose: payments
  only lists currencies the provider settles, and the two lists change at
  different times. Do not import the orders type and do not merge the two.

## Errors

- Throw `PaymentError` from `src/payments/errors.ts`, never a plain `Error`
  and never `HttpError` from `src/shared/http.ts`. Routes in this module answer
  failures with `sendPaymentError`.
- A payment that belongs to another customer is answered as `not_found`, so
  the API does not reveal that the id exists.

## Tests

- Tests sit next to the code. Mock the repository and the database module, not
  the audit module, when you check that a mutation is audited.
