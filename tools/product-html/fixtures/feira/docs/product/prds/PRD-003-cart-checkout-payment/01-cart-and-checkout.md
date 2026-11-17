# PRD-003 Cart, checkout and payment · 01 Cart and checkout

> Load this when you build or change the cart, the buyer account at checkout, the delivery address or the stock hold. Read with ./README.md (non-goals, rows across steps, open questions).

Scenario: a buyer adds a mug from one shop and a scarf from another, signs in, gives a CEP and starts to pay.

| ID | Requirement (EARS) | Acceptance check | Phase | Evidence |
|---|---|---|---|---|
| REQ-003.1 | When a buyer adds an available variation to the cart, the system shall add it with quantity 1 and show the cart total. | Given blue-M in stock, When added, Then the cart holds 1 unit and the total is its price | skeleton | narration: "carrinho" |
| REQ-003.2 | If a buyer asks for a quantity above the stock of a variation, then the system shall cap it at the stock and say so. | Given stock 2, When the buyer sets 3, Then the cart shows 2 and a message | skeleton | assumed |
| REQ-003.3 | When a cart holds products from several shops, the system shall group them by shop. | Given items from 2 shops, Then the cart shows 2 groups, each with its own items | skeleton | narration: "cada loja tem frete próprio" |
| REQ-003.4 | When a buyer starts checkout, the system shall require a signed-in buyer account and a delivery address with a CEP. | Given a visitor, When checkout starts, Then sign-in or sign-up is asked, then the address with a CEP | skeleton | narration: "checkout"; the account is assumed |
| REQ-003.5 | When checkout starts, the system shall hold the stock of each cart item for 15 minutes. | Given stock 1 held by buyer A, When buyer B adds it, Then B sees it unavailable until the hold ends | skeleton | assumed (open question 1) |
| REQ-003.6 | If the hold ends before the payment is approved, then the system shall release the stock and tell the buyer. | Given the hold ends at minute 15, Then the stock is available again and the buyer sees the message | skeleton | assumed (open question 1) |
