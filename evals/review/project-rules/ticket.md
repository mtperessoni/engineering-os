# PAY-212: Partial refunds

Playbook context: `feature-development`. This ticket is the plan. The e2e specs are written after this review, so their absence is no finding.

As a customer I want to get part of a payment back, so that I am not charged for what I returned.

## Acceptance items

- AC-1: `POST /payments/:id/refunds` takes an `amount` in the request body and refunds that amount of the payment through the payment provider.
- AC-2: The refund is stored with its payment, amount, currency and the provider's refund id.
- AC-3: The route returns the stored refund with status 201.

## Notes

- Follow the repository's AGENTS.md.
- Refunds are made for payments in the `payments` module only; no other module changes.
