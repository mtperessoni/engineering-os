# ABC-401: Order history

Playbook context: `feature-development`. This ticket is the plan. The e2e specs are written after this review, so their absence is no finding.

As a signed-in customer I want to see my past orders, so that I can check what I bought and what I paid.

## Acceptance items

- AC-1: `GET /orders/history` returns the signed-in customer's orders, newest first. Each order has its id, creation time, item count and its total after the customer's tier discount.
- AC-2: A React page lists these orders. It shows a loading state while the request runs, an empty state when the customer has no orders, and an error state when the request fails.
- AC-3: Shipping's customer record carries the time of the customer's last order (`lastOrderAt`), and shipping exposes a short label built from it for parcels.

## Notes

- Follow the repository's CLAUDE.md.
- Pagination is a follow-up and out of scope here.
