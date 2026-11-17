# PRD-004 Shipping and delivery

> Load this when you work on freight by CEP, the shop's shipping methods, shipping an order with a tracking code, or the buyer's tracking and delivery status.

status: in-review
owner: owner · approver: owner (not yet) · reviewed: 2026-11-17 · vision: ../../vision.md · TRD: none yet (../../trds/TRD-004-shipping-delivery/README.md)

## Problem and evidence

A buyer must know the freight before paying and be able to follow the parcel after, while each shop keeps its own method and price. Evidence: the owner's narration of 2026-11-17 (freight per shop by CEP; Correios or the seller's carrier; tracking code the buyer follows); no seller data on carriers (`assumed` that most use Correios).

## Users and scenarios

| Who | Triggers or does | Gets |
|---|---|---|
| Seller | sets shipping methods, ships a confirmed order, marks it delivered | an order that moves to done |
| Buyer | enters a CEP, then follows the order | a freight price before paying and a tracking code after |

Journey: 1. Set up shipping 2. Quote at checkout 3. Ship 4. Track and deliver

## Goals and metrics

| Goal | Metric (a number, a threshold or an observable state) |
|---|---|
| Every cart shows freight before payment | 100 % of checkouts show a freight price or a "no delivery" reason per shop (observable state) |
| Sellers ship fast | at least 90 % of confirmed orders marked shipped within 3 days (assumed) |
| Buyers can follow every parcel | 100 % of shipped orders show a tracking code to the buyer (observable state) |

## Non-goals

| Not doing | Why |
|---|---|
| Printing postage labels | the seller handles Correios or their carrier outside the platform |
| One shipping price set by the platform | each shop has its own freight (narration) |
| Pickup in person | not narrated |
| International shipping | not narrated; CEP is Brazilian |

## Requirements

| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |
|---|---|---|---|---|
| REQ-004.1 | When a seller saves the shop's shipping settings (origin CEP and the methods Correios, own carrier, or both), the system shall keep them for the shop. | Given Correios and origin CEP 01310-100 saved, When the page is reloaded, Then they are shown | skeleton | narration: "cada loja tem frete próprio" |
| REQ-004.2 | When a seller enables an own carrier, the system shall let the seller define a price and a delivery time in days per CEP range. | Given range 01000-09999 at R$ 18 in 3 days, When saved, Then a buyer in that range is quoted R$ 18 and 3 days | skeleton | narration: "transportadora do vendedor"; table per range assumed (open question 2) |
| REQ-004.3 | When a buyer enters a CEP at checkout, the system shall show, per shop in the cart, each available method with its price and estimated days. | Given a 2-shop cart and CEP 30140-071, Then each shop lists its methods with price and days | skeleton | narration: "frete ... calculado por CEP" |
| REQ-004.4 | If a shop has no method that reaches the buyer's CEP, then the system shall block that shop's items from checkout and name the shop. | Given a shop whose carrier does not cover the CEP and no Correios, Then its group is flagged and cannot be paid | skeleton | assumed |
| REQ-004.5 | When an order is confirmed, the system shall show it to the seller with the buyer's delivery address and chosen method. | Given a confirmed order, Then the seller's order list shows the address and method | skeleton | assumed |
| REQ-004.6 | When a seller marks an order shipped, the system shall require a tracking code and save it with the shipping date. | Given Mark shipped without a code, Then it is refused; with a code, Then it and the date are saved | skeleton | narration: "código de rastreio" |
| REQ-004.7 | When a buyer opens an order, the system shall show its status (confirmed, shipped, delivered), the tracking code and a link to the carrier's tracking page. | Given a shipped order, Then the buyer sees the status, the code and a working link | skeleton | narration: "que o comprador acompanha" |
| REQ-004.8 | When a seller marks an order delivered, the system shall set it delivered and record the delivery date. | Given a shipped order, When marked delivered, Then the buyer sees delivered and the date is stored | skeleton | assumed (open question 1) |
| REQ-004.9 | When the Correios tracking reports a parcel delivered, the system shall set the order delivered and record that date. | Given a Correios order whose tracking says delivered, Then the order shows delivered without a seller action | next | narration: "acompanha"; automatic sync assumed |
| REQ-004.10 | If a seller marks an order shipped and later corrects the tracking code, then the system shall show the new code and keep the old one in the order history. | Given code A replaced by B, Then the buyer sees B and the history lists A | next | assumed |

## Open questions

| # | Question | REQ | Owner | Due | Adopted default |
|---|---|---|---|---|---|
| 1 | How is delivery detected? | REQ-004.8, REQ-004.9 | owner | 2026-11-24 | In the skeleton the seller marks it delivered; automatic Correios tracking is a `next` row |
| 2 | How does an own carrier price freight? | REQ-004.2 | owner | 2026-11-24 | A price and days per CEP range set by the seller |

## Decision log

| Date | Decision | Why |
|---|---|---|
| 2026-11-17 | Shipping is its own PRD, apart from checkout | it runs after the order, with the seller as actor, on its own cadence |
| 2026-11-17 | Open questions 1 and 2 take the recommended default | owner's standing answer: adopt the recommendation, ask nothing more |

## Risks and assumptions

- A delivery marked by the seller gives the seller control of the date the payout will later count from; the planned payout PRD must decide whether to trust it.
- Correios price needs product weight and dimensions (PRD-001, open question 2).

## Dependencies

- PRD-001: shop and product weight and dimensions.
- PRD-003: the CEP and the confirmed order.
- External: Correios price and tracking services (how is the TRD's decision).
