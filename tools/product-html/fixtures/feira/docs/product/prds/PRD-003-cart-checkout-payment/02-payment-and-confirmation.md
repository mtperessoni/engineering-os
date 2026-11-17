# PRD-003 Cart, checkout and payment · 02 Payment and confirmation

> Load this when you build or change card or Pix payment, the approval result or the moment an order becomes confirmed. Read with ./README.md (non-goals, rows across steps, open questions).

Scenario: a buyer pays R$ 92,50 by Pix; the payment is approved a minute later and two orders (one per shop) are confirmed.

| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |
|---|---|---|---|---|
| REQ-003.7 | When a buyer pays by card, the system shall send the payment to the payment provider and show its result. | Given a valid test card, When the buyer pays, Then the approved result is shown; with a declined test card, the declined result | skeleton | narration: "checkout com cartão" |
| REQ-003.8 | When a buyer chooses Pix, the system shall show a Pix code and QR code valid for 30 minutes. | Given Pix is chosen, Then a code and QR show with an expiry 30 minutes ahead | skeleton | narration: "Pix"; 30 minutes assumed |
| REQ-003.9 | When the provider reports a payment approved, the system shall confirm one order per shop in the cart and deduct the stock. | Given a 2-shop cart paid, When approval arrives, Then 2 confirmed orders exist and stock drops by the units bought | skeleton | narration: "pedido só é confirmado depois do pagamento aprovado" |
| REQ-003.10 | While a payment is not approved, the system shall keep the order unconfirmed and hidden from the seller. | Given a Pix not yet paid, Then the seller's order list does not show it | skeleton | narration |
| REQ-003.11 | If a payment is declined or the Pix code expires, then the system shall keep the cart intact and offer another method. | Given a declined card, Then the cart is unchanged and the buyer can choose Pix | skeleton | assumed |
| REQ-003.12 | When the provider sends the same approval twice, the system shall confirm the order only once. | Given two identical approval notices, Then one order exists and stock is deducted once | skeleton | assumed |
| REQ-003.13 | When an order is confirmed, the system shall freeze its item prices, freight and shop at the amounts charged. | Given a price edit after confirmation, Then the confirmed order still shows the amount charged | skeleton | assumed |
