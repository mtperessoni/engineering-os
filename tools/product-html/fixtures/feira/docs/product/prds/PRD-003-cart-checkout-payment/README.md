# PRD-003 Cart, checkout and payment

> Load this when you work on the cart, checkout, payment by card or Pix, or when an order becomes confirmed.

status: in-review
owner: owner · approver: owner (not yet) · reviewed: 2026-11-17 · vision: ../../vision.md · TRD: none yet (../../trds/TRD-003-cart-checkout-payment/README.md)

## Problem and evidence

A buyer who has chosen products must be able to pay safely, and a seller must only ever see an order that is paid. Evidence: the owner's narration of 2026-11-17 ("o pedido só é confirmado depois do pagamento aprovado"); no data on payment methods used (`assumed` that card and Pix cover the buyers).

## Users and scenarios

| Who | Triggers or does | Gets |
|---|---|---|
| Buyer | adds to cart, checks out, pays by card or Pix | a confirmed order, or a clear reason it failed |
| Seller | receives a confirmed order | an order that is already paid |

Journey: 1. Cart and checkout 2. Payment and confirmation

## Goals and metrics

| Goal | Metric (a number, a threshold or an observable state) |
|---|---|
| An order is never confirmed unearned | 0 confirmed orders without an approved payment (observable state) |
| Buyers who start paying finish | at least 60 % of started checkouts end with an approved payment (assumed) |
| No unit is sold twice | 0 orders confirmed above the stock available (observable state) |

## Non-goals

| Not doing | Why |
|---|---|
| Saved cards and one-click buy | not narrated; adds card-storage duties |
| Installments and other methods (boleto) | the owner named card and Pix only |
| Coupons and loyalty discounts | coupons are a planned context; loyalty is second phase |
| Refunds | returns with refund is a planned context |

## Requirements

Rows sit in the step files.

## Across steps

None yet.

## Context map

| File | Journey step | Load when |
|---|---|---|
| 01-cart-and-checkout.md | Cart and checkout | you build or change the cart, the buyer account at checkout, the delivery address or the stock hold |
| 02-payment-and-confirmation.md | Payment and confirmation | you build or change card or Pix payment, the approval result or when an order is confirmed |

## Open questions

| # | Question | REQ | Owner | Due | Adopted default |
|---|---|---|---|---|---|
| 1 | Is the stock held while the buyer pays, and for how long? | REQ-003.5, REQ-003.6 | owner | 2026-11-24 | Held for 15 minutes from the start of checkout, released on failure or expiry |
| 2 | How long is a Pix code valid? | REQ-003.8 | owner | 2026-11-24 | 30 minutes |
| 3 | Is one payment taken for a cart with products from several shops? | REQ-003.9 | owner | 2026-11-24 | One payment for the cart, then one order per shop |
| 4 | Must the buyer have an account to check out? | REQ-003.4 | owner | 2026-11-24 | Yes: e-mail and password, created at checkout if needed |

## Decision log

| Date | Decision | Why |
|---|---|---|
| 2026-11-17 | Cart, checkout and payment are one PRD with two step files | one journey, 13 REQ, above the 10 of a README alone |
| 2026-11-17 | Open questions 1 to 4 take the recommended default | owner's standing answer: adopt the recommendation, ask nothing more |

## Risks and assumptions

- Payment-provider choice and fees are not decided here (the TRD decides how); the 60 % goal is `assumed`.
- Multi-shop carts are `assumed` common enough to need one payment per cart.

## Dependencies

- PRD-001: products, prices and stock.
- PRD-004: freight per shop shown at checkout, and the confirmed order it ships.
- An external payment provider for card and Pix.
