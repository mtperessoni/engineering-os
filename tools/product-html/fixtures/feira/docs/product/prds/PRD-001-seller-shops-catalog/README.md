# PRD-001 Seller shops and catalog

> Load this when you work on how a seller opens a shop and lists products with photos, price, stock and variations.

status: in-review
owner: owner · approver: owner (not yet) · reviewed: 2026-11-17 · vision: ../../vision.md · TRD: none yet (../../trds/TRD-001-seller-shops-catalog/README.md)

## Problem and evidence

A buyer can only find handmade goods that a seller has been able to list with enough detail to decide: photos, price, what sizes and colors exist and whether they are in stock. Evidence: the owner's narration of 2026-11-17; no seller interviews (`assumed` that listing effort is the main barrier for artisans).

## Users and scenarios

| Who | Triggers or does | Gets |
|---|---|---|
| Seller | signs up, names the shop, lists products | a shop page whose products buyers can find |
| Buyer | opens a shop page | the shop's published products |

Journey: 1. Open the shop 2. List products

## Goals and metrics

| Goal | Metric (a number, a threshold or an observable state) |
|---|---|
| A new seller reaches a published product fast | median time from sign-up to first published product at most 15 minutes (assumed) |
| A listing never sells what is not there | no variation with stock 0 can be added to a cart (observable state) |

## Non-goals

| Not doing | Why |
|---|---|
| Bulk import of products from a file | no seller has asked; a first shop lists a few items by hand (assumed) |
| Shop themes or custom layout | not needed for the first sale |
| Moderation of products | the admin context is planned, not in the first release |

## Requirements

Rows sit in the step files; this README holds only what spans steps.

## Across steps

| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |
|---|---|---|---|---|
| REQ-001.12 | The system shall store and show every price in BRL with two decimals, and reject a price of zero or less. | Given a seller saves a product at price 0, When the form is submitted, Then it is rejected with the reason; Given price 39.9, Then it shows R$ 39,90 | skeleton | assumed |

## Context map

| File | Journey step | Load when |
|---|---|---|
| 01-open-shop.md | Open the shop | you build or change seller sign-up, shop profile or the shop page |
| 02-list-products.md | List products | you build or change product listing, photos, variations, stock or publishing |

## Open questions

| # | Question | REQ | Owner | Due | Adopted default |
|---|---|---|---|---|---|
| 1 | Are product categories a fixed list set by the platform or free text by the seller? | REQ-001.4 | owner | 2026-11-24 | A platform-defined list; the seller picks exactly one per product |
| 2 | Are weight and dimensions needed on a product (the Correios freight needs them)? | REQ-001.4 | owner | 2026-11-24 | Required on every product; the freight quote in PRD-004 uses them |
| 3 | How does a seller sign up and sign in? | REQ-001.1 | owner | 2026-11-24 | E-mail and password; a separate seller sign-up form from the buyer's |

## Decision log

| Date | Decision | Why |
|---|---|---|
| 2026-11-17 | The catalog is its own PRD, apart from discovery | different actor (seller) and it can be verified alone |
| 2026-11-17 | Open questions 1 to 3 take the recommended default | owner's standing answer: adopt the recommendation, ask nothing more |

## Risks and assumptions

- Sign-up and login were not narrated; they are `assumed` to be needed by every actor.
- The 15-minute goal and the photo limits are `assumed` numbers, to adjust on first seller feedback.

## Dependencies

- PRD-004 reads the shop's origin CEP and each product's weight and dimensions for freight.
- PRD-002 and PRD-003 read published products, prices, variations and stock.
